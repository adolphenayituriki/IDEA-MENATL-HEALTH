import type { TrainingExample } from './dataset.js';
import { classificationReport, stratifiedFolds, type ClassificationReport } from './metrics.js';
import { riskLevels, trainModel } from './model.js';
import { assessRisk, modelPrediction, type RiskLevel } from '../services/riskService.js';

type Language = TrainingExample['language'];
type DistressLabel = 'no_indicator' | 'indicator';
type CrisisLabel = 'other' | 'crisis';

export interface TaskReports {
  /** Four-level classification: low / moderate / high / crisis. */
  fourLevel: ClassificationReport<RiskLevel>;
  /** Binary: any potential distress indicator (moderate, high or crisis) vs none (low). */
  distressIndicator: ClassificationReport<DistressLabel>;
  /** Binary: crisis-risk indicator vs everything else. Recall matters most here. */
  crisisIndicator: ClassificationReport<CrisisLabel>;
}

export interface SystemReport {
  overall: TaskReports;
  byLanguage: Partial<Record<Language, TaskReports>>;
}

export interface EvaluationReport {
  generatedAt: string;
  method: string;
  folds: number;
  dataset: {
    sources: string[];
    n: number;
    byLanguage: Record<string, number>;
    byLabel: Record<string, number>;
  };
  /** The deployed decision logic: safety lexicon + negation handling + ML model + thresholds. */
  pipeline: SystemReport;
  /** The ML model alone (no lexicon rules), to show what the learned component contributes. */
  modelOnly: SystemReport;
  notes: string[];
}

interface Prediction {
  language: Language;
  actual: RiskLevel;
  pipeline: RiskLevel;
  modelOnly: RiskLevel;
}

const toDistress = (level: RiskLevel): DistressLabel => (level === 'low' ? 'no_indicator' : 'indicator');
const toCrisis = (level: RiskLevel): CrisisLabel => (level === 'crisis' ? 'crisis' : 'other');

function taskReports(actual: RiskLevel[], predicted: RiskLevel[]): TaskReports {
  return {
    fourLevel: classificationReport(riskLevels, actual, predicted),
    distressIndicator: classificationReport<DistressLabel>(
      ['no_indicator', 'indicator'],
      actual.map(toDistress),
      predicted.map(toDistress)
    ),
    crisisIndicator: classificationReport<CrisisLabel>(['other', 'crisis'], actual.map(toCrisis), predicted.map(toCrisis))
  };
}

function systemReport(predictions: Prediction[], key: 'pipeline' | 'modelOnly'): SystemReport {
  const byLanguage: SystemReport['byLanguage'] = {};
  for (const language of ['en', 'rw'] as const) {
    const subset = predictions.filter((item) => item.language === language);
    if (subset.length) byLanguage[language] = taskReports(subset.map((item) => item.actual), subset.map((item) => item[key]));
  }
  return {
    overall: taskReports(predictions.map((item) => item.actual), predictions.map((item) => item[key])),
    byLanguage
  };
}

function countBy<T>(items: T[], key: (item: T) => string): Record<string, number> {
  return items.reduce<Record<string, number>>((counts, item) => {
    counts[key(item)] = (counts[key(item)] || 0) + 1;
    return counts;
  }, {});
}

/**
 * Stratified k-fold cross-validation: every example is predicted exactly once
 * by a model that never saw it during training.
 */
