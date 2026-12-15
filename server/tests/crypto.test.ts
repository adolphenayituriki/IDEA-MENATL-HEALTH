import { describe, expect, it } from 'vitest';
import { decrypt, encrypt, hashEmail } from '../src/utils/crypto.js';

describe('crypto helpers', () => {
  it('round-trips encrypted text', () => {
    const encrypted = encrypt('private journal text');
    expect(encrypted.data).not.toContain('private journal text');
    expect(decrypt(encrypted)).toBe('private journal text');
  });

  it('uses a random IV for each encryption', () => {
    const first = encrypt('same text');
    const second = encrypt('same text');
    expect(first.iv).not.toBe(second.iv);
    expect(first.data).not.toBe(second.data);
  });

  it('hashes emails case-insensitively without storing the address', () => {
    const first = hashEmail('  Young.Person@Example.com ');
    const second = hashEmail('young.person@example.com');
    expect(first).toBe(second);
    expect(first).not.toContain('example.com');
  });

  it('returns an empty string for an empty value', () => {
    expect(decrypt(null)).toBe('');
  });
});
