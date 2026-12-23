import type { TrainingExample } from './dataset.js';
import { classificationReport, stratifiedFolds, type ClassificationReport } from './metrics.js';
import { riskLevels, trainModel } from './model.js';
import { assessRisk, modelPrediction, type RiskLevel, type RiskModelArtifact } from '../services/riskService.js';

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
  /** Per data source, e.g. 'seed' (short app-style messages) vs an external dataset. */
  bySource: Record<string, TaskReports>;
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
  source: string;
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
  const bySource: SystemReport['bySource'] = {};
  for (const source of [...new Set(predictions.map((item) => item.source))].sort()) {
    const subset = predictions.filter((item) => item.source === source);
    bySource[source] = taskReports(subset.map((item) => item.actual), subset.map((item) => item[key]));
  }
  return {
    overall: taskReports(predictions.map((item) => item.actual), predictions.map((item) => item[key])),
    byLanguage,
    bySource
  };
}

function countBy<T>(items: T[], key: (item: T) => string): Record<string, number> {
  return items.reduce<Record<string, number>>((counts, item) => {
    counts[key(item)] = (counts[key(item)] || 0) + 1;
    return counts;
  }, {});
}

const sourceOf = (example: TrainingExample) => example.source || 'seed';

/**
 * Units that must stay together in one fold: all examples of a group (e.g. one person's
 * posts), or a single example when it has no group. Each unit has one label and language.
 */
function unitsOf(examples: TrainingExample[]): TrainingExample[][] {
  const units = new Map<string, TrainingExample[]>();
  examples.forEach((example, index) => {
    const key = example.group ? `group:${example.group}` : `single:${index}`;
    if (!units.has(key)) units.set(key, []);
    units.get(key)!.push(example);
  });
  return [...units.values()];
}

/**
 * Grouped, stratified k-fold cross-validation: every example is predicted exactly once by a
 * model that never saw it, nor any other example from the same group. Each source is split
 * on its own, so the built-in seed set gets the same folds whether or not other data is added.
 */
export function evaluateRiskModel(examples: TrainingExample[], sources: string[], folds = 5): EvaluationReport {
  const unitKey = (unit: TrainingExample[]) => `${unit[0].label}:${unit[0].language}`;
  const unitsBySource = new Map<string, TrainingExample[][]>();
  for (const source of [...new Set(examples.map(sourceOf))].sort()) {
    unitsBySource.set(source, unitsOf(examples.filter((example) => sourceOf(example) === source)));
  }
  const smallestStratum = Math.min(
    ...[...unitsBySource.values()].flatMap((units) => Object.values(countBy(units, unitKey)))
  );
  const k = Math.max(2, Math.min(folds, smallestStratum));
  const splits: TrainingExample[][] = Array.from({ length: k }, () => []);
  for (const units of unitsBySource.values()) {
    stratifiedFolds(units, k, unitKey).forEach((fold, index) => splits[index].push(...fold.flat()));
  }
  const grouped = examples.some((example) => example.group);

  const predictions: Prediction[] = [];
  splits.forEach((testSet, foldIndex) => {
    const trainSet = splits.filter((_, index) => index !== foldIndex).flat();
    const model = trainModel(trainSet);
    for (const example of testSet) {
      predictions.push({
        language: example.language,
        source: sourceOf(example),
        actual: example.label,
        pipeline: assessRisk(example.text, model).level,
        modelOnly: modelPrediction(example.text, model).level
      });
    }
  });

  const notes = [
    'Outputs are potential indicators for human review, not clinical diagnoses.',
    'The safety lexicon was written by hand and may share phrases with the seed examples, so pipeline scores on the built-in seed set are likely optimistic. Report results on an independent, ethically approved dataset for the final evaluation.',
    'For the crisis-indicator task, recall (missed crises) matters more than precision (false alarms), because a false alarm only shows support contacts.',
    'Common words such as "want", "to", "please" and "help" are left out of the model features (src/ml/features.ts). They were removed after ordinary requests ("Please help me choose a university course") were rated as crises because they share these words with crisis examples. The list was chosen while looking at these results, so it is not an independent test.'
  ];
  if (k < folds) {
    notes.push(`Folds reduced from ${folds} to ${k} because the smallest label/language group has only ${smallestStratum} examples.`);
  }
  if (examples.length < 300) {
    notes.push(`The dataset is small (n=${examples.length}); metrics have wide uncertainty and should be read as indicative only.`);
  }
  if (examples.some((example) => example.source === 'cssrs')) {
    notes.push(
      'C-SSRS data: Gaur et al. (2019), Reddit C-SSRS Suicide Dataset, CC BY 4.0, https://doi.org/10.5281/zenodo.2667859. English only.',
      'C-SSRS labels were given per user, not per post; each post inherits its author\'s label, so many post labels are noisy (e.g. an everyday post by a user labelled "Attempt"). All posts come from r/SuicideWatch, so even "Supportive" (low) posts talk about suicide.',
      'The released C-SSRS text replaces some words with medical concepts (e.g. "hurt" becomes "Pain"), so its wording differs from how people write in Nzigira.'
    );
  }

  return {
    generatedAt: new Date().toISOString(),
    method: grouped
      ? `Grouped stratified ${k}-fold cross-validation (each person's posts kept in one fold; stratified by label and language within each source; seed 42)`
      : `Stratified ${k}-fold cross-validation (stratified by label and language, seed 42)`,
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

/**
 * Held-out test: scores an already trained model (normally the deployed model.json) on
 * examples it was never trained on, e.g. the counsellor-labelled set. Nothing is retrained.
 */
export function testRiskModel(
  examples: TrainingExample[],
  sources: string[],
  model: RiskModelArtifact,
  modelName: string
): EvaluationReport {
  if (examples.length === 0) throw new Error('No examples to test.');
  const predictions: Prediction[] = examples.map((example) => ({
    language: example.language,
    source: sourceOf(example),
    actual: example.label,
    pipeline: assessRisk(example.text, model).level,
    modelOnly: modelPrediction(example.text, model).level
  }));
  const notes = [
    'Outputs are potential indicators for human review, not clinical diagnoses.',
    'For the crisis-indicator task, recall (missed crises) matters more than precision (false alarms), because a false alarm only shows support contacts.'
  ];
  if (examples.length < 300) {
    notes.push(`The test set is small (n=${examples.length}); metrics have wide uncertainty and should be read as indicative only.`);
  }
  return {
    generatedAt: new Date().toISOString(),
    method: `Held-out test of ${modelName}: none of these examples were used to train it`,
    folds: 0,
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
      ['Kinyarwanda', system.byLanguage.rw],
      ...Object.entries(system.bySource).length > 1
        ? Object.entries(system.bySource).map(([source, tasks]) => [`Source: ${source}`, tasks] as [string, TaskReports])
        : []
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
