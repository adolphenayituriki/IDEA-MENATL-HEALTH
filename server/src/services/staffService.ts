import crypto from 'node:crypto';
import { env } from '../config/env.js';

export const JOIN_LINK_DAYS = 7;
export const RESET_LINK_HOURS = 24;

const COMMON_PASSWORDS = new Set([
  '123456',
  '1234567',
  '12345678',
  '123456789',
  '654321',
  '123123',
  'abc123',
  'abcdef',
  'qwerty',
  'qwerty123',
  'password',
  'password1',
  'iloveyou',
  'nzigira',
  'nzigira123',
  'urumuri',
  'counsellor',
  'password1234',
  'password12345',
  'passwordpassword',
  'qwertyuiop12',
  '123456789012',
  'change-me-in-production',
  'urumuri12345',
  'urumuri2026!',
  'counsellor123'
]);

/** A secret for a one-time link. Only its hash is stored, so a database leak reveals no working link. */
export function createLinkToken(): { token: string; tokenHash: string } {
  const token = crypto.randomBytes(24).toString('base64url');
  return { token, tokenHash: hashLinkToken(token) };
}

export function hashLinkToken(token: string): string {
  return crypto.createHmac('sha256', env.JWT_SECRET).update(`staff-link:${token}`).digest('hex');
}

/** Problems with a staff password, in words a counsellor can act on. Empty = fine. Never repeats the password. */
export function staffPasswordProblems(email: string, password: string): string[] {
  const problems: string[] = [];
  if (password.length < 6) problems.push('Use at least 6 characters.');
  if (password.length > 128) problems.push('Use at most 128 characters.');
  if (COMMON_PASSWORDS.has(password.toLowerCase())) problems.push('This password is too common.');
  const name = email.trim().toLowerCase().split('@')[0] ?? '';
  if (name.length >= 3 && password.toLowerCase().includes(name)) problems.push('Do not use your email name in the password.');
  if (/^(.)\1+$/.test(password)) problems.push('Do not repeat one character.');
  return problems;
}
