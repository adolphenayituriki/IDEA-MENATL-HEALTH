import { Router } from 'express';
import { z } from 'zod';
import { CrisisContact } from '../models/CrisisContact.js';
import { SafetyEvent } from '../models/SafetyEvent.js';
import { assessRisk } from '../services/riskService.js';
import { careerInterests, careerOptions, educationLevels, generateCareerGuidance } from '../services/careerService.js';
import { asyncHandler } from '../middleware/errors.js';
import { validateBody, languageSchema } from '../middleware/validation.js';

export const careerRouter = Router();

const guidanceSchema = z.object({
  interests: z.array(z.enum(careerInterests)).min(1).max(3),
  educationLevel: z.enum(educationLevels),
  concern: z.string().trim().max(1000).optional(),
  language: languageSchema.default('en')
});

careerRouter.get('/options', (req, res) => {
  res.json(careerOptions(req.query.language === 'rw' ? 'rw' : 'en'));
});

/**
 * Stateless: answers are not stored. Free text is still screened, because
 * career pressure can come with serious distress, and safety comes first.
 */
careerRouter.post(
  '/guidance',
  validateBody(guidanceSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof guidanceSchema>;
    const assessment = body.concern ? assessRisk(body.concern) : null;
    const highRisk = assessment?.level === 'high' || assessment?.level === 'crisis';

    if (assessment && highRisk) {
      await SafetyEvent.create({
        ownerId: req.ownerId,
        type: 'risk_detected',
        level: assessment.level,
        source: 'career',
        details: {
          score: assessment.score,
          signals: assessment.signals,
          modelVersion: assessment.modelVersion,
          language: body.language
        }
      });
    }

    const guidance = await generateCareerGuidance({ ...body, assessment });
    const crisisContacts = highRisk ? await CrisisContact.find({ active: true }).sort({ priority: 1 }).lean() : [];

    res.json({
      guidance,
      risk: assessment
        ? { level: assessment.level, crisisDetected: assessment.crisisDetected, recommendedActions: assessment.recommendedActions }
        : { level: 'low', crisisDetected: false, recommendedActions: ['continue_support'] },
      crisisContacts
    });
  })
);
