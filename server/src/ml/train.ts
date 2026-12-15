/**
 * Trains the distress-indicator model and evaluates it.
 *
 *   npm run train                                   # built-in seed set
 *   npm run train -- --dataset data/labelled.jsonl  # add an external dataset
 *   npm run train -- --dataset data/x.csv --external-only
 *
 * Writes:
 *   src/ml/model.json              deployed model (trained on the full dataset)
 *   src/ml/evaluation-report.json  cross-validated metrics (served to the counsellor desk)
 *   src/ml/evaluation-report.md    the same metrics as Markdown tables
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.js';
import { loadDataset } from './loadDataset.js';
import { trainModel } from './model.js';
import { evaluateRiskModel, reportToMarkdown } from './evaluate.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function argValue(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

const { examples, sources } = loadDataset({
  externalPath: argValue('--dataset') || env.ML_DATASET_PATH,
  externalOnly: process.argv.includes('--external-only')
});

const artifact = trainModel(examples);
const modelPath = path.resolve(__dirname, 'model.json');
fs.writeFileSync(modelPath, JSON.stringify(artifact));

const report = evaluateRiskModel(examples, sources);
fs.writeFileSync(path.resolve(__dirname, 'evaluation-report.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.resolve(__dirname, 'evaluation-report.md'), reportToMarkdown(report));

const pct = (value: number) => `${(value * 100).toFixed(1)}%`;
console.log(`Dataset: ${sources.join('; ')}`);
console.log(`Method: ${report.method}\n`);
for (const [name, system] of [['Deployed pipeline (lexicon + ML)', report.pipeline], ['ML model only', report.modelOnly]] as const) {
  console.log(name);
  console.table(
    Object.fromEntries(
      (
        [
          ['all', system.overall],
          ['en', system.byLanguage.en],
          ['rw', system.byLanguage.rw]
        ] as const
      )
        .filter(([, tasks]) => tasks)
        .map(([scope, tasks]) => [
          scope,
          {
            accuracy: pct(tasks!.fourLevel.accuracy),
            'macro F1': pct(tasks!.fourLevel.macro.f1),
            'distress P': pct(tasks!.distressIndicator.perClass.indicator.precision),
            'distress R': pct(tasks!.distressIndicator.perClass.indicator.recall),
            'distress F1': pct(tasks!.distressIndicator.perClass.indicator.f1),
            'crisis R': pct(tasks!.crisisIndicator.perClass.crisis.recall),
            'crisis F1': pct(tasks!.crisisIndicator.perClass.crisis.f1)
          }
        ])
    )
  );
}
for (const note of report.notes) console.log(`- ${note}`);
console.log(`\nSaved model to ${modelPath} (vocabulary ${Object.keys(artifact.vocabulary).length})`);
console.log('Saved evaluation-report.json and evaluation-report.md');
