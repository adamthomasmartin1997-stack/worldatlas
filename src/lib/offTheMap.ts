/**
 * Off the map: name a country that fits each prompt. Any country that fits scores, but the less well
 * known it is, the more it scores: only the least-known fitting country is worth the full 100.
 *
 * Prompts are built from the site's own data (region, coast, borders, languages, currency, flag
 * colours, population, area, organisations, sport). "Well known" is the Wikidata sitelinks ranking
 * used for game difficulty (fameOf); it decides points but is never shown as a fact.
 */
import { REGIONS, SOVEREIGN, type Country } from '../data/countries';
import { organisations, isMonarchy } from '../data/politics';
import { SPORT } from '../data/sport';
import { fameOf } from './difficulty';
import { dayKey } from './daily';

export const PROMPTS_PER_GAME = 7;
export const MAX_POINTS = 100;
/** Each step down from the least-known answer keeps this share of the points: 100, 60, 36, 22, 13… */
const DECAY = 0.6;
/** A prompt needs enough fitting countries for a real choice, but not so many that anything goes. */
const MIN_FIT = 6, MAX_FIT = 40;

export interface Prompt {
  id: string;
  /** Finishes "Name a country…", e.g. "in Africa with no coastline". */
  text: string;
  /** What the prompt tests, so a game never asks two prompts of the same kind. */
  family: string;
  fits: (c: Country) => boolean;
}

interface Trait { id: string; text: string; family: string; fits: (c: Country) => boolean }

const has = (v: number | null | undefined, test: (n: number) => boolean) => v != null && test(v);
const colours = (c: Country) => c.flag?.colours ?? [];
const wcHosts = new Set(SPORT.worldCups.flatMap((w) => w.hosts));
const olympicHosts = new Set(SPORT.olympics.filter((g) => g.year <= 2026).flatMap((g) => g.hosts));

function traits(): Trait[] {
  const t: Trait[] = [
    { id: 'landlocked', text: 'with no coastline', family: 'coast', fits: (c) => c.landlocked },
    { id: 'coast', text: 'with a coastline', family: 'coast', fits: (c) => !c.landlocked },
    { id: 'no-borders', text: 'with no land borders at all', family: 'borders', fits: (c) => c.borders.length === 0 },
    { id: 'one-border', text: 'that borders exactly one other country', family: 'borders', fits: (c) => c.borders.length === 1 },
    { id: 'many-borders', text: 'that borders five or more countries', family: 'borders', fits: (c) => c.borders.length >= 5 },
    { id: 'monarchy', text: 'with a king, queen or other monarch as head of state', family: 'government', fits: isMonarchy },
    { id: 'big-pop', text: 'with more than 50 million people', family: 'population', fits: (c) => has(c.population?.value, (n) => n > 50e6) },
    { id: 'small-pop', text: 'with fewer than a million people', family: 'population', fits: (c) => has(c.population?.value, (n) => n < 1e6) },
    { id: 'small-area', text: 'smaller than 30,000 km²', family: 'area', fits: (c) => has(c.area?.value, (n) => n < 30_000) },
    { id: 'big-area', text: 'bigger than a million km²', family: 'area', fits: (c) => has(c.area?.value, (n) => n > 1e6) },
    { id: 'high', text: 'whose highest point is over 4,000 m', family: 'height', fits: (c) => has(c.highestPoint?.elevation, (n) => n > 4000) },
    { id: 'flat', text: 'whose highest point is under 1,000 m', family: 'height', fits: (c) => has(c.highestPoint?.elevation, (n) => n < 1000) },
    { id: 'euro', text: 'that uses the euro', family: 'currency', fits: (c) => c.currencies.some((x) => x.code === 'EUR') },
    { id: 'dollar', text: 'whose currency is called a dollar', family: 'currency', fits: (c) => c.currencies.some((x) => /dollar/i.test(x.name)) },
    { id: 'franc', text: 'whose currency is called a franc', family: 'currency', fits: (c) => c.currencies.some((x) => /franc/i.test(x.name)) },
    { id: 'wc-host', text: "that has hosted the men's football World Cup (or will)", family: 'sport', fits: (c) => wcHosts.has(c.cca3) },
    { id: 'olympic-host', text: 'that has hosted the Olympic Games', family: 'sport', fits: (c) => olympicHosts.has(c.cca3) },
    { id: 'red-white', text: 'whose flag is only red and white', family: 'flag', fits: (c) => colours(c).length === 2 && colours(c).includes('red') && colours(c).includes('white') },
    { id: 'no-red', text: 'with no red on its flag', family: 'flag', fits: (c) => c.flag != null && !colours(c).includes('red') },
  ];
  for (const colour of ['green', 'black', 'yellow', 'orange']) {
    t.push({ id: `flag-${colour}`, text: `with ${colour} on its flag`, family: 'flag', fits: (c) => colours(c).includes(colour) });
  }
  for (const lang of ['English', 'French', 'Spanish', 'Arabic', 'Portuguese']) {
    t.push({ id: `lang-${lang.toLowerCase()}`, text: `where ${lang} is an official language`, family: 'language', fits: (c) => c.languages.includes(lang) });
  }
  for (const o of organisations()) {
    t.push({ id: `org-${o.key.toLowerCase()}`, text: `that belongs to ${o.the ? 'the ' : ''}${o.name}`, family: 'organisation', fits: (c) => Boolean(c.government?.memberships.includes(o.key)) });
  }
  for (const letter of 'ABCGKLMNPST') {
    t.push({ id: `name-${letter}`, text: `whose name begins with ${letter}`, family: 'name', fits: (c) => c.name.startsWith(letter) });
    t.push({ id: `capital-${letter}`, text: `whose capital begins with ${letter}`, family: 'capital', fits: (c) => c.capital.some((x) => x.startsWith(letter)) });
  }
  t.push({ id: 'name-ia', text: 'whose name ends in "ia"', family: 'name', fits: (c) => c.name.endsWith('ia') });
  t.push({ id: 'name-stan', text: 'whose name ends in "stan"', family: 'name', fits: (c) => c.name.endsWith('stan') });
  return t;
}