export function evaluateRiskModel(examples: TrainingExample[], sources: string[], folds = 5): EvaluationReport {
  const smallestStratum = Math.min(...Object.values(countBy(examples, (item) => `${item.label}:${item.language}`)));
  const k = Math.max(2, Math.min(folds, smallestStratum));
  const splits = stratifiedFolds(examples, k, (item) => `${item.label}:${item.language}`);

  const predictions: Prediction[] = [];
  splits.forEach((testSet, foldIndex) => {
    const trainSet = splits.filter((_, index) => index !== foldIndex).flat();
    const model = trainModel(trainSet);
    for (const example of testSet) {
      predictions.push({
        language: example.language,
        actual: example.label,
        pipeline: assessRisk(example.text, model).level,
        modelOnly: modelPrediction(example.text, model).level
      });
    }
  });

  const notes = [
    'Outputs are potential indicators for human review, not clinical diagnoses.',
    'The safety lexicon was written by hand and may share phrases with the seed examples, so pipeline scores on the built-in seed set are likely optimistic. Report results on an independent, ethically approved dataset for the final evaluation.',
    'For the crisis-indicator task, recall (missed crises) matters more than precision (false alarms), because a false alarm only shows support contacts.'
  ];
  if (k < folds) {
    notes.push(`Folds reduced from ${folds} to ${k} because the smallest label/language group has only ${smallestStratum} examples.`);
  }
  if (examples.length < 300) {
    notes.push(`The dataset is small (n=${examples.length}); metrics have wide uncertainty and should be read as indicative only.`);
  }

  return {
    generatedAt: new Date().toISOString(),
    method: `Stratified ${k}-fold cross-validation (stratified by label and language, seed 42)`,
    folds: k,
    dataset: {
      sources,
      n: examples.length,
      byLanguage: countBy(examples, (item) => item.language),
      byLabel: countBy(examples, (item) => item.label)
    },
    pipeline: systemReport(predictions, 'pipeline'),
    modelOnly: systemReport(predictions, 'modelOnly'),
    notes
  };
}

const pct = (value: number) => `${(value * 100).toFixed(1)}%`;

/** Renders the report as Markdown tables, ready to adapt for Chapter Four. */
export function reportToMarkdown(report: EvaluationReport): string {
  const lines: string[] = [
    '# Distress-indicator model evaluation',
    '',
    `Generated: ${report.generatedAt}  `,
    `Method: ${report.method}  `,
    `Dataset: n=${report.dataset.n} (${Object.entries(report.dataset.byLanguage).map(([k, v]) => `${k}: ${v}`).join(', ')}); sources: ${report.dataset.sources.join('; ')}`,
    ''
  ];

  const section = (title: string, system: SystemReport) => {
    lines.push(`## ${title}`, '', '| Scope | Task | Accuracy | Precision | Recall | F1 |', '|---|---|---|---|---|---|');
    const scopes: Array<[string, TaskReports | undefined]> = [
      ['All', system.overall],
      ['English', system.byLanguage.en],
      ['Kinyarwanda', system.byLanguage.rw]
    ];
    for (const [scope, tasks] of scopes) {
      if (!tasks) continue;
      const four = tasks.fourLevel;
      const distress = tasks.distressIndicator;
      const crisis = tasks.crisisIndicator;
      lines.push(
        `| ${scope} | 4-level (macro) | ${pct(four.accuracy)} | ${pct(four.macro.precision)} | ${pct(four.macro.recall)} | ${pct(four.macro.f1)} |`,
        `| ${scope} | Distress indicator | ${pct(distress.accuracy)} | ${pct(distress.perClass.indicator.precision)} | ${pct(distress.perClass.indicator.recall)} | ${pct(distress.perClass.indicator.f1)} |`,
        `| ${scope} | Crisis indicator | ${pct(crisis.accuracy)} | ${pct(crisis.perClass.crisis.precision)} | ${pct(crisis.perClass.crisis.recall)} | ${pct(crisis.perClass.crisis.f1)} |`
      );
    }
    lines.push('', '**Per level (all languages)**', '', '| Level | Precision | Recall | F1 | Support |', '|---|---|---|---|---|');
    for (const level of riskLevels) {
      const metrics = system.overall.fourLevel.perClass[level];
      lines.push(`| ${level} | ${pct(metrics.precision)} | ${pct(metrics.recall)} | ${pct(metrics.f1)} | ${metrics.support} |`);
    }
    lines.push('', '**Confusion matrix (rows = actual, columns = predicted)**', '', `| | ${riskLevels.join(' | ')} |`, `|---|${riskLevels.map(() => '---').join('|')}|`);
    for (const actual of riskLevels) {
      lines.push(`| ${actual} | ${riskLevels.map((predicted) => system.overall.fourLevel.confusion[actual][predicted]).join(' | ')} |`);
    }
    lines.push('');
  };

  section('Deployed pipeline (lexicon + ML model)', report.pipeline);
  section('ML model only', report.modelOnly);
  lines.push('## Notes', '', ...report.notes.map((note) => `- ${note}`), '');
  return lines.join('\n');
}
