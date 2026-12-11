import { describe, expect, it } from 'vitest';
import { HIGHEST_POINT, THEMES, belowSeaLevel, doubleLandlocked, getTheme, landlockedByRegion, landlockedCountries, naturalWonders } from './geography';
import { rankCountries } from './measures';
import { SOVEREIGN, getCountry } from './countries';

describe('geography themes', () => {
  it('have unique slugs', () => {
    expect(new Set(THEMES.map((t) => t.slug)).size).toBe(THEMES.length);
    expect(getTheme('mountains')?.name).toBe('Highest and lowest points');
    expect(getTheme('nope')).toBeUndefined();
  });

  it('rank Everest first, shared by China and Nepal', () => {
    const ranked = rankCountries(HIGHEST_POINT);
    expect(ranked.length).toBeGreaterThan(180);
    expect(ranked.slice(0, 2).map((r) => r.country.cca3).sort()).toEqual(['CHN', 'NPL']);
    expect(ranked[0].rank).toBe(1);
    expect(ranked[1].rank).toBe(1);
  });

  it('list places below sea level on land only, lowest first', () => {
    const low = belowSeaLevel();
    expect(low.length).toBeGreaterThan(10);
    expect(low[0].name).toBe('Dead Sea');
    expect(low.every((p) => p.elevation < 0 && p.elevation >= -450)).toBe(true);
    expect(low.some((p) => p.country.cca3 === 'GRC')).toBe(false); // Calypso Deep is sea bed
    for (let i = 1; i < low.length; i++) expect(low[i].elevation).toBeGreaterThanOrEqual(low[i - 1].elevation);
  });

  it('find the landlocked and double-landlocked countries', () => {
    const inland = landlockedCountries();
    expect(inland.length).toBeGreaterThan(40);
    expect(inland.some((c) => c.cca3 === 'CHE')).toBe(true);
    expect(inland.some((c) => c.cca3 === 'FRA')).toBe(false);
    expect(doubleLandlocked().map((c) => c.cca3).sort()).toEqual(['LIE', 'UZB']);
    const regions = landlockedByRegion();
    expect(regions.reduce((n, r) => n + r.list.length, 0)).toBe(inland.length);
    expect(regions.find((r) => r.region === 'Oceania')?.list.length).toBe(0);
  });

  it('merge a site shared by two countries and skip cultural sites', () => {
    const file = {
      retrieved: '2026-01-01',
      countries: {
        FRA: [{ n: 'shared peak', lat: 1, lon: 2, kind: 'natural', shared: 1 as const }, { n: 'old church', lat: 0, lon: 0, kind: 'cultural' }],
        ITA: [{ n: 'Shared peak', lat: 1, lon: 2, kind: 'natural', shared: 1 as const }, { n: 'a lake', lat: 3, lon: 4, kind: 'mixed' }],
        XXX: [{ n: 'nowhere', lat: 0, lon: 0, kind: 'natural' }],
      },
    };
    const w = naturalWonders(file, SOVEREIGN);
    expect(w.map((x) => x.name)).toEqual(['A lake', 'Shared peak']);
    expect(w[1].countries).toEqual([getCountry('FRA'), getCountry('ITA')]);
  });
});
