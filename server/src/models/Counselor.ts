import { Schema, model, InferSchemaType } from 'mongoose';

const counselorSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    displayName: { type: String, required: true },
    title: { type: String, required: true },
    // A counsellor may write the bio in one language only; the other then falls back to it.
    bio: {
      en: { type: String, default: '' },
      rw: { type: String, default: '' }
    },
    languages: [{ type: String, enum: ['en', 'rw'] }],
    specialties: [String],
    verified: { type: Boolean, default: false },
    acceptingRequests: { type: Boolean, default: true },
    responseTimeHours: { type: Number, default: 48 },
    // Profile photo, a small square made on the counsellor's device. Not loaded with the profile:
    // it is served on its own address, and photoUpdatedAt changes that address when it changes.
    photo: {
      data: { type: Buffer, select: false },
      contentType: { type: String, select: false }
    },
    photoUpdatedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

export type CounselorDocument = InferSchemaType<typeof counselorSchema>;
export const Counselor = model('Counselor', counselorSchema);
