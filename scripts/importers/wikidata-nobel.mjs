/**
 * Nobel Prize winners from Wikidata (CC0), counted by the country their birthplace is in today.
 *
 *   node scripts/importers/wikidata-nobel.mjs
 *
 * - People only: organisations that won the Peace Prize are left out.
 * - Birthplace country: the place of birth's "country" statement with no end date, so someone born
 *   in Lwów in 1900 counts for Ukraine. A birthplace with no current country is logged and left out.
 * - Someone who won twice (Marie Curie, John Bardeen) is one person with two prizes.
 * - Economics is the Sveriges Riksbank Prize in Economic Sciences in Memory of Alfred Nobel.
 *
 * Needs data/sources/wikidata.json first (for each country's Wikidata id).
 * Output: data/sources/wikidata-nobel.json
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { getJson } from './http.mjs';

const countries = JSON.parse(readFileSync('data/sources/wikidata.json', 'utf8')).countries;
const corrections = JSON.parse(readFileSync('data/nobel-corrections.json', 'utf8')).born;
const isoByQid = new Map(Object.entries(countries).map(([iso, c]) => [c.wikidata, iso]));
isoByQid.set('Q55', 'NLD'); // places in the European Netherlands use "Netherlands", not "Kingdom of the Netherlands"
const sparql = async (q) => (await getJson(`https://query.wikidata.org/sparql?query=${encodeURIComponent(q)}`, { headers: { Accept: 'application/sparql-results+json' }, retries: 4, timeoutMs: 120_000 })).results.bindings;
const qid = (b) => b?.value.split('/').pop();

const PRIZES = { Q38104: 'physics', Q44585: 'chemistry', Q80061: 'medicine', Q37922: 'literature', Q35637: 'peace', Q47170: 'economics' };

const rows = await sparql(`SELECT ?p ?pLabel ?prize ?when ?female ?place ?country ?rank ?ended WHERE {
  VALUES ?prize { ${Object.keys(PRIZES).map((q) => 'wd:' + q).join(' ')} }
  ?p p:P166 ?st . ?st ps:P166 ?prize . OPTIONAL { ?st pq:P585 ?when }
  ?p wdt:P31 wd:Q5 .
  BIND(EXISTS { ?p wdt:P21 wd:Q6581072 } AS ?female)
  OPTIONAL { ?p wdt:P19 ?place . OPTIONAL { ?place p:P17 ?cs . ?cs ps:P17 ?country ; wikibase:rank ?rank . FILTER(?rank != wikibase:DeprecatedRank) OPTIONAL { ?cs pq:P582 ?ended } } }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul". } }`);

const people = new Map(); // qid -> { name, female, prizes: Map('prize year' -> { prize, year }), born: Map(iso -> preferred?), place }
for (const r of rows) {
  const id = qid(r.p);
  const person = people.get(id) ?? { name: r.pLabel.value, female: r.female?.value === 'true', prizes: new Map(), born: new Map(), place: qid(r.place) };
  people.set(id, person);
  const year = r.when ? Number(r.when.value.slice(0, 4)) : null;
  const prize = PRIZES[qid(r.prize)];
  person.prizes.set(`${prize} ${year}`, { prize, year }); // John Bardeen won physics twice: two prizes
  // Current countries only (no end date); a preferred statement wins over a normal one.
  if (r.country && !r.ended && isoByQid.has(qid(r.country))) {
    const iso = isoByQid.get(qid(r.country));
    person.born.set(iso, person.born.get(iso) || r.rank.value.endsWith('PreferredRank'));
  }
}

const out = [];
const unplaced = [];
for (const [id, p] of people) {
  const prizes = [...p.prizes.values()].sort((a, b) => (a.year ?? 0) - (b.year ?? 0));
  const preferred = [...p.born].filter(([, pref]) => pref).map(([iso]) => iso);
  const choices = preferred.length ? preferred : [...p.born.keys()];
  const born = corrections[id]?.iso ?? (choices.length === 1 ? choices[0] : null);
  if (!born) unplaced.push(`${p.name} (${id}): ${choices.length ? choices.join('/') : 'no current country'}`);
  out.push({ id, name: p.name, ...(p.female ? { female: 1 } : {}), born, prizes });
}
out.sort((a, b) => (a.prizes[0].year ?? 0) - (b.prizes[0].year ?? 0) || a.name.localeCompare(b.name));

mkdirSync('data/sources', { recursive: true });
writeFileSync('data/sources/wikidata-nobel.json', JSON.stringify({ retrieved: new Date().toISOString().slice(0, 10), people: out }, null, 1));
console.log(`${out.length} laureates, ${out.reduce((n, p) => n + p.prizes.length, 0)} prizes; ${unplaced.length} without one current birth country:`);
for (const u of unplaced) console.log('  ' + u);
