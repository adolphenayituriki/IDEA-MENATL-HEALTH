import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { encodeWav, normalizeForSpeech, splitForSpeech, tokenize } from '../src/services/kinyarwandaSpeech.js';

describe('Kinyarwanda voice text handling', () => {
  it('keeps only letters the voice knows, in lower case', () => {
    expect(normalizeForSpeech('Muraho!  Ni byiza 😊 cyane…')).toBe('muraho ni byiza cyane');
    expect(normalizeForSpeech('Ntabwo uri wenyine – n’abandi')).toBe("ntabwo uri wenyine n'abandi");
  });

  it('puts a blank between and around the characters', () => {
    expect(tokenize('ab')).toEqual([0, 1, 0, 6, 0]);
  });

  it('splits at sentence ends and keeps long sentences short', () => {
    expect(splitForSpeech('Muraho. Amakuru yawe? Ni meza!')).toEqual(['muraho', 'amakuru yawe', 'ni meza']);
    const long = Array.from({ length: 80 }, () => 'ijambo').join(' ');
    const chunks = splitForSpeech(long, 100);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.length <= 100)).toBe(true);
    expect(splitForSpeech('😊 !!! ...')).toEqual([]);
  });

  it('writes a playable 16 kHz mono WAV', () => {
    const wav = encodeWav(new Float32Array([0, 0.5, -1, 2]));
    expect(wav.toString('ascii', 0, 4)).toBe('RIFF');
    expect(wav.toString('ascii', 8, 12)).toBe('WAVE');
    expect(wav.readUInt32LE(24)).toBe(16000);
    expect(wav.length).toBe(44 + 8);
    expect(wav.readInt16LE(48)).toBe(-32768);
    expect(wav.readInt16LE(50)).toBe(32767);
  });
});

describe('speech routes', () => {
  const app = createApp();

  it('say whether the Kinyarwanda voice is on (off unless switched on)', async () => {
    const response = await request(app).get('/api/speech/status');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ kinyarwanda: false });
  });

  it('refuse to speak while the voice is off, and refuse empty text', async () => {
    expect((await request(app).post('/api/speech/rw').send({ text: 'Muraho' })).status).toBe(503);
    expect((await request(app).post('/api/speech/rw').send({ text: '' })).status).toBe(400);
  });
});
