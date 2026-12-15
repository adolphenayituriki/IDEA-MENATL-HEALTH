import { Schema, model, InferSchemaType } from 'mongoose';

const counselorSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    displayName: { type: String, required: true },
    title: { type: String, required: true },
    bio: {
      en: { type: String, required: true },
      rw: { type: String, required: true }
    },
    languages: [{ type: String, enum: ['en', 'rw'] }],
    specialties: [String],
    verified: { type: Boolean, default: false },
    acceptingRequests: { type: Boolean, default: true },
    responseTimeHours: { type: Number, default: 48 }
  },
  { timestamps: true }
);

export type CounselorDocument = InferSchemaType<typeof counselorSchema>;
export const Counselor = model('Counselor', counselorSchema);
