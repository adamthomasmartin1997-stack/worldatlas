// The Science themes in Explore: Nobel Prize winners by the country they were born in (Wikidata,
// public/data/nobel.json, built by scripts/importers/wikidata-nobel.mjs) and research spending
// and researchers (World Bank, in countries.json). Nothing here is estimated.
import { SOVEREIGN, getCountry, type Country } from './countries';

export const PRIZES = ['physics', 'chemistry', 'medicine', 'literature', 'peace', 'economics'] as const;
export type Prize = (typeof PRIZES)[number];
export const PRIZE_NAME: Record<Prize, string> = {
  physics: 'Physics', chemistry: 'Chemistry', medicine: 'Medicine', literature: 'Literature', peace: 'Peace', economics: 'Economics',
};

/** n: name, b: birth country (ISO3, today's borders), f: 1 for women, p: [prize, year] pairs. */
export interface NobelFile { retrieved: string; people: { n: string; b: string | null; f?: 1; p: [Prize, number][] }[] }
export interface Laureate { name: string; country: Country | undefined; female: boolean; prizes: { prize: Prize; year: number }[] }

export function laureates(file: NobelFile): Laureate[] {
  return file.people.map((p) => ({ name: p.n, country: getCountry(p.b ?? undefined), female: p.f === 1, prizes: p.p.map(([prize, year]) => ({ prize, year })) }));
}

/** Winners of one prize (or any), each with only the matching prizes kept. */
export function winnersOf(all: Laureate[], prize: Prize | null): Laureate[] {
  return prize ? all.flatMap((l) => { const p = l.prizes.filter((x) => x.prize === prize); return p.length ? [{ ...l, prizes: p }] : []; }) : all;
}

export interface CountryCount { country: Country; people: Laureate[] }

/** Sovereign countries by how many winners were born there, most first. */
export function byBirthCountry(list: Laureate[], countries: Country[] = SOVEREIGN): CountryCount[] {
  const allowed = new Set(countries.map((c) => c.cca3));
  const m = new Map<string, CountryCount>();
  for (const l of list) {
    if (!l.country || !allowed.has(l.country.cca3)) continue;
    const row = m.get(l.country.cca3) ?? { country: l.country, people: [] };
    row.people.push(l);
    m.set(l.country.cca3, row);
  }
  return [...m.values()].sort((a, b) => b.people.length - a.people.length || a.country.name.localeCompare(b.country.name));
}

/** Map shading by number of winners: 1, 2–4, 5–14, 15–49, 50 or more. */
export const NOBEL_CUTS = [2, 5, 15, 50];
export const NOBEL_KEY = ['1', '2 to 4', '5 to 14', '15 to 49', '50 or more'];

/** The first year of each prize: Economics started in 1969, the rest in 1901. */
export function firstYear(list: Laureate[], prize: Prize | null) {
  return Math.min(...winnersOf(list, prize).flatMap((l) => l.prizes.map((p) => p.year)));
}
