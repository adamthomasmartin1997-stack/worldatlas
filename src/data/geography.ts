// The Explore themes, and the Geography helpers (Culture, Politics and Science helpers are in culture.ts, politics.ts and science.ts). Everything here is read from countries.json and
// heritage.json (Wikidata, mledoze/countries); the only working-out is which landlocked
// countries are "double landlocked" (every neighbour is landlocked too), which says so on its page.
import { REGIONS, SOVEREIGN, fmt, type Country } from './countries';
import type { Measure } from './measures';

export type ThemeSection = 'Geography' | 'Culture' | 'Politics' | 'Science' | 'Sport';
export const THEME_SECTIONS: { name: ThemeSection; id: string; blurb: string }[] = [
  { name: 'Geography', id: 'geography', blurb: 'Mountains, coastlines and natural wonders, country by country.' },
  { name: 'Culture', id: 'culture', blurb: 'The languages people speak and the flags they fly.' },
  { name: 'Politics', id: 'politics', blurb: 'Who runs each country, and the clubs countries join.' },
  { name: 'Science', id: 'science', blurb: 'Where Nobel Prize winners come from, and who puts the most into research.' },
  { name: 'Sport', id: 'sport', blurb: 'Who has won the World Cup, and where the Olympics have been.' },
];
export interface Theme { slug: string; name: string; blurb: string; section: ThemeSection }

export const THEMES: Theme[] = [
  { slug: 'mountains', name: 'Highest and lowest points', blurb: 'The top of every country, and the places that sit below sea level.', section: 'Geography' },
  { slug: 'landlocked', name: 'Landlocked countries', blurb: 'The countries with no coast at all, and the two that are surrounded by them.', section: 'Geography' },
  { slug: 'natural-wonders', name: 'Natural wonders', blurb: 'World Heritage Sites picked for their nature: reefs, volcanoes, forests and canyons.', section: 'Geography' },
  { slug: 'neighbours', name: 'Neighbours and islands', blurb: 'Which countries touch the most others, which touch just one, and which touch none.', section: 'Geography' },
  { slug: 'languages', name: 'Languages', blurb: 'Which languages are official where, and the countries with the most of them.', section: 'Culture' },
  { slug: 'flag-colours', name: 'Flag colours', blurb: 'Which colours the world puts on its flags, and which flags use the most.', section: 'Culture' },
  { slug: 'organisations', name: 'World organisations', blurb: 'The UN, the EU, NATO and 11 more: who belongs to which, on a map.', section: 'Politics' },
  { slug: 'monarchies', name: 'Kings, queens and presidents', blurb: 'The 43 countries that still have a monarch, and who is in charge everywhere else.', section: 'Politics' },
  { slug: 'currencies', name: 'Currencies', blurb: 'The euro, the dollar and the CFA franc: the money countries share, on a map.', section: 'Politics' },
  { slug: 'nobel-prizes', name: 'Nobel prizes', blurb: 'Where every winner was born, prize by prize, and how few of them are women.', section: 'Science' },
  { slug: 'research', name: 'Research and scientists', blurb: 'How much each country spends on research, and how many researchers it has.', section: 'Science' },
  { slug: 'world-cup', name: 'The World Cup', blurb: "Every men's World Cup: who won, who hosted, and who won at home.", section: 'Sport' },
  { slug: 'olympics', name: 'The Olympic Games', blurb: 'Every Summer and Winter Games since 1896, and the countries that hosted them.', section: 'Sport' },
];

export const getTheme = (slug: string | undefined) => THEMES.find((t) => t.slug === slug);
/** The top-level tab a section lives under, e.g. /geography. */
export const sectionPath = (name: ThemeSection) => `/${THEME_SECTIONS.find((s) => s.name === name)!.id}`;
export const themePath = (t: Theme) => `${sectionPath(t.section)}/${t.slug}`;

const metres = (v: number) => `${fmt.format(Math.round(v))} m`;

/** Each country's highest point, as a measure so the Data map helpers (ranking, key) can be reused. */
export const HIGHEST_POINT: Measure = {
  slug: 'highest-point', name: 'Highest point', group: 'Planet', unit: 'metres above sea level',
  explain: 'The height of the highest place in each country.',
  get: (c) => (c.highestPoint?.elevation != null ? { value: c.highestPoint.elevation, source: 'wikidata' } : null),
  format: metres, short: (v) => fmt.format(Math.round(v)), sources: ['wikidata'],
};

