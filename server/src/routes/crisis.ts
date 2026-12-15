import { Router } from 'express';
import { z } from 'zod';
import { CrisisContact } from '../models/CrisisContact.js';
import { SafetyEvent } from '../models/SafetyEvent.js';
import { asyncHandler } from '../middleware/errors.js';
import { validateBody, languageSchema } from '../middleware/validation.js';

export const crisisRouter = Router();

const alertSchema = z.object({
  reason: z.enum(['immediate_danger', 'suicidal_thoughts', 'self_harm', 'unsafe_home', 'needs_support']),
  language: languageSchema.default('en')
});

crisisRouter.get(
  '/contacts',
  asyncHandler(async (_req, res) => {
    const contacts = await CrisisContact.find({ active: true }).sort({ priority: 1 }).lean();
    res.json(
      contacts.map((contact) => ({
        id: String(contact._id),
        name: contact.name,
        phone: contact.phone,
        description: contact.description,
        category: contact.category,
        sourceUrl: contact.sourceUrl,
        verifiedAt: contact.verifiedAt,
        priority: contact.priority
      }))
    );
  })
);

crisisRouter.post(
  '/alert',
  validateBody(alertSchema),
  asyncHandler(async (req, res) => {
    await SafetyEvent.create({
      ownerId: req.ownerId,
      type: 'crisis_shown',
      level: 'crisis',
      source: 'manual_crisis_button',
      details: { reason: req.body.reason, language: req.body.language }
    });
    const contacts = await CrisisContact.find({ active: true }).sort({ priority: 1 }).lean();
    res.status(201).json({
      ok: true,
      message:
        req.body.language === 'en'
          ? 'You do not have to face this alone. Please call one of these services now.'
          : 'Ntukwiye guhangana n’ibi wenyine. Nyamuneka hamagara imwe muri izi serivisi ubu.',
      contacts: contacts.map((contact) => ({
        id: String(contact._id),
        name: contact.name,
        phone: contact.phone,
        description: contact.description,
        category: contact.category,
        sourceUrl: contact.sourceUrl
      }))
    });
  })
);
