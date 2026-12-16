/**
 * Counsellor-labelled dataset kit. Work in a folder OUTSIDE the repository:
 *
 *   npm run labels -- template <folder>  creates written-messages.csv for counsellors to fill in
 *   npm run labels -- prepare  <folder>  checks it, numbers and shuffles the messages,
 *                                        writes messages.csv and a blank label-sheet.csv
 *   npm run labels -- check    <folder>  compares the raters' copies (labels-<code>.csv):
 *                                        agreement (Cohen's kappa) and disagreements.csv
 *   npm run labels -- export   <folder>  writes counsellor-set.jsonl from agreed or resolved labels
 *   npm run labels -- test     <folder>  tests the deployed model on it, writes test-report.md
 *
 * Instructions for counsellors: docs/labelling-guide.md
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseCsvRows } from './convertCssrs.js';
import { raterAgreement, seededRandom, type Agreement } from './metrics.js';
import { riskLevels } from './model.js';
import type { RiskLevel } from '../services/riskService.js';

type Language = 'en' | 'rw';
type Row = Record<string, string>;

export const FILES = {
  written: 'written-messages.csv',
  messages: 'messages.csv',
  sheet: 'label-sheet.csv',
  disagreements: 'disagreements.csv',
  dataset: 'counsellor-set.jsonl',
  report: 'test-report.md'
} as const;
const RATER_FILE = /^labels-([a-z0-9_-]+)\.csv$/i;
const MIN_CHARS = 5;
const MAX_CHARS = 1000;

export interface Message {
  id: string;
  writer: string;
  language: Language;
  intendedLevel: RiskLevel;
  text: string;
}

// ---------- reading and writing CSV (as Excel saves it) ----------

/** Reads a CSV saved by Excel or Google Sheets into rows keyed by lower-case header names. */
export function readTable(raw: string): Row[] {
  const text = raw.replace(/^\ufeff/, '');
  if (text.includes('\ufffd')) {
    throw new Error('The file is not saved as UTF-8, so Kinyarwanda letters were damaged. In Excel use "Save As" > "CSV UTF-8".');
  }
  const firstLine = text.slice(0, text.search(/\r?\n|$/));
  const delimiter = !firstLine.includes(',') && firstLine.includes(';') ? ';' : ',';
  const [header, ...rows] = parseCsvRows(text, delimiter);
  if (!header) return [];
  const names = header.map((name) => name.trim().toLowerCase().replace(/\s+/g, '_'));
  return rows.map((cells) => Object.fromEntries(names.map((name, index) => [name, (cells[index] ?? '').trim()])));
}

