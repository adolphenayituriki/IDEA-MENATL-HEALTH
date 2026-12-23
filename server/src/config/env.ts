import path from 'node:path';
import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const schema = z.object({
  PORT: z.coerce.number().default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  // On Render the site and API share one address, which Render provides as RENDER_EXTERNAL_URL.
  CLIENT_URL: z.string().default(process.env.RENDER_EXTERNAL_URL || 'http://localhost:5173'),
  // How many proxies sit in front of the server, so rate limits see each visitor's real IP.
  // Measured on the live site (Dec 2026): visitor -> Vercel -> Cloudflare -> Render load balancer
  // -> Render's local proxy, so production needs 4. Local development has no proxy: 0 or 1.
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(1),
  // Second, larger limit per address that connected to Cloudflare (cannot be faked). Stops anyone
  // calling the Render address directly with a forged X-Forwarded-For from escaping the limits.
  EDGE_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(1500),
  MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/urumuri'),
  // Optional, comma separated, e.g. "1.1.1.1,8.8.8.8": DNS servers for Atlas (mongodb+srv) lookups.
  MONGODB_DNS_SERVERS: z.string().optional(),
  JWT_SECRET: z.string().min(8).default('change-me-in-production'),
  COOKIE_SECRET: z.string().min(8).default('change-me-in-production'),
  DATA_ENCRYPTION_KEY: z.string().default('urumuri-dev-encryption-key'),
  AI_PROVIDER: z.enum(['local', 'openai', 'gemini']).default('local'),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default('gpt-4o-mini'),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-3.8-flash'),
  RISK_MODEL_PATH: z.string().default('./src/ml/model.json'),
  // Kinyarwanda voice for "read aloud" (services/kinyarwandaSpeech.ts). Needs about 300 MB of memory
  // and a real CPU, so it is off unless switched on; phones' own voices are used meanwhile.
  KINYARWANDA_TTS: z.enum(['on', 'off']).default('off'),
  // Or run the voice elsewhere (tts-space/, e.g. a free Hugging Face Space): its address and secret.
  // When set, speech goes there and this server loads no model.
  KINYARWANDA_TTS_URL: z.string().url().optional().or(z.literal('').transform(() => undefined)),
  KINYARWANDA_TTS_TOKEN: z.string().optional(),
  KINYARWANDA_TTS_MODEL_PATH: z.string().default('./.cache/tts/mms-tts-kin.onnx'),
  // Pinned to one version of the file, so it cannot change under us.
  KINYARWANDA_TTS_MODEL_URL: z
    .string()
    .url()
    .default('https://huggingface.co/oluwagbotty/mms-tts-kin-onnx/resolve/d2340b1d0397027e57fe28b24bc8d5d0978b746b/model.onnx'),
  ML_DATASET_PATH: z.string().optional(),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(900_000),
  RATE_LIMIT_MAX: z.coerce.number().default(300),
  // The first administrator, created (or its password reset) on start. Both private, set on the
  // host only. The password needs 12+ characters; it is stored only as a bcrypt hash.
  ADMIN_EMAIL: z.string().trim().optional(),
  ADMIN_PASSWORD: z.string().optional(),
  SEED_COUNSELLOR_EMAIL: z.string().default('counsellor@urumuri.rw'),
  SEED_COUNSELLOR_PASSWORD: z.string().default('change-me'),

  // Transactional email via Brevo. Optional: when missing, the app still works and links are shown in the admin page.
  BREVO_API_KEY: z.string().trim().optional(),
  BREVO_SENDER_EMAIL: z.string().trim().email().optional(),
  BREVO_SENDER_NAME: z.string().trim().default('Nzigira Wellness TrustPoint'),
  BREVO_REPLY_TO: z.string().trim().email().optional(),
  BREVO_LOGO_URL: z.string().trim().optional(),
  // The public website people open (e.g. https://nzigira-wellnesstrustpoint.dts-rw.com). Links and the logo
  // in emails use it. Falls back to the first CLIENT_URL; never the API's own Render address.
  PUBLIC_SITE_URL: z.string().trim().url().optional()
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';

// Mental health data must never be protected by a published default secret.
const insecureDefaults = new Set(['change-me-in-production', 'urumuri-dev-encryption-key', 'change-me']);
if (isProduction) {
  const problems = (['JWT_SECRET', 'COOKIE_SECRET', 'DATA_ENCRYPTION_KEY'] as const).flatMap((key) => {
    // Never print the values themselves, only what is wrong with them.
    if (!process.env[key]) return [`${key} is not set`];
    if (insecureDefaults.has(env[key])) return [`${key} still uses the public default`];
    if (env[key].length < 32) return [`${key} is only ${env[key].length} characters (needs 32+)`];
    return [];
  });
  if (problems.length > 0) {
    console.error(
      `Refusing to start in production: ${problems.join('; ')}. ` +
        'Add them as environment variables on the hosting service, each a different random value of 32+ characters.'
    );
    process.exit(1);
  }
}
