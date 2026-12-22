import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { validateBody } from '../middleware/validation.js';
import { MAX_SPEECH_CHARS, kinyarwandaSpeechEnabled, synthesizeKinyarwanda } from '../services/kinyarwandaSpeech.js';

export const speechRouter = Router();

const speakSchema = z.object({ text: z.string().trim().min(1).max(MAX_SPEECH_CHARS) });

// Speaking is heavy work: a few replies a minute per person is plenty for reading aloud.
const speakLimiter = rateLimit({
  windowMs: 10 * 60_000,
  limit: 40,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many requests. Please slow down and try again.', code: 'rate_limited' }
});

const MAX_WAITING = 3;
let waiting = 0;

/** Lets the app choose between this voice and the phone's own. */
speechRouter.get('/status', (_req, res) => {
  res.json({ kinyarwanda: kinyarwandaSpeechEnabled() });
});

/** Kinyarwanda text in, WAV audio out. The text is not stored or logged. */
speechRouter.post(
  '/rw',
  speakLimiter,
  validateBody(speakSchema),
  asyncHandler(async (req, res) => {
    if (!kinyarwandaSpeechEnabled()) throw new ApiError(503, 'The Kinyarwanda voice is not switched on.', 'speech_off');
    if (waiting >= MAX_WAITING) throw new ApiError(503, 'The voice is busy. Please try again in a moment.', 'speech_busy');
    waiting += 1;
    try {
      const wav = await synthesizeKinyarwanda(req.body.text);
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'no-store');
      res.send(wav);
    } catch (error) {
      if (error instanceof Error && error.message === 'nothing_to_say') {
        throw new ApiError(400, 'There is nothing to read aloud.', 'nothing_to_say');
      }
      throw new ApiError(503, 'The Kinyarwanda voice is not available right now.', 'speech_unavailable');
    } finally {
      waiting -= 1;
    }
  })
);
