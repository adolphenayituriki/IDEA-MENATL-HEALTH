import { Router } from 'express';
import { z } from 'zod';
import { Consent } from '../models/Consent.js';
import { ResearchEvent } from '../models/ResearchEvent.js';
import { asyncHandler } from '../middleware/errors.js';
import { validateBody, languageSchema } from '../middleware/validation.js';
import { requireRole } from '../middleware/auth.js';

export const researchRouter = Router();

const eventSchema = z.object({
  event: z.enum([
    'page_view',
    'chat_started',
    'chat_message',
    'journal_created',
    'mood_logged',
    'community_viewed',
    'community_post',
    'counsellor_requested',
    'crisis_button',
    'consent_given',
    'career_guidance',
    'feedback_submitted'
  ]),
  feature: z.string().max(64).optional(),
  language: languageSchema.default('en'),
  riskLevel: z.enum(['low', 'moderate', 'high', 'crisis']).optional(),
  meta: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional()
});

researchRouter.post(
  '/events',
  validateBody(eventSchema),
  asyncHandler(async (req, res) => {
    const consent = await Consent.findOne({ ownerId: req.ownerId, analyticsOptIn: true }).lean();
    if (!consent) {
      res.status(202).json({ recorded: false, reason: 'analytics_not_enabled' });
      return;
    }
    await ResearchEvent.create({
      ownerId: req.ownerId,
      event: req.body.event,
      feature: req.body.feature,
      language: req.body.language,
      riskLevel: req.body.riskLevel,
      meta: req.body.meta || {}
    });
    res.status(201).json({ recorded: true });
  })
);

researchRouter.get(
  '/summary',
  requireRole('counsellor', 'admin'),
  asyncHandler(async (_req, res) => {
    const [byEvent, byLanguage, byRisk, total] = await Promise.all([
      ResearchEvent.aggregate([{ $group: { _id: '$event', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
      ResearchEvent.aggregate([{ $group: { _id: '$language', count: { $sum: 1 } } }]),
      ResearchEvent.aggregate([
        { $match: { riskLevel: { $in: ['high', 'crisis'] } } },
        { $group: { _id: '$riskLevel', count: { $sum: 1 } } }
      ]),
      ResearchEvent.countDocuments()
    ]);
    res.json({ total, byEvent, byLanguage, byRisk });
  })
);
