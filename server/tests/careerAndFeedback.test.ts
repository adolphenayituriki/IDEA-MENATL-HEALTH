import { describe, expect, it } from 'vitest';
import { computeSusScore } from '../src/models/Feedback.js';
import { careerInterests, careerOptions, generateCareerGuidance } from '../src/services/careerService.js';
import { assessRisk } from '../src/services/riskService.js';

describe('computeSusScore', () => {
  it('scores the best possible answers as 100 and the worst as 0', () => {
    expect(computeSusScore([5, 1, 5, 1, 5, 1, 5, 1, 5, 1])).toBe(100);
    expect(computeSusScore([1, 5, 1, 5, 1, 5, 1, 5, 1, 5])).toBe(0);
  });

  it('scores all-neutral answers as 50', () => {
    expect(computeSusScore(new Array(10).fill(3))).toBe(50);
  });

  it('rejects an incomplete questionnaire', () => {
    expect(() => computeSusScore([3, 3, 3])).toThrow();
  });
});

describe('career guidance', () => {
  it('offers every interest in both languages', () => {
    for (const language of ['en', 'rw'] as const) {
      const options = careerOptions(language);
      expect(options.interests).toHaveLength(careerInterests.length);
      for (const interest of options.interests) expect(interest.label.trim().length).toBeGreaterThan(0);
    }
  });

  it('returns localized pathways, next steps and a disclaimer', async () => {
    const result = await generateCareerGuidance({
      interests: ['technology', 'business'],
      educationLevel: 'secondary',
      language: 'rw',
      assessment: null
    });
    expect(result.pathways.map((pathway) => pathway.id)).toEqual(['technology', 'business']);
    expect(result.pathways[0].careers.length).toBeGreaterThan(0);
    expect(result.nextSteps.length).toBeGreaterThan(0);
    expect(result.disclaimer.length).toBeGreaterThan(0);
    expect(result.wellbeingNote).toBeNull();
    expect(result.provider).toBe('local');
  });

  it('adds a wellbeing note when the user shares a worry', async () => {
    const concern = 'I am stressed and anxious because I do not know what to study.';
    const result = await generateCareerGuidance({
      interests: ['teaching'],
      educationLevel: 'not_in_school',
      concern,
      language: 'en',
      assessment: assessRisk(concern)
    });
    expect(result.wellbeingNote).toContain('counsellor');
  });
});
