import crypto from 'node:crypto';
import { createHash } from 'node:crypto';
import { env } from '../config/env.js';
import { KEY_WORDS } from './keyWords.js';

const algorithm = 'aes-256-gcm';
const key = createHash('sha256').update(env.DATA_ENCRYPTION_KEY).digest();

export interface EncryptedValue {
  v: 1;
  iv: string;
  tag: string;
  data: string;
}

export function encrypt(text: string): EncryptedValue {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(algorithm, key, iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return {
    v: 1,
    iv: iv.toString('base64url'),
    tag: cipher.getAuthTag().toString('base64url'),
    data: encrypted.toString('base64url')
  };
}

export function decrypt(value: EncryptedValue | string | null | undefined): string {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (value.v !== 1) return '';
  const decipher = crypto.createDecipheriv(
    algorithm,
    key,
    Buffer.from(value.iv, 'base64url')
  );
  decipher.setAuthTag(Buffer.from(value.tag, 'base64url'));
  return Buffer.concat([
    decipher.update(Buffer.from(value.data, 'base64url')),
    decipher.final()
  ]).toString('utf8');
}

/**
 * decrypt() for lists shown to staff: one stored value that cannot be read (for example after
 * the encryption key changed) gives an empty text instead of failing the whole list. Nothing
 * of the value is logged.
 */
export function decryptForList(value: Parameters<typeof decrypt>[0], where: string): string {
  try {
    return decrypt(value);
  } catch {
    console.error(`Could not decrypt a stored value (${where})`);
    return '';
  }
}

export function hashEmail(email: string): string {
  return createHash('sha256')
    .update(email.trim().toLowerCase())
    .update(env.JWT_SECRET)
    .digest('hex');
}

export function randomId(): string {
  return crypto.randomUUID();
}

// Private keys are "nzigira-" and six letters or digits, like "nzigira-k7m4q2": short to write
// down, and only the six characters need remembering. The alphabet leaves out look-alikes
// (0/o, 1/l/i), so a written key is never misread. 31^6 is about 887 million keys. The key is
// what stops someone guessing their way into a history, because the PIN is only 4-6 digits:
// with the PIN also needed and wrong tries limited, guessing is hopeless. Fewer characters
// (like nzigira-002) would allow only a thousand people and could be guessed in minutes.
export const KEY_PREFIX = 'nzigira';
// Keys are looked up by this form, set before the system was renamed (it was Urumuri), so keys
// given out as "urumuri-xxxxxx" and new "nzigira-xxxxxx" keys both open: only the six characters count.
const KEY_LOOKUP_PREFIX = 'urumuri';
const TYPED_PREFIXES = [KEY_PREFIX, KEY_LOOKUP_PREFIX];
export const KEY_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
export const KEY_CODE_LENGTH = 6;

export function generatePrivateKey(): string {
  const code = Array.from({ length: KEY_CODE_LENGTH }, () => KEY_ALPHABET[crypto.randomInt(KEY_ALPHABET.length)]).join('');
  return `${KEY_PREFIX}-${code}`;
}

// Keys given out before, as three words and a number ("mango-river-lion-42"), keep working.
const WORD_SET = new Set(KEY_WORDS);

function normalizeShortKey(input: string): string | null {
  let code = input.toLowerCase().replace(/[^a-z0-9]/g, '');
  // The "nzigira" (or older "urumuri") part is optional when typing: the six characters are enough.
  const typedPrefix = TYPED_PREFIXES.find((prefix) => code.startsWith(prefix));
  if (typedPrefix) code = code.slice(typedPrefix.length);
  if (code.length !== KEY_CODE_LENGTH) return null;
  return [...code].every((char) => KEY_ALPHABET.includes(char)) ? `${KEY_LOOKUP_PREFIX}-${code}` : null;
}

// Keys given out before the word format (URU-XXXX-XXXX-XXXX-XXXX) keep working.
const LEGACY_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const LEGACY_LENGTH = 16;

function normalizeLegacyKey(input: string): string | null {
  let value = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (value.length === LEGACY_LENGTH + 3 && value.startsWith('URU')) value = value.slice(3);
  if (value.length !== LEGACY_LENGTH) return null;
  return [...value].every((char) => LEGACY_ALPHABET.includes(char)) ? value : null;
}

/** Accepts the key typed in any case, with dashes, spaces, dots or commas between the parts. */
export function normalizePrivateKey(input: string): string | null {
  const short = normalizeShortKey(input);
  if (short) return short;
  const parts = input.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  if (parts.length === 4 && parts.slice(0, 3).every((word) => WORD_SET.has(word)) && /^[1-9]\d$/.test(parts[3])) {
    return parts.join('-');
  }
  return normalizeLegacyKey(input);
}

/** Keyed hash used to look the key up; the key itself is never stored. */
export function hashPrivateKey(normalizedKey: string): string {
  return crypto.createHmac('sha256', env.JWT_SECRET).update(`private-key:${normalizedKey}`).digest('hex');
}
