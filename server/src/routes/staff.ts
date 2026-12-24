import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { Types } from 'mongoose';
import { z } from 'zod';
import { User } from '../models/User.js';
import { Counselor } from '../models/Counselor.js';
import { CounselingRequest } from '../models/CounselingRequest.js';
import { StaffInvite } from '../models/StaffInvite.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { validateBody } from '../middleware/validation.js';
import { clearUnlock, requireRole, upgradeToRegistered } from '../middleware/auth.js';
import { maskEmail } from '../services/adminAccount.js';
import {
  decryptEmail,
  mailConfigured,
  preferredLanguage,
  sendCounsellorApprovedEmail,
  sendCounsellorInviteEmail,
  sendInBackground,
  sendNewCounsellorJoinedEmail,
  sendStaffPasswordResetEmail,
  staffLinkUrl
} from '../services/mailService.js';
import {
  createLinkToken,
  hashLinkToken,
  JOIN_LINK_DAYS,
  RESET_LINK_HOURS,
  staffPasswordProblems
} from '../services/staffService.js';
import { encrypt, hashEmail, randomId } from '../utils/crypto.js';
import { parsePhotoDataUrl, photoUrl } from '../services/profilePhoto.js';

/** The admin's tools: invite counsellors, approve them, edit their profiles, pause access. */
export const adminRouter = Router();
/** Public: opening and accepting a link the admin sent. */
export const staffRouter = Router();

adminRouter.use(requireRole('admin'));

const languagesField = z.array(z.enum(['en', 'rw'])).min(1).max(2);
const textField = (max: number) => z.string().trim().max(max);

const inviteSchema = z.object({
  email: z.string().trim().email().max(254),
  displayName: z.string().trim().min(2).max(60),
  languages: languagesField,
  /** The language of the email and the join page; defaults to Kinyarwanda when they counsel in it. */
  emailLanguage: z.enum(['en', 'rw']).optional()
});

const profileFields = {
  displayName: z.string().trim().min(2).max(60),
  title: z.string().trim().min(2).max(80),
  bio: z.object({ en: textField(600), rw: textField(600) }),
  languages: languagesField,
  specialties: z.array(z.string().trim().min(1).max(40)).max(8),
  responseTimeHours: z.number().int().min(1).max(168)
};

const profileUpdateSchema = z
  .object({
    ...profileFields,
    acceptingRequests: z.boolean(),
    verified: z.boolean()
  })
  .partial();

const accessSchema = z.object({ active: z.boolean() });

const acceptSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
  title: profileFields.title.optional(),
  bio: profileFields.bio.optional(),
  languages: profileFields.languages.optional(),
  specialties: profileFields.specialties.optional(),
  responseTimeHours: profileFields.responseTimeHours.optional()
});

const OPEN_STATUSES = ['pending', 'accepted'];

/**
 * The language a counsellor reads emails in: their account's language, which starts as the
 * language of their invitation. Very old accounts fall back to the languages they counsel in.
 */
function accountLanguage(language: string | null | undefined, languages?: readonly string[] | null): 'en' | 'rw' {
  if (language === 'rw' || language === 'en') return language;
  return preferredLanguage(languages);
}
const objectId = /^[a-f\d]{24}$/i;

function serializeInvite(invite: {
  _id: unknown;
  displayName?: string | null;
  emailHint?: string | null;
  languages?: string[] | null;
  emailLanguage?: string | null;
  expiresAt: Date;
  createdAt?: Date;
}) {
  return {
    id: String(invite._id),
    displayName: invite.displayName ?? '',
    emailHint: invite.emailHint ?? '',
    languages: invite.languages ?? [],
    emailLanguage: invite.emailLanguage === 'rw' || invite.emailLanguage === 'en' ? invite.emailLanguage : preferredLanguage(invite.languages),
    expiresAt: invite.expiresAt,
    createdAt: invite.createdAt
  };
}

