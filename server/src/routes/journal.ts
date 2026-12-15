import { Router } from 'express';
import { z } from 'zod';
import { JournalEntry } from '../models/JournalEntry.js';
import { SafetyEvent } from '../models/SafetyEvent.js';
import { assessRisk } from '../services/riskService.js';
import { journalPrompts } from '../data/seedData.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { validateBody, languageSchema } from '../middleware/validation.js';
import { decrypt, encrypt } from '../utils/crypto.js';

export const journalRouter = Router();

const entrySchema = z.object({
  promptId: z.string().min(1).max(64),
  content: z.string().trim().min(1).max(8000),
  mood: z.number().int().min(1).max(5).optional(),
  tags: z.array(z.string().trim().max(32)).max(8).optional(),
  language: languageSchema.default('en')
});

function serializeEntry(entry: any) {
  return {
    id: String(entry._id),
    promptId: entry.promptId,
    prompt: entry.prompt,
    content: decrypt(entry.ciphertext),
    mood: entry.mood ?? null,
    tags: entry.tags || [],
    risk: entry.risk || { level: 'low', score: 0 },
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt
  };
}

journalRouter.get('/prompts', (req, res) => {
  const language = req.query.language === 'rw' ? 'rw' : 'en';
  res.json(journalPrompts.map((prompt) => ({ id: prompt.id, prompt: prompt.prompt[language] })));
});

journalRouter.get(
  '/entries',
  asyncHandler(async (req, res) => {
    const entries = await JournalEntry.find({ ownerId: req.ownerId })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json(entries.map(serializeEntry));
  })
);

journalRouter.post(
  '/entries',
  validateBody(entrySchema),
  asyncHandler(async (req, res) => {
    const prompt = journalPrompts.find((item) => item.id === req.body.promptId);
    if (!prompt) throw new ApiError(400, 'Unknown journal prompt', 'invalid_prompt');

    const language = req.body.language as 'en' | 'rw';
    const assessment = assessRisk(req.body.content);
    const entry = await JournalEntry.create({
      ownerId: req.ownerId,
      promptId: prompt.id,
      prompt: prompt.prompt[language],
      ciphertext: encrypt(req.body.content),
      mood: req.body.mood,
      tags: req.body.tags || [],
      risk: { level: assessment.level, score: assessment.score }
    });

    if (assessment.level === 'high' || assessment.level === 'crisis') {
      await SafetyEvent.create({
        ownerId: req.ownerId,
        type: 'risk_detected',
        level: assessment.level,
        source: 'journal',
        details: {
          journalId: String(entry._id),
          score: assessment.score,
          signals: assessment.signals,
          modelVersion: assessment.modelVersion,
          language
        }
      });
    }

    res.status(201).json({
      entry: serializeEntry(entry),
      risk: {
        level: assessment.level,
        crisisDetected: assessment.crisisDetected,
        recommendedActions: assessment.recommendedActions
      }
    });
  })
);

journalRouter.delete(
  '/entries/:id',
  asyncHandler(async (req, res) => {
    const entry = await JournalEntry.findOneAndDelete({ _id: req.params.id, ownerId: req.ownerId });
    if (!entry) throw new ApiError(404, 'Journal entry not found', 'not_found');
    res.json({ ok: true });
  })
);
