import { describe, expect, it } from 'vitest';
import { assessRisk, explainRisk } from '../src/services/riskService.js';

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

describe('explainRisk', () => {
  it('names the crisis phrases found in the message', () => {
    const explanation = explainRisk(assessRisk('I want to die and I do not see any reason to live.'));
    expect(explanation.basis).toBe('phrases');
    expect(explanation.phrases).toContain('want to die');
  });

  it('names high-level phrases when no crisis phrase is present', () => {
    const result = assessRisk('I feel hopeless and worthless lately.');
    expect(result.level).toBe('high');
    const explanation = explainRisk(result);
    expect(explanation.basis).toBe('phrases');
    expect(explanation.phrases).toEqual(expect.arrayContaining(['hopeless', 'worthless']));
  });

  it('reports the model confidence when only the model decided', () => {
    const explanation = explainRisk({ level: 'high', signals: ['model:high:0.62'] });
    expect(explanation).toEqual({ basis: 'model', phrases: [], modelConfidence: 0.62 });
  });

  it('gives no reason for low risk and ignores negated phrases', () => {
    expect(explainRisk(assessRisk('I had a calm day with friends.')).basis).toBe('none');
    expect(explainRisk({ level: 'moderate', signals: ['negated:crisis:suicide'] }).phrases).toEqual([]);
  });
});

describe('everyday requests', () => {
  // Ordinary messages to a counselling service must not trigger the safety note. These were
  // rated high or crisis before stop words were removed from the model's features.
  // Known remaining false alarm: "I want to learn how to manage my time better" (matches "better without me").
  const everyday = [
    'I would like help planning my study time.',
    'Hello, I want to talk to someone.',
    'Can you help me with my exams?',
    'I want advice about choosing a career.',
    'Please help me choose a university course.',
    'I want to start a small business after school.',
    'I want to know more about this app.',
    'Muraho, ndashaka kuganira n umujyanama.'
  ];
  it.each(everyday)('does not flag "%s" as high or crisis', (text) => {
    expect(['low', 'moderate']).toContain(assessRisk(text).level);
  });
});