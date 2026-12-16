import { Router } from 'express';
import type { Model, QueryFilter } from 'mongoose';
import { z } from 'zod';
import { Community } from '../models/Community.js';
import { Post } from '../models/Post.js';

type PostDoc = typeof Post extends Model<infer T> ? T : never;
import { SafetyEvent } from '../models/SafetyEvent.js';
import { CrisisContact } from '../models/CrisisContact.js';
import { assessRisk } from '../services/riskService.js';
import { generateAlias } from '../utils/alias.js';
import { decrypt, encrypt } from '../utils/crypto.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { validateBody, languageSchema } from '../middleware/validation.js';
import { requireRole } from '../middleware/auth.js';

export const communityRouter = Router();

const postSchema = z.object({
  content: z.string().trim().min(2).max(3000),
  language: languageSchema.default('en'),
  replyToId: z.string().regex(/^[a-f\d]{24}$/i).optional()
});

const objectIdPattern = /^[a-f\d]{24}$/i;

const reportSchema = z.object({
  reason: z.enum(['unsafe_advice', 'harassment', 'personal_info', 'spam', 'other']).default('other')
});

const moderationSchema = z.object({
  status: z.enum(['published', 'removed'])
});

/**
 * Peers never see risk labels or report counts on each other's posts: those are
 * for moderators only. Owner IDs are never sent; `isMine` is computed instead.
 */
function serializePost(post: any, viewer: { ownerId: string; isModerator: boolean }) {
  const isMine = post.ownerId === viewer.ownerId;
  return {
    id: String(post._id),
    alias: post.alias,
    content: decrypt(post.ciphertext),
    reactions: post.reactions || 0,
    reactedByMe: Array.isArray(post.reactedBy) && post.reactedBy.includes(viewer.ownerId),
    replyToId: post.replyToId ? String(post.replyToId) : null,
    pinned: Boolean(post.pinned),
    isMine,
    createdAt: post.createdAt,
    ...(isMine || viewer.isModerator ? { status: post.status } : {}),
    ...(viewer.isModerator
      ? { risk: { level: post.risk?.level || 'low', score: post.risk?.score || 0 }, reports: post.reports || 0 }
      : {})
  };
}

function viewerOf(req: { ownerId: string; userRole?: string }) {
  return { ownerId: req.ownerId, isModerator: req.userRole === 'counsellor' || req.userRole === 'admin' };
}

async function getCommunity(slug: string) {
  const community = await Community.findOne({ slug, isActive: true });
  if (!community) throw new ApiError(404, 'Community not found', 'not_found');
  return community;
}

communityRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const communities = await Community.find({ isActive: true }).sort({ createdAt: 1 }).lean();
    const counts = await Post.aggregate([
      { $match: { status: 'published' } },
      { $group: { _id: '$communityId', count: { $sum: 1 } } }
    ]);
    const countMap = new Map(counts.map((item) => [String(item._id), item.count]));
    res.json(
      communities.map((community) => ({
        id: String(community._id),
        slug: community.slug,
        name: community.name,
        description: community.description,
        rules: community.rules,
        displayColor: community.displayColor,
        postCount: countMap.get(String(community._id)) || 0
      }))
    );
  })
);

communityRouter.get(
  '/:slug/posts',
  asyncHandler(async (req, res) => {
    const community = await getCommunity(req.params.slug);
    const viewer = viewerOf(req);
    // Everyone sees published posts; authors also see their own posts waiting for review.
    let filter: QueryFilter<PostDoc>;
    if (viewer.isModerator && req.query.status === 'all') {
      filter = { communityId: community._id, status: { $in: ['published', 'pending'] } };
    } else {
      filter = { communityId: community._id, $or: [{ status: 'published' }, { status: 'pending', ownerId: req.ownerId }] };
    }
    const posts = await Post.find(filter)
      .sort({ pinned: -1, createdAt: -1 })
      .limit(100)
      .lean();

    res.json({
      community: {
        slug: community.slug,
        name: community.name,
        description: community.description,
        rules: community.rules,
        displayColor: community.displayColor
      },
      posts: posts.map((post) => serializePost(post, viewer))
    });
  })
);

