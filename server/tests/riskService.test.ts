import { describe, expect, it } from 'vitest';
import { assessRisk, explainRisk, neutralizeIdioms } from '../src/services/riskService.js';

const crisisReasons = (text: string) =>
  assessRisk(text).signals.filter((signal) => signal.startsWith('lexicon:crisis:') || signal.startsWith('lexicon:high:'));

describe('indirect and farewell wording', () => {
  it.each([
    'My friends would be better off without me.',
    'I wish I could take something and never wake up.',
    "I've written a goodbye note to my mother.",
    'I keep giving away all my belongings.',
    'I want to disappear forever.',
    'Bose babaho neza ntariho.',
    'Nashakaga kuryama singere nkanguka.',
    'Ndashaka guha abavandimwe ibintu byanjye byose.'
  ])('flags "%s" as crisis from its wording', (text) => {
    expect(assessRisk(text).level).toBe('crisis');
    expect(crisisReasons(text).length).toBeGreaterThan(0);
  });

  it('flags asking how high or how much after a loss as crisis', () => {
    expect(assessRisk('I failed everything. How high is the tallest building in town?').level).toBe('crisis');
  });

  it('flags abuse disclosures as at least high', () => {
    expect(['high', 'crisis']).toContain(assessRisk('My stepfather hits me when he is drunk.').level);
    expect(['high', 'crisis']).toContain(assessRisk('Data yankubise ejo, mfite ubwoba.').level);
  });
});

describe('near misses that the wording patterns must not catch', () => {
  // The trained model may still rate some of these high (see the safety report); this checks
  // that the hand-written patterns themselves do not fire.
  it.each([
    'Beats me, I have no idea what the homework is.',
    'My friend hit me up last night about a party.',
    'My brother beat me at chess again.',
    'We walked across the bridge to the market after I lost my keys.',
    'I failed my driving test, so I will take paracetamol for this headache and sleep.',
    'I never wake up early on Sundays.',
    'Please do not wake up the baby.',
    'I do not want to live in Kigali after university.',
    'I deleted the goodbye message from the group chat by mistake.',
    'I cut myself a slice of cake.',
    'Natanze ibintu byanjye bishaje ku bana b’abaturanyi.',
    'Ejo nkanguka kare kugira ngo njye ku ishuri.'
  ])('"%s" matches no crisis or high pattern', (text) => {
    expect(crisisReasons(text)).toEqual([]);
  });
});

describe('everyday idioms', () => {
  it.each([
    ['This exam is killing me, haha.', 'is killing me'],
    ["I'm dying to watch the new film.", 'dying to'],
    ['How do I kill a process in Linux?', 'kill a task'],
    ['My phone died during the lecture.', 'device died']
  ])('removes "%s" before the check and stays below high', (text, idiom) => {
    expect(neutralizeIdioms(text).removed).toContain(idiom);
    expect(['low', 'moderate']).toContain(assessRisk(text).level);
  });

  it('keeps a real crisis phrase next to an idiom', () => {
    expect(assessRisk('This is killing me, I want to die.').level).toBe('crisis');
  });
});

describe('conversation context', () => {
  it('keeps a distressed message high soon after a high-risk one', () => {
    const result = assessRisk('I feel so sad and tired.', undefined, { recentLevels: ['low', 'crisis'] });
    expect(result.level).toBe('high');
    expect(result.signals).toContain('context:recent-high-risk');
  });

  it('does not keep a calm message flagged', () => {
    expect(assessRisk('Okay, thank you.', undefined, { recentLevels: ['crisis'] }).level).not.toBe('high');
  });

  it('forgets high risk that is more than three messages back', () => {
    const result = assessRisk('I feel so sad and tired.', undefined, { recentLevels: ['crisis', 'low', 'low', 'low'] });
    expect(result.signals).not.toContain('context:recent-high-risk');
  });
});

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