/** A counsellor's profile as the admin page and the counsellor's own profile form see it. */
function serializeProfile(profile: {
  _id: unknown;
  displayName: string;
  title: string;
  bio?: { en?: string | null; rw?: string | null } | null;
  languages: string[];
  specialties: string[];
  verified: boolean;
  acceptingRequests: boolean;
  responseTimeHours: number;
  photoUpdatedAt?: Date | null;
}) {
  return {
    id: String(profile._id),
    displayName: profile.displayName,
    title: profile.title,
    bio: { en: profile.bio?.en ?? '', rw: profile.bio?.rw ?? '' },
    languages: profile.languages,
    specialties: profile.specialties,
    verified: profile.verified,
    acceptingRequests: profile.acceptingRequests,
    responseTimeHours: profile.responseTimeHours,
    photoUrl: photoUrl(profile._id, profile.photoUpdatedAt)
  };
}

/** A counsellor account by its public id; admins are never changed here. */
async function findCounsellor(userId: string) {
  const user = await User.findOne({ publicId: userId, deletedAt: null });
  if (!user || user.role !== 'counsellor') throw new ApiError(404, 'Counsellor not found.', 'not_found');
  return user;
}

adminRouter.get(
  '/staff',
  asyncHandler(async (_req, res) => {
    const users = await User.find({ role: { $in: ['counsellor', 'admin'] }, deletedAt: null }).sort({ createdAt: 1 }).lean();
    const profiles = await Counselor.find({ userId: { $in: users.map((user) => user._id) } }).lean();
    const profileByUser = new Map(profiles.map((profile) => [String(profile.userId), profile]));
    const openCounts = await CounselingRequest.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $match: { counselorId: { $in: profiles.map((profile) => profile._id) }, status: { $in: OPEN_STATUSES } } },
      { $group: { _id: '$counselorId', count: { $sum: 1 } } }
    ]);
    const openByProfile = new Map(openCounts.map((item) => [String(item._id), item.count]));
    const invites = await StaffInvite.find({ kind: 'join', usedAt: null, revokedAt: null, expiresAt: { $gt: new Date() } })
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      staff: users.map((user) => {
        const profile = profileByUser.get(String(user._id));
        return {
          userId: user.publicId,
          role: user.role,
          emailHint: user.emailHint ?? '',
          disabled: Boolean(user.disabledAt),
          createdAt: user.createdAt,
          lastSeenAt: user.lastSeenAt,
          openRequests: profile ? (openByProfile.get(String(profile._id)) ?? 0) : 0,
          profile: profile ? serializeProfile(profile) : null
        };
      }),
      invites: invites.map(serializeInvite)
    });
  })
);

adminRouter.post(
  '/invites',
  validateBody(inviteSchema),
  asyncHandler(async (req, res) => {
    const { email, displayName, languages, emailLanguage } = req.body as z.infer<typeof inviteSchema>;
    const language = emailLanguage ?? preferredLanguage(languages);
    const emailHash = hashEmail(email);
    if (await User.exists({ emailHash, deletedAt: null })) {
      throw new ApiError(409, 'An account with this email already exists.', 'email_in_use');
    }
    // A new invitation replaces an older one to the same address.
    await StaffInvite.updateMany({ kind: 'join', emailHash, usedAt: null, revokedAt: null }, { $set: { revokedAt: new Date() } });
    const { token, tokenHash } = createLinkToken();
    const invite = await StaffInvite.create({
      tokenHash,
      kind: 'join',
      emailHash,
      emailHint: maskEmail(email),
      displayName,
      languages,
      emailLanguage: language,
      createdBy: req.userId,
      expiresAt: new Date(Date.now() + JOIN_LINK_DAYS * 24 * 60 * 60_000)
    });
    // Awaited: the admin page tells the admin whether the email went out or they must send the link.
    const mail = await sendCounsellorInviteEmail({
      to: email,
      displayName,
      link: staffLinkUrl(token, language),
      expiresInDays: JOIN_LINK_DAYS,
      languages,
      language
    });
    // The secret is returned once so the admin can still copy it; it is never shown again.
    res.status(201).json({
      invite: serializeInvite(invite),
      token,
      emailSent: mail.sent,
      emailConfigured: mailConfigured(),
      emailReason: mail.sent ? undefined : mail.reason
    });
  })
);

adminRouter.delete(
  '/invites/:id',
  asyncHandler(async (req, res) => {
    if (!objectId.test(req.params.id)) throw new ApiError(404, 'Invitation not found.', 'not_found');
    const result = await StaffInvite.updateOne({ _id: req.params.id, usedAt: null, revokedAt: null }, { $set: { revokedAt: new Date() } });
    if (result.matchedCount === 0) throw new ApiError(404, 'Invitation not found.', 'not_found');
    res.json({ ok: true });
  })
);

