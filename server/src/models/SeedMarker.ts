import { Schema, model } from 'mongoose';

/**
 * Remembers starter content that was added once to an existing database (for example a support group
 * added after launch), so the seed never adds it again after the admin hides or deletes it.
 */
const seedMarkerSchema = new Schema(
  {
    key: { type: String, required: true, unique: true }
  },
  { timestamps: true }
);

export const SeedMarker = model('SeedMarker', seedMarkerSchema);
