import { describe, expect, it } from 'vitest';
import { createLinkToken, hashLinkToken, staffPasswordProblems } from '../src/services/staffService.js';

describe('staff links', () => {
  it('makes long random secrets and stores only a hash that matches them', () => {
    const first = createLinkToken();
    const second = createLinkToken();
    expect(first.token).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(first.token).not.toBe(second.token);
    expect(first.tokenHash).toBe(hashLinkToken(first.token));
    expect(first.tokenHash).not.toContain(first.token);
    expect(hashLinkToken(second.token)).not.toBe(first.tokenHash);
  });
});

describe('staffPasswordProblems', () => {
  it('accepts a long password', () => {
    expect(staffPasswordProblems('aline@example.com', 'blue mountains at dawn')).toEqual([]);
  });

  it('explains what to change without repeating the password', () => {
    expect(staffPasswordProblems('aline@example.com', 'short')).toEqual(['Use at least 6 characters.']);
    expect(staffPasswordProblems('aline@example.com', 'Password1234')).toEqual(['This password is too common.']);
    expect(staffPasswordProblems('aline@example.com', '123456')).toEqual(['This password is too common.']);
    expect(staffPasswordProblems('aline@example.com', 'sun river')).toEqual([]);
    expect(staffPasswordProblems('aline@example.com', 'aline-kigali-2026')).toEqual(['Do not use your email name in the password.']);
    expect(staffPasswordProblems('aline@example.com', 'zzzzzzzzzzzzzz')).toEqual(['Do not repeat one character.']);
    for (const problem of staffPasswordProblems('aline@example.com', 'aline')) expect(problem).not.toContain('aline');
  });
});
