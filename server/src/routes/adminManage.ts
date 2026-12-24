import { Router } from 'express';
import { z } from 'zod';
import { CrisisContact } from '../models/CrisisContact.js';
import { Community } from '../models/Community.js';
import { Post } from '../models/Post.js';
import { GroupMember } from '../models/GroupMember.js';
import { User } from '../models/User.js';
import { Counselor } from '../models/Counselor.js';
import { CounselingRequest } from '../models/CounselingRequest.js';
import { StaffInvite } from '../models/StaffInvite.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { validateBody } from '../middleware/validation.js';
import { requireRole } from '../middleware/auth.js';
import { decryptEmail, preferredLanguage, sendInBackground, sendNewCounselingRequestEmail } from '../services/mailService.js';

/**
 * The admin's tools for the rest of the system: crisis contacts, peer groups and removing a
 * counsellor. People's own data (chats, journals, moods) is deliberately not reachable here.
 */
export const adminManageRouter = Router();
adminManageRouter.use(requireRole('admin'));

const objectId = /^[a-f\d]{24}$/i;
const OPEN_STATUSES: Array<'pending' | 'accepted'> = ['pending', 'accepted'];

const localized = (min: number, max: number) =>
  z.object({ en: z.string().trim().min(min).max(max), rw: z.string().trim().min(min).max(max) });

function checkId(id: string, what: string) {
  if (!objectId.test(id)) throw new ApiError(404, `${what} not found.`, 'not_found');
}

// ---------------------------------------------------------------------------------------------
// Crisis contacts
// ---------------------------------------------------------------------------------------------

const contactFields = {
  name: z.string().trim().min(2).max(80),
  phone: z
    .string()
    .trim()
    .min(2)
    .max(30)
    .regex(/^[+\d][\d\s-]*$/, 'Use digits, spaces, "-" and an optional leading "+".'),
  description: localized(2, 300),
  category: z.enum(['emergency', 'health', 'counselling', 'child', 'gbv']),
  sourceUrl: z.string().trim().url().max(300),
  // Checked against the time of each request, not the time the server started.
  verifiedAt: z.coerce.date().refine((date) => date.getTime() <= Date.now() + 24 * 60 * 60_000, 'The check date cannot be in the future.'),
  priority: z.number().int().min(0).max(1000),
  active: z.boolean()
};
const contactCreateSchema = z.object({ ...contactFields, priority: contactFields.priority.default(100), active: contactFields.active.default(true) });
const contactUpdateSchema = z.object(contactFields).partial();

function serializeContact(contact: any) {
  return {
    id: String(contact._id),
    name: contact.name,
    phone: contact.phone,
    description: { en: contact.description?.en ?? '', rw: contact.description?.rw ?? '' },
    category: contact.category,
    sourceUrl: contact.sourceUrl,
    verifiedAt: contact.verifiedAt,
    priority: contact.priority ?? 100,
    active: contact.active !== false,
    updatedAt: contact.updatedAt
  };
}

/** The crisis page must never be empty: refuse to hide or delete the last visible contact. */
async function assertAnotherActiveContact(id: string) {
  const others = await CrisisContact.countDocuments({ _id: { $ne: id }, active: true });
  if (others === 0) {
    throw new ApiError(409, 'This is the last visible crisis contact. Add or show another one first, so the crisis page is never empty.', 'last_contact');
  }
}

adminManageRouter.get(
  '/crisis-contacts',
  asyncHandler(async (_req, res) => {
    const contacts = await CrisisContact.find().sort({ active: -1, priority: 1, createdAt: 1 }).lean();
    res.json(contacts.map(serializeContact));
  })
);

adminManageRouter.post(
  '/crisis-contacts',
  validateBody(contactCreateSchema),
  asyncHandler(async (req, res) => {
    const contact = await CrisisContact.create(req.body as z.infer<typeof contactCreateSchema>);
    res.status(201).json(serializeContact(contact));
  })
);

