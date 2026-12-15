import { Schema, model, InferSchemaType } from 'mongoose';

const researchEventSchema = new Schema(
  {
    ownerId: { type: String, required: true, index: true },
    event: { type: String, required: true, index: true },
    feature: { type: String, default: null },
    language: { type: String, enum: ['en', 'rw'], default: 'en' },
    riskLevel: { type: String, enum: ['low', 'moderate', 'high', 'crisis'], default: 'low' },
    meta: { type: Schema.Types.Mixed, default: {} }
  },
  { timestamps: true }
);

export type ResearchEventDocument = InferSchemaType<typeof researchEventSchema>;
export const ResearchEvent = model('ResearchEvent', researchEventSchema);
