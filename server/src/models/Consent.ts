import { Schema, model, InferSchemaType } from 'mongoose';

const consentSchema = new Schema(
  {
    ownerId: { type: String, required: true, index: true },
    version: { type: String, required: true },
    acceptedAt: { type: Date, required: true },
    analyticsOptIn: { type: Boolean, default: false },
    // "Help Nzigira learn": donate de-identified messages to improve the AI. Off unless chosen.
    learningOptIn: { type: Boolean, default: false },
    emergencyUnderstanding: { type: Boolean, default: true }
  },
  { timestamps: true }
);

consentSchema.index({ ownerId: 1, version: 1 }, { unique: true });

export type ConsentDocument = InferSchemaType<typeof consentSchema>;
export const Consent = model('Consent', consentSchema);
