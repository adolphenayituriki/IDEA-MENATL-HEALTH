import { Schema, model, InferSchemaType } from 'mongoose';

const safetyEventSchema = new Schema(
  {
    ownerId: { type: String, required: true, index: true },
    type: {
      type: String,
      enum: ['risk_detected', 'crisis_shown', 'handoff_requested', 'moderation_flag', 'data_delete'],
      required: true,
      index: true
    },
    level: {
      type: String,
      enum: ['low', 'moderate', 'high', 'crisis'],
      default: 'low'
    },
    source: { type: String, required: true },
    details: { type: Schema.Types.Mixed, default: {} },
    // Human oversight: a counsellor reviews each automated indicator. The reviewer's
    // level is the reference label used to measure real-world precision of the model.
    review: {
      status: { type: String, enum: ['open', 'confirmed', 'corrected', 'dismissed'], default: 'open', index: true },
      reviewerLevel: { type: String, enum: ['low', 'moderate', 'high', 'crisis', null], default: null },
      action: {
        type: String,
        enum: ['none', 'contacted_user', 'referred', 'monitoring', null],
        default: null
      },
      note: { type: String, default: null, maxlength: 1000 },
      reviewedBy: { type: String, default: null },
      reviewedAt: { type: Date, default: null }
    }
  },
  { timestamps: true }
);

export type SafetyEventDocument = InferSchemaType<typeof safetyEventSchema>;
export const SafetyEvent = model('SafetyEvent', safetyEventSchema);
