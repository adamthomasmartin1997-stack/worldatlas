/**
 * Men's FIFA World Cups and the Olympic Games from Wikidata (CC0): year, hosts and (World Cup) winner.
 *
 *   node scripts/importers/wikidata-sport.mjs
 *
 * - Hosts are given as today's countries: the 1936 Berlin Games count for Germany, Sarajevo 1984
 *   for Bosnia and Herzegovina, Moscow 1980 for Russia. For the Olympics this is the country the host
 *   city is in today (Wikidata lists venues and old states on the Games themselves).
 * - Games and Cups that were cancelled by war (Olympics 1916, 1940, 1944; World Cups 1942, 1946)
 *   are left out, and so are the Paralympics.
 * - A World Cup winner is the national team's country (England's team counts for the United Kingdom,
 *   West Germany's for Germany). Future tournaments have hosts but no winner.
 *
 * Needs data/sources/wikidata.json first. Output: data/sources/wikidata-sport.json
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { getJson } from './http.mjs';

const countries = JSON.parse(readFileSync('data/sources/wikidata.json', 'utf8')).countries;
const isoByQid = new Map(Object.entries(countries).map(([iso, c]) => [c.wikidata, iso]));
isoByQid.set('Q55', 'NLD');
const sparql = async (q) => (await getJson(`https://query.wikidata.org/sparql?query=${encodeURIComponent(q)}`, { headers: { Accept: 'application/sparql-results+json' }, retries: 4, timeoutMs: 120_000 })).results.bindings;
const qid = (b) => b?.value.split('/').pop();
/** Current countries only: a "country" statement with no end date. */
const CURRENT = (v, c) => `${v} p:P17 ?_${c} . ?_${c} ps:P17 ?${c} . FILTER NOT EXISTS { ?_${c} pq:P582 [] }`;
const CANCELLED_OLYMPICS = new Set([1916, 1940, 1944]);
const TEAM_NAMES = { GBR: 'England' }; // the only UK team to have won

// ---- World Cup ----
const wcRows = await sparql(`SELECT ?e ?eLabel ?start ?host ?win ?winLabel ?winCountry WHERE {
  ?e wdt:P3450 wd:Q19317 . ?e wdt:P580 ?start .
  OPTIONAL { ?e wdt:P17 ?host }
  OPTIONAL { ?e wdt:P1346 ?win . OPTIONAL { ?win wdt:P1532 ?sportCountry } OPTIONAL { ?win wdt:P17 ?flagCountry } BIND(COALESCE(?sportCountry, ?flagCountry) AS ?winCountry) }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul". } }`);
const cups = new Map();
for (const r of wcRows) {
  const label = r.eLabel.value;
  const m = label.match(/^(\d{4}) FIFA World Cup$/) ?? label.match(/^FIFA World Cup .* (\d{4})$/);
  if (!m) continue; // qualifying groups and the like
  const year = Number(m[1]);
  const cup = cups.get(year) ?? { year, hosts: new Set(), winner: null };
  if (r.host && isoByQid.has(qid(r.host))) cup.hosts.add(isoByQid.get(qid(r.host)));
  if (r.winCountry && isoByQid.has(qid(r.winCountry))) cup.winner = isoByQid.get(qid(r.winCountry));
  // England's team item has no country of its own on Wikidata; England is part of the United Kingdom.
  else if (r.winLabel?.value.startsWith('England ')) cup.winner = 'GBR';
  cups.set(year, cup);
}
const worldCups = [...cups.values()].sort((a, b) => a.year - b.year).map((c) => ({ year: c.year, hosts: [...c.hosts].sort(), ...(c.winner ? { winner: c.winner, ...(TEAM_NAMES[c.winner] ? { team: TEAM_NAMES[c.winner] } : {}) } : {}) }));

// ---- Olympics ----
const olRows = await sparql(`SELECT ?e ?eLabel ?kind ?country WHERE {
  VALUES (?type ?kind) { (wd:Q135976384 "summer") (wd:Q137592217 "winter") }
  ?e wdt:P31 ?type . ?e wdt:P276 ?city . ${CURRENT('?city', 'country')}
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul". } }`);
const games = new Map();
for (const r of olRows) {
  const m = r.eLabel.value.match(/^(\d{4}) (Summer|Winter) Olympics$/);
  if (!m || CANCELLED_OLYMPICS.has(Number(m[1]))) continue;
  const key = `${m[1]} ${r.kind.value}`;
  const g = games.get(key) ?? { year: Number(m[1]), season: r.kind.value, hosts: new Set() };
  // Rome is listed as in both Italy and the Vatican; the Games were in Italy.
  if (isoByQid.has(qid(r.country)) && qid(r.country) !== 'Q237') g.hosts.add(isoByQid.get(qid(r.country)));
  games.set(key, g);
}
const olympics = [...games.values()].sort((a, b) => a.year - b.year || a.season.localeCompare(b.season)).map((g) => ({ year: g.year, season: g.season, hosts: [...g.hosts].sort() }));

mkdirSync('data/sources', { recursive: true });
writeFileSync('data/sources/wikidata-sport.json', JSON.stringify({ retrieved: new Date().toISOString().slice(0, 10), worldCups, olympics }, null, 1));
console.log(`${worldCups.length} World Cups, ${olympics.length} Olympic Games`);
for (const c of worldCups) console.log(`  WC ${c.year} ${c.hosts.join('/')} → ${c.winner ?? '-'}`);
for (const g of olympics) console.log(`  ${g.season} ${g.year} ${g.hosts.join('/')}`);
