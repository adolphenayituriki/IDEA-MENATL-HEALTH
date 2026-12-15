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
    pinned: { type: Boolean, default: false }
  },
  { timestamps: true }
);

export type PostDocument = InferSchemaType<typeof postSchema>;
export const Post = model('Post', postSchema);