adminRouter.patch(
  '/staff/:userId/profile',
  validateBody(profileUpdateSchema),
  asyncHandler(async (req, res) => {
    const user = await findCounsellor(req.params.userId);
    const update = req.body as z.infer<typeof profileUpdateSchema>;
    if (Object.keys(update).length === 0) throw new ApiError(400, 'Nothing to change.', 'empty_update');
    const profile = await Counselor.findOne({ userId: user._id });
    if (!profile) throw new ApiError(404, 'This counsellor has no profile yet.', 'no_profile');
    if (update.verified && !(profile.bio?.en || profile.bio?.rw || update.bio?.en || update.bio?.rw)) {
      throw new ApiError(400, 'Add a short bio before approving, so people know who they are writing to.', 'bio_required');
    }
    const newlyApproved = update.verified === true && !profile.verified;
    profile.set(update);
    await profile.save();
    res.json({ ok: true });

    if (newlyApproved) {
      const displayName = profile.displayName;
      const language = accountLanguage(user.language, profile.languages);
      sendInBackground(async () => {
        const account = await User.findById(user._id).select('+emailCiphertext').lean();
        const to = decryptEmail(account?.emailCiphertext);
        if (to) await sendCounsellorApprovedEmail({ to, displayName, language });
      });
    }
  })
);

adminRouter.post(
  '/staff/:userId/access',
  validateBody(accessSchema),
  asyncHandler(async (req, res) => {
    const user = await findCounsellor(req.params.userId);
    const { active } = req.body as z.infer<typeof accessSchema>;
    user.disabledAt = active ? null : new Date();
    await user.save();
    // Paused counsellors disappear from the list people choose from and get no new requests.
    await Counselor.updateOne({ userId: user._id }, { $set: { acceptingRequests: active } });
    if (!active) {
      await StaffInvite.updateMany({ kind: 'reset', userId: user._id, usedAt: null, revokedAt: null }, { $set: { revokedAt: new Date() } });
    }
    res.json({ ok: true });
  })
);

adminRouter.post(
  '/staff/:userId/password-link',
  asyncHandler(async (req, res) => {
    const user = await findCounsellor(req.params.userId);
    if (user.disabledAt) throw new ApiError(409, 'Restore access first.', 'account_paused');
    await StaffInvite.updateMany({ kind: 'reset', userId: user._id, usedAt: null, revokedAt: null }, { $set: { revokedAt: new Date() } });
    const { token, tokenHash } = createLinkToken();
    const invite = await StaffInvite.create({
      tokenHash,
      kind: 'reset',
      userId: user._id,
      emailHint: user.emailHint,
      createdBy: req.userId,
      expiresAt: new Date(Date.now() + RESET_LINK_HOURS * 60 * 60_000)
    });

    const account = await User.findById(user._id).select('+emailCiphertext').lean();
    const to = decryptEmail(account?.emailCiphertext);
    const profile = await Counselor.findOne({ userId: user._id }).lean();
    const language = accountLanguage(user.language, profile?.languages);
    // Counsellors who joined before emails were stored have none on file; the admin sends the link.
    const mail = to
      ? await sendStaffPasswordResetEmail({
          to,
          displayName: profile?.displayName ?? '',
          link: staffLinkUrl(token, language),
          expiresInHours: RESET_LINK_HOURS,
          language
        })
      : ({ sent: false, reason: 'no_email' } as const);
    res.status(201).json({
      token,
      expiresAt: invite.expiresAt,
      emailSent: mail.sent,
      emailConfigured: mailConfigured(),
      emailReason: mail.sent ? undefined : mail.reason
    });
  })
);

// ---- A counsellor's own profile: what people see before they write to them ----

/**
 * What a counsellor may change about themselves. Approval ("verified") stays with the admin,
 * so a counsellor can never make themselves visible without being checked.
 */
const ownProfileSchema = z.object({ ...profileFields, acceptingRequests: z.boolean() }).partial();
const photoSchema = z.object({ image: z.string().min(20).max(100_000) });