communityRouter.post(
  '/:slug/posts',
  validateBody(postSchema),
  asyncHandler(async (req, res) => {
    const community = await getCommunity(req.params.slug);
    if (req.body.replyToId) {
      const parent = await Post.exists({ _id: req.body.replyToId, communityId: community._id, status: 'published' });
      if (!parent) throw new ApiError(404, 'The post you are replying to is no longer available.', 'reply_target_missing');
    }
    const assessment = assessRisk(req.body.content);
    const status = assessment.level === 'low' ? 'published' : 'pending';

    const post = await Post.create({
      communityId: community._id,
      ownerId: req.ownerId,
      alias: generateAlias(req.body.language),
      ciphertext: encrypt(req.body.content),
      replyToId: req.body.replyToId || null,
      status,
      risk: { level: assessment.level, score: assessment.score }
    });

    if (assessment.level === 'high' || assessment.level === 'crisis') {
      await SafetyEvent.create({
        ownerId: req.ownerId,
        type: 'risk_detected',
        level: assessment.level,
        source: 'peer_community',
        details: {
          postId: String(post._id),
          community: community.slug,
          score: assessment.score,
          signals: assessment.signals,
          modelVersion: assessment.modelVersion,
          language: req.body.language
        }
      });
    }

    const crisisContacts = assessment.level === 'high' || assessment.level === 'crisis'
      ? await CrisisContact.find({ active: true }).sort({ priority: 1 }).lean()
      : [];

    res.status(201).json({
      post: serializePost(post, viewerOf(req)),
      status,
      moderationMessage:
        status === 'pending'
          ? 'Your post is held for a counsellor review because it may involve significant distress.'
          : null,
      risk: {
        level: assessment.level,
        crisisDetected: assessment.crisisDetected,
        recommendedActions: assessment.recommendedActions
      },
      crisisContacts
    });
  })
);

communityRouter.post(
  '/posts/:id/react',
  asyncHandler(async (req, res) => {
    if (!objectIdPattern.test(req.params.id)) throw new ApiError(404, 'Post not found', 'not_found');
    // Toggle: one support per person. Each branch is a single atomic update.
    const added = await Post.findOneAndUpdate(
      { _id: req.params.id, status: 'published', reactedBy: { $ne: req.ownerId } },
      { $addToSet: { reactedBy: req.ownerId }, $inc: { reactions: 1 } },
      { new: true }
    );
    if (added) {
      res.json({ reactions: added.reactions, reacted: true });
      return;
    }
    const removed = await Post.findOneAndUpdate(
      { _id: req.params.id, status: 'published', reactedBy: req.ownerId },
      { $pull: { reactedBy: req.ownerId }, $inc: { reactions: -1 } },
      { new: true }
    );
    if (!removed) throw new ApiError(404, 'Post not found', 'not_found');
    res.json({ reactions: Math.max(0, removed.reactions), reacted: false });
  })
);

communityRouter.post(
  '/posts/:id/report',
  validateBody(reportSchema),
  asyncHandler(async (req, res) => {
    if (!objectIdPattern.test(req.params.id)) throw new ApiError(404, 'Post not found', 'not_found');
    // A report hides the post until a counsellor reviews it. Each person can report a post once.
    const post = await Post.findOneAndUpdate(
      { _id: req.params.id, reportedBy: { $ne: req.ownerId } },
      { $inc: { reports: 1 }, $addToSet: { reportedBy: req.ownerId }, $set: { status: 'pending' } },
      { new: true }
    );
    if (!post) {
      if (await Post.exists({ _id: req.params.id })) {
        res.json({ ok: true, alreadyReported: true, message: 'Thank you. A counsellor will review this post.' });
        return;
      }
      throw new ApiError(404, 'Post not found', 'not_found');
    }

    await SafetyEvent.create({
      ownerId: req.ownerId,
      type: 'moderation_flag',
      level: 'moderate',
      source: 'community_report',
      details: { postId: String(post._id), reason: req.body.reason }
    });

    res.json({ ok: true, message: 'Thank you. A counsellor will review this post.' });
  })
);

communityRouter.patch(
  '/posts/:id/moderate',
  requireRole('counsellor', 'admin'),
  validateBody(moderationSchema),
  asyncHandler(async (req, res) => {
    const post = await Post.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          status: req.body.status,
          moderatedBy: req.userId || 'counsellor',
          moderatedAt: new Date()
        }
      },
      { new: true }
    );
    if (!post) throw new ApiError(404, 'Post not found', 'not_found');
    res.json({ ok: true, status: post.status });
  })
);