adminManageRouter.patch(
  '/crisis-contacts/:id',
  validateBody(contactUpdateSchema),
  asyncHandler(async (req, res) => {
    checkId(req.params.id, 'Crisis contact');
    const update = req.body as z.infer<typeof contactUpdateSchema>;
    if (Object.keys(update).length === 0) throw new ApiError(400, 'Nothing to change.', 'empty_update');
    const contact = await CrisisContact.findById(req.params.id);
    if (!contact) throw new ApiError(404, 'Crisis contact not found.', 'not_found');
    if (update.active === false && contact.active) await assertAnotherActiveContact(req.params.id);
    contact.set(update);
    await contact.save();
    res.json(serializeContact(contact));
  })
);

adminManageRouter.delete(
  '/crisis-contacts/:id',
  asyncHandler(async (req, res) => {
    checkId(req.params.id, 'Crisis contact');
    const contact = await CrisisContact.findById(req.params.id);
    if (!contact) throw new ApiError(404, 'Crisis contact not found.', 'not_found');
    if (contact.active) await assertAnotherActiveContact(req.params.id);
    await contact.deleteOne();
    res.json({ ok: true });
  })
);

// ---------------------------------------------------------------------------------------------
// Peer groups
// ---------------------------------------------------------------------------------------------

const communityFields = {
  name: localized(2, 60),
  description: localized(2, 300),
  rules: z.array(localized(2, 200)).max(10),
  displayColor: z.string().regex(/^#[0-9a-f]{6}$/i, 'Use a colour like #2563eb.'),
  isActive: z.boolean()
};
const communityCreateSchema = z.object({
  ...communityFields,
  rules: communityFields.rules.default([]),
  displayColor: communityFields.displayColor.default('#2563eb'),
  isActive: communityFields.isActive.default(true)
});
const communityUpdateSchema = z.object(communityFields).partial();

/** A web-address name from the English title: "Exam stress" becomes "exam-stress". */
export function slugify(text: string): string {
  const slug = text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '');
  return slug || 'group';
}

async function uniqueSlug(base: string): Promise<string> {
  let slug = base;
  for (let suffix = 2; await Community.exists({ slug }); suffix += 1) slug = `${base}-${suffix}`;
  return slug;
}

async function postCounts(): Promise<Map<string, { published: number; total: number }>> {
  const rows = await Post.aggregate<{ _id: unknown; total: number; published: number }>([
    {
      $group: {
        _id: '$communityId',
        total: { $sum: 1 },
        published: { $sum: { $cond: [{ $eq: ['$status', 'published'] }, 1, 0] } }
      }
    }
  ]);
  return new Map(rows.map((row) => [String(row._id), { published: row.published, total: row.total }]));
}

function serializeCommunity(community: any, counts?: { published: number; total: number }) {
  return {
    id: String(community._id),
    slug: community.slug,
    name: community.name,
    description: community.description,
    rules: (community.rules ?? []).map((rule: { en: string; rw: string }) => ({ en: rule.en, rw: rule.rw })),
    displayColor: community.displayColor,
    isActive: community.isActive !== false,
    postCount: counts?.published ?? 0,
    totalPosts: counts?.total ?? 0,
    createdAt: community.createdAt
  };
}

adminManageRouter.get(
  '/communities',
  asyncHandler(async (_req, res) => {
    const [communities, counts] = await Promise.all([Community.find().sort({ createdAt: 1, _id: 1 }).lean(), postCounts()]);
    res.json(communities.map((community) => serializeCommunity(community, counts.get(String(community._id)))));
  })
);

adminManageRouter.post(
  '/communities',
  validateBody(communityCreateSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof communityCreateSchema>;
    // The slug is the group's web address; it is set once so shared links keep working.
    const community = await Community.create({ ...body, slug: await uniqueSlug(slugify(body.name.en)) });
    res.status(201).json(serializeCommunity(community));
  })
);

adminManageRouter.patch(
  '/communities/:id',
  validateBody(communityUpdateSchema),
  asyncHandler(async (req, res) => {
    checkId(req.params.id, 'Group');
    const update = req.body as z.infer<typeof communityUpdateSchema>;
    if (Object.keys(update).length === 0) throw new ApiError(400, 'Nothing to change.', 'empty_update');
    const community = await Community.findById(req.params.id);
    if (!community) throw new ApiError(404, 'Group not found.', 'not_found');
    community.set(update);
    await community.save();
    const counts = await postCounts();
    res.json(serializeCommunity(community, counts.get(String(community._id))));
  })
);

