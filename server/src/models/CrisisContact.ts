import { Schema, model, InferSchemaType } from 'mongoose';

const crisisContactSchema = new Schema(
  {
    name: { type: String, required: true },
    phone: { type: String, required: true },
    description: {
      en: { type: String, required: true },
      rw: { type: String, required: true }
    },
    category: {
      type: String,
      enum: ['emergency', 'health', 'counselling', 'child', 'gbv'],
      required: true
    },
    sourceUrl: { type: String, required: true },
    verifiedAt: { type: Date, required: true },
    priority: { type: Number, default: 100 },
    active: { type: Boolean, default: true }
  },
  { timestamps: true }
);

export type CrisisContactDocument = InferSchemaType<typeof crisisContactSchema>;
export const CrisisContact = model('CrisisContact', crisisContactSchema);
