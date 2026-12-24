import { Schema, model, InferSchemaType } from 'mongoose';

/**
 * One-time links made by the admin: 'join' invites a new counsellor, 'reset' lets an existing
 * counsellor choose a new password. Only a hash of the link's secret is stored.
 */
const staffInviteSchema = new Schema(
  {
    tokenHash: { type: String, required: true, unique: true },
    kind: { type: String, enum: ['join', 'reset'], required: true },
    // join: the email the admin entered; the counsellor must type the same one to accept.
    emailHash: { type: String },
    emailHint: { type: String },
    displayName: { type: String },
    languages: [{ type: String, enum: ['en', 'rw'] }],
    // join: the language the admin chose for the email and the join page.
    emailLanguage: { type: String, enum: ['en', 'rw'] },
    // reset: whose password it resets.
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    createdBy: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

export type StaffInviteDocument = InferSchemaType<typeof staffInviteSchema>;
export const StaffInvite = model('StaffInvite', staffInviteSchema);
