/**
 * Marks written pages as checked by a person, from the list copied on /data/review.
 *
 *   node scripts/mark-reviewed.mjs list.json [--reviewer "Name"]
 *
 * list.json is a JSON array of ids such as "fra/profile" or "fra/history". Each file gets
 * status "reviewed" and the date; the site then drops its "Not yet checked" note. Run
 * `node scripts/check-content.mjs` afterwards to refresh the review page.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const [listFile, ...rest] = process.argv.slice(2);
if (!listFile) { console.error('Usage: node scripts/mark-reviewed.mjs list.json [--reviewer "Name"]'); process.exit(1); }
const reviewer = rest[0] === '--reviewer' ? rest[1] : undefined;
const ids = JSON.parse(readFileSync(listFile, 'utf8'));
const today = new Date().toISOString().slice(0, 10);
let done = 0;
for (const id of ids) {
  const [iso, section] = String(id).split('/');
  if (!/^[a-z]{3}$/.test(iso) || !/^[a-z]+$/.test(section ?? '')) { console.warn(`skipped ${id}: not an id like fra/profile`); continue; }
  const path = section === 'profile' ? `src/content/countries/${iso}.json` : `src/content/deep/${iso}/${section}.json`;
  if (!existsSync(path)) { console.warn(`skipped ${id}: no file ${path}`); continue; }
  const json = JSON.parse(readFileSync(path, 'utf8'));
  json.status = 'reviewed';
  json.reviewed = { on: today, ...(reviewer ? { by: reviewer } : {}) };
  writeFileSync(path, JSON.stringify(json, null, path.includes('/deep/') ? 1 : 2) + '\n');
  done++;
}
console.log(`Marked ${done} of ${ids.length} as reviewed.`);