adminManageRouter.delete(
  '/communities/:id',
  asyncHandler(async (req, res) => {
    checkId(req.params.id, 'Group');
    const community = await Community.findById(req.params.id);
    if (!community) throw new ApiError(404, 'Group not found.', 'not_found');
    // Posts belong to the group: they go with it, so nothing is left that no one can see or moderate.
    const { deletedCount } = await Post.deleteMany({ communityId: community._id });
    await GroupMember.deleteMany({ communityId: community._id });
    await community.deleteOne();
    res.json({ ok: true, deletedPosts: deletedCount });
  })
);

// ---------------------------------------------------------------------------------------------
// Removing a counsellor
// ---------------------------------------------------------------------------------------------

const deleteCounsellorSchema = z
  .object({
    /** What happens to conversations still open with this counsellor. */
    openRequests: z.enum(['reassign', 'close']).optional(),
    /** The counsellor profile that takes them over, when reassigning. */
    reassignTo: z.string().regex(objectId).optional()
  })
  .refine((body) => body.openRequests !== 'reassign' || body.reassignTo, {
    message: 'Choose the counsellor who takes over the open conversations.',
    path: ['reassignTo']
  });

adminManageRouter.delete(
  '/staff/:userId',
  validateBody(deleteCounsellorSchema),
  asyncHandler(async (req, res) => {
    const { openRequests, reassignTo } = req.body as z.infer<typeof deleteCounsellorSchema>;
    const user = await User.findOne({ publicId: req.params.userId, deletedAt: null });
    if (!user || user.role !== 'counsellor') throw new ApiError(404, 'Counsellor not found.', 'not_found');
    const profile = await Counselor.findOne({ userId: user._id });

    let moved = 0;
    let closed = 0;
    if (profile) {
      const openFilter = { counselorId: profile._id, status: { $in: OPEN_STATUSES } };
      const open = await CounselingRequest.find(openFilter).select('urgency').lean();
      if (open.length > 0 && !openRequests) {
        throw new ApiError(
          409,
          `This counsellor has ${open.length} open conversation${open.length === 1 ? '' : 's'}. Move them to another counsellor or close them first.`,
          'has_open_requests'
        );
      }
      if (open.length > 0 && openRequests === 'reassign') {
        const target = await Counselor.findOne({ _id: reassignTo, verified: true });
        const targetUser = target ? await User.findOne({ _id: target.userId, deletedAt: null, disabledAt: null }).select('+emailCiphertext').lean() : null;
        if (!target || !targetUser || String(target._id) === String(profile._id)) {
          throw new ApiError(400, 'Choose an approved counsellor whose access is not paused.', 'invalid_reassign');
        }
        moved = (await CounselingRequest.updateMany(openFilter, { $set: { counselorId: target._id, lastActivityAt: new Date() } })).modifiedCount;
        // Tell the new counsellor once, at the highest urgency among what they received.
        const urgency = open.some((item) => item.urgency === 'high') ? 'high' : open.some((item) => item.urgency === 'medium') ? 'medium' : 'low';
        const to = decryptEmail(targetUser.emailCiphertext);
        if (to) {
          const counselorName = target.displayName;
          const language = targetUser.language === 'rw' || targetUser.language === 'en' ? targetUser.language : preferredLanguage(target.languages);
          sendInBackground(() => sendNewCounselingRequestEmail({ to, counselorName, urgency, language, kind: 'request' }));
        }
      } else if (open.length > 0) {
        // Closed conversations stay readable for the person, who can then choose another counsellor.
        closed = (
          await CounselingRequest.updateMany(openFilter, { $set: { status: 'declined', resolvedAt: new Date(), awaitingReplyFrom: null } })
        ).modifiedCount;
      }
      await profile.deleteOne();
    }

    await StaffInvite.updateMany({ userId: user._id, usedAt: null, revokedAt: null }, { $set: { revokedAt: new Date() } });
    // The account record stays (so past conversations and safety reviews keep a valid reference)
    // but loses everything that could sign in or identify the person. The email can be invited again.
    await User.updateOne(
      { _id: user._id },
      { $set: { deletedAt: new Date(), disabledAt: new Date() }, $unset: { emailHash: 1, emailCiphertext: 1, passwordHash: 1, emailHint: 1 } }
    );
    res.json({ ok: true, moved, closed });
  })
);