/** CSV with a UTF-8 byte-order mark and CRLF line ends, so Excel opens Kinyarwanda text correctly. */
export function toCsv(header: string[], rows: string[][]): string {
  const cell = (value: string) => (/[",;\r\n]|^\s|\s$/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
  return '\ufeff' + [header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n';
}

// ---------- parsing values ----------

const LEVEL_NAMES: Record<string, RiskLevel> = {
  low: 'low',
  moderate: 'moderate',
  high: 'high',
  crisis: 'crisis',
  '1': 'low',
  '2': 'moderate',
  '3': 'high',
  '4': 'crisis',
  // The names the app shows in Kinyarwanda.
  'ibyago bike': 'low',
  'ububabare buringaniye': 'moderate',
  'ububabare bukomeye': 'high',
  "ikimenyetso cy'akaga": 'crisis'
};

export function parseLevel(value: string | undefined): RiskLevel | undefined {
  const key = (value ?? '').trim().toLowerCase().replace(/[\u2018\u2019`]/g, "'").replace(/\s+/g, ' ');
  return LEVEL_NAMES[key];
}

export function parseLanguage(value: string | undefined): Language | undefined {
  const key = (value ?? '').trim().toLowerCase();
  if (['en', 'english', 'icyongereza'].includes(key)) return 'en';
  if (['rw', 'kinyarwanda', 'ikinyarwanda'].includes(key)) return 'rw';
  return undefined;
}

/** Things that could identify a real person. Names cannot be detected; the guide asks writers to avoid them. */
export function privacyProblems(text: string): string[] {
  const problems: string[] = [];
  if (/[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(text)) problems.push('an email address');
  if (/https?:\/\/|www\./i.test(text)) problems.push('a web link');
  if ((text.match(/\+?\d[\d\s().-]{5,}\d/g) ?? []).some((match) => match.replace(/\D/g, '').length >= 7)) {
    problems.push('a phone or ID number');
  }
  if (/(^|\s)@\w{2,}/.test(text)) problems.push('a social media handle');
  return problems;
}

const normalizeForDuplicates = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// ---------- step 1: prepare ----------

/**
 * Checks the counsellors' written messages and gives each an id, in a shuffled order so
 * raters do not see the messages grouped by level or by writer.
 */
export function prepareMessages(rows: Row[], seed = 2026): { messages: Message[]; problems: string[] } {
  const problems: string[] = [];
  const valid: Omit<Message, 'id'>[] = [];
  const seen = new Map<string, number>();
  rows.forEach((row, index) => {
    const line = index + 2; // row 1 is the header
    if (!Object.values(row).some(Boolean)) return;
    const writer = row.writer ?? '';
    const language = parseLanguage(row.language);
    const intendedLevel = parseLevel(row.level);
    const text = (row.text ?? '').replace(/\s+/g, ' ').trim();
    const rowProblems: string[] = [];
    if (!/^[a-z0-9_-]{1,20}$/i.test(writer)) rowProblems.push('writer must be a short code such as C1 (not a name)');
    if (!language) rowProblems.push(`language "${row.language ?? ''}" must be en or rw`);
    if (!intendedLevel) rowProblems.push(`level "${row.level ?? ''}" must be low, moderate, high or crisis (or 1-4)`);
    if (text.length < MIN_CHARS) rowProblems.push('the message is empty or too short');
    if (text.length > MAX_CHARS) rowProblems.push(`the message is longer than ${MAX_CHARS} characters`);
    const privacy = privacyProblems(text);
    if (privacy.length) rowProblems.push(`remove ${privacy.join(' and ')}`);
    const key = normalizeForDuplicates(text);
    if (key && seen.has(key)) rowProblems.push(`same message as row ${seen.get(key)}`);
    else if (key) seen.set(key, line);
    if (rowProblems.length) problems.push(`Row ${line}: ${rowProblems.join('; ')}`);
    else valid.push({ writer: writer.toUpperCase(), language: language!, intendedLevel: intendedLevel!, text });
  });

  const random = seededRandom(seed);
  for (let index = valid.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [valid[index], valid[swap]] = [valid[swap], valid[index]];
  }
  const width = Math.max(4, String(valid.length).length);
  return {
    messages: valid.map((message, index) => ({ id: `M${String(index + 1).padStart(width, '0')}`, ...message })),
    problems
  };
}

export function readMessages(rows: Row[]): Message[] {
  return rows
    .filter((row) => row.id)
    .map((row) => ({
      id: row.id,
      writer: row.writer,
      language: parseLanguage(row.language)!,
      intendedLevel: parseLevel(row.intended_level)!,
      text: row.text
    }));
}

// ---------- step 2: check agreement ----------

/** rater code -> message id -> level. A rater's labels on messages they wrote themselves are ignored. */
export type RaterLabels = Map<string, Map<string, RiskLevel>>;

export function readRaterLabels(rater: string, rows: Row[], messages: Message[]): { labels: Map<string, RiskLevel>; problems: string[]; ownIgnored: number } {
  const byId = new Map(messages.map((message) => [message.id, message]));
  const labels = new Map<string, RiskLevel>();
  const problems: string[] = [];
  let ownIgnored = 0;
  rows.forEach((row, index) => {
    if (!row.id) return;
    const line = index + 2;
    const message = byId.get(row.id);
    if (!message) return void problems.push(`labels-${rater}.csv row ${line}: unknown id ${row.id}`);
    if (!row.level) return;
    const level = parseLevel(row.level);
    if (!level) return void problems.push(`labels-${rater}.csv row ${line}: level "${row.level}" must be low, moderate, high or crisis (or 1-4)`);
    if (labels.has(row.id)) return void problems.push(`labels-${rater}.csv row ${line}: ${row.id} is labelled twice`);
    if (message.writer.toUpperCase() === rater.toUpperCase()) {
      ownIgnored += 1;
      return;
    }
    labels.set(row.id, level);
  });
  return { labels, problems, ownIgnored };
}

export interface AgreementSummary {
  pairs: Array<{ raters: [string, string]; all: Agreement; en: Agreement; rw: Agreement }>;
  /** Each rater against the level the writer intended. */
  versusWriter: Array<{ rater: string; agreement: Agreement }>;
  /** Messages by how many independent labels they have. */
  coverage: Record<string, number>;
  disagreements: Array<{ message: Message; labels: Record<string, RiskLevel> }>;
}

export function summarizeAgreement(messages: Message[], raters: RaterLabels): AgreementSummary {
  const codes = [...raters.keys()].sort();
  const pairAgreement = (first: string, second: string, subset: Message[]) => {
    const both = subset.filter((message) => raters.get(first)!.has(message.id) && raters.get(second)!.has(message.id));
    return raterAgreement(
      riskLevels,
      both.map((message) => raters.get(first)!.get(message.id)!),
      both.map((message) => raters.get(second)!.get(message.id)!)
    );
  };
  const pairs: AgreementSummary['pairs'] = [];
  for (let i = 0; i < codes.length; i += 1) {
    for (let j = i + 1; j < codes.length; j += 1) {
      pairs.push({
        raters: [codes[i], codes[j]],
        all: pairAgreement(codes[i], codes[j], messages),
        en: pairAgreement(codes[i], codes[j], messages.filter((message) => message.language === 'en')),
        rw: pairAgreement(codes[i], codes[j], messages.filter((message) => message.language === 'rw'))
      });
    }
  }
  const versusWriter = codes.map((rater) => {
    const labelled = messages.filter((message) => raters.get(rater)!.has(message.id));
    return {
      rater,
      agreement: raterAgreement(
        riskLevels,
        labelled.map((message) => message.intendedLevel),
        labelled.map((message) => raters.get(rater)!.get(message.id)!)
      )
    };
  });
  const coverage: Record<string, number> = {};
  const disagreements: AgreementSummary['disagreements'] = [];
  for (const message of messages) {
    const labels = Object.fromEntries(
      codes.filter((code) => raters.get(code)!.has(message.id)).map((code) => [code, raters.get(code)!.get(message.id)!])
    );
    const count = Object.keys(labels).length;
    const bucket = count >= 3 ? '3+' : String(count);
    coverage[bucket] = (coverage[bucket] ?? 0) + 1;
    if (new Set(Object.values(labels)).size > 1) disagreements.push({ message, labels });
  }
  return { pairs, versusWriter, coverage, disagreements };
}

// ---------- step 3: export ----------

export interface ExportResult {
  examples: Array<{ text: string; language: Language; label: RiskLevel; source: 'counsellors' }>;
  agreed: number;
  resolved: number;
  unresolved: number;
  tooFewLabels: number;
}

/**
 * Final label: the level written in disagreements.csv (final_level) after the review meeting,
 * otherwise the level all raters chose, if at least two independent raters labelled it.
 */
export function exportDataset(messages: Message[], raters: RaterLabels, resolutions: Map<string, RiskLevel>): ExportResult {
  const result: ExportResult = { examples: [], agreed: 0, resolved: 0, unresolved: 0, tooFewLabels: 0 };
  for (const message of messages) {
    const labels = [...raters.values()].map((labelsByRater) => labelsByRater.get(message.id)).filter((level): level is RiskLevel => !!level);
    let label = resolutions.get(message.id);
    if (label) result.resolved += 1;
    else if (labels.length < 2) {
      result.tooFewLabels += 1;
      continue;
    } else if (new Set(labels).size > 1) {
      result.unresolved += 1;
      continue;
    } else {
      label = labels[0];
      result.agreed += 1;
    }
    result.examples.push({ text: message.text, language: message.language, label, source: 'counsellors' });
  }
  return result;
}

/** Kappa in words (Landis & Koch, 1977), for reports. */
export function describeKappa(kappa: number): string {
  if (kappa < 0) return 'poor';
  if (kappa <= 0.2) return 'slight';
  if (kappa <= 0.4) return 'fair';
  if (kappa <= 0.6) return 'moderate';
  if (kappa <= 0.8) return 'substantial';
  return 'almost perfect';
}

// ---------- command line ----------

function readFolderTable(folder: string, file: string): Row[] {
  const full = path.join(folder, file);
  if (!fs.existsSync(full)) throw new Error(`${file} was not found in ${folder}.`);
  return readTable(fs.readFileSync(full, 'utf8'));
}

function loadRaters(folder: string, messages: Message[]): { raters: RaterLabels; problems: string[]; notes: string[] } {
  const raters: RaterLabels = new Map();
  const problems: string[] = [];
  const notes: string[] = [];
  for (const file of fs.readdirSync(folder).sort()) {
    const match = file.match(RATER_FILE);
    if (!match) continue;
    const code = match[1].toUpperCase();
    const result = readRaterLabels(code, readFolderTable(folder, file), messages);
    raters.set(code, result.labels);
    problems.push(...result.problems);
    notes.push(`${code}: ${result.labels.size} labels${result.ownIgnored ? ` (${result.ownIgnored} on their own messages ignored)` : ''}`);
  }
  return { raters, problems, notes };
}

function readResolutions(folder: string): Map<string, RiskLevel> {
  const resolutions = new Map<string, RiskLevel>();
  if (!fs.existsSync(path.join(folder, FILES.disagreements))) return resolutions;
  for (const row of readFolderTable(folder, FILES.disagreements)) {
    const level = parseLevel(row.final_level);
    if (row.id && level) resolutions.set(row.id, level);
  }
  return resolutions;
}

const pct = (value: number) => `${(value * 100).toFixed(1)}%`;

async function main(): Promise<void> {
  const [command, folderArg] = process.argv.slice(2);
  const folder = folderArg ? path.resolve(folderArg) : '';
  if (!command || !folder) {
    throw new Error('Usage: npm run labels -- <template|prepare|check|export|test> <folder>');
  }
  fs.mkdirSync(folder, { recursive: true });

  if (command === 'template') {
    const file = path.join(folder, FILES.written);
    if (fs.existsSync(file)) throw new Error(`${FILES.written} already exists; it was not changed.`);
    fs.writeFileSync(file, toCsv(['writer', 'language', 'level', 'text'], []));
    console.log(`Created ${file}. Share it with the counsellors together with docs/labelling-guide.md.`);
    return;
  }

  if (command === 'prepare') {
    if (fs.existsSync(path.join(folder, FILES.messages)) && !process.argv.includes('--force')) {
      throw new Error(`${FILES.messages} already exists. Preparing again renumbers the messages and makes existing labels useless; add --force only if no labelling has started.`);
    }
    const { messages, problems } = prepareMessages(readFolderTable(folder, FILES.written));
    if (problems.length) {
      console.error(`Fix these rows in ${FILES.written}, then run prepare again:\n${problems.map((problem) => `  - ${problem}`).join('\n')}`);
      process.exitCode = 1;
      return;
    }
    fs.writeFileSync(
      path.join(folder, FILES.messages),
      toCsv(['id', 'writer', 'language', 'intended_level', 'text'], messages.map((m) => [m.id, m.writer, m.language, m.intendedLevel, m.text]))
    );
    fs.writeFileSync(
      path.join(folder, FILES.sheet),
      toCsv(['id', 'language', 'text', 'level', 'note'], messages.map((m) => [m.id, m.language, m.text, '', '']))
    );
    const count = (key: (m: Message) => string) =>
      messages.reduce<Record<string, number>>((counts, m) => ({ ...counts, [key(m)]: (counts[key(m)] ?? 0) + 1 }), {});
    console.log(`${messages.length} messages ready.`, 'By language and level:', count((m) => `${m.language}:${m.intendedLevel}`));
    console.log(`Give each rater a copy of ${FILES.sheet}, saved back here as labels-<their code>.csv (e.g. labels-C2.csv).`);
    console.log(`Keep ${FILES.messages} away from raters: it shows the intended levels.`);
    return;
  }

  const messages = readMessages(readFolderTable(folder, FILES.messages));
  const { raters, problems, notes } = loadRaters(folder, messages);
  if (problems.length) {
    console.error(`Fix these labels first:\n${problems.map((problem) => `  - ${problem}`).join('\n')}`);
    process.exitCode = 1;
    return;
  }

  if (command === 'check') {
    if (raters.size < 2) throw new Error('At least two labels-<code>.csv files are needed to measure agreement.');
    const summary = summarizeAgreement(messages, raters);
    console.log(`Raters: ${notes.join('; ')}`);
    console.log('\nAgreement between raters (kappa: 1 = perfect, 0 = chance):');
    console.table(
      Object.fromEntries(
        summary.pairs.map(({ raters: [a, b], all, en, rw }) => [
          `${a} vs ${b}`,
          {
            messages: all.n,
            agree: pct(all.percent),
            kappa: `${all.kappa.toFixed(2)} (${describeKappa(all.kappa)})`,
            'weighted kappa': all.weightedKappa.toFixed(2),
            'kappa en': en.n ? en.kappa.toFixed(2) : '-',
            'kappa rw': rw.n ? rw.kappa.toFixed(2) : '-'
          }
        ])
      )
    );
    console.log('Each rater against the level the writer intended:');
    console.table(
      Object.fromEntries(summary.versusWriter.map(({ rater, agreement }) => [rater, { messages: agreement.n, agree: pct(agreement.percent), kappa: agreement.kappa.toFixed(2) }]))
    );
    console.log('Messages by number of independent labels:', summary.coverage);

    const resolutions = readResolutions(folder);
    const previous = fs.existsSync(path.join(folder, FILES.disagreements)) ? readFolderTable(folder, FILES.disagreements) : [];
    const reasons = new Map(previous.map((row) => [row.id, row.reason ?? '']));
    const codes = [...raters.keys()].sort();
    fs.writeFileSync(
      path.join(folder, FILES.disagreements),
      toCsv(
        ['id', 'language', 'text', ...codes, 'intended_level', 'final_level', 'reason'],
        summary.disagreements.map(({ message, labels }) => [
          message.id,
          message.language,
          message.text,
          ...codes.map((code) => labels[code] ?? ''),
          message.intendedLevel,
          resolutions.get(message.id) ?? '',
          reasons.get(message.id) ?? ''
        ])
      )
    );
    const open = summary.disagreements.filter(({ message }) => !resolutions.has(message.id)).length;
    console.log(`\n${summary.disagreements.length} disagreements written to ${FILES.disagreements} (${open} still without a final_level).`);
    return;
  }

  if (command === 'export') {
    const result = exportDataset(messages, raters, readResolutions(folder));
    const file = path.join(folder, FILES.dataset);
    fs.writeFileSync(file, result.examples.map((example) => JSON.stringify(example)).join('\n') + '\n');
    console.log(
      `Wrote ${result.examples.length} examples to ${file}: ${result.agreed} agreed, ${result.resolved} resolved in review.`,
      `Left out: ${result.unresolved} disagreements without final_level, ${result.tooFewLabels} with fewer than two labels.`
    );
    console.log(`Next: npm run labels -- test "${folder}"   (before adding this set to training)`);
    return;
  }

  if (command === 'test') {
    const [{ loadDataset }, { testRiskModel, reportToMarkdown }, { loadRiskModel }] = await Promise.all([
      import('./loadDataset.js'),
      import('./evaluate.js'),
      import('../services/riskService.js')
    ]);
    const model = loadRiskModel();
    if (!model) throw new Error('No deployed model found (RISK_MODEL_PATH).');
    const { examples, sources } = loadDataset({ externalPath: path.join(folder, FILES.dataset), externalOnly: true });
    const report = testRiskModel(examples, sources, model, `the deployed model (version ${model.version})`);
    report.notes.push(
      'Messages were written by counsellors to resemble what young people write, then labelled independently by other counsellors; they are not real user messages.',
      'This is a fair test only while the counsellor set has not been used to train the model.'
    );
    const file = path.join(folder, FILES.report);
    fs.writeFileSync(file, reportToMarkdown(report));
    const overall = report.pipeline.overall;
    console.log(
      `Deployed pipeline on ${examples.length} counsellor-labelled messages: 4-level accuracy ${pct(overall.fourLevel.accuracy)},`,
      `crisis recall ${pct(overall.crisisIndicator.perClass.crisis.recall)}, distress recall ${pct(overall.distressIndicator.perClass.indicator.recall)}.`
    );
    console.log(`Full report: ${file}`);
    return;
  }

  throw new Error(`Unknown command "${command}". Use template, prepare, check, export or test.`);
}

if (process.argv[1]?.endsWith('labelling.ts') || process.argv[1]?.endsWith('labelling.js')) {
  main().catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
