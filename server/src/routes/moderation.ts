import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import { z } from 'zod';
import { Post } from '../models/Post.js';
import { Community } from '../models/Community.js';
import { SafetyEvent } from '../models/SafetyEvent.js';
import { CounselingRequest } from '../models/CounselingRequest.js';
import { Message } from '../models/Message.js';
import { MoodEntry } from '../models/MoodEntry.js';
import { JournalEntry } from '../models/JournalEntry.js';
import { Feedback } from '../models/Feedback.js';
import { decryptForList } from '../utils/crypto.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { validateBody } from '../middleware/validation.js';
import { requireRole } from '../middleware/auth.js';
import { loadRiskModel } from '../services/riskService.js';

export const moderationRouter = Router();

moderationRouter.use(requireRole('counsellor', 'admin'));

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const riskLevelSchema = z.enum(['low', 'moderate', 'high', 'crisis']);
const openReview = { 'review.status': { $in: ['open', null] } } as const;

const reviewSchema = z
  .object({
    decision: z.enum(['confirm', 'correct', 'dismiss']),
    reviewerLevel: riskLevelSchema.optional(),
    action: z.enum(['none', 'contacted_user', 'referred', 'monitoring']).default('none'),
    note: z.string().trim().max(1000).optional()
  })
  .refine((body) => body.decision !== 'correct' || body.reviewerLevel, {
    message: 'reviewerLevel is required when correcting a level',
    path: ['reviewerLevel']
  });

function serializeSafetyEvent(event: any) {
  return {
    _id: String(event._id),
    type: event.type,
    level: event.level,
    source: event.source,
    createdAt: event.createdAt,
    // Only the automated signals are shown to reviewers, never private journal or chat text.
    details: {
      score: event.details?.score ?? null,
      signals: Array.isArray(event.details?.signals) ? event.details.signals : [],
      modelVersion: event.details?.modelVersion ?? null,
      language: event.details?.language ?? null,
      reason: event.details?.reason ?? null
    },
    review: event.review?.status ? event.review : { status: 'open' }
  };
}

moderationRouter.get(
  '/queue',
  asyncHandler(async (_req, res) => {
    const [posts, events] = await Promise.all([
      // Held posts, and posts the safety check hid in the last two weeks that no counsellor has looked at,
      // so a wrong decision can be undone.
      Post.find({
        $or: [
          { status: 'pending' },
          { status: 'removed', 'autoModeration.by': { $ne: null }, moderatedBy: null, createdAt: { $gte: new Date(Date.now() - 14 * 86_400_000) } }
        ]
      })
        .sort({ createdAt: 1 })
        .limit(50)
        .lean(),
      SafetyEvent.find({ level: { $in: ['high', 'crisis'] }, ...openReview })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean()
    ]);

    const communityIds = [...new Set(posts.map((post) => String(post.communityId)))];
    const communities = await Community.find({ _id: { $in: communityIds } }).lean();
    const communityMap = new Map(communities.map((community) => [String(community._id), community]));

    // Crisis first, then high; newest first within a level.
    const levelRank: Record<string, number> = { crisis: 0, high: 1 };
    events.sort((first, second) => (levelRank[first.level] ?? 2) - (levelRank[second.level] ?? 2));

    res.json({
      posts: posts.map((post) => ({
        id: String(post._id),
        alias: post.alias,
        content: decryptForList(post.ciphertext as never, 'moderation queue'),
        risk: post.risk,
        reports: post.reports,
        createdAt: post.createdAt,
        community: communityMap.get(String(post.communityId))?.name || { en: 'Community', rw: 'Itsinda' },
        communitySlug: communityMap.get(String(post.communityId))?.slug || null,
        status: post.status,
        hiddenBy: post.autoModeration?.by || null,
        hiddenReason: post.autoModeration?.reason || null
      })),
      safetyEvents: events.map(serializeSafetyEvent)
    });
  })
);

