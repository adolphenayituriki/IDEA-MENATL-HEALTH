import { Router } from 'express';
import { z } from 'zod';
import { Feedback, computeSusScore } from '../models/Feedback.js';
import { asyncHandler } from '../middleware/errors.js';
import { validateBody, languageSchema } from '../middleware/validation.js';
import { requireRole } from '../middleware/auth.js';
import { encrypt } from '../utils/crypto.js';

export const feedbackRouter = Router();

export const FEEDBACK_VERSION = 'pilot-2026-1';

const likert = z.number().int().min(1).max(5);
const features = ['companion', 'journal', 'mood', 'community', 'counselling', 'crisis', 'career'] as const;

const feedbackSchema = z.object({
  language: languageSchema.default('en'),
  sus: z.array(likert).length(10),
  acceptability: z.object({
    useful: likert,
    languageComfort: likert,
    feltSafe: likert,
    trustPrivacy: likert,
    wouldRecommend: likert
  }),
  featuresUsed: z.array(z.enum(features)).max(features.length).default([]),
  comment: z.string().trim().max(2000).optional()
});

feedbackRouter.get(
  '/mine',
  asyncHandler(async (req, res) => {
    const existing = await Feedback.findOne({ ownerId: req.ownerId, version: FEEDBACK_VERSION }).lean();
    res.json({ version: FEEDBACK_VERSION, submitted: Boolean(existing), susScore: existing?.susScore ?? null });
  })
);

feedbackRouter.post(
  '/',
  validateBody(feedbackSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof feedbackSchema>;
    const susScore = computeSusScore(body.sus);
    const saved = await Feedback.findOneAndUpdate(
      { ownerId: req.ownerId, version: FEEDBACK_VERSION },
      {
        $set: {
          language: body.language,
          sus: body.sus,
          susScore,
          acceptability: body.acceptability,
          featuresUsed: [...new Set(body.featuresUsed)],
          commentCiphertext: body.comment ? encrypt(body.comment) : null
        }
      },
      { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true }
    );
    res.status(201).json({ submitted: true, susScore: saved.susScore });
  })
);

/** Aggregate results for the evaluation chapter. No free-text comments or owner IDs are returned. */
feedbackRouter.get(
  '/summary',
  requireRole('counsellor', 'admin'),
  asyncHandler(async (_req, res) => {
    const responses = await Feedback.find({ version: FEEDBACK_VERSION }).select('language susScore acceptability featuresUsed').lean();
    const mean = (values: number[]) =>
      values.length ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2)) : null;
    const describe = (items: typeof responses) => {
      const scores = items.map((item) => item.susScore).sort((a, b) => a - b);
      const keys = ['useful', 'languageComfort', 'feltSafe', 'trustPrivacy', 'wouldRecommend'] as const;
      return {
        n: items.length,
        susMean: mean(scores),
        susMedian: scores.length ? scores[Math.floor((scores.length - 1) / 2)] : null,
        // 68 is the commonly cited average SUS score.
        susAboveAverage: scores.length ? Number((scores.filter((score) => score >= 68).length / scores.length).toFixed(4)) : null,
        acceptability: Object.fromEntries(keys.map((key) => [key, mean(items.map((item) => item.acceptability?.[key] ?? 0))]))
      };
    };
    const featureCounts: Record<string, number> = {};
    for (const response of responses) {
      for (const feature of response.featuresUsed || []) featureCounts[feature] = (featureCounts[feature] || 0) + 1;
    }
    res.json({
      version: FEEDBACK_VERSION,
      overall: describe(responses),
      byLanguage: {
        en: describe(responses.filter((item) => item.language === 'en')),
        rw: describe(responses.filter((item) => item.language === 'rw'))
      },
      featureCounts
    });
  })
);
