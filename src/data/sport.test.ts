import { describe, expect, it } from 'vitest';
import { SPORT, hostCounts, worldCupWins } from './sport';
import { currencies, noOwnCurrency } from './politics';
import { enclaves, mostNeighbours, noLandBorders } from './geography';
import { getCountry } from './countries';

describe('World Cup', () => {
  it('has every men\'s World Cup from 1930, none in the war years', () => {
    const years = SPORT.worldCups.map((c) => c.year);
    expect(years[0]).toBe(1930);
    expect(years).not.toContain(1942);
    expect(years).not.toContain(1946);
    expect(SPORT.worldCups.find((c) => c.year === 2002)?.hosts).toEqual(['JPN', 'KOR']);
  });
  it('counts Brazil\'s five wins and England\'s 1966 for the UK', () => {
    const wins = worldCupWins();
    expect(wins[0].country.cca3).toBe('BRA');
    expect(wins[0].years).toEqual([1958, 1962, 1970, 1994, 2002]);
    expect(SPORT.worldCups.find((c) => c.year === 1966)).toMatchObject({ winner: 'GBR', team: 'England' });
  });
});

describe('Olympic Games', () => {
  it('starts in Athens 1896 and leaves out the cancelled Games', () => {
    expect(SPORT.olympics[0]).toMatchObject({ year: 1896, season: 'summer', hosts: ['GRC'] });
    for (const y of [1916, 1940, 1944]) expect(SPORT.olympics.some((g) => g.year === y)).toBe(false);
  });
  it('uses today\'s countries for hosts', () => {
    expect(SPORT.olympics.find((g) => g.year === 1984 && g.season === 'winter')?.hosts).toEqual(['BIH']);
    expect(SPORT.olympics.find((g) => g.year === 1960 && g.season === 'summer')?.hosts).toEqual(['ITA']);
    expect(hostCounts(SPORT.olympics)[0].country.cca3).toBe('USA');
  });
});

describe('Currencies and neighbours', () => {
  it('has the euro as the most shared currency, Bulgaria included', () => {
    const euro = currencies()[0];
    expect(euro.code).toBe('EUR');
    expect(euro.countries.map((c) => c.cca3)).toContain('BGR');
    expect(getCountry('ZWE')!.currencies.map((x) => x.code)).toEqual(['ZWG', 'USD']);
    expect(noOwnCurrency().map((c) => c.cca3)).toContain('ECU');
  });
  it('ranks China first for neighbours and finds the three enclaves', () => {
    expect(mostNeighbours()[0].cca3).toBe('CHN');
    expect(enclaves().map((c) => c.cca3).sort()).toEqual(['LSO', 'SMR', 'VAT']);
    expect(noLandBorders().map((c) => c.cca3)).toContain('LKA');
  });
});
