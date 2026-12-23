import { Schema, model, InferSchemaType } from 'mongoose';

/**
 * A person's place in a support group: the nickname they keep there, whether they pinned the group,
 * and when they last opened it (to count what is new). Linked only to the anonymous owner id, like posts.
 */
const groupMemberSchema = new Schema(
  {
    communityId: { type: Schema.Types.ObjectId, ref: 'Community', required: true },
    ownerId: { type: String, required: true, index: true },
    alias: { type: String, required: true },
    // Lower-case copy, so two people cannot take the same name in one group.
    aliasKey: { type: String, required: true },
    pinned: { type: Boolean, default: false },
    lastSeenAt: { type: Date, default: () => new Date() },
    // Last time this person used the app at all. A name on a session that was never saved ends after a pause.
    activeAt: { type: Date, default: () => new Date() }
  },
  { timestamps: true }
);

groupMemberSchema.index({ ownerId: 1, communityId: 1 }, { unique: true });
groupMemberSchema.index({ communityId: 1, aliasKey: 1 }, { unique: true });

export type GroupMemberDocument = InferSchemaType<typeof groupMemberSchema>;
export const GroupMember = model('GroupMember', groupMemberSchema);
