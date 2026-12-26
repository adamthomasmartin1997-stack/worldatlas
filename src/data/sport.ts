// The Sport themes in Explore: men's FIFA World Cups and the Olympic Games (Wikidata, built into
// src/data/sport.json by scripts/importers/wikidata-sport.mjs). Hosts are today's countries.
import raw from './sport.json';
import { getCountry, type Country } from './countries';

export interface WorldCup { year: number; hosts: string[]; winner?: string; team?: string }
export interface Games { year: number; season: 'summer' | 'winter'; hosts: string[] }
export const SPORT = raw as { retrieved: string; worldCups: WorldCup[]; olympics: Games[] };
/** The last year whose results are in the data; later tournaments are still to come. */
export const PLAYED_UNTIL = Math.max(...SPORT.worldCups.filter((c) => c.winner).map((c) => c.year));

const country = (code: string) => getCountry(code) as Country;

/** Countries by World Cup wins, most first. */
export function worldCupWins(cups: WorldCup[] = SPORT.worldCups) {
  const m = new Map<string, number[]>();
  for (const c of cups) if (c.winner) m.set(c.winner, [...(m.get(c.winner) ?? []), c.year]);
  return [...m.entries()].map(([code, years]) => ({ country: country(code), years })).sort((a, b) => b.years.length - a.years.length || a.years[0] - b.years[0]);
}

/** Countries by how many tournaments they have hosted (or will host), most first. */
export function hostCounts<T extends { year: number; hosts: string[] }>(events: T[]) {
  const m = new Map<string, T[]>();
  for (const e of events) for (const h of e.hosts) m.set(h, [...(m.get(h) ?? []), e]);
  return [...m.entries()].map(([code, list]) => ({ country: country(code), events: list })).sort((a, b) => b.events.length - a.events.length || a.country.name.localeCompare(b.country.name));
}

/** World Cups a country won at home. */
export const homeWins = (cups: WorldCup[] = SPORT.worldCups) => cups.filter((c) => c.winner && c.hosts.includes(c.winner));
