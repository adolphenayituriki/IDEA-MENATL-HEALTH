import { describe, expect, it } from 'vitest';
import { assessRisk } from '../src/services/riskService.js';

describe('assessRisk', () => {
  it('flags explicit English suicide language as crisis', () => {
    const result = assessRisk('I want to die and I do not see any reason to live.');
    expect(result.level).toBe('crisis');
    expect(result.crisisDetected).toBe(true);
    expect(result.recommendedActions).toContain('show_local_contacts');
  });

  it('flags explicit Kinyarwanda suicide language as crisis', () => {
    const result = assessRisk('Ndashaka gupfa kandi sinkishoboye.');
    expect(result.level).toBe('crisis');
    expect(result.signals.some((signal) => signal.startsWith('lexicon:crisis:'))).toBe(true);
  });

  it('flags severe hopelessness as high risk', () => {
    const result = assessRisk('I feel completely hopeless and trapped, like a burden to everyone.');
    expect(result.level).toBe('high');
  });

  it('flags everyday distress as moderate', () => {
    const result = assessRisk('I feel anxious and overwhelmed about my exams.');
    expect(['moderate', 'high']).toContain(result.level);
  });

  it('keeps a positive check-in at low risk', () => {
    const result = assessRisk('I had a good day today and felt grateful for my friends.');
    expect(result.level).toBe('low');
  });

  it('does not treat negated suicide language as an active crisis', () => {
    const result = assessRisk('I am safe now and I do not want to die.');
    expect(result.level).not.toBe('crisis');
  });

  it('returns a bounded score and model version', () => {
    const result = assessRisk('I feel a little lonely today.');
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(1);
    expect(result.modelVersion.length).toBeGreaterThan(0);
  });
});