/** The signed-in counsellor's profile document. */
async function ownProfile(req: { userId?: string }) {
  const user = req.userId ? await User.findOne({ publicId: req.userId, deletedAt: null, disabledAt: null }) : null;
  const profile = user ? await Counselor.findOne({ userId: user._id }) : null;
  if (!profile) throw new ApiError(404, 'No counsellor profile is linked to this account.', 'no_profile');
  return profile;
}

staffRouter.get(
  '/me/profile',
  requireRole('counsellor'),
  asyncHandler(async (req, res) => {
    res.json(serializeProfile(await ownProfile(req)));
  })
);

staffRouter.patch(
  '/me/profile',
  requireRole('counsellor'),
  validateBody(ownProfileSchema),
  asyncHandler(async (req, res) => {
    const update = req.body as z.infer<typeof ownProfileSchema>;
    if (Object.keys(update).length === 0) throw new ApiError(400, 'Nothing to change.', 'empty_update');
    const profile = await ownProfile(req);
    // An approved counsellor is shown to people, so the bio cannot be emptied in both languages.
    const nextBio = update.bio ?? { en: profile.bio?.en ?? '', rw: profile.bio?.rw ?? '' };
    if (profile.verified && !(nextBio.en.trim() || nextBio.rw.trim())) {
      throw new ApiError(400, 'Keep a short bio, so people know who they are writing to.', 'bio_required');
    }
    profile.set(update);
    await profile.save();
    res.json(serializeProfile(profile));
  })
);

staffRouter.put(
  '/me/photo',
  requireRole('counsellor'),
  validateBody(photoSchema),
  asyncHandler(async (req, res) => {
    const parsed = parsePhotoDataUrl((req.body as z.infer<typeof photoSchema>).image);
    if ('problem' in parsed) {
      throw parsed.problem === 'too_large'
        ? new ApiError(413, 'This picture is too large. Please choose a smaller one.', 'photo_too_large')
        : new ApiError(400, 'Please choose a JPEG, PNG or WebP picture.', 'photo_invalid');
    }
    const profile = await ownProfile(req);
    profile.set({ photo: { data: parsed.data, contentType: parsed.contentType }, photoUpdatedAt: new Date() });
    await profile.save();
    res.json(serializeProfile(profile));
  })
);

staffRouter.delete(
  '/me/photo',
  requireRole('counsellor'),
  asyncHandler(async (req, res) => {
    const profile = await ownProfile(req);
    profile.set({ photo: { data: undefined, contentType: undefined }, photoUpdatedAt: null });
    await profile.save();
    res.json(serializeProfile(profile));
  })
);

// Guessing link secrets is hopeless (192 bits), but slow down anyone trying anyway.
const linkLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many tries. Please wait 15 minutes and try again.', code: 'rate_limited' }
});

const tokenPattern = /^[A-Za-z0-9_-]{20,64}$/;

type LinkProblem = 'link_invalid' | 'link_used' | 'link_replaced' | 'link_expired';

const LINK_MESSAGES: Record<LinkProblem, string> = {
  link_invalid: 'This link is not complete or not valid. Open it again from the email, or ask the Nzigira administrator for a new one.',
  link_used: 'This link was already used. If you set up your account, sign in instead.',
  link_replaced: 'A newer invitation replaced this link, or it was cancelled. Use the most recent email from Nzigira.',
  link_expired: 'This link has expired. Ask the Nzigira administrator for a new one.'
};

const linkGone = (problem: LinkProblem = 'link_invalid') => new ApiError(404, LINK_MESSAGES[problem], problem);

/** The link, or an error that says why it can no longer be used, so the page can say what to do next. */
async function findUsableLink(token: string) {
  if (!tokenPattern.test(token)) throw linkGone();
  const invite = await StaffInvite.findOne({ tokenHash: hashLinkToken(token) });
  if (!invite) throw linkGone();
  if (invite.usedAt) throw linkGone('link_used');
  if (invite.revokedAt) throw linkGone('link_replaced');
  if (invite.expiresAt <= new Date()) throw linkGone('link_expired');
  return invite;
}

