import { Schema, model, InferSchemaType } from 'mongoose';

const messageSchema = new Schema(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: 'ChatSession', required: true, index: true },
    ownerId: { type: String, required: true, index: true },
    role: { type: String, enum: ['user', 'assistant', 'system'], required: true },
    ciphertext: { type: Schema.Types.Mixed, required: true },
    language: { type: String, enum: ['en', 'rw'], required: true },
    risk: {
      level: { type: String, enum: ['low', 'moderate', 'high', 'crisis'], default: 'low' },
      score: { type: Number, default: 0 },
      signals: [String],
      modelVersion: String
    },
    meta: { type: Schema.Types.Mixed, default: {} }
  },
  { timestamps: true }
);

export type MessageDocument = InferSchemaType<typeof messageSchema>;
export const Message = model('Message', messageSchema);
