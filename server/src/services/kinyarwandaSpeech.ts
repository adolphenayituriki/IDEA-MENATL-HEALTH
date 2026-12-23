import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';

/**
 * Kinyarwanda text-to-speech that runs on our own server, free: Meta's MMS-TTS Kinyarwanda voice
 * (facebook/mms-tts-kin, CC BY-NC 4.0: non-commercial use only) exported to ONNX.
 * Phones have no Kinyarwanda voice, so without this Kinyarwanda replies are read by a foreign voice.
 *
 * - The model (about 114 MB) is not in git: it is downloaded the first time someone asks for speech.
 * - The text is spoken here and never sent to anyone else, and never logged.
 * - One synthesis runs at a time, so speech can never slow the rest of the app to a halt.
 */

// facebook/mms-tts-kin vocab.json: one id per character; 0 ("|") is the blank put between characters.
const VOCAB: Record<string, number> = {
  ' ': 43, "'": 19, '-': 28, '0': 36, '1': 27, '2': 29, '3': 30, '4': 31, '5': 35, '6': 32, '7': 26, '8': 34, '9': 33,
  '`': 41, a: 1, b: 6, c: 21, d: 18, e: 4, f: 20, g: 13, h: 16, i: 2, j: 22, k: 11, l: 25, m: 8, n: 5, o: 9, p: 24,
  r: 7, s: 15, t: 14, u: 3, v: 23, w: 12, y: 10, z: 17, ā: 39, ē: 37, ī: 40, ō: 38, ū: 42
};
const BLANK = 0;
export const SAMPLE_RATE = 16_000;
const PRIOR_CHANNELS = 192;
const MAX_FRAMES = 4_000; // the export needs noise for at least as many frames as it speaks (~60 s)
const CHUNK_CHARS = 220;
export const MAX_SPEECH_CHARS = 1_500;
const PAUSE_SECONDS = 0.28;
// A little slower than the model's default reads more clearly.
const LENGTH_SCALE = 1.08;

/** Lower case, letters the voice knows, and words for symbols; everything else becomes a space. */
export function normalizeForSpeech(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[’‘ʼ]/g, "'")
    .replace(/&/g, ' na ')
    .replace(/%/g, ' ku ijana')
    .replace(/q/g, 'k')
    .replace(/x/g, 'ks')
    .split('')
    .map((character) => (character in VOCAB ? character : ' '))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Splits at sentence ends (each becomes a short pause), then at commas or spaces if still long. */
export function splitForSpeech(text: string, maxChars = CHUNK_CHARS): string[] {
  const sentences = text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?;:\n…])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
  const chunks: string[] = [];
  for (const sentence of sentences) {
    let rest = sentence;
    while (rest.length > maxChars) {
      const window = rest.slice(0, maxChars);
      const cut = Math.max(window.lastIndexOf(','), window.lastIndexOf(' '));
      const at = cut > maxChars / 3 ? cut + 1 : maxChars;
      chunks.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    if (rest) chunks.push(rest);
  }
  return chunks.map(normalizeForSpeech).filter((chunk) => /[a-zāēīōū]/.test(chunk));
}

/** Character ids with a blank between and around them: [0, c1, 0, c2, ..., 0]. */
export function tokenize(normalized: string): number[] {
  const ids = [BLANK];
  for (const character of normalized) {
    const id = VOCAB[character];
    if (id === undefined) continue;
    ids.push(id, BLANK);
  }
  return ids;
}

/** 16-bit mono WAV, which every browser plays. */
export function encodeWav(samples: Float32Array, sampleRate = SAMPLE_RATE): Buffer {
  const buffer = Buffer.alloc(44 + samples.length * 2);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + samples.length * 2, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(samples.length * 2, 40);
  for (let index = 0; index < samples.length; index += 1) {
    const value = Math.max(-1, Math.min(1, samples[index]));
    buffer.writeInt16LE(Math.round(value < 0 ? value * 0x8000 : value * 0x7fff), 44 + index * 2);
  }
  return buffer;
}

function standardNormal(length: number): Float32Array {
  const values = new Float32Array(length);
  for (let index = 0; index < length; index += 2) {
    const radius = Math.sqrt(-2 * Math.log(1 - Math.random()));
    const angle = 2 * Math.PI * Math.random();
    values[index] = radius * Math.cos(angle);
    if (index + 1 < length) values[index + 1] = radius * Math.sin(angle);
  }
  return values;
}

