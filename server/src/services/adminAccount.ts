import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { encrypt, hashEmail, randomId } from '../utils/crypto.js';

const PUBLISHED_DEFAULTS = new Set(['change-me', 'change-me-in-production', 'password1234', 'admin1234567', '123456789012']);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** What is wrong with the admin settings, without ever repeating the values. Empty = fine. */
export function adminSettingsProblems(email: string | undefined, password: string | undefined): string[] {
  const problems: string[] = [];
  if (!email || !EMAIL_PATTERN.test(email.trim())) problems.push('ADMIN_EMAIL is not a valid email address');
  if (!password) {
    problems.push('ADMIN_PASSWORD is not set');
    return problems;
  }
  if (password.length < 12) problems.push(`ADMIN_PASSWORD is only ${password.length} characters (needs 12+)`);
  if (PUBLISHED_DEFAULTS.has(password.toLowerCase())) problems.push('ADMIN_PASSWORD is a well-known password');
  if (email && password.toLowerCase().includes(email.trim().toLowerCase().split('@')[0]!)) {
    problems.push('ADMIN_PASSWORD contains the email name');
  }
  if (/^(.)\1+$/.test(password)) problems.push('ADMIN_PASSWORD repeats one character');
  return problems;
}

/** "amina@example.com" -> "a***@example.com": enough to recognise in logs, not to copy. */
export function maskEmail(email: string): string {
  const [name = '', domain = ''] = email.trim().toLowerCase().split('@');
  return `${name.slice(0, 1)}***@${domain}`;
}

export type AdminResult = 'not-configured' | 'invalid' | 'created' | 'password-updated' | 'unchanged' | 'conflict';

/**
 * Makes sure the administrator from ADMIN_EMAIL / ADMIN_PASSWORD exists. The settings are the
 * source of truth: changing ADMIN_PASSWORD on the host and restarting resets the password,
 * which is also how a lost admin password is recovered. An existing non-admin account with the
 * same email is never promoted silently.
 */
export async function ensureAdmin(email: string | undefined, password: string | undefined): Promise<AdminResult> {
  if (!email && !password) return 'not-configured';
  const problems = adminSettingsProblems(email, password);
  if (problems.length > 0) {
    console.warn(`Admin account not created or changed: ${problems.join('; ')}.`);
    return 'invalid';
  }

  const emailHash = hashEmail(email!);
  const existing = await User.findOne({ emailHash, deletedAt: null }).select('+passwordHash +emailCiphertext');
  if (!existing) {
    await User.create({
      publicId: randomId(),
      emailHash,
      emailCiphertext: encrypt(email!),
      passwordHash: await bcrypt.hash(password!, 12),
      emailHint: maskEmail(email!),
      role: 'admin',
      language: 'en'
    });
    console.log(`Admin account created: ${maskEmail(email!)}`);
    return 'created';
  }

  if (existing.role !== 'admin') {
    console.warn(
      `Admin account not created: ${maskEmail(email!)} already belongs to a ${existing.role} account. ` +
        'Use a different ADMIN_EMAIL.'
    );
    return 'conflict';
  }

  // Accounts made before the admin page existed get the masked email it shows.
  if (!existing.emailHint || !existing.emailCiphertext) {
    existing.emailHint = maskEmail(email!);
    existing.emailCiphertext = encrypt(email!);
    await existing.save();
  }
  if (!existing.passwordHash || !(await bcrypt.compare(password!, existing.passwordHash))) {
    existing.passwordHash = await bcrypt.hash(password!, 12);
    await existing.save();
    console.log(`Admin password updated from ADMIN_PASSWORD: ${maskEmail(email!)}`);
    return 'password-updated';
  }
  return 'unchanged';
}
