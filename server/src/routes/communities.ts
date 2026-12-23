import { Router } from 'express';
import type { Model, QueryFilter, Types } from 'mongoose';
import { z } from 'zod';
import { Community } from '../models/Community.js';
import { Post } from '../models/Post.js';
import { SafetyEvent } from '../models/SafetyEvent.js';
import { CrisisContact } from '../models/CrisisContact.js';
import { User } from '../models/User.js';
import { Counselor } from '../models/Counselor.js';
import { assessRisk } from '../services/riskService.js';
import { aiModeratePost, screenPostText, type HideReason } from '../services/postModeration.js';
import { GroupMember } from '../models/GroupMember.js';
import { TEMP_NAME_IDLE_MINUTES } from '../services/groupIdentity.js';
import { aliasIdeas, aliasKey, aliasProblem } from '../utils/alias.js';
import { decrypt, encrypt } from '../utils/crypto.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { validateBody, languageSchema } from '../middleware/validation.js';
import { requireRole } from '../middleware/auth.js';

type PostDoc = typeof Post extends Model<infer T> ? T : never;

export const communityRouter = Router();

const postSchema = z.object({
  content: z.string().trim().min(2).max(3000),
  language: languageSchema.default('en'),
  replyToId: z.string().regex(/^[a-f\d]{24}$/i).optional()
});

const objectIdPattern = /^[a-f\d]{24}$/i;
const OWN_HIDDEN_DAYS = 7;

const reportSchema = z.object({
  reason: z.enum(['unsafe_advice', 'harassment', 'personal_info', 'spam', 'other']).default('other')
});

const membershipSchema = z.object({
  alias: z.string().trim().max(40).optional(),
  pinned: z.boolean().optional(),
  language: languageSchema.default('en')
});

const moderationSchema = z.object({
  status: z.enum(['published', 'removed'])
});

type Viewer = { ownerId: string; isModerator: boolean };

/**
 * Peers never see risk labels or report counts on each other's posts: those are
 * for moderators only. Owner IDs are never sent; `isMine` is computed instead.
 */
function serializePost(post: any, viewer: Viewer) {
  const isMine = post.ownerId === viewer.ownerId;
  return {
    id: String(post._id),
    alias: post.alias,
    authorRole: post.authorRole || 'member',
    content: decrypt(post.ciphertext),
    reactions: post.reactions || 0,
    reactedByMe: Array.isArray(post.reactedBy) && post.reactedBy.includes(viewer.ownerId),
    replyToId: post.replyToId ? String(post.replyToId) : null,
    pinned: Boolean(post.pinned),
    editedAt: post.editedAt ?? null,
    isMine,
    // A counsellor's reply that only this person can see while their post waits for review.
    onlyYou: Boolean(post.privateTo) && post.privateTo === viewer.ownerId,
    createdAt: post.createdAt,
    ...(isMine || viewer.isModerator ? { status: post.status } : {}),
    ...((isMine || viewer.isModerator) && post.status === 'removed' && post.autoModeration?.by
      ? { hiddenReason: post.autoModeration.reason }
      : {}),
    ...(viewer.isModerator
      ? {
          risk: { level: post.risk?.level || 'low', score: post.risk?.score || 0 },
          reports: post.reports || 0,
          hiddenBy: post.autoModeration?.by || null,
          privateReply: Boolean(post.privateTo)
        }
      : {})
  };
}

function viewerOf(req: { ownerId: string; userRole?: string }): Viewer {
  return { ownerId: req.ownerId, isModerator: req.userRole === 'counsellor' || req.userRole === 'admin' };
}

async function getCommunity(slug: string) {
  const community = await Community.findOne({ slug, isActive: true });
  if (!community) throw new ApiError(404, 'Community not found', 'not_found');
  return community;
}

/** Counsellors post under their own name (people should know a professional is answering). */
async function staffIdentity(req: { userRole?: string; userId?: string }): Promise<{ role: 'counsellor' | 'team'; alias: string } | null> {
  if (req.userRole === 'admin') return { role: 'team', alias: 'Nzigira' };
  if (req.userRole !== 'counsellor') return null;
  const user = req.userId ? await User.findOne({ publicId: req.userId }).select('_id').lean() : null;
  const counselor = user ? await Counselor.findOne({ userId: user._id }).select('displayName').lean() : null;
  return { role: 'counsellor', alias: counselor?.displayName || 'Counsellor' };
}

