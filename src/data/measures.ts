// The measures on the Data pages: one entry per world map / ranking. Every value comes from
// countries.json (World Bank, Wikidata, mledoze/countries) — nothing here is computed except
// population density (population ÷ area), which says so on its page.
import { SOVEREIGN, WORLD, fmt, type Country, type Fact } from './countries';
import type { SourceId } from './sources';
import { fmtCompact, fmtPeople, fmtUsd, fmtUsdAxis, fmtYears, fmtYearsAxis } from '../lib/format';

export type MeasureGroup = 'People' | 'Economy' | 'Planet' | 'Daily life' | 'Science';
export const MEASURE_GROUPS: { name: MeasureGroup; blurb: string }[] = [
  { name: 'People', blurb: 'How many, how crowded, how long they live.' },
  { name: 'Economy', blurb: 'How big each economy is, what it is made of and how much it sells abroad.' },
  { name: 'Planet', blurb: 'Land, forests, farms, rain and carbon.' },
  { name: 'Daily life', blurb: 'Cities, the internet and reading.' },
  { name: 'Science', blurb: 'How much each country puts into research, and how many people do it.' },
];

/** The per-country time series files hold these four; the others only have a latest value. */
export type SeriesKey = 'population' | 'gdp' | 'gdpPerCapita' | 'lifeExpectancy';
/** Measures the Higher or lower game can play (its ?metric= values). */
type GameMetric = 'population' | 'area' | 'lifeExpectancy' | 'gdpPerCapita' | 'internet' | 'forest' | 'co2';

export interface Measure {
  slug: string;
  name: string;
  group: MeasureGroup;
  /** What the number means, in one plain sentence. */
  explain: string;
  /** Shown under the map: caveats that change how to read it. */
  note?: string;
  get: (c: Country) => Fact | null;
  format: (v: number) => string;
  /** Shorter form for legend ranges. */
  short: (v: number) => string;
  /** The unit the map key is in. */
  unit: string;
  sources: SourceId[];
  world?: Fact;
  series?: { key: SeriesKey; axis: (v: number) => string; zero: boolean };
  game?: GameMetric;
}

const pct = (v: number) => `${Math.round(v)}%`;
/** Shares of GDP: one decimal place for small values, so 0.4% doesn't read as 0%. */
const gdpPct = (v: number) => `${v < 10 ? v.toFixed(1) : Math.round(v)}%`;

/**
 * A country's economy split into services, industry and farming (World Bank), or null when the
 * three add up to less than 70% of GDP: that means figures are missing (Venezuela reports 0 for
 * all three), not that the economy is made of something else.
 */
export function economyMix(c: Country) {
  const m = c.economyMix;
  return m && m.services + m.industry + m.agriculture >= 70 ? m : null;
}
const mixShare = (k: 'services' | 'industry' | 'agriculture') => (c: Country): Fact | null => {
  const m = economyMix(c);
  return m ? { value: m[k], year: m.year, source: 'world-bank' } : null;
};
const ind = (k: keyof NonNullable<Country['indicators']>) => (c: Country) => c.indicators?.[k] ?? null;

