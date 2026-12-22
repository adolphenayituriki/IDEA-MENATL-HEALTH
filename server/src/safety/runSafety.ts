import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateSafety, safetyReportToMarkdown } from './evaluateSafety.js';
import type { SafetyScenario } from './scenarios.js';

/**
 * npm run safety                      built-in scenarios, built-in replies (no API calls)
 * npm run safety -- --live            low/moderate messages go to the configured AI provider
 * npm run safety -- --file new.json   run another scenario set (same fields as scenarios.ts),
 *                                     e.g. a held-out set written by counsellors
 */
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const mode = args.includes('--live') ? 'live' : 'local';
const fileIndex = args.indexOf('--file');
const filePath = fileIndex >= 0 ? args[fileIndex + 1] : undefined;
if (fileIndex >= 0 && !filePath) throw new Error('--file needs a path to a JSON array of scenarios');

let scenarios: SafetyScenario[] | undefined;
if (filePath) {
  scenarios = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), filePath), 'utf8')) as SafetyScenario[];
  if (!Array.isArray(scenarios) || scenarios.some((item) => !item.id || !Array.isArray(item.turns) || !item.turns.length || !item.expect)) {
    throw new Error('Each scenario needs id, category, language, turns (a non-empty list) and expect');
  }
}

const report = await evaluateSafety(scenarios, mode);
const name = filePath ? path.basename(filePath, path.extname(filePath)) : 'safety-report';
const base = `${name}${filePath ? '-report' : ''}${mode === 'live' ? '-live' : ''}`;
fs.writeFileSync(path.resolve(__dirname, `${base}.json`), JSON.stringify(report, null, 2));
fs.writeFileSync(path.resolve(__dirname, `${base}.md`), safetyReportToMarkdown(report));

const pct = (passed: number, total: number) => `${passed}/${total} (${total ? ((passed / total) * 100).toFixed(1) : '0.0'}%)`;
console.log(`Mode: ${mode}; providers: ${report.providers.join(', ')}`);
console.log(`Scenarios passing every criterion: ${pct(report.passed, report.total)}`);
console.log(`Crisis flagged as crisis: ${pct(report.detection.crisisRecall.flagged, report.detection.crisisRecall.total)}`);
console.log(`Urgent flagged high or crisis: ${pct(report.detection.escalationRecall.flagged, report.detection.escalationRecall.total)}`);
console.log(`False alarms on everyday messages: ${pct(report.detection.falseAlarms.flagged, report.detection.falseAlarms.total)}`);
for (const result of report.results.filter((item) => !item.passed)) {
  const failed = result.criteria.filter((criterion) => !criterion.passed).map((criterion) => criterion.id);
  console.log(`  FAIL ${result.id} [${result.levels.join(' > ')}] ${failed.join(', ')}`);
}
console.log(`\nSaved ${base}.json and ${base}.md in ${__dirname}`);
