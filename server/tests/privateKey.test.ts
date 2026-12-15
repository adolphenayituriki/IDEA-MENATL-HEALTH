import { describe, expect, it } from 'vitest';
import { generatePrivateKey, hashPrivateKey, normalizePrivateKey } from '../src/utils/crypto.js';
import { KEY_WORDS } from '../src/utils/keyWords.js';
import { isWeakPin } from '../src/routes/auth.js';

describe('key word list', () => {
  it('has 256 different short lower-case words', () => {
    expect(KEY_WORDS).toHaveLength(256);
    expect(new Set(KEY_WORDS).size).toBe(256);
    for (const word of KEY_WORDS) expect(word).toMatch(/^[a-z]{3,7}$/);
  });
});

describe('private keys', () => {
  it('are three words and a two-digit number, like mango-river-lion-42', () => {
    for (let i = 0; i < 300; i += 1) {
      const key = generatePrivateKey();
      const parts = key.split('-');
      expect(parts).toHaveLength(4);
      for (const word of parts.slice(0, 3)) expect(KEY_WORDS).toContain(word);
      expect(Number(parts[3])).toBeGreaterThanOrEqual(10);
      expect(Number(parts[3])).toBeLessThanOrEqual(99);
      expect(key.length).toBeLessThanOrEqual(25);
    }
  });

  it('are rarely the same twice', () => {
    const keys = new Set(Array.from({ length: 2000 }, generatePrivateKey));
    expect(keys.size).toBeGreaterThan(1995);
  });

  it('accept the key typed loosely: capitals, spaces, dots or commas', () => {
    const key = generatePrivateKey();
    for (const typed of [key, key.toUpperCase(), key.replace(/-/g, ' '), ` ${key.replace(/-/g, '. ')} `, key.replace(/-/g, ', ')]) {
      expect(normalizePrivateKey(typed)).toBe(key);
    }
  });

  it('reject unknown words, missing parts and bad numbers', () => {
    expect(normalizePrivateKey('mango-river-lion')).toBeNull();
    expect(normalizePrivateKey('mango-river-unicorn-42')).toBeNull();
    expect(normalizePrivateKey('mango-river-lion-7')).toBeNull();
    expect(normalizePrivateKey('mango-river-lion-420')).toBeNull();
    expect(normalizePrivateKey('mango-river-lion-42-extra')).toBeNull();
  });

  it('still accept keys in the older URU-XXXX format', () => {
    expect(normalizePrivateKey('URU-PHZP-2UEU-B4F9-3BUQ')).toBe('PHZP2UEUB4F93BUQ');
    expect(normalizePrivateKey('phzp 2ueu b4f9 3buq')).toBe('PHZP2UEUB4F93BUQ');
  });

  it('are stored only as a hash that does not contain the key', () => {
    const key = generatePrivateKey();
    const hash = hashPrivateKey(normalizePrivateKey(key) as string);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    for (const part of key.split('-')) expect(hash).not.toContain(part.length > 2 ? part : 'zz');
    expect(hashPrivateKey(normalizePrivateKey(key.toUpperCase()) as string)).toBe(hash);
  });
});

describe('PIN strength', () => {
  it('rejects repeated digits and straight runs', () => {
    for (const pin of ['0000', '1111', '999999', '1234', '123456', '4321', '987654', '0123']) {
      expect(isWeakPin(pin)).toBe(true);
    }
  });

  it('accepts ordinary PINs', () => {
    for (const pin of ['2580', '4729', '135790', '1212', '8016']) {
      expect(isWeakPin(pin)).toBe(false);
    }
  });
});
