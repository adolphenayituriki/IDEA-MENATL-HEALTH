import { Router } from 'express';
import { z } from 'zod';
import { Counselor } from '../models/Counselor.js';
import { CounselingRequest } from '../models/CounselingRequest.js';
import { SafetyEvent } from '../models/SafetyEvent.js';
import { CrisisContact } from '../models/CrisisContact.js';
import { User } from '../models/User.js';
import { assessRisk, explainRisk } from '../services/riskService.js';
import { counsellorsForTopics, detectTopics, rankCounsellors, searchTopics, topicsFromText } from '../services/counsellorMatch.js';
import { photoUrl } from '../services/profilePhoto.js';
import { donateSample, labelConversation } from '../services/learningService.js';
import { unseenGroupReplies } from './communities.js';
import { decryptEmail, sendInBackground, sendNewCounselingRequestEmail } from '../services/mailService.js';
import { decryptForList, encrypt } from '../utils/crypto.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { validateBody, languageSchema } from '../middleware/validation.js';
import { requireRole } from '../middleware/auth.js';

export const counselingRouter = Router();

const requestSchema = z.object({
  counselorId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  message: z.string().trim().min(5).max(5000),
  language: languageSchema.default('en'),
  urgency: z.enum(['low', 'medium', 'high']).default('medium')
  // Replies only arrive in the app. No email or phone is asked for or kept: an 'email' or
  // 'contactPreference' sent by an older version of the app is dropped by the schema.
});

const responseSchema = z
  .object({
    status: z.enum(['accepted', 'declined', 'completed']).optional(),
    response: z.string().trim().min(1).max(5000).optional()
  })
  .refine((body) => body.status || body.response, { message: 'Provide a status, a response, or both.' });

const followUpSchema = z.object({
  text: z.string().trim().min(1).max(5000)
});

const urgencyRank: Record<string, number> = { high: 0, medium: 1, low: 2 };
type RequestStatus = 'pending' | 'accepted' | 'declined' | 'completed';
const OPEN_STATUSES: RequestStatus[] = ['pending', 'accepted'];

/**
 * Emails the counsellor that something is waiting, after the response is sent, so a slow email
 * provider never delays the person asking for help. The email carries no message content.
 */
function notifyCounsellor(counselorId: unknown, urgency: 'low' | 'medium' | 'high', kind: 'request' | 'message'): void {
  sendInBackground(async () => {
    const counselor = await Counselor.findById(counselorId).lean();
    if (!counselor) return;
    const account = await User.findOne({ _id: counselor.userId, deletedAt: null, disabledAt: null })
      .select('+emailCiphertext language')
      .lean();
    const to = decryptEmail(account?.emailCiphertext);
    if (!to) return;
    await sendNewCounselingRequestEmail({
      to,
      counselorName: counselor.displayName,
      urgency,
      language: account?.language === 'rw' ? 'rw' : 'en',
      kind
    });
  });
}

function serializeRequest(request: any, options: { staff?: boolean } = {}) {
  const thread: Array<{ id: string; author: 'user' | 'counsellor'; text: string; createdAt: Date }> = [];
  if (request.responseCiphertext) {
    thread.push({
      id: 'legacy-response',
      author: 'counsellor',
      text: decryptForList(request.responseCiphertext, 'counselling reply'),
      createdAt: request.resolvedAt || request.updatedAt
    });
  }
  for (const item of request.thread || []) {
    thread.push({ id: String(item._id), author: item.author, text: decryptForList(item.ciphertext, 'counselling thread'), createdAt: item.createdAt });
  }
  const lastCounsellorMessage = [...thread].reverse().find((item) => item.author === 'counsellor');
  return {
    id: String(request._id),
    language: request.language,
    urgency: request.urgency,
    message: decryptForList(request.ciphertext, 'counselling request'),
    status: request.status,
    risk: { level: request.risk?.level || 'low', score: request.risk?.score || 0 },
    response: lastCounsellorMessage?.text ?? null,
    thread,
    awaitingReplyFrom: request.awaitingReplyFrom ?? null,
    counselorId: request.counselorId ? String(request.counselorId) : null,
    // Only the counselling desk sees the counsellor's view of the risk level.
    riskReview: options.staff && request.riskReview?.reviewedAt
      ? { aiLevel: request.riskReview.aiLevel, level: request.riskReview.level, reviewedAt: request.riskReview.reviewedAt }
      : null,
    createdAt: request.createdAt,
    lastActivityAt: request.lastActivityAt || request.updatedAt,
    resolvedAt: request.resolvedAt
  };
}

