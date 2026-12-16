import { describe, expect, it } from 'vitest';
import { adminSettingsProblems, maskEmail } from '../src/services/adminAccount.js';

describe('admin settings', () => {
  it('accepts a valid email and a strong password', () => {
    expect(adminSettingsProblems('amina@example.com', 'Kigali-hills-2026!')).toEqual([]);
  });

  it('rejects short, well-known or email-based passwords', () => {
    expect(adminSettingsProblems('amina@example.com', 'short')).toContain('ADMIN_PASSWORD is only 5 characters (needs 12+)');
    expect(adminSettingsProblems('amina@example.com', 'change-me-in-production')).toContain('ADMIN_PASSWORD is a well-known password');
    expect(adminSettingsProblems('amina@example.com', 'amina-2026-admin')).toContain('ADMIN_PASSWORD contains the email name');
    expect(adminSettingsProblems('amina@example.com', 'aaaaaaaaaaaaaa')).toContain('ADMIN_PASSWORD repeats one character');
  });

  it('rejects a missing or invalid email and a missing password', () => {
    expect(adminSettingsProblems('not-an-email', 'Kigali-hills-2026!')).toContain('ADMIN_EMAIL is not a valid email address');
    expect(adminSettingsProblems('amina@example.com', undefined)).toContain('ADMIN_PASSWORD is not set');
  });

  it('never repeats the password in its messages', () => {
    const password = 'secret';
    for (const problem of adminSettingsProblems('amina@example.com', password)) {
      expect(problem).not.toContain(password);
    }
  });

  it('masks the email for logs', () => {
    expect(maskEmail('amina@example.com')).toBe('a***@example.com');
  });
});