export const MEASURES: Measure[] = [
  {
    slug: 'population', unit: 'people', name: 'Population', group: 'People', get: (c) => c.population, format: fmtPeople, short: fmtCompact,
    explain: 'How many people live in each country.', sources: ['world-bank'],
    series: { key: 'population', axis: fmtCompact, zero: true }, game: 'population',
  },
  {
    slug: 'density', unit: 'people per km²', name: 'People per km²', group: 'People',
    get: (c) => (c.population && c.area ? { value: c.population.value / c.area.value, year: c.population.year, source: 'world-bank' } : null),
    format: (v) => `${fmt.format(Math.round(v))} people per km²`, short: (v) => fmt.format(Math.round(v)),
    explain: 'How crowded a country is: its population divided by its area.',
    note: 'Worked out by Worldwise from population (World Bank) and total area (Wikidata). Tiny countries and city-states top this list.',
    sources: ['world-bank', 'wikidata'],
  },
  {
    slug: 'life-expectancy', unit: 'years', name: 'Life expectancy', group: 'People', get: (c) => c.lifeExpectancy, format: fmtYears, short: (v) => `${Math.round(v)}`,
    explain: 'How many years a baby born today can expect to live, if conditions stay the same.', sources: ['world-bank'],
    series: { key: 'lifeExpectancy', axis: fmtYearsAxis, zero: false }, game: 'lifeExpectancy',
  },
  {
    slug: 'gdp', unit: 'US dollars', name: 'Size of the economy (GDP)', group: 'Economy', get: (c) => c.gdp, format: fmtUsd, short: fmtUsdAxis,
    explain: 'The value of everything a country produces in a year, in US dollars.',
    note: 'Current US dollars, not adjusted for prices. Big populations push this up, so also look at GDP per person.',
    sources: ['world-bank'], series: { key: 'gdp', axis: fmtUsdAxis, zero: true },
  },
  {
    slug: 'gdp-per-person', unit: 'US dollars per person', name: 'GDP per person', group: 'Economy', get: (c) => c.gdpPerCapita, format: fmtUsd, short: fmtUsdAxis,
    explain: 'The size of the economy shared out equally between everyone. A rough guide to how rich a country is.',
    note: 'Current US dollars, not adjusted for living costs, and it hides how unequally money is shared.',
    sources: ['world-bank'], series: { key: 'gdpPerCapita', axis: fmtUsdAxis, zero: true }, game: 'gdpPerCapita',
  },
  {
    slug: 'services', unit: '% of GDP', name: 'Services', group: 'Economy', get: mixShare('services'), format: (v) => `${gdpPct(v)} of GDP`, short: gdpPct,
    explain: 'How much of the economy comes from services: shops, banks, tourism, transport, teaching, health and so on.',
    note: 'Shares of GDP are measured separately and leave out taxes on products, so services, industry and farming rarely add up to exactly 100%.',
    sources: ['world-bank'],
  },
  {
    slug: 'industry', unit: '% of GDP', name: 'Industry', group: 'Economy', get: mixShare('industry'), format: (v) => `${gdpPct(v)} of GDP`, short: gdpPct,
    explain: 'How much of the economy comes from industry: mining, factories, building, and power and water supply.',
    note: 'Oil and gas count as industry, which is why oil producers top this map.',
    sources: ['world-bank'],
  },
  {
    slug: 'farming', unit: '% of GDP', name: 'Farming and fishing', group: 'Economy', get: mixShare('agriculture'), format: (v) => `${gdpPct(v)} of GDP`, short: gdpPct,
    explain: 'How much of the economy comes from farming, forestry and fishing.',
    note: 'A big share usually means a poorer country where many people grow their own food, not that it farms more land.',
    sources: ['world-bank'],
  },
  {
    slug: 'exports', unit: '% of GDP', name: 'Exports', group: 'Economy', get: (c) => (c.economyMix?.exports ? { ...c.economyMix.exports, source: 'world-bank' } : null),
    format: (v) => `${gdpPct(v)} of GDP`, short: gdpPct,
    explain: 'The value of the goods and services a country sells to other countries, compared with the size of its economy.',
    note: 'It can be over 100%: exports count the full value of goods sold, even parts that were imported first, while GDP only counts what was added at home.',
    sources: ['world-bank'],
  },
  {
    slug: 'area', unit: 'km²', name: 'Area', group: 'Planet', get: (c) => c.area, format: (v) => `${fmt.format(v)} km²`, short: fmtCompact,
    explain: 'Total area in square kilometres, including lakes and rivers.', sources: ['wikidata', 'world-countries'], game: 'area',
  },
  {
    slug: 'forest', unit: '% of land', name: 'Forest cover', group: 'Planet', get: ind('forest'), format: (v) => `${pct(v)} of land`, short: pct,
    explain: 'How much of the land is covered by forest.', sources: ['world-bank'], world: WORLD.forest, game: 'forest',
  },
  {
    slug: 'farmland', unit: '% of land', name: 'Farmland', group: 'Planet', get: ind('farmland'), format: (v) => `${pct(v)} of land`, short: pct,
    explain: 'How much of the land is used for crops or grazing animals.', sources: ['world-bank'], world: WORLD.farmland,
  },
  {
    slug: 'rainfall', unit: 'mm of rain a year', name: 'Rainfall', group: 'Planet', get: ind('rainfall'), format: (v) => `${fmt.format(v)} mm a year`, short: (v) => fmt.format(Math.round(v)),
    explain: 'How much rain falls in an average year, averaged across the whole country.',
    note: 'A long-term average, so big countries with deserts and rainforests (like Brazil) land in the middle.',
    sources: ['world-bank'],
  },
  {
    slug: 'co2', unit: 'tonnes per person a year', name: 'CO₂ per person', group: 'Planet', get: ind('co2'), format: (v) => `${v.toFixed(1)} tonnes a year`, short: (v) => v.toFixed(1),
    explain: 'Carbon dioxide released each year for every person, mostly from burning coal, oil and gas.',
    sources: ['world-bank'], world: WORLD.co2, game: 'co2',
  },
  {
    slug: 'cities', unit: '% of people', name: 'Living in towns and cities', group: 'Daily life', get: ind('urban'), format: (v) => `${pct(v)} of people`, short: pct,
    explain: 'The share of people who live in towns and cities rather than the countryside.',
    note: 'Each country decides for itself what counts as a town, so treat close numbers as roughly equal.',
    sources: ['world-bank'], world: WORLD.urban,
  },
  {
    slug: 'internet', unit: '% of people', name: 'Using the internet', group: 'Daily life', get: ind('internet'), format: (v) => `${pct(v)} of people`, short: pct,
    explain: 'The share of people who used the internet in the last three months.', sources: ['world-bank'], world: WORLD.internet, game: 'internet',
  },
  {
    slug: 'literacy', unit: '% of adults', name: 'Adults who can read', group: 'Daily life', get: ind('literacy'), format: (v) => `${pct(v)} of adults`, short: pct,
    explain: 'The share of people aged 15 and over who can read and write a short, simple sentence.',
    note: 'Many countries, including most of Europe and North America, no longer report this, so they show as "no data". Years vary from country to country.',
    sources: ['world-bank'], world: WORLD.literacy,
  },
  {
    slug: 'research', unit: '% of GDP', name: 'Spending on research', group: 'Science', get: ind('research'), format: (v) => `${gdpPct(v)} of GDP`, short: gdpPct,
    explain: 'How much a country spends on research and development (by companies, governments, universities and charities) as a share of its whole economy.',
    note: 'Only figures from 2010 or later are shown. Years vary from country to country, and many poorer countries don\'t report it.',
    sources: ['world-bank'], world: WORLD.research,
  },
  {
    slug: 'researchers', unit: 'per million people', name: 'Researchers', group: 'Science', get: ind('researchers'), format: (v) => `${fmt.format(Math.round(v))} per million people`, short: (v) => fmt.format(Math.round(v)),
    explain: 'How many people work as researchers (creating new knowledge, products or methods) for every million people in the country.',
    note: 'Only figures from 2010 or later are shown. Years vary from country to country.',
    sources: ['world-bank'], world: WORLD.researchers,
  },
];

