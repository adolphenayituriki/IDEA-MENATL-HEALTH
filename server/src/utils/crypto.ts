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

export function hashEmail(email: string): string {
  return createHash('sha256')
    .update(email.trim().toLowerCase())
    .update(env.JWT_SECRET)
    .digest('hex');
}

export function randomId(): string {
  return crypto.randomUUID();
}

// Private keys are three simple words and a two-digit number, like "mango-river-lion-42":
// easy to remember and to write down. 256^3 x 90 is about 1.5 billion keys; the PIN is needed
// too, and wrong attempts are limited, so guessing is hopeless.
const WORD_SET = new Set(KEY_WORDS);

export function generatePrivateKey(): string {
  const words = Array.from({ length: 3 }, () => KEY_WORDS[crypto.randomInt(KEY_WORDS.length)]);
  const number = crypto.randomInt(10, 100);
  return `${words.join('-')}-${number}`;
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