/** Counsellors only see requests assigned to them; admins see all. */
async function counsellorScope(req: { userRole?: string; userId?: string }): Promise<Record<string, unknown>> {
  if (req.userRole !== 'counsellor') return {};
  const user = req.userId ? await User.findOne({ publicId: req.userId }).lean() : null;
  const counselor = user ? await Counselor.findOne({ userId: user._id }).lean() : null;
  if (!counselor) throw new ApiError(403, 'No counsellor profile is linked to this account.', 'no_profile');
  return { counselorId: counselor._id };
}

counselingRouter.get(
  '/counselors',
  asyncHandler(async (req, res) => {
    const language = req.query.language === 'rw' ? 'rw' : 'en';
    const counselors = await Counselor.find({ verified: true, acceptingRequests: true })
      .sort({ createdAt: 1 })
      .lean();
    res.json(
      counselors.map((counselor) => ({
        id: String(counselor._id),
        displayName: counselor.displayName,
        title: counselor.title,
        bio: counselor.bio?.[language] || counselor.bio?.en || '',
        languages: counselor.languages,
        specialties: counselor.specialties,
        responseTimeHours: counselor.responseTimeHours,
        photoUrl: photoUrl(counselor._id, counselor.photoUpdatedAt)
      }))
    );
  })
);

/** The admin, or the counsellor whose profile it is. */
async function maySeeUnapproved(req: { userId?: string; userRole?: string }, ownerId: unknown): Promise<boolean> {
  if (req.userRole === 'admin') return true;
  if (req.userRole !== 'counsellor' || !req.userId) return false;
  const user = await User.findOne({ publicId: req.userId, deletedAt: null }).select('_id').lean();
  return Boolean(user && String(user._id) === String(ownerId));
}

/**
 * An approved counsellor's profile photo. The address carries a version (?v=), so the picture
 * can be cached for a long time and a new photo still shows at once.
 */
counselingRouter.get(
  '/counselors/:id/photo',
  asyncHandler(async (req, res) => {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) throw new ApiError(404, 'Photo not found', 'not_found');
    const counselor = await Counselor.findOne({ _id: req.params.id })
      .select('+photo.data +photo.contentType')
      .lean();
    const data = counselor?.photo?.data;
    const contentType = counselor?.photo?.contentType;
    if (!counselor || !data || !contentType) throw new ApiError(404, 'Photo not found', 'not_found');
    // Everyone sees approved counsellors. Before approval only the counsellor (on their own
    // profile) and the admin (who approves them) may, so they can check the picture first.
    if (!counselor.verified && !(await maySeeUnapproved(req, counselor.userId))) {
      throw new ApiError(404, 'Photo not found', 'not_found');
    }
    res.set({
      'Content-Type': contentType,
      // A photo not yet public is kept out of shared caches.
      'Cache-Control': counselor.verified ? 'public, max-age=604800, immutable' : 'private, max-age=604800, immutable',
      ...(counselor.verified ? {} : { Vary: 'Cookie' }),
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'"
    });
    res.send(Buffer.from(data.buffer ?? data));
  })
);

const searchSchema = z.object({
  text: z.string().trim().min(2).max(120),
  language: languageSchema.default('en')
});

/**
 * Smart search for the counsellor list: reads what the person typed (Kinyarwanda, English, a mix,
 * or with typing mistakes), finds the topics and returns the counsellors who cover them.
 * Nothing is stored or logged. Danger words still bring up crisis contacts.
 */
counselingRouter.post(
  '/search',
  validateBody(searchSchema),
  asyncHandler(async (req, res) => {
    const { text, language } = req.body as z.infer<typeof searchSchema>;
    const assessment = assessRisk(text);
    const urgent = assessment.level === 'high' || assessment.level === 'crisis';
    const [counselors, { topics, method }, crisisContacts] = await Promise.all([
      Counselor.find({ verified: true, acceptingRequests: true }).lean(),
      searchTopics(text),
      urgent ? CrisisContact.find({ active: true }).sort({ priority: 1 }).lean() : Promise.resolve([])
    ]);
    const matches = counsellorsForTopics(
      topics,
      language,
      counselors.map((counselor) => ({
        id: String(counselor._id),
        languages: counselor.languages ?? [],
        specialties: counselor.specialties ?? [],
        title: counselor.title ?? '',
        openRequests: 0
      }))
    );
    res.json({ topics, method, counselorIds: matches.map((match) => match.counselorId), urgent, crisisContacts });
  })
);

