import { Schema, model, InferSchemaType } from 'mongoose';

const counselingRequestSchema = new Schema(
  {
    ownerId: { type: String, required: true, index: true },
    counselorId: { type: Schema.Types.ObjectId, ref: 'Counselor', required: true, index: true },
    language: { type: String, enum: ['en', 'rw'], default: 'en' },
    urgency: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    ciphertext: { type: Schema.Types.Mixed, required: true },
    contactPreference: { type: String, enum: ['in_app', 'email'], default: 'in_app' },
    // Kept only so older requests still load; nothing writes it any more.
    emailHash: { type: String, default: null },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'declined', 'completed'],
      default: 'pending',
      index: true
    },
    risk: {
      level: { type: String, enum: ['low', 'moderate', 'high', 'crisis'], default: 'low' },
      score: { type: Number, default: 0 }
    },
    // Topic words found in the opening message (no text), for the admin's topic counts.
    topics: { type: [String], default: [] },
    // The counsellor's view of the AI's risk level for this conversation (feeds the model reports).
    riskReview: {
      aiLevel: { type: String, enum: ['low', 'moderate', 'high', 'crisis', null], default: null },
      level: { type: String, enum: ['low', 'moderate', 'high', 'crisis', null], default: null },
      reviewedAt: { type: Date, default: null }
    },
    // Legacy single response (kept readable for requests created before threads existed).
    responseCiphertext: { type: Schema.Types.Mixed, default: null },
    // Asynchronous conversation after the opening message, encrypted per message.
    thread: [
      new Schema(
        {
          author: { type: String, enum: ['user', 'counsellor'], required: true },
          ciphertext: { type: Schema.Types.Mixed, required: true },
          riskLevel: { type: String, enum: ['low', 'moderate', 'high', 'crisis'], default: 'low' },
          createdAt: { type: Date, default: Date.now }
        },
        { _id: true }
      )
    ],
    awaitingReplyFrom: { type: String, enum: ['user', 'counsellor', null], default: 'counsellor' },
    lastActivityAt: { type: Date, default: Date.now, index: true },
    resolvedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

export type CounselingRequestDocument = InferSchemaType<typeof counselingRequestSchema>;
export const CounselingRequest = model('CounselingRequest', counselingRequestSchema);