/** On when the voice runs elsewhere (KINYARWANDA_TTS_URL + token) or here (KINYARWANDA_TTS=on). */
export function kinyarwandaSpeechEnabled(): boolean {
  return Boolean(env.KINYARWANDA_TTS_URL && env.KINYARWANDA_TTS_TOKEN) || env.KINYARWANDA_TTS === 'on';
}

// A sleeping free Space can take a minute to wake; after that a reply takes a few seconds.
const REMOTE_TIMEOUT_MS = 90_000;

/** The voice service in tts-space/: only the companion's reply text is sent, with a secret. */
async function synthesizeRemotely(text: string): Promise<Buffer> {
  const url = `${env.KINYARWANDA_TTS_URL!.replace(/\/+$/, '')}/speak`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.KINYARWANDA_TTS_TOKEN}` },
    body: JSON.stringify({ text: text.slice(0, MAX_SPEECH_CHARS) }),
    signal: AbortSignal.timeout(REMOTE_TIMEOUT_MS)
  });
  if (response.status === 400) throw new Error('nothing_to_say');
  if (!response.ok || !(response.headers.get('content-type') || '').startsWith('audio/')) {
    throw new Error(`voice_service_${response.status}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

const modelPath = () => path.resolve(process.cwd(), env.KINYARWANDA_TTS_MODEL_PATH);

async function ensureModelFile(): Promise<string> {
  const file = modelPath();
  if (fs.existsSync(file)) return file;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const response = await fetch(env.KINYARWANDA_TTS_MODEL_URL);
  if (!response.ok || !response.body) throw new Error(`Could not download the Kinyarwanda voice (${response.status}).`);
  const partial = `${file}.part`;
  fs.writeFileSync(partial, Buffer.from(await response.arrayBuffer()));
  fs.renameSync(partial, file);
  return file;
}

type Ort = typeof import('onnxruntime-node');
let sessionPromise: Promise<{ ort: Ort; session: import('onnxruntime-node').InferenceSession }> | null = null;

function loadSession() {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      const ort = await import('onnxruntime-node');
      const file = await ensureModelFile();
      const session = await ort.InferenceSession.create(file, { intraOpNumThreads: 2, interOpNumThreads: 1 });
      return { ort, session };
    })();
    // A failed download can be tried again on the next request.
    sessionPromise.catch(() => {
      sessionPromise = null;
    });
  }
  return sessionPromise;
}

async function speakChunk(normalized: string): Promise<Float32Array> {
  const { ort, session } = await loadSession();
  const ids = tokenize(normalized);
  const length = ids.length;
  // Enough noise for the longest this text could take (about 2 frames per id are typical).
  const frames = Math.min(MAX_FRAMES, length * 8 + 200);
  const feeds = {
    input_ids: new ort.Tensor('int64', BigInt64Array.from(ids.map((id) => BigInt(id))), [1, length]),
    noise_dur: new ort.Tensor('float32', standardNormal(2 * length), [1, 2, length]),
    noise: new ort.Tensor('float32', standardNormal(PRIOR_CHANNELS * frames), [1, PRIOR_CHANNELS, frames]),
    length_scale: new ort.Tensor('float32', Float32Array.from([LENGTH_SCALE]), [])
  };
  const output = await session.run(feeds);
  return output[session.outputNames[0]].data as Float32Array;
}

// One at a time: a queue, not parallel work.
let queue: Promise<unknown> = Promise.resolve();

/** Speaks Kinyarwanda text and returns a WAV file. */
export function synthesizeKinyarwanda(text: string): Promise<Buffer> {
  // The voice service queues its own work.
  if (env.KINYARWANDA_TTS_URL && env.KINYARWANDA_TTS_TOKEN) return synthesizeRemotely(text);
  const job = queue.then(async () => {
    const chunks = splitForSpeech(text.slice(0, MAX_SPEECH_CHARS));
    if (chunks.length === 0) throw new Error('nothing_to_say');
    const pause = new Float32Array(Math.round(PAUSE_SECONDS * SAMPLE_RATE));
    const parts: Float32Array[] = [];
    for (const chunk of chunks) {
      if (parts.length) parts.push(pause);
      parts.push(await speakChunk(chunk));
    }
    const total = parts.reduce((sum, part) => sum + part.length, 0);
    const samples = new Float32Array(total);
    let offset = 0;
    for (const part of parts) {
      samples.set(part, offset);
      offset += part.length;
    }
    return encodeWav(samples);
  });
  queue = job.catch(() => undefined);
  return job;
}