const suggestSchema = z.object({
  text: z.string().trim().min(3).max(1000),
  language: languageSchema.default('en')
});

/**
 * "Who should I talk to?": suggests up to three counsellors for what the person describes.
 * Nothing is stored: the text is only read to find topics and to check for danger.
 */
counselingRouter.post(
  '/suggest',
  validateBody(suggestSchema),
  asyncHandler(async (req, res) => {
    const { text, language } = req.body as z.infer<typeof suggestSchema>;
    const assessment = assessRisk(text);
    const urgent = assessment.level === 'high' || assessment.level === 'crisis';

    const counselors = await Counselor.find({ verified: true, acceptingRequests: true }).lean();
    const [{ topics, method }, openCounts, crisisContacts] = await Promise.all([
      detectTopics(text),
      CounselingRequest.aggregate<{ _id: unknown; count: number }>([
        { $match: { counselorId: { $in: counselors.map((counselor) => counselor._id) }, status: { $in: OPEN_STATUSES } } },
        { $group: { _id: '$counselorId', count: { $sum: 1 } } }
      ]),
      urgent ? CrisisContact.find({ active: true }).sort({ priority: 1 }).lean() : Promise.resolve([])
    ]);
    const openByCounselor = new Map(openCounts.map((item) => [String(item._id), item.count]));

    const suggestions = rankCounsellors(
      topics,
      language,
      counselors.map((counselor) => ({
        id: String(counselor._id),
        languages: counselor.languages ?? [],
        specialties: counselor.specialties ?? [],
        title: counselor.title ?? '',
        openRequests: openByCounselor.get(String(counselor._id)) ?? 0
      }))
    );

    res.json({
      topics,
      method,
      suggestions,
      risk: { level: assessment.level, crisisDetected: assessment.crisisDetected, explanation: explainRisk(assessment) },
      crisisContacts
    });
  })
);

counselingRouter.post(
  '/requests',
  validateBody(requestSchema),
  asyncHandler(async (req, res) => {
    let counselor: any = null;

    if (req.body.counselorId) {
      counselor = await Counselor.findOne({
        _id: req.body.counselorId,
        verified: true,
        acceptingRequests: true
      });
    } else {
      let candidates = await Counselor.find({
        verified: true,
        acceptingRequests: true,
        languages: req.body.language
      })
        .sort({ createdAt: 1 })
        .lean();

      if (candidates.length === 0) {
        candidates = await Counselor.find({ verified: true, acceptingRequests: true })
          .sort({ createdAt: 1 })
          .lean();
      }

      if (candidates.length > 0) {
        const openRequests = await CounselingRequest.aggregate([
          {
            $match: {
              counselorId: { $in: candidates.map((candidate) => candidate._id) },
              status: { $in: ['pending', 'accepted'] }
            }
          },
          { $group: { _id: '$counselorId', count: { $sum: 1 } } }
        ]);
        const counts = new Map(openRequests.map((item) => [String(item._id), item.count]));
        counselor = candidates.sort(
          (first, second) =>
            (counts.get(String(first._id)) || 0) - (counts.get(String(second._id)) || 0)
        )[0];
      }
    }

    if (!counselor) {
      throw new ApiError(
        503,
        'No counsellor is available right now. Please try again shortly or use the crisis contacts.',
        'no_counsellor'
      );
    }

    const assessment = assessRisk(req.body.message);
    const request = await CounselingRequest.create({
      ownerId: req.ownerId,
      counselorId: counselor._id,
      language: req.body.language,
      urgency: assessment.level === 'crisis' || assessment.level === 'high' ? 'high' : req.body.urgency,
      ciphertext: encrypt(req.body.message),
      contactPreference: 'in_app',
      risk: { level: assessment.level, score: assessment.score },
      topics: topicsFromText(req.body.message)
    });

    await donateSample({
      ownerId: req.ownerId,
      text: req.body.message,
      language: req.body.language,
      source: 'counselling',
      conversationId: String(request._id),
      risk: assessment
    });

    if (assessment.level !== 'low') {
      await SafetyEvent.create({
        ownerId: req.ownerId,
        type: 'handoff_requested',
        level: assessment.level,
        source: 'counseling_request',
        details: {
          requestId: String(request._id),
          counselorId: String(counselor._id),
          score: assessment.score,
          signals: assessment.signals,
          modelVersion: assessment.modelVersion,
          language: req.body.language
        }
      });
    }

    notifyCounsellor(counselor._id, request.urgency, 'request');

    const crisisContacts = assessment.level === 'high' || assessment.level === 'crisis'
      ? await CrisisContact.find({ active: true }).sort({ priority: 1 }).lean()
      : [];

    res.status(201).json({
      request: serializeRequest(request),
      counselor: {
        id: String(counselor._id),
        displayName: counselor.displayName,
        responseTimeHours: counselor.responseTimeHours
      },
      risk: {
        level: assessment.level,
        crisisDetected: assessment.crisisDetected,
        recommendedActions: assessment.recommendedActions,
        explanation: explainRisk(assessment),
        urgencyRaised: request.urgency === 'high' && req.body.urgency !== 'high'
      },
      crisisContacts
    });
  })
);

