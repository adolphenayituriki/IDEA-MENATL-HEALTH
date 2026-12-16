import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { classificationReport, stratifiedFolds } from '../src/ml/metrics.js';
import { loadDataset } from '../src/ml/loadDataset.js';
import { evaluateRiskModel, reportToMarkdown } from '../src/ml/evaluate.js';
import { trainingDataset, type TrainingExample } from '../src/ml/dataset.js';
import { cleanPost, convertCssrs, parsePythonStringList } from '../src/ml/convertCssrs.js';

describe('classificationReport', () => {
  it('computes precision, recall and F1 that match a hand calculation', () => {
    // pos: TP=2, FN=1, FP=1 -> P=2/3, R=2/3, F1=2/3
    const actual = ['pos', 'pos', 'pos', 'neg', 'neg'] as const;
    const predicted = ['pos', 'pos', 'neg', 'pos', 'neg'] as const;
    const report = classificationReport(['neg', 'pos'] as const, [...actual], [...predicted]);
    expect(report.accuracy).toBe(0.6);
    expect(report.perClass.pos.precision).toBeCloseTo(2 / 3, 4);
    expect(report.perClass.pos.recall).toBeCloseTo(2 / 3, 4);
    expect(report.perClass.pos.f1).toBeCloseTo(2 / 3, 4);
    expect(report.perClass.neg.precision).toBe(0.5);
    expect(report.perClass.neg.recall).toBe(0.5);
    expect(report.confusion.pos.neg).toBe(1);
    expect(report.confusion.neg.pos).toBe(1);
  });

  it('returns 0 rather than NaN when a class is never predicted', () => {
    const report = classificationReport(['a', 'b'] as const, ['a', 'b'], ['a', 'a']);
    expect(report.perClass.b.precision).toBe(0);
    expect(report.perClass.b.f1).toBe(0);
    expect(Number.isNaN(report.macro.f1)).toBe(false);
  });
});

describe('stratifiedFolds', () => {
  it('uses every item exactly once and keeps strata balanced', () => {
    const items = Array.from({ length: 40 }, (_, index) => ({ index, group: index % 4 === 0 ? 'rare' : 'common' }));
    const folds = stratifiedFolds(items, 5, (item) => item.group);
    expect(folds.flat().map((item) => item.index).sort((a, b) => a - b)).toEqual(items.map((item) => item.index));
    for (const fold of folds) expect(fold.filter((item) => item.group === 'rare')).toHaveLength(2);
  });

  it('is reproducible for the same seed', () => {
    const items = Array.from({ length: 20 }, (_, index) => index);
    expect(stratifiedFolds(items, 4, () => 'x', 7)).toEqual(stratifiedFolds(items, 4, () => 'x', 7));
  });
});

describe('loadDataset', () => {
  it('reads an external CSV with quoted commas and skips invalid rows', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'urumuri-ds-'));
    const file = path.join(dir, 'data.csv');
    fs.writeFileSync(
      file,
      'text,language,label\n"I feel sad, and alone",en,moderate\nNdishimye,rw,low\nbad row,fr,low\n'
    );
    const { examples, sources } = loadDataset({ externalPath: file, externalOnly: true });
    expect(examples).toEqual([
      { text: 'I feel sad, and alone', language: 'en', label: 'moderate', source: 'data' },
      { text: 'Ndishimye', language: 'rw', label: 'low', source: 'data' }
    ]);
    expect(sources[0]).toContain('1 invalid rows skipped');
  });
});

describe('evaluateRiskModel', () => {
  it('reports per-language metrics for the deployed pipeline and the model alone', () => {
    const report = evaluateRiskModel(trainingDataset, ['seed']);
    expect(report.dataset.n).toBe(trainingDataset.length);
    for (const system of [report.pipeline, report.modelOnly]) {
      expect(system.overall.fourLevel.n).toBe(trainingDataset.length);
      expect(system.byLanguage.en?.fourLevel.n).toBeGreaterThan(0);
      expect(system.byLanguage.rw?.fourLevel.n).toBeGreaterThan(0);
      expect(system.overall.crisisIndicator.perClass.crisis.recall).toBeGreaterThanOrEqual(0);
    }
    const markdown = reportToMarkdown(report);
    expect(markdown).toContain('Kinyarwanda');
    expect(markdown).toContain('| F1 |');
  });
});

describe('grouped evaluation', () => {
  it('keeps the seed folds unchanged and reports each source separately', () => {
    const extra: TrainingExample[] = trainingDataset
      .filter((example) => example.language === 'en')
      .map((example, index) => ({ ...example, group: `person-${index % 10}`, source: 'extra' }));
    const alone = evaluateRiskModel(trainingDataset, ['seed']);
    const combined = evaluateRiskModel([...trainingDataset, ...extra], ['seed', 'extra']);
    expect(Object.keys(combined.pipeline.bySource).sort()).toEqual(['extra', 'seed']);
    expect(combined.pipeline.bySource.seed.fourLevel.n).toBe(trainingDataset.length);
    expect(alone.pipeline.bySource.seed.fourLevel.n).toBe(trainingDataset.length);
    expect(reportToMarkdown(combined)).toContain('Source: extra');
    expect(combined.method).toContain('Grouped');
  });
});

describe('convertCssrs', () => {
  it('reads Python string lists as data, with escapes', () => {
    expect(parsePythonStringList(`['it\\'s hard', "a \\"quote\\""]`)).toEqual(["it's hard", 'a "quote"']);
  });

  it('decodes entities, removes zero-width spaces and collapses whitespace', () => {
    expect(cleanPost('I can&#39;t   sleep &amp; eat\u200b\n\nanymore')).toBe("I can't sleep & eat anymore");
  });

  it('maps C-SSRS labels, groups posts by user and caps posts per user', () => {
    const csv =
      'User,Post,Label\n' +
      `user-1,"['I have been feeling down for a long while now', 'nothing gets better and I want it to end']",Ideation\n` +
      `user-2,"['you are not alone, please talk to someone today']",Supportive\n` +
      `user-3,"['some post that is long enough here']",Unknown\n`;
    const { examples, stats } = convertCssrs(csv, 1);
    expect(examples).toEqual([
      { text: 'I have been feeling down for a long while now', language: 'en', label: 'high', group: 'cssrs:user-1', source: 'cssrs' },
      { text: 'you are not alone, please talk to someone today', language: 'en', label: 'low', group: 'cssrs:user-2', source: 'cssrs' }
    ]);
    expect(stats.overCap).toBe(1);
    expect(stats.unknownLabel).toBe(1);
  });
});
