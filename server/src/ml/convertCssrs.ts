/**
 * Converts the Reddit C-SSRS Suicide Dataset (Gaur et al., 2019, CC BY 4.0,
 * https://doi.org/10.5281/zenodo.2667859) into the JSONL format of loadDataset.
 *
 *   npx tsx src/ml/convertCssrs.ts <500_Reddit_users_posts_labels.csv> <output.jsonl>
 *
 * The source has one row per Reddit user: all of their r/SuicideWatch posts in one field
 * (a Python list literal) and one label given by four psychiatrists using the Columbia
 * Suicide Severity Rating Scale. Each post becomes one example that inherits its user's label,
 * and carries the user as `group`, so evaluation keeps one person's posts on one side of a split.
 *
 * Label mapping to Nzigira's four levels:
 *   Supportive -> low       (users who support others; not at risk themselves)
 *   Indicator  -> moderate  (risk indicators without suicidal ideation)
 *   Ideation   -> high      (suicidal thoughts)
 *   Behavior   -> crisis    (suicidal behaviour, e.g. self-harm, preparations)
 *   Attempt    -> crisis    (a past suicide attempt)
 *
 * Keep the source data and the output OUTSIDE the repository: it is Reddit text.
 */
import fs from 'node:fs';
import type { RiskLevel } from '../services/riskService.js';

const LABELS: Record<string, RiskLevel> = {
  Supportive: 'low',
  Indicator: 'moderate',
  Ideation: 'high',
  Behavior: 'crisis',
  Attempt: 'crisis'
};
const MIN_CHARS = 20;
const MAX_CHARS = 1000;

/** RFC 4180 CSV: quoted fields may contain commas, quotes ("") and line breaks. Excel in some regions uses ';'. */
export function parseCsvRows(raw: string, delimiter = ','): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < raw.length; i += 1) {
    const char = raw[i];
    if (quoted) {
      if (char === '"' && raw[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === delimiter) {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && raw[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += char;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim()));
}

/** Reads a Python list of strings, e.g. ['it\'s hard', "a \"quote\""], as data (never evaluated). */
export function parsePythonStringList(literal: string): string[] {
  const items: string[] = [];
  let i = literal.indexOf('[') + 1;
  while (i > 0 && i < literal.length) {
    const quote = literal[i];
    if (quote === "'" || quote === '"') {
      let value = '';
      i += 1;
      while (i < literal.length && literal[i] !== quote) {
        if (literal[i] === '\\' && i + 1 < literal.length) {
          const next = literal[i + 1];
          value += next === 'n' ? '\n' : next === 't' ? '\t' : next;
          i += 2;
        } else {
          value += literal[i];
          i += 1;
        }
      }
      items.push(value);
    }
    i += 1;
  }
  return items;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** Decodes the HTML entities Reddit leaves in post text (&amp;, &#39;, &#x200B; ...). */
export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, name: string) => {
    if (name[0] === '#') {
      const code = name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[name.toLowerCase()] ?? match;
  });
}

/** Decodes entities, drops zero-width characters, collapses whitespace and cuts long posts at a word boundary. */
export function cleanPost(text: string): string {
  const flat = decodeEntities(text)
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (flat.length <= MAX_CHARS) return flat;
  const cut = flat.slice(0, MAX_CHARS);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), MAX_CHARS - 50)).trim();
}

/**
 * At most this many posts per person, so a few very active users (one has 272 posts)
 * do not decide what the model learns.
 */
export const MAX_POSTS_PER_USER = 20;

export function convertCssrs(raw: string, maxPostsPerUser = MAX_POSTS_PER_USER): { examples: Array<Record<string, string>>; stats: Record<string, number> } {
  const [header, ...rows] = parseCsvRows(raw.replace(/^\ufeff/, ''));
  const column = (name: string) => header.findIndex((cell) => cell.trim().toLowerCase() === name);
  const [userCol, postCol, labelCol] = [column('user'), column('post'), column('label')];
  if (userCol < 0 || postCol < 0 || labelCol < 0) throw new Error('Expected columns User, Post, Label.');

  const seen = new Set<string>();
  const examples: Array<Record<string, string>> = [];
  const stats: Record<string, number> = { users: 0, posts: 0, tooShort: 0, duplicates: 0, unknownLabel: 0, overCap: 0 };
  for (const cells of rows) {
    const label = LABELS[(cells[labelCol] || '').trim()];
    if (!label) {
      stats.unknownLabel += 1;
      continue;
    }
    stats.users += 1;
    let kept = 0;
    for (const post of parsePythonStringList(cells[postCol] || '')) {
      if (kept >= maxPostsPerUser) {
        stats.overCap += 1;
        continue;
      }
      const text = cleanPost(post);
      if (text.length < MIN_CHARS) {
        stats.tooShort += 1;
        continue;
      }
      const key = text.toLowerCase();
      if (seen.has(key)) {
        stats.duplicates += 1;
        continue;
      }
      seen.add(key);
      examples.push({ text, language: 'en', label, group: `cssrs:${cells[userCol].trim()}`, source: 'cssrs' });
      stats.posts += 1;
      kept += 1;
    }
  }
  return { examples, stats };
}

if (process.argv[1]?.endsWith('convertCssrs.ts')) {
  const [input, output] = process.argv.slice(2);
  if (!input || !output) {
    console.error('Usage: npx tsx src/ml/convertCssrs.ts <500_Reddit_users_posts_labels.csv> <output.jsonl>');
    process.exit(1);
  }
  const { examples, stats } = convertCssrs(fs.readFileSync(input, 'utf8'));
  fs.writeFileSync(output, examples.map((example) => JSON.stringify(example)).join('\n') + '\n');
  const byLabel = examples.reduce<Record<string, number>>((counts, example) => {
    counts[example.label] = (counts[example.label] || 0) + 1;
    return counts;
  }, {});
  console.log('Converted:', stats, 'posts by level:', byLabel);
}
