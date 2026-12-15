import { Router } from 'express';
import { z } from 'zod';
import { MoodEntry } from '../models/MoodEntry.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { validateBody } from '../middleware/validation.js';
import { decrypt, encrypt } from '../utils/crypto.js';

export const moodRouter = Router();

export const MOOD_FACTORS = ['school', 'family', 'friends', 'sleep', 'health', 'money', 'work', 'love'] as const;

const moodSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  score: z.number().int().min(1).max(5),
  energy: z.number().int().min(1).max(5).optional(),
  note: z.string().trim().max(1000).optional(),
  factors: z.array(z.enum(MOOD_FACTORS)).max(MOOD_FACTORS.length).optional()
});

/** Factors are stored encrypted, like the note; unknown or broken values read back as none. */
export function readFactors(value: unknown): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(decrypt(value as never)) as unknown;
    return Array.isArray(parsed) ? parsed.filter((item): item is string => (MOOD_FACTORS as readonly string[]).includes(item as string)) : [];
  } catch {
    return [];
  }
}

function toDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

moodRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const entries = await MoodEntry.find({ ownerId: req.ownerId }).sort({ date: -1 }).limit(90).lean();
    res.json(
      entries.map((entry) => ({
        id: String(entry._id),
        date: entry.date,
        score: entry.score,
        energy: entry.energy,
        note: entry.noteCiphertext ? decrypt(entry.noteCiphertext as never) : '',
        factors: readFactors(entry.factorsCiphertext),
        createdAt: entry.createdAt
      }))
    );
  })
);

moodRouter.post(
  '/',
  validateBody(moodSchema),
  asyncHandler(async (req, res) => {
    const payload = {
      ownerId: req.ownerId,
      date: req.body.date,
      score: req.body.score,
      energy: req.body.energy,
      noteCiphertext: req.body.note ? encrypt(req.body.note) : null,
      factorsCiphertext: req.body.factors?.length ? encrypt(JSON.stringify([...new Set(req.body.factors)])) : null
    };

    const entry = await MoodEntry.findOneAndUpdate(
      { ownerId: req.ownerId, date: req.body.date },
      { $set: payload },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    res.status(201).json({
      id: String(entry._id),
      date: entry.date,
      score: entry.score,
      energy: entry.energy,
      note: req.body.note || '',
      factors: [...new Set((req.body.factors as string[] | undefined) ?? [])]
    });
  })
);

moodRouter.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const requestedDays = Number(req.query.days || 14);
    const days = Number.isFinite(requestedDays) ? Math.min(90, Math.max(7, requestedDays)) : 14;
    const start = new Date();
    start.setUTCDate(start.getUTCDate() - (days - 1));
    const startDate = toDateString(start);

    const entries = await MoodEntry.find({ ownerId: req.ownerId, date: { $gte: startDate } })
      .sort({ date: 1 })
      .lean();

    const average = entries.length
      ? Number((entries.reduce((sum, entry) => sum + entry.score, 0) / entries.length).toFixed(2))
      : null;

    const distribution = [1, 2, 3, 4, 5].map((score) => ({
      score,
      count: entries.filter((entry) => entry.score === score).length
    }));

    let streak = 0;
    const dates = new Set(entries.map((entry) => entry.date));
    const cursor = new Date();
    for (let index = 0; index < days; index += 1) {
      const date = toDateString(cursor);
      if (dates.has(date)) {
        streak += 1;
      } else if (index > 0) {
        break;
      }
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    }

    res.json({
      days,
      average,
      count: entries.length,
      streak,
      distribution,
      entries: entries.map((entry) => ({ date: entry.date, score: entry.score, energy: entry.energy }))
    });
  })
);

moodRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const entry = await MoodEntry.findOneAndDelete({ _id: req.params.id, ownerId: req.ownerId });
    if (!entry) throw new ApiError(404, 'Mood entry not found', 'not_found');
    res.json({ ok: true });
  })
);
