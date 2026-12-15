import { Schema, model, InferSchemaType } from 'mongoose';

const journalEntrySchema = new Schema(
  {
    ownerId: { type: String, required: true, index: true },
    promptId: { type: String, required: true },
    prompt: { type: String, required: true },
    ciphertext: { type: Schema.Types.Mixed, required: true },
    mood: { type: Number, min: 1, max: 5 },
    tags: [String],
    risk: {
      level: { type: String, enum: ['low', 'moderate', 'high', 'crisis'], default: 'low' },
      score: { type: Number, default: 0 }
    }
  },
  { timestamps: true }
);

export type JournalEntryDocument = InferSchemaType<typeof journalEntrySchema>;
export const JournalEntry = model('JournalEntry', journalEntrySchema);