counselingRouter.get(
  '/requests',
  asyncHandler(async (req, res) => {
    const requests = await CounselingRequest.find({ ownerId: req.ownerId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json(requests.map((request) => serializeRequest(request)));
  })
);

counselingRouter.post(
  '/requests/:id/messages',
  validateBody(followUpSchema),
  asyncHandler(async (req, res) => {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) throw new ApiError(404, 'Request not found', 'not_found');
    const request = await CounselingRequest.findOne({ _id: req.params.id, ownerId: req.ownerId });
    if (!request) throw new ApiError(404, 'Request not found', 'not_found');
    if (!OPEN_STATUSES.includes(request.status)) {
      throw new ApiError(409, 'This conversation is closed. You can start a new request at any time.', 'request_closed');
    }

    const assessment = assessRisk(req.body.text);
    const highRisk = assessment.level === 'high' || assessment.level === 'crisis';
    const urgencyBefore = request.urgency;
    const counsellorAlreadyDue = request.awaitingReplyFrom === 'counsellor';
    request.thread.push({ author: 'user', ciphertext: encrypt(req.body.text), riskLevel: assessment.level, createdAt: new Date() });
    request.awaitingReplyFrom = 'counsellor';
    request.lastActivityAt = new Date();
    if (highRisk) {
      request.urgency = 'high';
      const levels = ['low', 'moderate', 'high', 'crisis'];
      if (levels.indexOf(assessment.level) > levels.indexOf(request.risk?.level || 'low')) {
        request.set('risk', { level: assessment.level, score: assessment.score });
      }
    }
    await request.save();

    await donateSample({
      ownerId: req.ownerId,
      text: req.body.text,
      language: request.language,
      source: 'counselling',
      conversationId: String(request._id),
      risk: assessment
    });

    if (assessment.level !== 'low') {
      await SafetyEvent.create({
        ownerId: req.ownerId,
        type: 'handoff_requested',
        level: assessment.level,
        source: 'counseling_follow_up',
        details: {
          requestId: String(request._id),
          score: assessment.score,
          signals: assessment.signals,
          modelVersion: assessment.modelVersion,
          language: request.language
        }
      });
    }

    // One email per turn, not per message: only when the counsellor was not already due to reply,
    // or when this message made the conversation urgent.
    if (!counsellorAlreadyDue || (highRisk && urgencyBefore !== 'high')) {
      notifyCounsellor(request.counselorId, request.urgency, 'message');
    }

    const crisisContacts = highRisk ? await CrisisContact.find({ active: true }).sort({ priority: 1 }).lean() : [];
    res.status(201).json({
      request: serializeRequest(request),
      risk: {
        level: assessment.level,
        crisisDetected: assessment.crisisDetected,
        recommendedActions: assessment.recommendedActions,
        explanation: explainRisk(assessment),
        urgencyRaised: highRisk && urgencyBefore !== 'high'
      },
      crisisContacts
    });
  })
);

/**
 * The person deletes one of their conversations: it is gone for them and for the counsellor.
 * Safety events stay (they hold no message text), as when a companion chat is deleted.
 */
counselingRouter.delete(
  '/requests/:id',
  asyncHandler(async (req, res) => {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) throw new ApiError(404, 'Request not found', 'not_found');
    const result = await CounselingRequest.deleteOne({ _id: req.params.id, ownerId: req.ownerId });
    if (result.deletedCount === 0) throw new ApiError(404, 'Request not found', 'not_found');
    res.json({ ok: true });
  })
);

