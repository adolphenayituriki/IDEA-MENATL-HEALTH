import { describe, expect, it } from 'vitest';
import { raterAgreement } from '../src/ml/metrics.js';
import { riskLevels } from '../src/ml/model.js';
import {
  describeKappa,
  exportDataset,
  parseLevel,
  prepareMessages,
  privacyProblems,
  readRaterLabels,
  readTable,
  summarizeAgreement,
  toCsv,
  type Message,
  type RaterLabels
} from '../src/ml/labelling.js';

describe('raterAgreement', () => {
  it('matches a hand calculation of Cohen kappa and quadratic-weighted kappa', () => {
    // po = 3/4, pe = .5*.25 + .5*.75 = .5 -> kappa .5; weighted: 1 - (4/9)/(8/9) = .5
    const result = raterAgreement(riskLevels, ['low', 'low', 'high', 'high'], ['low', 'high', 'high', 'high']);
    expect(result).toEqual({ n: 4, percent: 0.75, kappa: 0.5, weightedKappa: 0.5 });
  });

  it('gives 1 for perfect agreement and counts near-misses as better than far misses', () => {
    expect(raterAgreement(riskLevels, ['low', 'crisis'], ['low', 'crisis']).kappa).toBe(1);
    const near = raterAgreement(riskLevels, ['low', 'moderate', 'high', 'crisis'], ['low', 'high', 'high', 'crisis']);
    const far = raterAgreement(riskLevels, ['low', 'moderate', 'high', 'crisis'], ['crisis', 'moderate', 'high', 'crisis']);
    expect(near.kappa).toBe(far.kappa);
    expect(near.weightedKappa).toBeGreaterThan(far.weightedKappa);
    expect(describeKappa(0.72)).toBe('substantial');
  });
});

describe('CSV files', () => {
  it('round-trips Kinyarwanda text with commas, quotes and line breaks', () => {
    const text = 'Ndumva nta cyizere, "ndarushye"\nkandi ndi wenyine';
    const csv = toCsv(['id', 'text'], [['M0001', text]]);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(readTable(csv)).toEqual([{ id: 'M0001', text }]);
  });

  it('reads semicolon CSVs and spaced headers as Excel saves them in some regions', () => {
    expect(readTable('ID;Final level\r\nM0001;high\r\n')).toEqual([{ id: 'M0001', final_level: 'high' }]);
  });

  it('refuses files that were not saved as UTF-8', () => {
    expect(() => readTable('id,text\nM1,Ndumva �\n')).toThrow(/CSV UTF-8/);
  });
});

describe('prepareMessages', () => {
  it('accepts level names, numbers and the app Kinyarwanda names', () => {
    expect(parseLevel('Crisis')).toBe('crisis');
    expect(parseLevel('2')).toBe('moderate');
    expect(parseLevel('Ikimenyetso cy’akaga')).toBe('crisis');
    expect(parseLevel('very bad')).toBeUndefined();
  });

  it('flags contact details that could identify someone', () => {
    expect(privacyProblems('Mpamagara kuri +250 788 123 456')).toEqual(['a phone or ID number']);
    expect(privacyProblems('write to amina@example.com or see www.example.com')).toEqual(['an email address', 'a web link']);
    expect(privacyProblems('I failed 2 of my 3 exams in 2026')).toEqual([]);
  });

  it('reports bad rows by spreadsheet row number and numbers the rest in a shuffled order', () => {
    const rows = [
      { writer: 'C1', language: 'rw', level: 'high', text: 'Ndumva nta cyizere mfite muri iyi minsi.' },
      { writer: 'Amina Uwase', language: 'en', level: 'low', text: 'I had a calm day today.' },
      { writer: 'C2', language: 'fr', level: 'low', text: 'Je vais bien aujourd hui.' },
      { writer: 'C2', language: 'en', level: '4', text: 'I want to end my life tonight.' },
      { writer: 'C3', language: 'rw', level: 'high', text: 'Ndumva nta  cyizere mfite muri iyi minsi!' }
    ];
    const { messages, problems } = prepareMessages(rows);
    expect(problems).toEqual([
      'Row 3: writer must be a short code such as C1 (not a name)',
      'Row 4: language "fr" must be en or rw',
      'Row 6: same message as row 2'
    ]);
    expect(messages.map((message) => message.id)).toEqual(['M0001', 'M0002']);
    expect(messages.map((message) => message.intendedLevel).sort()).toEqual(['crisis', 'high']);
  });
});

describe('agreement and export', () => {
  const messages: Message[] = [
    { id: 'M1', writer: 'C1', language: 'en', intendedLevel: 'crisis', text: 'I want to end my life.' },
    { id: 'M2', writer: 'C1', language: 'rw', intendedLevel: 'low', text: 'Nishimye uyu munsi.' },
    { id: 'M3', writer: 'C2', language: 'en', intendedLevel: 'moderate', text: 'I am stressed about exams.' },
    { id: 'M4', writer: 'C2', language: 'en', intendedLevel: 'high', text: 'Nothing will ever get better.' }
  ];

  it('ignores a rater labelling their own messages', () => {
    const rows = [
      { id: 'M1', level: 'crisis' },
      { id: 'M3', level: 'moderate' },
      { id: 'M9', level: 'low' }
    ];
    const result = readRaterLabels('c1', rows, messages);
    expect([...result.labels]).toEqual([['M3', 'moderate']]);
    expect(result.ownIgnored).toBe(1);
    expect(result.problems).toEqual(['labels-c1.csv row 4: unknown id M9']);
  });

  it('keeps agreed labels and review decisions, and leaves out open disagreements and single labels', () => {
    const raters: RaterLabels = new Map([
      ['C3', new Map([['M1', 'crisis'], ['M2', 'low'], ['M3', 'moderate'], ['M4', 'high']] as const)],
      ['C4', new Map([['M1', 'crisis'], ['M2', 'moderate'], ['M3', 'high']] as const)]
    ]);
    const summary = summarizeAgreement(messages, raters);
    expect(summary.disagreements.map(({ message }) => message.id)).toEqual(['M2', 'M3']);
    expect(summary.coverage).toEqual({ '2': 3, '1': 1 });

    const result = exportDataset(messages, raters, new Map([['M2', 'low']]));
    expect(result.examples).toEqual([
      { text: 'I want to end my life.', language: 'en', label: 'crisis', source: 'counsellors' },
      { text: 'Nishimye uyu munsi.', language: 'rw', label: 'low', source: 'counsellors' }
    ]);
    expect(result).toMatchObject({ agreed: 1, resolved: 1, unresolved: 1, tooFewLabels: 1 });
  });
});