staffRouter.get(
  '/links/:token',
  linkLimiter,
  asyncHandler(async (req, res) => {
    const invite = await findUsableLink(req.params.token);
    let displayName = invite.displayName ?? '';
    if (invite.kind === 'reset') {
      const user = await User.findOne({ _id: invite.userId, deletedAt: null, disabledAt: null }).lean();
      if (!user) throw linkGone();
      displayName = (await Counselor.findOne({ userId: user._id }).lean())?.displayName ?? '';
    }
    res.json({
      kind: invite.kind,
      language: invite.emailLanguage === 'rw' || invite.emailLanguage === 'en' ? invite.emailLanguage : null,
      displayName,
      emailHint: invite.emailHint ?? '',
      languages: invite.languages ?? [],
      expiresAt: invite.expiresAt
    });
  })
);

staffRouter.post(
  '/links/:token/accept',
  linkLimiter,
  validateBody(acceptSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof acceptSchema>;
    const invite = await findUsableLink(req.params.token);
    const emailHash = hashEmail(body.email);
    const problems = staffPasswordProblems(body.email, body.password);
    if (problems.length) throw new ApiError(400, problems.join(' '), 'weak_password');

    if (invite.kind === 'reset') {
      const user = await User.findOne({ _id: invite.userId, deletedAt: null, disabledAt: null });
      if (!user) throw linkGone();
      if (user.emailHash !== emailHash) {
        throw new ApiError(400, 'Use the email address you sign in with.', 'email_mismatch');
      }
      if (!(await claim(invite._id))) throw linkGone('link_used');
      user.set('passwordHash', await bcrypt.hash(body.password, 12));
      user.set('emailCiphertext', encrypt(body.email));
      await user.save();
      upgradeToRegistered(res, user.publicId, user.role);
      clearUnlock(res);
      res.json({ ok: true, role: user.role });
      return;
    }

    if (invite.emailHash !== emailHash) {
      throw new ApiError(400, 'Use the email address this invitation was sent to.', 'email_mismatch');
    }
    if (!body.title || !body.languages) {
      throw new ApiError(400, 'Add your title and the languages you counsel in.', 'profile_required');
    }
    if (await User.exists({ emailHash, deletedAt: null })) {
      throw new ApiError(409, 'An account with this email already exists. Sign in instead.', 'email_in_use');
    }
    if (!(await claim(invite._id))) throw linkGone('link_used');

    let user;
    try {
      user = await User.create({
        publicId: randomId(),
        emailHash,
        emailCiphertext: encrypt(body.email),
        emailHint: maskEmail(body.email),
        passwordHash: await bcrypt.hash(body.password, 12),
        role: 'counsellor',
        // The language of the invitation carries on: the site and later emails use it.
        language: invite.emailLanguage === 'rw' || invite.emailLanguage === 'en' ? invite.emailLanguage : preferredLanguage(body.languages)
      });
      // Not visible to people until the admin approves the profile.
      await Counselor.create({
        userId: user._id,
        displayName: invite.displayName || 'Counsellor',
        title: body.title,
        bio: { en: body.bio?.en ?? '', rw: body.bio?.rw ?? '' },
        languages: body.languages,
        specialties: body.specialties ?? [],
        responseTimeHours: body.responseTimeHours ?? 48,
        verified: false,
        acceptingRequests: true
      });
    } catch (error) {
      // Leave the link usable if the account could not be made, so the counsellor can try again.
      if (user) await User.deleteOne({ _id: user._id });
      await StaffInvite.updateOne({ _id: invite._id }, { $set: { usedAt: null } });
      throw error;
    }
    upgradeToRegistered(res, user.publicId, 'counsellor');
    clearUnlock(res);
    res.status(201).json({ ok: true, role: 'counsellor' });

    // Tell the admin someone is waiting for approval, so new counsellors are not left unseen.
    const counsellorName = invite.displayName || '';
    sendInBackground(async () => {
      const admins = await User.find({ role: 'admin', deletedAt: null, disabledAt: null }).select('+emailCiphertext language').lean();
      for (const admin of admins) {
        const to = decryptEmail(admin.emailCiphertext);
        if (to) await sendNewCounsellorJoinedEmail({ to, counsellorName, language: admin.language === 'rw' ? 'rw' : 'en' });
      }
    });
  })
);

/** Marks a link used exactly once, even if it is submitted twice at the same moment. */
async function claim(id: unknown): Promise<boolean> {
  const result = await StaffInvite.updateOne({ _id: id, usedAt: null, revokedAt: null }, { $set: { usedAt: new Date() } });
  return result.modifiedCount === 1;
}
