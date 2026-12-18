import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { Counselor } from '../models/Counselor.js';
import { CounselingRequest } from '../models/CounselingRequest.js';
import { SafetyEvent } from '../models/SafetyEvent.js';
import { CrisisContact } from '../models/CrisisContact.js';
import { User } from '../models/User.js';
import { assessRisk, explainRisk } from '../services/riskService.js';
import { sendNewCounselingRequestEmail } from '../services/mailService.js';
import { decrypt, encrypt } from '../utils/crypto.js';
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

function decryptEmailSafe(value: unknown): string | null {
  try {
    const email = decrypt(value as any);
    return email && email.includes('@') ? email : null;
  } catch {
    return null;
  }
}

function dashboardUrl(language: 'en' | 'rw'): string {
  const base = env.CLIENT_URL.split(',')[0].trim().replace(/\/$/, '');
  return `${base}${language === 'rw' ? '/rw' : ''}/dashboard`;
}

function serializeRequest(request: any) {
  const thread: Array<{ id: string; author: 'user' | 'counsellor'; text: string; createdAt: Date }> = [];
  if (request.responseCiphertext) {
    thread.push({
      id: 'legacy-response',
      author: 'counsellor',
      text: decrypt(request.responseCiphertext),
      createdAt: request.resolvedAt || request.updatedAt
    });
  }
  for (const item of request.thread || []) {
    thread.push({ id: String(item._id), author: item.author, text: decrypt(item.ciphertext), createdAt: item.createdAt });
  }
  const lastCounsellorMessage = [...thread].reverse().find((item) => item.author === 'counsellor');
  return {
    id: String(request._id),
    language: request.language,
    urgency: request.urgency,
    message: decrypt(request.ciphertext),
    status: request.status,
    risk: { level: request.risk?.level || 'low', score: request.risk?.score || 0 },
    response: lastCounsellorMessage?.text ?? null,
    thread,
    awaitingReplyFrom: request.awaitingReplyFrom ?? null,
    counselorId: request.counselorId ? String(request.counselorId) : null,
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
        responseTimeHours: counselor.responseTimeHours
      }))
    );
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
      risk: { level: assessment.level, score: assessment.score }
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

    const counselorUser = await User.findById(counselor.userId)
      .select('+emailCiphertext')
      .lean();
    const to = counselorUser?.emailCiphertext ? decryptEmailSafe(counselorUser.emailCiphertext) : null;
    if (to) {
      await sendNewCounselingRequestEmail({
        to,
        counselorName: counselor.displayName,
        urgency: request.urgency,
        language: req.body.language,
        dashboardUrl: dashboardUrl(req.body.language)
      });
    }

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
    res.json(requests.map(serializeRequest));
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

    const counselor = await Counselor.findById(request.counselorId).lean();
    const counselorUser = counselor ? await User.findById(counselor.userId).select('+emailCiphertext').lean() : null;
    const to = counselorUser?.emailCiphertext ? decryptEmailSafe(counselorUser.emailCiphertext) : null;
    if (to) {
      await sendNewCounselingRequestEmail({
        to,
        counselorName: counselor?.displayName ?? 'Counsellor',
        urgency: request.urgency,
        language: request.language,
        dashboardUrl: dashboardUrl(request.language)
      });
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
    res.json(requests.map(serializeRequest));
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
    res.json(serializeRequest(request));
  })
);
