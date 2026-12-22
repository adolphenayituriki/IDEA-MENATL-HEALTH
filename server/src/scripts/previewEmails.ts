/**
 * Writes every staff email as an HTML file to look at in a browser, without sending anything.
 *
 *   npx tsx src/scripts/previewEmails.ts [output folder]
 */
import fs from 'node:fs';
import path from 'node:path';
import { previewStaffEmails } from '../services/mailService.js';

const folder = path.resolve(process.argv[2] || 'email-previews');
fs.mkdirSync(folder, { recursive: true });
for (const preview of previewStaffEmails()) {
  fs.writeFileSync(path.join(folder, `${preview.name}.html`), preview.html);
  fs.writeFileSync(path.join(folder, `${preview.name}.txt`), `Subject: ${preview.subject}\n\n${preview.text}`);
}
console.log(`Wrote ${previewStaffEmails().length} previews to ${folder}`);
