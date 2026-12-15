import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { classificationReport, stratifiedFolds } from '../src/ml/metrics.js';
import { loadDataset } from '../src/ml/loadDataset.js';
import { evaluateRiskModel, reportToMarkdown } from '../src/ml/evaluate.js';
import { trainingDataset } from '../src/ml/dataset.js';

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
      { text: 'I feel sad, and alone', language: 'en', label: 'moderate' },
      { text: 'Ndishimye', language: 'rw', label: 'low' }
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