/**
 * The AI looks at the post just after it appears and hides it if it could hurt someone. Runs after
 * the answer is sent, so posting is never slowed down; never undoes a counsellor's decision.
 */
function reviewLater(postId: string, text: string, replyingTo: string | null): void {
  void (async () => {
    const reason = await aiModeratePost(text, replyingTo);
    if (!reason) return;
    await Post.updateOne(
      { _id: postId, moderatedBy: null, status: { $ne: 'removed' } },
      { $set: { status: 'removed', autoModeration: { by: 'ai', reason, at: new Date() } } }
    );
  })().catch(() => undefined);
}

type Member = { alias: string; pinned: boolean; lastSeenAt: Date };

/** 	emporary: the session was never saved, so the name changes after a pause (see groupIdentity). */
function serializeMember(member: Member | null, temporary: boolean, previousVisit?: Date | null) {
  const idleMinutes = temporary ? TEMP_NAME_IDLE_MINUTES : null;
  if (!member) return { joined: false as const, alias: null, pinned: false, lastVisitAt: null, temporary, idleMinutes };
  return {
    joined: true as const,
    alias: member.alias,
    pinned: Boolean(member.pinned),
    lastVisitAt: previousVisit ?? member.lastSeenAt,
    temporary,
    idleMinutes
  };
}

const isTemporary = (req: { userId?: string }) => !req.userId;

async function takenNames(communityId: Types.ObjectId): Promise<Set<string>> {
  const members = await GroupMember.find({ communityId }).select('aliasKey').lean();
  return new Set(members.map((member) => member.aliasKey));
}

const isDuplicateKey = (error: unknown) => (error as { code?: number })?.code === 11000;

/** The person's place in the group, created with a free name the first time they post or join. */
async function ensureMember(ownerId: string, communityId: Types.ObjectId, language: 'en' | 'rw') {
  const existing = await GroupMember.findOne({ ownerId, communityId });
  if (existing) return existing;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const [alias] = aliasIdeas(language, await takenNames(communityId), 1);
    try {
      return await GroupMember.create({ ownerId, communityId, alias, aliasKey: aliasKey(alias), lastSeenAt: new Date() });
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
      // Someone took that name a moment ago, or this person joined in another tab: look again.
      const joined = await GroupMember.findOne({ ownerId, communityId });
      if (joined) return joined;
    }
  }
  throw new ApiError(409, 'Please try again.', 'alias_taken');
}

/** How many replies to this person's posts they have not seen yet, and the group of the latest. */
export async function unseenGroupReplies(ownerId: string | undefined): Promise<{ count: number; slug: string | null }> {
  if (!ownerId) return { count: 0, slug: null };
  const filter = { notifyOwnerId: ownerId, notifySeenAt: null, status: 'published' as const };
  const [count, latest] = await Promise.all([
    Post.countDocuments(filter),
    Post.findOne(filter).sort({ createdAt: -1 }).select('communityId').lean()
  ]);
  if (!latest) return { count, slug: null };
  const community = await Community.findById(latest.communityId).select('slug').lean();
  return { count, slug: community?.slug ?? null };
}

communityRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const communities = await Community.find({ isActive: true }).sort({ createdAt: 1, _id: 1 }).lean();
    const counts = await Post.aggregate([
      { $match: { status: 'published', privateTo: null } },
      { $group: { _id: '$communityId', count: { $sum: 1 }, lastPostAt: { $max: '$createdAt' } } }
    ]);
    const countMap = new Map(counts.map((item) => [String(item._id), item as { count: number; lastPostAt: Date }]));
    // The groups this person joined: their name there, the pin, and what is new since their last visit.
    const members = req.ownerId ? await GroupMember.find({ ownerId: req.ownerId }).lean() : [];
    const memberMap = new Map(
      await Promise.all(
        members.map(async (member) => {
          const newCount = await Post.countDocuments({
            communityId: member.communityId,
            status: 'published',
            privateTo: null,
            ownerId: { $ne: member.ownerId },
            createdAt: { $gt: member.lastSeenAt }
          });
          return [String(member.communityId), { alias: member.alias, pinned: Boolean(member.pinned), newCount }] as const;
        })
      )
    );
    res.json(
      communities.map((community) => ({
        id: String(community._id),
        slug: community.slug,
        name: community.name,
        description: community.description,
        rules: community.rules,
        displayColor: community.displayColor,
        postCount: countMap.get(String(community._id))?.count || 0,
        lastPostAt: countMap.get(String(community._id))?.lastPostAt ?? null,
        membership: memberMap.get(String(community._id)) ?? null
      }))
    );
  })
);

