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
import { Community } from '../models/Community.js';
import { Counselor } from '../models/Counselor.js';
import { Feedback } from '../models/Feedback.js';
import { asyncHandler } from '../middleware/errors.js';
import { validateBody } from '../middleware/validation.js';
import { clearSession } from '../middleware/auth.js';
import { decrypt } from '../utils/crypto.js';
import { deleteOwnerData } from '../services/accountService.js';
import { donorHash, withdrawLearning } from '../services/learningService.js';
import { LearningSample } from '../models/LearningSample.js';
import { readFactors } from './mood.js';

export const privacyRouter = Router();

const consentSchema = z.object({
  version: z.string().min(1).max(32),
  analyticsOptIn: z.boolean().default(false),
  // Left out by older versions of the app: then the current choice stays as it is.
  learningOptIn: z.boolean().optional(),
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
          emergencyUnderstanding: req.body.emergencyUnderstanding,
          ...(req.body.learningOptIn === undefined ? {} : { learningOptIn: req.body.learningOptIn })
        }
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    // Saying no later removes what was already given, not only what comes next.
    const removedSamples = consent?.learningOptIn ? 0 : await withdrawLearning(req.ownerId);
    res.status(201).json({ consent, removedSamples });
  })
);

privacyRouter.get(
  '/export',
  asyncHandler(async (req, res) => {
    const [sessions, messages, journal, mood, posts, counseling, consent, research, user, feedback, donated] = await Promise.all([
      ChatSession.find({ ownerId: req.ownerId }).lean(),
      Message.find({ ownerId: req.ownerId }).lean(),
      JournalEntry.find({ ownerId: req.ownerId }).lean(),
      MoodEntry.find({ ownerId: req.ownerId }).lean(),
      Post.find({ ownerId: req.ownerId }).lean(),
      CounselingRequest.find({ ownerId: req.ownerId }).lean(),
      Consent.find({ ownerId: req.ownerId }).lean(),
      ResearchEvent.find({ ownerId: req.ownerId }).lean(),
      User.findOne({ publicId: req.ownerId, deletedAt: null }).lean(),
      Feedback.find({ ownerId: req.ownerId }).lean(),
      LearningSample.find({ donorHash: donorHash(req.ownerId) }).lean()
    ]);

    // Names only, so the readable copy can say "Grief and loss" or "Counsellor Aline" instead of an ID.
    const [communities, counsellors] = await Promise.all([
      Community.find({ _id: { $in: [...new Set(posts.map((post) => String(post.communityId)))] } }, { name: 1 }).lean(),
      Counselor.find({ _id: { $in: [...new Set(counseling.map((request) => String(request.counselorId)))] } }, { displayName: 1 }).lean()
    ]);
    const groupNames = new Map(communities.map((group) => [String(group._id), group.name]));
    const counsellorNames = new Map(counsellors.map((counsellor) => [String(counsellor._id), counsellor.displayName]));

    res.setHeader('Content-Disposition', 'attachment; filename="nzigira-data-export.json"');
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
        groupName: groupNames.get(String(post.communityId)) ?? null,
        content: decrypt(post.ciphertext as never)
      })),
      counseling: counseling.map((request) => ({
        ...request,
        ciphertext: undefined,
        counsellorName: counsellorNames.get(String(request.counselorId)) ?? null,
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
      })),
      // What was kept for "Help Nzigira learn", exactly as stored (personal details removed).
      learningSamples: donated.map((sample) => ({
        source: sample.source,
        language: sample.language,
        text: decrypt(sample.ciphertext as never),
        aiRiskLevel: sample.modelRisk?.level,
        counsellorRiskLevel: sample.humanLabel,
        replyHelpful: sample.replyHelpful,
        createdAt: sample.createdAt,
        expiresAt: sample.expiresAt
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
