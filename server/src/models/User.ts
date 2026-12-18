import { Schema, model, InferSchemaType } from 'mongoose';

const userSchema = new Schema(
  {
    publicId: { type: String, required: true, unique: true, index: true },
    emailHash: { type: String, unique: true, sparse: true, index: true },
    // Staff only: encrypted email for transactional notifications (invites/reset handled separately). Never for people seeking help.
    emailCiphertext: { type: Schema.Types.Mixed, select: false },
    passwordHash: { type: String, select: false },
    // Private-key accounts: no email, only a keyed hash of a random key plus a hashed PIN.
    keyHash: { type: String, unique: true, sparse: true, index: true },
    pinHash: { type: String, select: false },
    pinFailures: { type: Number, default: 0, select: false },
    pinLockedUntil: { type: Date, default: null, select: false },
    role: { type: String, enum: ['user', 'counsellor', 'admin'], default: 'user' },
    language: { type: String, enum: ['en', 'rw'], default: 'en' },
    // Staff only: a masked email ("a***@example.com") so the admin can tell accounts apart.
    emailHint: { type: String },
    // Staff whose access the admin has paused cannot sign in; existing sessions stop working.
    disabledAt: { type: Date, default: null },
    lastSeenAt: { type: Date, default: Date.now },
    deletedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

export type UserDocument = InferSchemaType<typeof userSchema>;
export const User = model('User', userSchema);
