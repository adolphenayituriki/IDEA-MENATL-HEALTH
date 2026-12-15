import { Schema, model, InferSchemaType } from 'mongoose';

const likert = { type: Number, min: 1, max: 5, required: true };

/**
 * Pilot-evaluation questionnaire: the 10-item System Usability Scale (SUS)
 * plus user-acceptability items. One response per participant per version.
 */
const feedbackSchema = new Schema(
  {
    ownerId: { type: String, required: true, index: true },
    version: { type: String, required: true },
    language: { type: String, enum: ['en', 'rw'], required: true },
    sus: { type: [likert], validate: (value: number[]) => value.length === 10 },
    susScore: { type: Number, min: 0, max: 100, required: true },
    acceptability: {
      useful: likert,
      languageComfort: likert,
      feltSafe: likert,
      trustPrivacy: likert,
      wouldRecommend: likert
    },
    featuresUsed: [{ type: String }],
    commentCiphertext: { type: Schema.Types.Mixed, default: null }
  },
  { timestamps: true }
);

feedbackSchema.index({ ownerId: 1, version: 1 }, { unique: true });

export type FeedbackDocument = InferSchemaType<typeof feedbackSchema>;
export const Feedback = model('Feedback', feedbackSchema);

/** Standard SUS scoring: odd items contribute (x-1), even items (5-x); sum × 2.5. */
export function computeSusScore(answers: number[]): number {
  if (answers.length !== 10) throw new Error('SUS requires exactly 10 answers');
  const sum = answers.reduce((total, answer, index) => total + (index % 2 === 0 ? answer - 1 : 5 - answer), 0);
  return sum * 2.5;
}
