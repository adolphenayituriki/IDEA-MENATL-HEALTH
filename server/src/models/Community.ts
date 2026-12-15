import { Schema, model, InferSchemaType } from 'mongoose';

const localizedTextSchema = new Schema(
  {
    en: { type: String, required: true },
    rw: { type: String, required: true }
  },
  { _id: false }
);

const communitySchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, index: true },
    name: { type: localizedTextSchema, required: true },
    description: { type: localizedTextSchema, required: true },
    rules: [{ type: localizedTextSchema, required: true }],
    displayColor: { type: String, default: '#2563eb' },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

export type CommunityDocument = InferSchemaType<typeof communitySchema>;
export const Community = model('Community', communitySchema);