moderationRouter.patch(
  '/safety-events/:id/review',
  validateBody(reviewSchema),
  asyncHandler(async (req, res) => {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) throw new ApiError(404, 'Safety event not found', 'not_found');
    const event = await SafetyEvent.findById(req.params.id);
    if (!event) throw new ApiError(404, 'Safety event not found', 'not_found');

    const body = req.body as z.infer<typeof reviewSchema>;
    const reviewerLevel =
      body.decision === 'confirm' ? event.level : body.decision === 'dismiss' ? 'low' : body.reviewerLevel!;
    event.set('review', {
      status: body.decision === 'confirm' ? 'confirmed' : body.decision === 'correct' ? 'corrected' : 'dismissed',
      reviewerLevel,
      action: body.action,
      note: body.note || null,
      reviewedBy: req.userId || null,
      reviewedAt: new Date()
    });
    await event.save();
    res.json(serializeSafetyEvent(event.toObject()));
  })
);

moderationRouter.get(
  '/model-quality',
  asyncHandler(async (_req, res) => {
    let offline: unknown = null;
    try {
      const reportPath = path.resolve(__dirname, '../ml/evaluation-report.json');
      if (fs.existsSync(reportPath)) offline = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
    } catch {
      offline = null;
    }

    const reviewed = await SafetyEvent.find({
      type: 'risk_detected',
      'review.status': { $in: ['confirmed', 'corrected', 'dismissed'] }
    })
      .select('level source review details.language')
      .lean();

    const summarize = (items: typeof reviewed) => {
      const confirmed = items.filter((item) => item.review?.status === 'confirmed').length;
      const corrected = items.filter((item) => item.review?.status === 'corrected').length;
      const dismissed = items.filter((item) => item.review?.status === 'dismissed').length;
      // A flag is "useful" if the reviewer agreed there is at least a moderate indicator.
      const useful = items.filter((item) => item.review?.reviewerLevel && item.review.reviewerLevel !== 'low').length;
      return {
        reviewed: items.length,
        confirmed,
        corrected,
        dismissed,
        exactAgreement: items.length ? Number((confirmed / items.length).toFixed(4)) : null,
        flagPrecision: items.length ? Number((useful / items.length).toFixed(4)) : null
      };
    };

    const bySource = Object.fromEntries(
      [...new Set(reviewed.map((item) => item.source))].map((source) => [
        source,
        summarize(reviewed.filter((item) => item.source === source))
      ])
    );
    const byLanguage = Object.fromEntries(
      (['en', 'rw'] as const)
        .map((language) => [language, reviewed.filter((item) => (item.details as any)?.language === language)] as const)
        .filter(([, items]) => items.length > 0)
        .map(([language, items]) => [language, summarize(items)])
    );

    const openCount = await SafetyEvent.countDocuments({ type: 'risk_detected', ...openReview });

    res.json({
      deployedModelVersion: loadRiskModel()?.version || 'lexicon-v1',
      offline,
      live: { open: openCount, ...summarize(reviewed), bySource, byLanguage }
    });
  })
);

moderationRouter.get(
  '/metrics',
  asyncHandler(async (_req, res) => {
    const [
      publishedPosts,
      pendingPosts,
      highEvents,
      crisisEvents,
      openSafetyReviews,
      pendingRequests,
      completedRequests,
      messagesCount,
      journalCount,
      moodCount,
      feedbackStats
    ] = await Promise.all([
      Post.countDocuments({ status: 'published' }),
      Post.countDocuments({ status: 'pending' }),
      SafetyEvent.countDocuments({ level: 'high' }),
      SafetyEvent.countDocuments({ level: 'crisis' }),
      SafetyEvent.countDocuments({ level: { $in: ['high', 'crisis'] }, ...openReview }),
      CounselingRequest.countDocuments({ status: 'pending' }),
      CounselingRequest.countDocuments({ status: 'completed' }),
      Message.countDocuments({ role: 'user' }),
      JournalEntry.countDocuments(),
      MoodEntry.countDocuments(),
      Feedback.aggregate([{ $group: { _id: null, count: { $sum: 1 }, sus: { $avg: '$susScore' } } }])
    ]);

    res.json({
      publishedPosts,
      pendingPosts,
      highRiskEvents: highEvents,
      crisisEvents,
      openSafetyReviews,
      pendingCounselingRequests: pendingRequests,
      completedCounselingRequests: completedRequests,
      userMessages: messagesCount,
      journalEntries: journalCount,
      moodEntries: moodCount,
      feedbackResponses: feedbackStats[0]?.count || 0,
      averageSusScore: feedbackStats[0]?.sus != null ? Number(feedbackStats[0].sus.toFixed(1)) : null
    });
  })
);