communityRouter.get(
  '/:slug/posts',
  asyncHandler(async (req, res) => {
    const community = await getCommunity(req.params.slug);
    const viewer = viewerOf(req);
    const ownHiddenSince = new Date(Date.now() - OWN_HIDDEN_DAYS * 86_400_000);
    let filter: QueryFilter<PostDoc>;
    if (viewer.isModerator && req.query.status === 'all') {
      // Counsellors see what is held and what the safety check hid, to approve or restore it.
      filter = {
        communityId: community._id,
        $or: [{ status: { $in: ['published', 'pending'] } }, { status: 'removed', 'autoModeration.by': { $ne: null }, moderatedBy: null }]
      };
    } else {
      // Everyone sees published posts. Authors also see their own held posts, the counsellor replies
      // meant only for them, and (for a week) their own posts the safety check hid, with the reason.
      filter = {
        communityId: community._id,
        $or: [
          { status: 'published', privateTo: null },
          { status: 'published', privateTo: req.ownerId },
          { status: 'pending', ownerId: req.ownerId },
          { status: 'removed', ownerId: req.ownerId, 'autoModeration.by': { $ne: null }, createdAt: { $gte: ownHiddenSince } }
        ]
      };
    }
    const posts = await Post.find(filter).sort({ pinned: -1, createdAt: -1 }).limit(150).lean();

    // Your place here. Opening the group moves "last visit" on; the earlier one marks what is new now.
    const member = viewer.isModerator ? null : await GroupMember.findOne({ ownerId: req.ownerId, communityId: community._id });
    const previousVisit = member?.lastSeenAt ?? null;
    // The open page checks for new messages every few seconds: save the visit at most once a minute.
    if (member && Date.now() - new Date(member.lastSeenAt).getTime() > 60_000) {
      member.lastSeenAt = new Date();
      await member.save();
    }

    // Opening the group counts as seeing the replies to your posts here.
    if (req.ownerId) {
      await Post.updateMany(
        { communityId: community._id, notifyOwnerId: req.ownerId, notifySeenAt: null },
        { $set: { notifySeenAt: new Date() } }
      );
    }

    res.json({
      community: {
        slug: community.slug,
        name: community.name,
        description: community.description,
        rules: community.rules,
        displayColor: community.displayColor
      },
      posts: posts.map((post) => serializePost(post, viewer)),
      me: viewer.isModerator ? null : serializeMember(member, isTemporary(req), previousVisit)
    });
  })
);

communityRouter.get(
  '/:slug/name-ideas',
  asyncHandler(async (req, res) => {
    const community = await getCommunity(req.params.slug);
    const language = req.query.language === 'rw' ? 'rw' : 'en';
    res.json({ ideas: aliasIdeas(language, await takenNames(community._id), 4) });
  })
);

