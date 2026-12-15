import { describe, expect, it } from 'vitest';
import { en, rw } from './translations';

describe('translations', () => {
  it('keeps English and Kinyarwanda keys in sync', () => {
    expect(Object.keys(rw).sort()).toEqual(Object.keys(en).sort());
  });

  it('does not leave empty translation values', () => {
    for (const value of Object.values(en)) expect(value.trim().length).toBeGreaterThan(0);
    for (const value of Object.values(rw)) expect(value.trim().length).toBeGreaterThan(0);
  });
});
