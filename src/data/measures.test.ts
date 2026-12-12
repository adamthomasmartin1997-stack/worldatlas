import { describe, expect, it } from 'vitest';
import { MEASURES, MEASURE_GROUPS, bucketOf, economyMix, getMeasure, ordinal, quintileCuts, rankCountries } from './measures';
import { SOVEREIGN, getCountry } from './countries';

describe('measures', () => {
  it('have unique slugs and belong to a known group', () => {
    expect(new Set(MEASURES.map((m) => m.slug)).size).toBe(MEASURES.length);
    const groups = new Set(MEASURE_GROUPS.map((g) => g.name));
    for (const m of MEASURES) expect(groups.has(m.group)).toBe(true);
    for (const g of MEASURE_GROUPS) expect(MEASURES.some((m) => m.group === g.name)).toBe(true);
  });

  it('never clash with the fixed /data routes', () => {
    expect(getMeasure('sources')).toBeUndefined();
  });

  it('each have real values for most countries and a source', () => {
    for (const m of MEASURES) {
      expect(m.sources.length).toBeGreaterThan(0);
      expect(rankCountries(m).length).toBeGreaterThan(100);
    }
  });

  it('rank highest first and give equal values the same rank', () => {
    const pop = rankCountries(getMeasure('population')!);
    expect(pop[0].rank).toBe(1);
    for (let i = 1; i < pop.length; i++) expect(pop[i].fact.value).toBeLessThanOrEqual(pop[i - 1].fact.value);
    const fake = [
      { ...SOVEREIGN[0], area: { value: 5, source: 'wikidata' as const } },
      { ...SOVEREIGN[1], area: { value: 5, source: 'wikidata' as const } },
      { ...SOVEREIGN[2], area: { value: 1, source: 'wikidata' as const } },
    ];
    expect(rankCountries(getMeasure('area')!, fake).map((r) => r.rank)).toEqual([1, 1, 3]);
  });

  it('density is population divided by area', () => {
    const c = SOVEREIGN.find((x) => x.cca3 === 'FRA')!;
    expect(getMeasure('density')!.get(c)!.value).toBeCloseTo(c.population!.value / c.area!.value);
  });
});

describe('quintiles', () => {
  it('split values into five roughly equal groups', () => {
    const values = Array.from({ length: 100 }, (_, i) => i);
    const cuts = quintileCuts(values);
    expect(cuts).toEqual([20, 40, 60, 80]);
    const counts = [0, 0, 0, 0, 0];
    for (const v of values) counts[bucketOf(v, cuts)]++;
    expect(counts).toEqual([20, 20, 20, 20, 20]);
  });

  it('cope with skewed data like population', () => {
    const vals = rankCountries(getMeasure('population')!).map((r) => r.fact.value);
    const cuts = quintileCuts(vals);
    const counts = [0, 0, 0, 0, 0];
    for (const v of vals) counts[bucketOf(v, cuts)]++;
    for (const n of counts) expect(n).toBeGreaterThan(vals.length / 5 - 3);
  });
});

describe('ordinal', () => {
  it('writes ranks the English way', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '101st', '111th']);
  });

  it('leave out economy splits with missing figures and rank exports', () => {
    expect(economyMix(getCountry('VEN')!)).toBeNull(); // reports 0 for all three
    expect(economyMix(getCountry('FRA')!)).not.toBeNull();
    for (const slug of ['services', 'industry', 'farming']) {
      const ranked = rankCountries(getMeasure(slug)!);
      expect(ranked.length).toBeGreaterThan(150);
      expect(ranked.some((r) => r.country.cca3 === 'VEN')).toBe(false);
    }
    const exp = rankCountries(getMeasure('exports')!);
    expect(exp.length).toBeGreaterThan(150);
    expect(exp[0].fact.value).toBeGreaterThan(100);
  });
});
