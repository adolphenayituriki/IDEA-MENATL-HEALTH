import { describe, expect, it } from 'vitest';
import { aliasIdeas, aliasKey, aliasProblem } from '../src/utils/alias.js';

describe('group names', () => {
  it('accepts friendly names in English and Kinyarwanda', () => {
    for (const name of ['Calm River', 'Inyenyeri Nziza', 'Hope 22', 'Amahoro']) expect(aliasProblem(name)).toBeNull();
  });

  it('refuses names that are too short, too long, odd characters or a phone number', () => {
    expect(aliasProblem('Al')).toBe('length');
    expect(aliasProblem('A very long name that goes on')).toBe('length');
    expect(aliasProblem('call@me')).toBe('characters');
    expect(aliasProblem('Moon 0788123456')).toBe('characters');
  });

  it('refuses names that look like staff', () => {
    for (const name of ['Urumuri Help', 'Nzigira Care', 'TrustPoint Team', 'Counsellor Ann', 'Dr Kind', 'Umujyanama', 'Admin']) expect(aliasProblem(name)).toBe('reserved');
  });

  it('suggests different names that nobody in the group uses', () => {
    const taken = new Set(['calm river', 'kind star']);
    const ideas = aliasIdeas('en', taken, 4);
    expect(ideas).toHaveLength(4);
    expect(new Set(ideas.map(aliasKey)).size).toBe(4);
    for (const idea of ideas) {
      expect(taken.has(aliasKey(idea))).toBe(false);
      expect(aliasProblem(idea)).toBeNull();
    }
    for (const idea of aliasIdeas('rw', new Set(), 4)) expect(aliasProblem(idea)).toBeNull();
  });

  it('compares names without case or extra spaces', () => {
    expect(aliasKey('  Calm   River ')).toBe('calm river');
  });
});

describe('temporary group names', () => {
  it('end only after 35 minutes without using the app', async () => {
    const { isIdleTooLong, TEMP_NAME_IDLE_MINUTES } = await import('../src/services/groupIdentity.js');
    const now = Date.now();
    expect(TEMP_NAME_IDLE_MINUTES).toBe(35);
    expect(isIdleTooLong(new Date(now - 34 * 60_000), now)).toBe(false);
    expect(isIdleTooLong(new Date(now - 36 * 60_000), now)).toBe(true);
    expect(isIdleTooLong(null, now)).toBe(false);
  });
});
