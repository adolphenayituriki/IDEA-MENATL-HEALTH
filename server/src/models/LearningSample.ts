import { Schema, model, InferSchemaType } from 'mongoose';

const levels = ['low', 'moderate', 'high', 'crisis'];

/**
 * A message someone chose to donate ("Help Urumuri learn", off by default) so the risk model can
 * be retrained and checked against counsellors' judgement. Holds no account or session id:
 * - text: scrubbed of emails, links, phone/ID numbers and handles, then encrypted;
 * - donorHash: a keyed hash of the donor's id, only so their samples can be deleted when they
 *   withdraw or delete their data; it cannot be turned back into the id;
 * - groupKey: a keyed hash of the conversation, so a counsellor's review can find its sample.
 * Never shown in the web app: the admin sees counts only; text leaves only via the offline export.
 */
const learningSampleSchema = new Schema(
  {
    donorHash: { type: String, required: true, index: true },
    groupKey: { type: String, required: true, index: true },
    // A keyed hash of the message itself, so the person's rating of the reply can find it.
    itemKey: { type: String, default: null, index: true },
    source: { type: String, enum: ['chat', 'counselling'], required: true },
    language: { type: String, enum: ['en', 'rw'], required: true },
    ciphertext: { type: Schema.Types.Mixed, required: true },
    modelRisk: {
      level: { type: String, enum: levels, required: true },
      score: { type: Number, default: 0 },
      modelVersion: { type: String, default: null }
    },
    // A counsellor's view of the risk level, from the review on the counselling desk.
    humanLabel: { type: String, enum: [...levels, null], default: null },
    labelledAt: { type: Date, default: null },
    // The person's own rating of the companion's reply to this message.
    replyHelpful: { type: Boolean, default: null },
    // Kept for two years at most, then removed automatically.
    expiresAt: { type: Date, required: true }
  },
  { timestamps: true }
);

learningSampleSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type LearningSampleDocument = InferSchemaType<typeof learningSampleSchema>;
export const LearningSample = model('LearningSample', learningSampleSchema);