export const getMeasure = (slug: string | undefined) => MEASURES.find((m) => m.slug === slug);
export const measurePath = (m: Pick<Measure, 'slug'>) => `/data/${m.slug}`;

export interface Ranked { country: Country; fact: Fact; rank: number }

/** Sovereign countries with a value, highest first. Equal values share a rank. */
export function rankCountries(m: Measure, countries: Country[] = SOVEREIGN): Ranked[] {
  const rows = countries.flatMap((c) => { const f = m.get(c); return f && Number.isFinite(f.value) ? [{ country: c, fact: f }] : []; });
  rows.sort((a, b) => b.fact.value - a.fact.value || a.country.name.localeCompare(b.country.name));
  let rank = 0;
  return rows.map((r, i) => {
    if (i === 0 || r.fact.value !== rows[i - 1].fact.value) rank = i + 1;
    return { ...r, rank };
  });
}

/**
 * Five groups with (as near as possible) the same number of countries in each, so the map
 * shows the spread even when a few countries are far bigger than the rest.
 * Returns the four cut points; a value goes in the first group whose cut it is below.
 */
export function quintileCuts(values: number[]): number[] {
  const v = [...values].sort((a, b) => a - b);
  if (!v.length) return [];
  return [1, 2, 3, 4].map((k) => v[Math.min(v.length - 1, Math.floor((k * v.length) / 5))]);
}

export function bucketOf(value: number, cuts: number[]) {
  let i = 0;
  while (i < cuts.length && value >= cuts[i]) i++;
  return i;
}

/** "1st", "2nd", "23rd"… */
export function ordinal(n: number) {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${s}`;
}