/** Join the group, or change your name there, or pin / unpin it. Staff post by name, so they do not join. */
communityRouter.put(
  '/:slug/membership',
  validateBody(membershipSchema),
  asyncHandler(async (req, res) => {
    if (req.userRole === 'counsellor' || req.userRole === 'admin') {
      throw new ApiError(403, 'Counsellors post under their own name.', 'staff_no_alias');
    }
    const community = await getCommunity(req.params.slug);
    const member = await ensureMember(req.ownerId, community._id, req.body.language);
    const oldAlias = member.alias;

    if (req.body.alias !== undefined) {
      const alias = req.body.alias.trim().replace(/\s+/g, ' ');
      const problem = aliasProblem(alias);
      if (problem) throw new ApiError(422, 'Please choose another name.', `alias_${problem}`);
      if (screenPostText(alias)) throw new ApiError(422, 'Please choose a kinder name.', 'alias_not_kind');
      if (aliasKey(alias) !== member.aliasKey) {
        const taken = await GroupMember.exists({ communityId: community._id, aliasKey: aliasKey(alias), _id: { $ne: member._id } });
        if (taken) throw new ApiError(409, 'Someone in this group already uses that name.', 'alias_taken');
      }
      member.alias = alias;
      member.aliasKey = aliasKey(alias);
    }
    if (req.body.pinned !== undefined) member.pinned = req.body.pinned;

    try {
      await member.save();
    } catch (error) {
      if (isDuplicateKey(error)) throw new ApiError(409, 'Someone in this group already uses that name.', 'alias_taken');
      throw error;
    }
    // Posts written under your old name here take the new one, so people can follow your story.
    // Older posts (from before you had a name here) keep theirs and stay unlinked.
    if (oldAlias !== member.alias) {
      await Post.updateMany(
        { communityId: community._id, ownerId: req.ownerId, authorRole: { $in: ['member', null] }, alias: oldAlias },
        { $set: { alias: member.alias } }
      );
    }
    res.json({ me: serializeMember(member, isTemporary(req)) });
  })
);

communityRouter.delete(
  '/:slug/membership',
  asyncHandler(async (req, res) => {
    const community = await getCommunity(req.params.slug);
    await GroupMember.deleteOne({ ownerId: req.ownerId, communityId: community._id });
    res.json({ me: serializeMember(null, isTemporary(req)) });
  })
);

