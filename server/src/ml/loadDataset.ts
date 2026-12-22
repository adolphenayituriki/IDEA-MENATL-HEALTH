import fs from 'node:fs';
import path from 'node:path';
import { trainingDataset, type TrainingExample } from './dataset.js';
import { riskLevels } from './model.js';

/**
 * Loads the labelled dataset used for training and evaluation.
 *
 * The built-in examples are a small seed set. A larger, ethically approved
 * dataset can be supplied with ML_DATASET_PATH (or --dataset <file>):
 *   - .jsonl: one {"text": "...", "language": "en|rw", "label": "low|moderate|high|crisis"} per line,
 *     optionally with "group" (e.g. one person's posts, kept in one evaluation fold) and "source"
 *   - .csv:   header row `text,language,label` (quote text that contains commas)
 * Add --external-only to ignore the built-in seed set.
 *
 * Never point this at real user conversations or journal entries without
 * authorisation and ethical approval (see the project's data-scope section).
 * The only route for real messages is "Help Urumuri learn": people opt in, the text is
 * de-identified, and `npm run export-learning` writes the counsellor-reviewed ones.
 */
export function loadDataset(options: { externalPath?: string; externalOnly?: boolean } = {}): {
  examples: TrainingExample[];
  sources: string[];
} {
  const examples: TrainingExample[] = [];
  const sources: string[] = [];

  if (!options.externalOnly) {
    examples.push(...trainingDataset.map((example) => ({ ...example, source: 'seed' })));
    sources.push(`built-in seed set (${trainingDataset.length})`);
  }

  if (options.externalPath) {
    const resolved = path.resolve(process.cwd(), options.externalPath);
    const raw = fs.readFileSync(resolved, 'utf8').replace(/^\uFEFF/, '');
    const parsed = resolved.endsWith('.csv') ? parseCsv(raw) : parseJsonl(raw);
    const valid = parsed.filter(isValidExample);
    const skipped = parsed.length - valid.length;
    const source = path.basename(resolved).replace(/\.(jsonl|csv)$/, '');
    examples.push(...valid.map((example) => ({ ...example, source: example.source || source })));
    sources.push(`${path.basename(resolved)} (${valid.length}${skipped ? `, ${skipped} invalid rows skipped` : ''})`);
  }

  if (examples.length === 0) throw new Error('The dataset is empty.');
  return { examples, sources };
}

function isValidExample(value: Partial<TrainingExample>): value is TrainingExample {
  return (
    typeof value.text === 'string' &&
    value.text.trim().length > 0 &&
    (value.language === 'en' || value.language === 'rw') &&
    riskLevels.includes(value.label as TrainingExample['label'])
  );
}

function parseJsonl(raw: string): Partial<TrainingExample>[] {
  return raw
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line) => {
      try {
        return JSON.parse(line) as Partial<TrainingExample>;
      } catch {
        return {};
      }
    });
}

function parseCsv(raw: string): Partial<TrainingExample>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < raw.length; index += 1) {
    const char = raw[index];
    if (quoted) {
      if (char === '"' && raw[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && raw[index + 1] === '\n') index += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }

  const [header, ...body] = rows.filter((cells) => cells.some((cell) => cell.trim()));
  if (!header) return [];
  const columns = header.map((name) => name.trim().toLowerCase());
  return body.map((cells) => {
    const record: Record<string, string> = {};
    columns.forEach((name, index) => {
      record[name] = (cells[index] || '').trim();
    });
    return {
      text: record.text,
      language: record.language as TrainingExample['language'],
      label: record.label as TrainingExample['label']
    };
  });
}