/**
 * How many conversations are waiting for this person, for the badge in the header. Only a number:
 * no message text, no names. Counsellors (and admins, who see the whole desk): open conversations
 * that need their reply, the same rule as the desk's "Needs reply". Everyone else: their own open
 * conversations where the counsellor wrote last. groups: replies to this person's own group posts
 * they have not opened yet (a number and the group, nothing else).
 */
counselingRouter.get(
  '/unread',
  asyncHandler(async (req, res) => {
    if (req.userRole === 'counsellor' || req.userRole === 'admin') {
      let scope: Record<string, unknown>;
      try {
        scope = await counsellorScope(req);
      } catch {
        // A counsellor account without a profile yet has nothing waiting.
        res.json({ role: 'staff', count: 0, groups: await unseenGroupReplies(req.ownerId) });
        return;
      }
      const count = await CounselingRequest.countDocuments({
        ...scope,
        status: { $in: OPEN_STATUSES },
        awaitingReplyFrom: { $ne: 'user' }
      });
      res.json({ role: 'staff', count, groups: await unseenGroupReplies(req.ownerId) });
      return;
    }
    const count = req.ownerId
      ? await CounselingRequest.countDocuments({ ownerId: req.ownerId, status: { $in: OPEN_STATUSES }, awaitingReplyFrom: 'user' })
      : 0;
    res.json({ role: 'user', count, groups: await unseenGroupReplies(req.ownerId) });
  })
);

counselingRouter.get(
  '/inbox',
  requireRole('counsellor', 'admin'),
  asyncHandler(async (req, res) => {
    const scope = await counsellorScope(req);
    const statusFilter = req.query.status === 'all' ? {} : { status: { $in: OPEN_STATUSES } };
    const requests = await CounselingRequest.find({ ...scope, ...statusFilter })
      .sort({ lastActivityAt: 1 })
      .limit(100)
      .lean();
    // Most urgent first, then conversations waiting on the counsellor, then the longest-waiting.
    requests.sort(
      (first, second) =>
        (urgencyRank[first.urgency] ?? 3) - (urgencyRank[second.urgency] ?? 3) ||
        Number(second.awaitingReplyFrom === 'counsellor') - Number(first.awaitingReplyFrom === 'counsellor')
    );
    res.json(requests.map((request) => serializeRequest(request, { staff: true })));
  })
);

counselingRouter.patch(
  '/requests/:id/respond',
  requireRole('counsellor', 'admin'),
  validateBody(responseSchema),
  asyncHandler(async (req, res) => {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) throw new ApiError(404, 'Request not found', 'not_found');
    const request = await CounselingRequest.findOne({ _id: req.params.id, ...(await counsellorScope(req)) });
    if (!request) throw new ApiError(404, 'Request not found', 'not_found');

    const now = new Date();
    if (req.body.response) {
      request.thread.push({ author: 'counsellor', ciphertext: encrypt(req.body.response), riskLevel: 'low', createdAt: now });
      request.awaitingReplyFrom = 'user';
      if (request.status === 'pending' && !req.body.status) request.status = 'accepted';
    }
    if (req.body.status) request.status = req.body.status;
    if (request.status === 'declined' || request.status === 'completed') {
      request.resolvedAt = now;
      request.awaitingReplyFrom = null;
    } else {
      request.resolvedAt = null;
    }
    request.lastActivityAt = now;
    await request.save();
    res.json(serializeRequest(request, { staff: true }));
  })
);

const riskReviewSchema = z.object({ level: z.enum(['low', 'moderate', 'high', 'crisis']) });

/**
 * The counsellor says whether the AI's risk level for this conversation was right. Their answer
 * is kept on the conversation (for the agreement report) and, if the person opted in to
 * "Help Nzigira learn", becomes the label of the matching de-identified sample.
 */
counselingRouter.patch(
  '/requests/:id/risk-review',
  requireRole('counsellor', 'admin'),
  validateBody(riskReviewSchema),
  asyncHandler(async (req, res) => {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) throw new ApiError(404, 'Request not found', 'not_found');
    const request = await CounselingRequest.findOne({ _id: req.params.id, ...(await counsellorScope(req)) });
    if (!request) throw new ApiError(404, 'Request not found', 'not_found');
    const aiLevel = (request.risk?.level || 'low') as 'low' | 'moderate' | 'high' | 'crisis';
    request.set('riskReview', { aiLevel, level: req.body.level, reviewedAt: new Date() });
    await request.save();
    await labelConversation(String(request._id), aiLevel, req.body.level);
    res.json(serializeRequest(request, { staff: true }));
  })
);