communityRouter.post(
  '/:slug/posts',
  validateBody(postSchema),
  asyncHandler(async (req, res) => {
    const community = await getCommunity(req.params.slug);
    const staff = await staffIdentity(req);

    let parent: { _id: unknown; ownerId: string; status: string; ciphertext: unknown } | null = null;
    if (req.body.replyToId) {
      // Peers reply to published posts. Counsellors may also answer a post that is still held.
      parent = await Post.findOne({
        _id: req.body.replyToId,
        communityId: community._id,
        status: staff ? { $in: ['published', 'pending'] } : 'published'
      })
        .select('ownerId status ciphertext')
        .lean();
      if (!parent) throw new ApiError(404, 'The post you are replying to is no longer available.', 'reply_target_missing');
    }

    // Words that could hurt someone are not posted at all; the text stays with its author to change.
    if (!staff) {
      const blocked: HideReason | null = screenPostText(req.body.content);
      if (blocked) {
        await SafetyEvent.create({
          ownerId: req.ownerId,
          type: 'moderation_flag',
          level: 'moderate',
          source: 'community_screen',
          details: { community: community.slug, reason: blocked }
        });
        throw new ApiError(422, 'This post was not shared because it may hurt someone or break the group rules.', `post_blocked_${blocked}`);
      }
    }

    const assessment = assessRisk(req.body.content);
    const status = staff || assessment.level === 'low' ? 'published' : 'pending';
    const notifyOwnerId = parent && parent.ownerId !== req.ownerId ? parent.ownerId : null;

    // Peers keep one name in each group: given on their first post, or the one they chose.
    const member = staff ? null : await ensureMember(req.ownerId, community._id, req.body.language);

    const post = await Post.create({
      communityId: community._id,
      ownerId: req.ownerId,
      alias: staff ? staff.alias : member!.alias,
      authorRole: staff ? staff.role : 'member',
      ciphertext: encrypt(req.body.content),
      replyToId: req.body.replyToId || null,
      status,
      risk: { level: assessment.level, score: assessment.score },
      privateTo: staff && parent?.status === 'pending' ? parent.ownerId : null,
      notifyOwnerId
    });

    if (!staff) reviewLater(String(post._id), req.body.content, parent ? decrypt(parent.ciphertext as never) : null);

    if (!staff && (assessment.level === 'high' || assessment.level === 'crisis')) {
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

    const urgent = !staff && (assessment.level === 'high' || assessment.level === 'crisis');
    const crisisContacts = urgent ? await CrisisContact.find({ active: true }).sort({ priority: 1 }).lean() : [];

    res.status(201).json({
      post: serializePost(post, viewerOf(req)),
      me: member ? serializeMember(member, isTemporary(req)) : null,
      status,
      moderationMessage:
        status === 'pending'
          ? 'Your post is held for a counsellor review because it may involve significant distress.'
          : null,
      risk: {
        level: staff ? 'low' : assessment.level,
        crisisDetected: !staff && assessment.crisisDetected,
        recommendedActions: staff ? [] : assessment.recommendedActions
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
    // Counsellors' own replies are not hidden by a report (they are still logged for the admin).
    const post = await Post.findOneAndUpdate(
      { _id: req.params.id, reportedBy: { $ne: req.ownerId }, authorRole: { $in: ['member', null] } },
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

const editSchema = z.object({
  content: z.string().trim().min(2).max(3000),
  language: languageSchema.default('en')
});

/** Change your own message. It goes through the same safety checks as a new one. */
communityRouter.patch(
  '/posts/:id',
  validateBody(editSchema),
  asyncHandler(async (req, res) => {
    if (!objectIdPattern.test(req.params.id)) throw new ApiError(404, 'Post not found', 'not_found');
    const post = await Post.findOne({ _id: req.params.id, ownerId: req.ownerId, status: { $ne: 'removed' } });
    if (!post) throw new ApiError(404, 'Post not found', 'not_found');
    const staff = post.authorRole === 'counsellor' || post.authorRole === 'team';
    const community = await Community.findById(post.communityId).select('slug').lean();

    if (!staff) {
      const blocked = screenPostText(req.body.content);
      if (blocked) {
        await SafetyEvent.create({
          ownerId: req.ownerId,
          type: 'moderation_flag',
          level: 'moderate',
          source: 'community_screen',
          details: { community: community?.slug, reason: blocked }
        });
        throw new ApiError(422, 'This change was not saved because it may hurt someone or break the group rules.', `post_blocked_${blocked}`);
      }
    }

    const assessment = assessRisk(req.body.content);
    post.ciphertext = encrypt(req.body.content);
    post.risk = { level: assessment.level, score: assessment.score };
    // A message that now shows serious distress waits for a counsellor, like a new one would.
    if (!staff && assessment.level !== 'low' && post.status === 'published' && !post.moderatedBy) post.status = 'pending';
    post.set('editedAt', new Date());
    await post.save();

    if (!staff) {
      const parent = post.replyToId ? await Post.findById(post.replyToId).select('ciphertext').lean() : null;
      reviewLater(String(post._id), req.body.content, parent ? decrypt(parent.ciphertext as never) : null);
      if (assessment.level === 'high' || assessment.level === 'crisis') {
        await SafetyEvent.create({
          ownerId: req.ownerId,
          type: 'risk_detected',
          level: assessment.level,
          source: 'peer_community',
          details: { postId: String(post._id), community: community?.slug, score: assessment.score, signals: assessment.signals, edited: true }
        });
      }
    }
    res.json({ post: serializePost(post.toObject(), viewerOf(req)), status: post.status });
  })
);

/** Delete your own message, for everyone. Replies to it stay, showing that the original is gone. */
communityRouter.delete(
  '/posts/:id',
  asyncHandler(async (req, res) => {
    if (!objectIdPattern.test(req.params.id)) throw new ApiError(404, 'Post not found', 'not_found');
    const { deletedCount } = await Post.deleteOne({ _id: req.params.id, ownerId: req.ownerId });
    if (!deletedCount) throw new ApiError(404, 'Post not found', 'not_found');
    res.json({ ok: true });
  })
);

communityRouter.patch(
  '/posts/:id/moderate',
  requireRole('counsellor', 'admin'),
  validateBody(moderationSchema),
  asyncHandler(async (req, res) => {
    if (!objectIdPattern.test(req.params.id)) throw new ApiError(404, 'Post not found', 'not_found');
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
    // Approved: counsellor replies that only its author could see now show to the group too.
    if (req.body.status === 'published') {
      await Post.updateMany({ replyToId: post._id, privateTo: { $ne: null } }, { $set: { privateTo: null } });
    }
    res.json({ ok: true, status: post.status });
  })
);
