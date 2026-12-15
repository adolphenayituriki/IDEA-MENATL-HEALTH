import { Schema, model, InferSchemaType } from 'mongoose';

const moodEntrySchema = new Schema(
  {
    ownerId: { type: String, required: true, index: true },
    date: { type: String, required: true, index: true },
    score: { type: Number, required: true, min: 1, max: 5 },
    energy: { type: Number, min: 1, max: 5 },
    noteCiphertext: { type: Schema.Types.Mixed, default: null },
    // What the person said was affecting their mood (school, sleep...), encrypted like the note.
    factorsCiphertext: { type: Schema.Types.Mixed, default: null }
  },
  { timestamps: true }
);

moodEntrySchema.index({ ownerId: 1, date: 1 }, { unique: true });

export type MoodEntryDocument = InferSchemaType<typeof moodEntrySchema>;
export const MoodEntry = model('MoodEntry', moodEntrySchema);
