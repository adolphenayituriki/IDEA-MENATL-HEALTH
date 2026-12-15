import { Schema, model, InferSchemaType } from 'mongoose';

const chatSessionSchema = new Schema(
  {
    ownerId: { type: String, required: true, index: true },
    language: { type: String, enum: ['en', 'rw'], default: 'en' },
    title: { type: String, default: 'New conversation' },
    // Short title taken from the first message. Encrypted like the messages themselves,
    // because it is the user's own words.
    titleCiphertext: { type: Schema.Types.Mixed, default: null },
    lastRiskLevel: {
      type: String,
      enum: ['low', 'moderate', 'high', 'crisis'],
      default: 'low'
    },
    escalated: { type: Boolean, default: false },
    archivedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

export type ChatSessionDocument = InferSchemaType<typeof chatSessionSchema>;
export const ChatSession = model('ChatSession', chatSessionSchema);