/**
 * The lowest dry land on Earth is the shore of the Dead Sea, about 430 m below sea level.
 * Wikidata gives some coastal countries a point on the sea bed instead (Greece: Calypso Deep,
 * −5,269 m), which isn't land, so anything deeper than this is left out.
 */
const LOWEST_DRY_LAND = -450;

export interface LowPlace { country: Country; name: string; elevation: number }

/** Countries whose lowest point on land is below sea level, lowest first. */
export function belowSeaLevel(countries: Country[] = SOVEREIGN): LowPlace[] {
  return countries
    .flatMap((c) => {
      const lp = c.lowestPoint;
      return lp && lp.elevation != null && lp.elevation < 0 && lp.elevation >= LOWEST_DRY_LAND ? [{ country: c, name: lp.name, elevation: lp.elevation }] : [];
    })
    .sort((a, b) => a.elevation - b.elevation || a.country.name.localeCompare(b.country.name));
}

/** Landlocked countries (no coast on the open sea), by name. */
export function landlockedCountries(countries: Country[] = SOVEREIGN): Country[] {
  return countries.filter((c) => c.landlocked).sort((a, b) => a.name.localeCompare(b.name));
}

/** Landlocked countries whose neighbours are all landlocked too, so reaching the sea means crossing two borders. */
export function doubleLandlocked(countries: Country[] = SOVEREIGN): Country[] {
  const inland = new Set(landlockedCountries(countries).map((c) => c.cca3));
  const byCode = new Map(countries.map((c) => [c.cca3, c]));
  return landlockedCountries(countries).filter((c) => c.borders.length > 0 && c.borders.every((b) => !byCode.has(b) || inland.has(b)));
}

/** How many landlocked countries each region has, most first. */
export function landlockedByRegion(countries: Country[] = SOVEREIGN) {
  return REGIONS.map((region) => ({
    region,
    total: countries.filter((c) => c.region === region).length,
    list: landlockedCountries(countries).filter((c) => c.region === region),
  })).sort((a, b) => b.list.length - a.list.length || a.region.localeCompare(b.region));
}

// ---- Natural wonders --------------------------------------------------------------------------

export interface HeritageFile { retrieved: string; countries: Record<string, { n: string; lat: number; lon: number; kind: string; shared?: 1 }[]> }
export interface Wonder { name: string; lat: number; lon: number; kind: 'natural' | 'mixed'; countries: Country[] }

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/**
 * The natural and mixed (nature and culture) sites in heritage.json, one entry per site even when
 * it crosses a border, sorted by name. Only sovereign countries are counted.
 */
export function naturalWonders(file: HeritageFile, countries: Country[] = SOVEREIGN): Wonder[] {
  const byCode = new Map(countries.map((c) => [c.cca3, c]));
  const sites = new Map<string, Wonder>();
  for (const [code, list] of Object.entries(file.countries)) {
    const country = byCode.get(code);
    if (!country) continue;
    for (const s of list) {
      if (s.kind !== 'natural' && s.kind !== 'mixed') continue;
      const key = s.n.toLowerCase();
      const seen = sites.get(key);
      if (seen) { if (!seen.countries.includes(country)) seen.countries.push(country); continue; }
      sites.set(key, { name: cap(s.n), lat: s.lat, lon: s.lon, kind: s.kind, countries: [country] });
    }
  }
  for (const w of sites.values()) w.countries.sort((a, b) => a.name.localeCompare(b.name));
  return [...sites.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// ---- Neighbours -------------------------------------------------------------------------------

/** Countries with the most land neighbours, most first (sovereign neighbours and territories both count). */
export function mostNeighbours(countries: Country[] = SOVEREIGN, n = 10): Country[] {
  return [...countries].sort((a, b) => b.borders.length - a.borders.length || a.name.localeCompare(b.name)).slice(0, n);
}
/** Countries with no land border at all (islands and island groups, plus a few others), by name. */
export const noLandBorders = (countries: Country[] = SOVEREIGN) => countries.filter((c) => c.borders.length === 0).sort((a, b) => a.name.localeCompare(b.name));
/** Countries with exactly one land neighbour, by name. */
export const oneNeighbour = (countries: Country[] = SOVEREIGN) => countries.filter((c) => c.borders.length === 1).sort((a, b) => a.name.localeCompare(b.name));
/** Countries completely surrounded by one other country. */
export const enclaves = (countries: Country[] = SOVEREIGN) => oneNeighbour(countries).filter((c) => c.landlocked);
