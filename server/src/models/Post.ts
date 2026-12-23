import { Schema, model, InferSchemaType } from 'mongoose';

const postSchema = new Schema(
  {
    communityId: { type: Schema.Types.ObjectId, ref: 'Community', required: true, index: true },
    ownerId: { type: String, required: true, index: true },
    alias: { type: String, required: true },
    ciphertext: { type: Schema.Types.Mixed, required: true },
    status: {
      type: String,
      enum: ['pending', 'published', 'removed'],
      default: 'pending',
      index: true
    },
    risk: {
      level: { type: String, enum: ['low', 'moderate', 'high', 'crisis'], default: 'low' },
      score: { type: Number, default: 0 }
    },
    // A reply points at a published post in the same community.
    replyToId: { type: Schema.Types.ObjectId, ref: 'Post', default: null },
    reports: { type: Number, default: 0 },
    reactions: { type: Number, default: 0 },
    // Owner IDs are kept server-side only so each person can support or report a post once.
    reactedBy: { type: [String], default: [] },
    reportedBy: { type: [String], default: [] },
    moderatedBy: { type: String, default: null },
    moderatedAt: { type: Date, default: null },
    pinned: { type: Boolean, default: false },
    // Who wrote it: a peer (anonymous nickname) or a counsellor / the Nzigira team (shown by name, with a badge).
    authorRole: { type: String, enum: ['member', 'counsellor', 'team'], default: 'member' },
    // Set when the safety check hid the post: by the word rules at once, or by the AI review just after.
    autoModeration: {
      by: { type: String, enum: ['rules', 'ai', null], default: null },
      reason: { type: String, default: null },
      at: { type: Date, default: null }
    },
    // A counsellor's reply to a post still held for review: only that post's author sees it until it is approved.
    privateTo: { type: String, default: null, index: true },
    // The author of the post this replies to, so they can be told someone answered. Never sent to the app.
    notifyOwnerId: { type: String, default: null, index: true },
    notifySeenAt: { type: Date, default: null },
    // Set when the author changed the message after posting; shown as "edited".
    editedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

export type PostDocument = InferSchemaType<typeof postSchema>;
export const Post = model('Post', postSchema);
