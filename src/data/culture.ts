// The Culture themes in Explore: official languages (mledoze/countries) and flag colours
// (measured by area from flag-icons by scripts/flag-colours.mjs). Nothing here is estimated.
import { SOVEREIGN, type Country } from './countries';

export interface LanguageCount { language: string; countries: Country[] }

/** Every official language and the countries that have it, most countries first. */
export function languagesByCountries(countries: Country[] = SOVEREIGN): LanguageCount[] {
  const m = new Map<string, Country[]>();
  for (const c of countries) for (const l of c.languages) m.set(l, [...(m.get(l) ?? []), c]);
  return [...m.entries()]
    .map(([language, list]) => ({ language, countries: list.sort((a, b) => a.name.localeCompare(b.name)) }))
    .sort((a, b) => b.countries.length - a.countries.length || a.language.localeCompare(b.language));
}

/** Countries with the most official languages, most first. */
export function mostLanguages(countries: Country[] = SOVEREIGN, n = 10): Country[] {
  return [...countries].sort((a, b) => b.languages.length - a.languages.length || a.name.localeCompare(b.name)).slice(0, n);
}

export const FLAG_COLOURS = ['red', 'white', 'blue', 'yellow', 'green', 'black', 'orange'] as const;
export type FlagColour = (typeof FLAG_COLOURS)[number];

/** How many flags use each colour, most first. */
export function flagColourCounts(countries: Country[] = SOVEREIGN) {
  return FLAG_COLOURS.map((colour) => ({ colour, countries: countries.filter((c) => c.flag?.colours.includes(colour)) }))
    .sort((a, b) => b.countries.length - a.countries.length);
}

/** Flags with the most colour families, most first. */
export function mostColourfulFlags(countries: Country[] = SOVEREIGN, n = 10): Country[] {
  return countries.filter((c) => c.flag).sort((a, b) => b.flag!.colours.length - a.flag!.colours.length || a.name.localeCompare(b.name)).slice(0, n);
}
