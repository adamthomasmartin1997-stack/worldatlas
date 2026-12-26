/**
 * Checks the written drafts (src/content/countries/*.json and src/content/deep/<iso>/*.json)
 * so a person can review them faster. It does not decide anything is true; it points at:
 *
 *   - mismatch: a number in the text that disagrees with Worldwise's own data (population, area,
 *     height of the highest point, capital city);
 *   - dated:    words that go out of date ("currently", "recently", "today", years from 2020 on);
 *   - claim:    superlatives and records ("the largest", "the first", "the only", "world's") that
 *               need a source.
 *
 *   node scripts/check-content.mjs
 *
 * Output: public/data/content-review.json (read by the /data/review page) and a summary here.
 */
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';

const { countries } = JSON.parse(readFileSync('src/data/countries.json', 'utf8'));
const byIso = new Map(countries.map((c) => [c.cca3.toLowerCase(), c]));

const DATED = /\b(currently|recently|recent years|nowadays|these days|at present|as of|so far|today(?!['’]s))\b|\b20[2-3]\d\b/i;
const CLAIM = /\b(the|its|their) (largest|biggest|smallest|highest|tallest|longest|oldest|youngest|richest|poorest|first|only|most|least|fastest|deepest)\b|\bworld'?s\b|\brecord\b|\bin the world\b/i;

/** Every string in a JSON value, with a readable path ("chapters › The Revolution › text 2"). */
function strings(v, path = [], out = []) {
  if (typeof v === 'string') out.push({ path: path.join(' › '), text: v });
  else if (Array.isArray(v)) v.forEach((x, i) => strings(x, [...path, typeof x === 'object' && x && (x.title ?? x.label ?? x.term ?? x.year) ? String(x.title ?? x.label ?? x.term ?? x.year) : String(i + 1)], out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (!['status', 'sources', 'id', 'related', 'link', 'answer'].includes(k)) strings(x, [...path, k], out);
  return out;
}
/** Splits on . ! ? followed by a space or the end, so "3.7 million" and "St. Lucia" stay whole. */
const sentences = (t) => t.split(/(?<=[.!?]["”’)]*)\s+(?=[A-Z0-9"“‘(])/u).map((s) => s.trim()).filter(Boolean);
const num = (s) => Number(s.replace(/,/g, ''));
const near = (a, b, tol) => Math.abs(a - b) / Math.max(Math.abs(b), 1) <= tol;
/**
 * Does the data agree with the number as the text puts it? "over 35 million" only needs the data to
 * be above 35 million; "about 68 million" allows 10%; a bare number allows `tol`.
 */
function agrees(said, data, before, tol) {
  const q = before.toLowerCase();
  if (/(over|above|more than|at least|just over|upwards of)\s*$/.test(q)) return data >= said * 0.99;
  if (/(under|below|less than|fewer than|almost|nearly|just under|up to)\s*$/.test(q)) return data <= said * 1.01 && data >= said * 0.8;
  if (/(about|around|roughly|some|approximately|close to|c\.)\s*$/.test(q)) return near(said, data, Math.max(tol, 0.1));
  return near(said, data, tol);
}
/** Similar enough to be the same place written another way (Ulaanbaatar / Ulan Bator). */
function samePlace(a, b) {
  const n = (x) => x.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
  const [x, y] = [n(a), n(b)];
  if (x.startsWith(y) || y.startsWith(x)) return true;
  const d = Array.from({ length: x.length + 1 }, (_, i) => [i, ...Array(y.length).fill(0)]);
  for (let j = 1; j <= y.length; j++) d[0][j] = j;
  for (let i = 1; i <= x.length; i++) for (let j = 1; j <= y.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
  return d[x.length][y.length] / Math.max(x.length, y.length) <= 0.3;
}
const fmt = (n) => Math.round(n).toLocaleString('en-GB');

function checkSentence(s, c) {
  const flags = [];
  const name = c.name;
  const aboutCountry = s.includes(name) || /\b(the country|it is home|is home to|its population|people live|lives? in)\b/i.test(s);

  // Population: only sentences that give the whole country's population ("France has about 68 million
  // people", "a population of 5.4 million", "68 million people live in France").
  const Q = '(?:about|around|roughly|some|approximately|almost|nearly|over|more than|just over|just under|under|fewer than|close to)?\\s*';
  const N = '(\\d+(?:\\.\\d+)?)\\s*(million|billion)';
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const popRes = [
    new RegExp(`\\b(?:${esc}|It|The country)\\s+(?:has|is home to)\\s+(${Q})${N}\\s+(?:people|inhabitants|residents)`, 'i'),
    new RegExp(`\\b(?:its|a|the) population(?: of ${esc})? (?:of|is)\\s+(${Q})${N}`, 'i'),
    new RegExp(`(${Q})${N}\\s+people\\s+live\\s+in\\s+(?:${esc}|the country)\\b`, 'i'),
  ];
  for (const re of popRes) {
    const m = s.match(re);
    if (!m || !c.population) continue;
    const v = parseFloat(m[2]) * (m[3].toLowerCase() === 'billion' ? 1e9 : 1e6);
    if (!agrees(v, c.population.value, m[1], 0.15)) flags.push({ kind: 'mismatch', why: `Says ${m[0].trim()}; Worldwise's population is ${fmt(c.population.value)} (${c.population.year ?? 'latest'}).` });
    break;
  }
  // Area: "543,940 km²" in a sentence about the country's size
  for (const m of s.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(km²|km2|square kilometres)/gi)) {
    if (!/\b(covers|area|in size|is about|is roughly)\b/i.test(s) || !s.includes(name) || !c.area) continue;
    if (!agrees(num(m[1]), c.area.value, s.slice(0, m.index), 0.05)) flags.push({ kind: 'mismatch', why: `Says ${m[0]}; Worldwise's area is ${fmt(c.area.value)} km².` });
  }
  // Highest point: its name and a height in metres in the same sentence
  const hp = c.highestPoint;
  if (hp?.name && hp.elevation != null && s.includes(hp.name.split(' (')[0])) {
    for (const m of s.matchAll(/(\d[\d,]*)\s*(m|metres|meters)\b/g)) {
      const v = num(m[1]);
      if (v > 100 && !agrees(v, hp.elevation, s.slice(0, m.index), 0.02)) flags.push({ kind: 'mismatch', why: `Says ${m[0]} for ${hp.name}; Worldwise has ${fmt(hp.elevation)} m.` });
    }
  }
  // Capital: "the capital is X", "its capital, X," or "X, the capital" / "X is the capital".
  const W = "([A-Z][\\p{L}'’.-]+(?: [A-Z][\\p{L}'’.-]+)*)";
  const cap = s.match(new RegExp(`^${W}(?:, [^,]+,)? is (?:the|its) capital\\b`, 'u'))
    ?? s.match(new RegExp(`${W}, (?:the|its) capital\\b`, 'u'))
    ?? s.match(new RegExp(`\\b(?:[Tt]he|[Ii]ts) capital(?: city)?(?: is|,)\\s+${W}`, 'u'));
  if (cap && c.capital?.length && aboutCountry && !/\b(former|old|colonial|ancient|royal|first) capital\b/i.test(s)) {
    const said = cap[1];
    if (!c.capital.some((x) => samePlace(x, said))) flags.push({ kind: 'mismatch', why: `Names the capital as ${said}; Worldwise has ${c.capital.join(', ')}.` });
  }
  if (DATED.test(s)) flags.push({ kind: 'dated', why: `Could go out of date ("${s.match(DATED)[0]}").` });
  if (CLAIM.test(s)) flags.push({ kind: 'claim', why: `A record or superlative ("${s.match(CLAIM)[0]}") needs a source.` });
  return flags;
}

function checkPiece(iso, section, json) {
  const c = byIso.get(iso);
  const out = [];
  for (const { path, text } of strings(json)) {
    for (const s of sentences(text)) {
      const flags = checkSentence(s, c);
      if (flags.length) out.push({ where: path, text: s.length > 280 ? s.slice(0, 277) + '…' : s, flags });
    }
  }
  return { id: `${iso}/${section}`, iso, section, status: json.status ?? 'draft', words: strings(json).reduce((n, x) => n + x.text.split(/\s+/).length, 0), findings: out };
}

const pieces = [];
for (const f of readdirSync('src/content/countries').filter((f) => f.endsWith('.json'))) {
  const iso = f.replace('.json', '');
  if (!byIso.has(iso)) continue;
  pieces.push(checkPiece(iso, 'profile', JSON.parse(readFileSync(`src/content/countries/${f}`, 'utf8'))));
}
for (const iso of readdirSync('src/content/deep').filter((d) => byIso.has(d))) {
  for (const f of readdirSync(`src/content/deep/${iso}`).filter((f) => f.endsWith('.json'))) {
    pieces.push(checkPiece(iso, f.replace('.json', ''), JSON.parse(readFileSync(`src/content/deep/${iso}/${f}`, 'utf8'))));
  }
}
pieces.sort((a, b) => a.id.localeCompare(b.id));

const count = (k) => pieces.reduce((n, p) => n + p.findings.filter((x) => x.flags.some((f) => f.kind === k)).length, 0);
const summary = { pieces: pieces.length, reviewed: pieces.filter((p) => p.status === 'reviewed').length, words: pieces.reduce((n, p) => n + p.words, 0), mismatch: count('mismatch'), dated: count('dated'), claim: count('claim') };
writeFileSync('public/data/content-review.json', JSON.stringify({ checked: new Date().toISOString().slice(0, 10), summary, pieces }));
console.log(summary);
if (existsSync('public/data/content-review.json')) {
  for (const p of pieces) for (const x of p.findings) for (const f of x.flags) if (f.kind === 'mismatch') console.log(`  ${p.id} · ${f.why}\n      "${x.text}"`);
}