/**
 * Every playable prompt: a trait on its own, or a trait inside one region. Only prompts with between
 * MIN_FIT and MAX_FIT fitting countries are kept.
 */
export const ALL_PROMPTS: Prompt[] = (() => {
  const out: Prompt[] = [];
  const count = (fits: (c: Country) => boolean) => SOVEREIGN.filter(fits).length;
  for (const t of traits()) {
    const n = count(t.fits);
    if (n >= MIN_FIT && n <= MAX_FIT) out.push({ ...t });
    for (const r of REGIONS) {
      const fits = (c: Country) => c.region === r && t.fits(c);
      const m = count(fits);
      if (m >= MIN_FIT && m <= MAX_FIT && m < n) out.push({ id: `${t.id}@${r.toLowerCase()}`, text: `in ${r === 'Americas' ? 'the Americas' : r} ${t.text}`, family: t.family, fits });
    }
  }
  return out;
})();

export const promptById = (id: string) => ALL_PROMPTS.find((p) => p.id === id);

/** The countries that fit, from best known to least known. */
export function fitting(p: Prompt): Country[] {
  return SOVEREIGN.filter(p.fits).sort((a, b) => fameOf(b) - fameOf(a) || a.name.localeCompare(b.name));
}

/** Points for answering `c`: 0 if it doesn't fit, 100 for the least-known fitting country, then down by 40% a step. */
export function pointsFor(p: Prompt, c: Country): number {
  const list = fitting(p);
  const i = list.findIndex((x) => x.cca3 === c.cca3);
  if (i < 0) return 0;
  const fromRarest = list.length - 1 - i;
  return Math.max(1, Math.round(MAX_POINTS * DECAY ** fromRarest));
}

/** Where `c` sits among the fitting countries, counted from the rarest pick (1) — or null if it doesn't fit. */
export function rarityRank(p: Prompt, c: Country): { rank: number; of: number } | null {
  const list = fitting(p);
  const i = list.findIndex((x) => x.cca3 === c.cca3);
  return i < 0 ? null : { rank: list.length - i, of: list.length };
}

/** Points for the 1st, 2nd, 3rd… rarest pick, for explaining the scoring. */
export const POINTS_LADDER = Array.from({ length: 8 }, (_, k) => Math.max(1, Math.round(MAX_POINTS * DECAY ** k)));

/** The least-known fitting countries with their points, rarest first, for the reveal after each answer. */
export function rarest(p: Prompt, n = 3) {
  return fitting(p).slice(-n).reverse().map((c) => ({ country: c, points: pointsFor(p, c) }));
}

/** A small seeded random generator (mulberry32), so everyone gets the same daily prompts. */
export function seeded(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seven prompts of seven different kinds, picked by the seed. */
export function promptsFor(seed: string): Prompt[] {
  const rand = seeded(seed);
  const pool = [...ALL_PROMPTS];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const picked: Prompt[] = [];
  for (const p of pool) {
    if (picked.length === PROMPTS_PER_GAME) break;
    if (!picked.some((x) => x.family === p.family)) picked.push(p);
  }
  return picked;
}

export const dailySeed = (d = new Date()) => `off-the-map-${dayKey(d)}`;

// ---- Saved daily games ------------------------------------------------------------------------

const KEY = 'ww-off-the-map.v1';
export const SECONDS_PER_PROMPT = 30;
export const LIVES = 3;

/**
 * Today's game so far. answers: one per finished prompt, in order (cca3, or null when the time or
 * the lives ran out). wrong: the guesses that didn't fit, per prompt. startedAt: when the current
 * prompt's clock started (ms), so reloading the page doesn't reset it.
 */
export interface SavedGame { answers: (string | null)[]; wrong?: string[][]; startedAt?: number | null }

function readAll(): Record<string, SavedGame> {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; }
}
export const readGame = (day = dayKey()): SavedGame => readAll()[day] ?? { answers: [], wrong: [], startedAt: null };
export function saveGame(game: SavedGame, day = dayKey()) {
  const all = readAll();
  all[day] = game;
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage unavailable */ }
}

/** A result to share, without the answers: points per prompt. */
export function shareText(points: number[], day: string, url: string) {
  const total = points.reduce((a, b) => a + b, 0);
  return `Worldwise Off the map ${day}\n${points.join(' · ')}\nTotal ${total} of ${PROMPTS_PER_GAME * MAX_POINTS}\n${url}`;
}
