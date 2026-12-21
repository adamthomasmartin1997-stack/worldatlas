/**
 * National mottos from Wikidata (CC0), checked more carefully than a plain "motto text" lookup:
 *   - statements marked as a tourism slogan (qualifier "object has role" = Q96036107) are dropped
 *     (Austria's "Arrive and revive" is a slogan, not its motto);
 *   - the original is only taken in one of the country's official languages, Latin or Sanskrit, or a
 *     language allowed for that country in data/motto-corrections.json, so translations into other
 *     languages that were added as the motto (Ecuador's in Welsh) are left out;
 *   - an English version is kept alongside, when Wikidata has one.
 * Hand fixes in data/motto-corrections.json are applied last.
 *
 *   node scripts/importers/wikidata-mottos.mjs
 *
 * Needs data/sources/wikidata.json first (for each country's Wikidata id).
 * Output: data/sources/wikidata-mottos.json
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { getJson } from './http.mjs';

const countries = JSON.parse(readFileSync('data/sources/wikidata.json', 'utf8')).countries;
const corrections = JSON.parse(readFileSync('data/motto-corrections.json', 'utf8'));
const qids = Object.entries(countries).map(([iso, c]) => [iso, c.wikidata]).filter(([, q]) => /^Q\d+$/.test(q));
const isoByQid = new Map(qids.map(([iso, q]) => [q, iso]));
const sparql = async (q) => (await getJson(`https://query.wikidata.org/sparql?query=${encodeURIComponent(q)}`, { headers: { Accept: 'application/sparql-results+json' }, retries: 4 })).results.bindings;
const iso = (b) => isoByQid.get(b.value.split('/').pop());
const CLASSICAL = ['la', 'sa'];
const base = (lang) => lang.split('-')[0];

const statements = {}; // iso -> [{ text, lang, preferred }]
const official = {}; // iso -> Set of language codes
for (let i = 0; i < qids.length; i += 25) {
  const values = qids.slice(i, i + 25).map(([, q]) => 'wd:' + q).join(' ');
  const hint = 'hint:Query hint:optimizer "None" .';
  for (const r of await sparql(`SELECT ?c ?m ?rank ?role WHERE { ${hint} VALUES ?c { ${values} } ?c p:P1451 ?st . ?st ps:P1451 ?m ; wikibase:rank ?rank .
      FILTER(?rank != wikibase:DeprecatedRank) OPTIONAL { ?st pq:P3831 ?role } }`)) {
    if (r.role?.value.endsWith('/Q96036107')) continue;
    (statements[iso(r.c)] ??= []).push({ text: r.m.value.trim(), lang: r.m['xml:lang'], preferred: r.rank.value.endsWith('PreferredRank') });
  }
  for (const r of await sparql(`SELECT ?c ?code WHERE { ${hint} VALUES ?c { ${values} } ?c wdt:P37 ?l . { ?l wdt:P218 ?code } UNION { ?l wdt:P424 ?code } }`)) {
    (official[iso(r.c)] ??= new Set()).add(base(r.code.value));
  }
  console.log(`countries ${Math.min(i + 25, qids.length)}/${qids.length}`);
}

const pick = (list) => list.sort((a, b) => Number(b.preferred) - Number(a.preferred))[0];
const out = {};
for (const [code, list] of Object.entries(statements)) {
  const allowed = new Set([...(official[code] ?? []), ...CLASSICAL, ...(corrections.allowLanguage?.[code] ?? [])]);
  const originals = list.filter((s) => allowed.has(base(s.lang)) && base(s.lang) !== 'en');
  const english = pick(list.filter((s) => base(s.lang) === 'en'));
  const original = pick(originals);
  if (original) out[code] = { text: original.text, lang: original.lang, ...(english ? { en: english.text } : {}) };
  else if (english && allowed.has('en')) out[code] = { text: english.text, lang: english.lang };
  else if (english) out[code] = { text: english.text, lang: english.lang, translated: true };
}
for (const code of corrections.remove ?? []) delete out[code];
for (const [code, m] of Object.entries(corrections.set ?? {})) out[code] = m;

mkdirSync('data/sources', { recursive: true });
writeFileSync('data/sources/wikidata-mottos.json', JSON.stringify({ source: 'wikidata', licence: 'CC0-1.0', url: 'https://query.wikidata.org/sparql', retrieved: new Date().toISOString(), countries: out }, null, 1));
console.log(`Saved mottos for ${Object.keys(out).length} countries`);
