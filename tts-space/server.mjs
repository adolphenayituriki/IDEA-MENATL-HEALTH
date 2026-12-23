// Urumuri Kinyarwanda voice: a tiny service for a free Hugging Face Space (Docker).
// POST /speak  {"text": "..."}  with  Authorization: Bearer <VOICE_TOKEN>  ->  audio/wav
// GET  /health -> {"ok": true}
// The text is spoken and forgotten: nothing is stored or logged.
// Voice: Meta MMS-TTS Kinyarwanda (facebook/mms-tts-kin), CC BY-NC 4.0, non-commercial use only.
// Keep the text handling in step with server/src/services/kinyarwandaSpeech.ts.
import http from 'node:http';
import crypto from 'node:crypto';
import ort from 'onnxruntime-node';

const PORT = Number(process.env.PORT || 7860);
const TOKEN = process.env.VOICE_TOKEN || '';
const MODEL_PATH = process.env.MODEL_PATH || '/app/model.onnx';
const MAX_CHARS = 1500;
const SAMPLE_RATE = 16000;
const LENGTH_SCALE = 1.08;
const PAUSE_SECONDS = 0.28;
const CHUNK_CHARS = 220;
const MAX_FRAMES = 4000;

const VOCAB = {
  ' ': 43, "'": 19, '-': 28, '0': 36, '1': 27, '2': 29, '3': 30, '4': 31, '5': 35, '6': 32, '7': 26, '8': 34, '9': 33,
  '`': 41, a: 1, b: 6, c: 21, d: 18, e: 4, f: 20, g: 13, h: 16, i: 2, j: 22, k: 11, l: 25, m: 8, n: 5, o: 9, p: 24,
  r: 7, s: 15, t: 14, u: 3, v: 23, w: 12, y: 10, z: 17, ā: 39, ē: 37, ī: 40, ō: 38, ū: 42
};

function normalize(text) {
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

function split(text) {
  const sentences = text.replace(/\s+/g, ' ').split(/(?<=[.!?;:\n…])\s+/).map((s) => s.trim()).filter(Boolean);
  const chunks = [];
  for (const sentence of sentences) {
    let rest = sentence;
    while (rest.length > CHUNK_CHARS) {
      const window = rest.slice(0, CHUNK_CHARS);
      const cut = Math.max(window.lastIndexOf(','), window.lastIndexOf(' '));
      const at = cut > CHUNK_CHARS / 3 ? cut + 1 : CHUNK_CHARS;
      chunks.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    if (rest) chunks.push(rest);
  }
  return chunks.map(normalize).filter((chunk) => /[a-zāēīōū]/.test(chunk));
}

function tokenize(normalized) {
  const ids = [0];
  for (const character of normalized) {
    const id = VOCAB[character];
    if (id !== undefined) ids.push(id, 0);
  }
  return ids;
}

function standardNormal(length) {
  const values = new Float32Array(length);
  for (let index = 0; index < length; index += 2) {
    const radius = Math.sqrt(-2 * Math.log(1 - Math.random()));
    const angle = 2 * Math.PI * Math.random();
    values[index] = radius * Math.cos(angle);
    if (index + 1 < length) values[index + 1] = radius * Math.sin(angle);
  }
  return values;
}

function encodeWav(samples) {
  const buffer = Buffer.alloc(44 + samples.length * 2);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + samples.length * 2, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * 2, 28);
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

const session = await ort.InferenceSession.create(MODEL_PATH, { intraOpNumThreads: 2, interOpNumThreads: 1 });

async function speak(text) {
  const chunks = split(text.slice(0, MAX_CHARS));
  if (chunks.length === 0) return null;
  const pause = new Float32Array(Math.round(PAUSE_SECONDS * SAMPLE_RATE));
  const parts = [];
  for (const chunk of chunks) {
    const ids = tokenize(chunk);
    const length = ids.length;
    const frames = Math.min(MAX_FRAMES, length * 8 + 200);
    const output = await session.run({
      input_ids: new ort.Tensor('int64', BigInt64Array.from(ids.map((id) => BigInt(id))), [1, length]),
      noise_dur: new ort.Tensor('float32', standardNormal(2 * length), [1, 2, length]),
      noise: new ort.Tensor('float32', standardNormal(192 * frames), [1, 192, frames]),
      length_scale: new ort.Tensor('float32', Float32Array.from([LENGTH_SCALE]), [])
    });
    if (parts.length) parts.push(pause);
    parts.push(output[session.outputNames[0]].data);
  }
  const samples = new Float32Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    samples.set(part, offset);
    offset += part.length;
  }
  return encodeWav(samples);
}

// One at a time, at most a few waiting.
let queue = Promise.resolve();
let waiting = 0;

function authorized(header) {
  if (!TOKEN) return false;
  const given = Buffer.from(String(header || '').replace(/^Bearer\s+/i, ''));
  const expected = Buffer.from(TOKEN);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

const send = (res, status, body, type = 'application/json') => {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
};

http
  .createServer((req, res) => {
    if (req.method === 'GET' && (req.url === '/health' || req.url === '/')) return send(res, 200, { ok: true });
    if (req.method !== 'POST' || req.url !== '/speak') return send(res, 404, { error: 'not_found' });
    if (!authorized(req.headers.authorization)) return send(res, 401, { error: 'unauthorized' });
    if (waiting >= 4) return send(res, 503, { error: 'busy' });

    let body = '';
    req.setEncoding('utf8');
    req.on('data', (part) => {
      body += part;
      if (body.length > 20_000) req.destroy();
    });
    req.on('end', () => {
      let text = '';
      try {
        text = String(JSON.parse(body).text || '').trim();
      } catch {
        return send(res, 400, { error: 'bad_json' });
      }
      if (!text) return send(res, 400, { error: 'nothing_to_say' });
      waiting += 1;
      const job = queue.then(() => speak(text));
      queue = job.catch(() => undefined);
      job
        .then((wav) => (wav ? send(res, 200, wav, 'audio/wav') : send(res, 400, { error: 'nothing_to_say' })))
        .catch(() => send(res, 500, { error: 'failed' }))
        .finally(() => {
          waiting -= 1;
        });
    });
  })
  .listen(PORT, () => console.log(`Urumuri voice listening on ${PORT}${TOKEN ? '' : ' (VOICE_TOKEN is not set: every request is refused)'}`));
