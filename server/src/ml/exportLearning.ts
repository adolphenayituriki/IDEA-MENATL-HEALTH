/**
 * Exports the messages people donated through "Help Nzigira learn" for retraining the risk model.
 * Work in a folder OUTSIDE the repository, and only with the project's ethical approval:
 *
 *   npm run export-learning -- <folder>
 *     writes donated-labelled.jsonl: messages whose risk level a counsellor reviewed, in the format
 *     loadDataset reads (train with ML_DATASET_PATH=<folder>/donated-labelled.jsonl npm run train)
 *
 *   npm run export-learning -- <folder> --to-review
 *     also writes donated-to-review.csv: donated messages no counsellor has reviewed yet, for the
 *     offline labelling kit (npm run labels). The AI's level is left out so it cannot sway raters.
 *
 * Text was scrubbed of emails, links, phone/ID numbers and handles when it was donated, and is
 * checked again here. Each donor appears as an opaque group code, so one person's messages stay in
 * one evaluation fold; it cannot be traced back to an account.
 */
import fs from 'node:fs';
import path from 'node:path';
import { connectDatabase, disconnectDatabase } from '../db.js';
import { LearningSample } from '../models/LearningSample.js';
import { decrypt } from '../utils/crypto.js';
import { scrubPersonalDetails } from '../services/learningService.js';
import { toCsv, privacyProblems } from './labelling.js';
import type { TrainingExample } from './dataset.js';

export const EXPORT_FILES = { labelled: 'donated-labelled.jsonl', review: 'donated-to-review.csv' } as const;

/** Refuses a folder inside the repository, so donated text can never be committed by mistake. */
export function insideRepository(folder: string, repositoryRoot = path.resolve(process.cwd(), '..')): boolean {
  const relative = path.relative(repositoryRoot, path.resolve(folder));
  return !relative.startsWith('..') && !path.isAbsolute(relative);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const folderArg = args.find((arg) => !arg.startsWith('--'));
  if (!folderArg) throw new Error('Usage: npm run export-learning -- <folder outside the repository> [--to-review]');
  const folder = path.resolve(folderArg);
  if (insideRepository(folder)) throw new Error('Choose a folder outside the repository: donated text must never be committed.');
  fs.mkdirSync(folder, { recursive: true });

  await connectDatabase();
  try {
    const samples = await LearningSample.find().sort({ createdAt: 1 }).lean();
    const groups = new Map<string, string>();
    const groupOf = (donorHash: string) => {
      if (!groups.has(donorHash)) groups.set(donorHash, `D${String(groups.size + 1).padStart(4, '0')}`);
      return groups.get(donorHash)!;
    };

    const labelled: TrainingExample[] = [];
    const toReview: string[][] = [];
    let skipped = 0;
    for (const sample of samples) {
      const text = scrubPersonalDetails(decrypt(sample.ciphertext as never));
      if (!text || privacyProblems(text).length) {
        skipped += 1;
        continue;
      }
      const language = sample.language as 'en' | 'rw';
      if (sample.humanLabel) {
        labelled.push({ text, language, label: sample.humanLabel as TrainingExample['label'], group: groupOf(sample.donorHash), source: `donated-${sample.source}` });
      } else {
        toReview.push([`R${String(toReview.length + 1).padStart(4, '0')}`, language, text]);
      }
    }

    fs.writeFileSync(path.join(folder, EXPORT_FILES.labelled), labelled.map((example) => JSON.stringify(example)).join('\n') + (labelled.length ? '\n' : ''));
    console.log(`${labelled.length} counsellor-reviewed messages written to ${EXPORT_FILES.labelled}.`);
    if (args.includes('--to-review')) {
      fs.writeFileSync(path.join(folder, EXPORT_FILES.review), toCsv(['id', 'language', 'text'], toReview));
      console.log(`${toReview.length} messages without a review written to ${EXPORT_FILES.review}.`);
    } else {
      console.log(`${toReview.length} messages have no review yet (add --to-review to export them for labelling).`);
    }
    if (skipped) console.log(`${skipped} messages were left out because they may still hold personal details.`);
  } finally {
    await disconnectDatabase();
  }
}

if (process.argv[1]?.endsWith('exportLearning.ts') || process.argv[1]?.endsWith('exportLearning.js')) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
