import { Router } from 'express';
import { z } from 'zod';
import { ChatSession } from '../models/ChatSession.js';
import { Message } from '../models/Message.js';
import { JournalEntry } from '../models/JournalEntry.js';
import { MoodEntry } from '../models/MoodEntry.js';
import { Post } from '../models/Post.js';
import { CounselingRequest } from '../models/CounselingRequest.js';
import { Consent } from '../models/Consent.js';
import { ResearchEvent } from '../models/ResearchEvent.js';
import { User } from '../models/User.js';
import { Feedback } from '../models/Feedback.js';
import { asyncHandler } from '../middleware/errors.js';
import { validateBody } from '../middleware/validation.js';
import { clearSession } from '../middleware/auth.js';
import { decrypt } from '../utils/crypto.js';
import { deleteOwnerData } from '../services/accountService.js';
import { readFactors } from './mood.js';

export const privacyRouter = Router();

const consentSchema = z.object({
  version: z.string().min(1).max(32),
  analyticsOptIn: z.boolean().default(false),
  emergencyUnderstanding: z.boolean().default(true)
});

privacyRouter.get(
  '/consent',
  asyncHandler(async (req, res) => {
    const consent = await Consent.findOne({ ownerId: req.ownerId }).sort({ acceptedAt: -1 }).lean();
    res.json({ consent: consent || null });
  })
);

privacyRouter.post(
  '/consent',
  validateBody(consentSchema),
  asyncHandler(async (req, res) => {
    const consent = await Consent.findOneAndUpdate(
      { ownerId: req.ownerId, version: req.body.version },
      {
        $set: {
          acceptedAt: new Date(),
          analyticsOptIn: req.body.analyticsOptIn,
          emergencyUnderstanding: req.body.emergencyUnderstanding
        }
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    res.status(201).json({ consent });
  })
);

privacyRouter.get(
  '/export',
  asyncHandler(async (req, res) => {
    const [sessions, messages, journal, mood, posts, counseling, consent, research, user, feedback] = await Promise.all([
      ChatSession.find({ ownerId: req.ownerId }).lean(),
      Message.find({ ownerId: req.ownerId }).lean(),
      JournalEntry.find({ ownerId: req.ownerId }).lean(),
      MoodEntry.find({ ownerId: req.ownerId }).lean(),
      Post.find({ ownerId: req.ownerId }).lean(),
      CounselingRequest.find({ ownerId: req.ownerId }).lean(),
      Consent.find({ ownerId: req.ownerId }).lean(),
      ResearchEvent.find({ ownerId: req.ownerId }).lean(),
      User.findOne({ publicId: req.ownerId, deletedAt: null }).lean(),
      Feedback.find({ ownerId: req.ownerId }).lean()
    ]);

    res.setHeader('Content-Disposition', 'attachment; filename="urumuri-data-export.json"');
    res.json({
      exportedAt: new Date().toISOString(),
      account: user
        ? { publicId: user.publicId, role: user.role, language: user.language, emailStored: false }
        : { anonymous: true, emailStored: false },
      sessions: sessions.map((session) => ({
        ...session,
        titleCiphertext: undefined,
        title: session.titleCiphertext ? decrypt(session.titleCiphertext as never) : session.title
      })),
      messages: messages.map((message) => ({ ...message, ciphertext: undefined, text: decrypt(message.ciphertext as never) })),
      journal: journal.map((entry) => ({ ...entry, ciphertext: undefined, content: decrypt(entry.ciphertext as never) })),
      mood: mood.map((entry) => ({
        ...entry,
        noteCiphertext: undefined,
        factorsCiphertext: undefined,
        note: entry.noteCiphertext ? decrypt(entry.noteCiphertext as never) : '',
        factors: readFactors(entry.factorsCiphertext)
      })),
      posts: posts.map((post) => ({
        ...post,
        ciphertext: undefined,
        // Other people's IDs must never leave the server.
        reactedBy: undefined,
        reportedBy: undefined,
        content: decrypt(post.ciphertext as never)
      })),
      counseling: counseling.map((request) => ({
        ...request,
        ciphertext: undefined,
        message: decrypt(request.ciphertext as never),
        responseCiphertext: undefined,
        response: request.responseCiphertext ? decrypt(request.responseCiphertext as never) : null,
        thread: (request.thread || []).map((item) => ({
          author: item.author,
          text: decrypt(item.ciphertext as never),
          createdAt: item.createdAt
        }))
      })),
      consent,
      research,
      feedback: feedback.map((item) => ({
        ...item,
        commentCiphertext: undefined,
        comment: item.commentCiphertext ? decrypt(item.commentCiphertext as never) : null
      }))
    });
  })
);

privacyRouter.delete(
  '/me',
  asyncHandler(async (req, res) => {
    const ownerId = req.ownerId;
    await deleteOwnerData(ownerId);
    if (req.userId) {
      await User.updateOne({ publicId: ownerId }, { $set: { deletedAt: new Date() }, $unset: { emailHash: 1, keyHash: 1, pinHash: 1 } });
    }
    clearSession(res);
    res.json({
      ok: true,
      message: 'Your data has been deleted. A new anonymous session will start when you continue.'
    });
  })
);
