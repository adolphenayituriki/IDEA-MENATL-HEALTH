import { ChatSession } from '../models/ChatSession.js';
import { Consent } from '../models/Consent.js';
import { CounselingRequest } from '../models/CounselingRequest.js';
import { JournalEntry } from '../models/JournalEntry.js';
import { Message } from '../models/Message.js';
import { MoodEntry } from '../models/MoodEntry.js';
import { Post } from '../models/Post.js';
import { GroupMember } from '../models/GroupMember.js';
import { ResearchEvent } from '../models/ResearchEvent.js';
import { SafetyEvent } from '../models/SafetyEvent.js';
import { Feedback } from '../models/Feedback.js';
import { moveDonations, withdrawLearning } from './learningService.js';

type OneEachModel = typeof Consent | typeof Feedback | typeof MoodEntry;

/**
 * Some records allow one per person (a consent or feedback per version, a mood per day).
 * Where both sides have one, keep the newer and drop the other, so the move cannot clash.
 */
async function resolveOnePerOwner(model: OneEachModel, field: 'version' | 'date', fromOwnerId: string, toOwnerId: string) {
  const incoming = await (model as typeof Consent).find({ ownerId: fromOwnerId }).lean<Array<Record<string, unknown>>>();
  for (const doc of incoming) {
    const existing = await (model as typeof Consent)
      .findOne({ ownerId: toOwnerId, [field]: doc[field] })
      .lean<Record<string, unknown> | null>();
    if (!existing) continue;
    const time = (value: unknown) => (value instanceof Date ? value.getTime() : 0);
    const incomingIsNewer = time(doc.updatedAt ?? doc.createdAt) > time(existing.updatedAt ?? existing.createdAt);
    await (model as typeof Consent).deleteOne({ _id: incomingIsNewer ? existing._id : doc._id });
  }
}

export async function migrateOwnerData(fromOwnerId: string, toOwnerId: string): Promise<void> {
  await resolveOnePerOwner(Consent, 'version', fromOwnerId, toOwnerId);
  await resolveOnePerOwner(Feedback, 'version', fromOwnerId, toOwnerId);
  await resolveOnePerOwner(MoodEntry, 'date', fromOwnerId, toOwnerId);
  // Carry the anonymous session's support/report marks on other people's posts over to the account.
  await Post.updateMany({ reactedBy: fromOwnerId }, { $addToSet: { reactedBy: toOwnerId } });
  await Post.updateMany({ reactedBy: fromOwnerId }, { $pull: { reactedBy: fromOwnerId } });
  await Post.updateMany({ reportedBy: fromOwnerId }, { $addToSet: { reportedBy: toOwnerId } });
  await Post.updateMany({ reportedBy: fromOwnerId }, { $pull: { reportedBy: fromOwnerId } });
  // Group names: where the account already has a place in the same group, it keeps its own.
  const accountGroups = await GroupMember.find({ ownerId: toOwnerId }).select('communityId').lean();
  await GroupMember.deleteMany({ ownerId: fromOwnerId, communityId: { $in: accountGroups.map((member) => member.communityId) } });
  await Promise.all([
    moveDonations(fromOwnerId, toOwnerId),
    GroupMember.updateMany({ ownerId: fromOwnerId }, { $set: { ownerId: toOwnerId } }),
    ChatSession.updateMany({ ownerId: fromOwnerId }, { $set: { ownerId: toOwnerId } }),
    Message.updateMany({ ownerId: fromOwnerId }, { $set: { ownerId: toOwnerId } }),
    JournalEntry.updateMany({ ownerId: fromOwnerId }, { $set: { ownerId: toOwnerId } }),
    MoodEntry.updateMany({ ownerId: fromOwnerId }, { $set: { ownerId: toOwnerId } }),
    Post.updateMany({ ownerId: fromOwnerId }, { $set: { ownerId: toOwnerId } }),
    CounselingRequest.updateMany({ ownerId: fromOwnerId }, { $set: { ownerId: toOwnerId } }),
    SafetyEvent.updateMany({ ownerId: fromOwnerId }, { $set: { ownerId: toOwnerId } }),
    Consent.updateMany({ ownerId: fromOwnerId }, { $set: { ownerId: toOwnerId } }),
    ResearchEvent.updateMany({ ownerId: fromOwnerId }, { $set: { ownerId: toOwnerId } }),
    Feedback.updateMany({ ownerId: fromOwnerId }, { $set: { ownerId: toOwnerId } })
  ]);
}

export async function deleteOwnerData(ownerId: string): Promise<void> {
  // Remove this person's support and report marks from other people's posts.
  await Post.updateMany({ reactedBy: ownerId }, { $pull: { reactedBy: ownerId }, $inc: { reactions: -1 } });
  await Post.updateMany({ reportedBy: ownerId }, { $pull: { reportedBy: ownerId } });
  await Promise.all([
    withdrawLearning(ownerId),
    ChatSession.deleteMany({ ownerId }),
    Message.deleteMany({ ownerId }),
    JournalEntry.deleteMany({ ownerId }),
    MoodEntry.deleteMany({ ownerId }),
    Post.deleteMany({ ownerId }),
    GroupMember.deleteMany({ ownerId }),
    CounselingRequest.deleteMany({ ownerId }),
    SafetyEvent.deleteMany({ ownerId }),
    Consent.deleteMany({ ownerId }),
    ResearchEvent.deleteMany({ ownerId }),
    Feedback.deleteMany({ ownerId })
  ]);
}
