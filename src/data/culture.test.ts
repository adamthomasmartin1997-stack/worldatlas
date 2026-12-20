import { describe, expect, it } from 'vitest';
import { FLAG_COLOURS, flagColourCounts, languagesByCountries, mostColourfulFlags, mostLanguages } from './culture';
import { SOVEREIGN, getCountry } from './countries';

describe('culture themes', () => {
  it('count official languages by country, English first', () => {
    const langs = languagesByCountries();
    expect(langs[0].language).toBe('English');
    expect(langs[0].countries.length).toBeGreaterThan(40);
    expect(langs.find((l) => l.language === 'French')!.countries.some((c) => c.cca3 === 'FRA')).toBe(true);
    expect(mostLanguages()[0].cca3).toBe('ZWE');
  });

  it('measure flag colours by area, so emblems do not count', () => {
    expect(getCountry('MEX')!.flag!.colours.sort()).toEqual(['green', 'red', 'white']);
    expect(getCountry('FRA')!.flag!.colours.sort()).toEqual(['blue', 'red', 'white']);
    expect(getCountry('CHN')!.flag!.colours).toContain('yellow');
    for (const c of SOVEREIGN) {
      expect(c.flag?.colours.length).toBeGreaterThan(0);
      for (const col of c.flag!.colours) expect(FLAG_COLOURS).toContain(col);
    }
    const counts = flagColourCounts();
    expect(counts[0].colour).toBe('red');
    expect(mostColourfulFlags()[0].flag!.colours.length).toBeGreaterThanOrEqual(5);
  });
});
