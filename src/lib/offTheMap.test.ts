import { describe, expect, it } from 'vitest';
import { ALL_PROMPTS, MAX_POINTS, PROMPTS_PER_GAME, fitting, pointsFor, promptById, promptsFor, rarest, rarityRank, POINTS_LADDER, dailySeed, shareText } from './offTheMap';
import { getCountry } from '../data/countries';

describe('Off the map', () => {
  it('has plenty of prompts, each with a real choice', () => {
    expect(ALL_PROMPTS.length).toBeGreaterThan(80);
    for (const p of ALL_PROMPTS) {
      const n = fitting(p).length;
      expect(n, p.text).toBeGreaterThanOrEqual(6);
      expect(n, p.text).toBeLessThanOrEqual(40);
    }
    expect(new Set(ALL_PROMPTS.map((p) => p.id)).size).toBe(ALL_PROMPTS.length);
  });

  it('deals the same seven prompts of different kinds for everyone on a day', () => {
    const a = promptsFor(dailySeed(new Date(2026, 11, 28))), b = promptsFor(dailySeed(new Date(2026, 11, 28)));
    expect(a.map((p) => p.id)).toEqual(b.map((p) => p.id));
    expect(a).toHaveLength(PROMPTS_PER_GAME);
    expect(new Set(a.map((p) => p.family)).size).toBe(PROMPTS_PER_GAME);
    expect(promptsFor(dailySeed(new Date(2026, 11, 29))).map((p) => p.id)).not.toEqual(a.map((p) => p.id));
  });

  it('gives 100 only to the least-known fitting country, 0 to a wrong one', () => {
    const p = promptById('euro')!;
    const list = fitting(p);
    expect(pointsFor(p, list[list.length - 1])).toBe(MAX_POINTS);
    expect(pointsFor(p, list[list.length - 2])).toBe(60);
    expect(pointsFor(p, getCountry('fra')!)).toBeLessThan(10);
    expect(pointsFor(p, getCountry('gbr')!)).toBe(0);
    expect(rarest(p)[0].points).toBe(MAX_POINTS);
    expect(rarityRank(p, list[list.length - 1])).toEqual({ rank: 1, of: list.length });
    expect(rarityRank(p, getCountry('gbr')!)).toBeNull();
    expect(POINTS_LADDER.slice(0, 3)).toEqual([100, 60, 36]);
  });

  it('checks prompts against the data', () => {
    expect(promptById('euro')!.fits(getCountry('bgr')!)).toBe(true);
    expect(promptById('landlocked@africa')!.fits(getCountry('mli')!)).toBe(true);
    expect(promptById('landlocked@africa')!.fits(getCountry('sen')!)).toBe(false);
  });

  it('shares points without the answers', () => {
    const text = shareText([100, 0, 13, 60, 1, 0, 0], '2026-12-28', 'https://example.org');
    expect(text).toContain('Total 174 of 700');
    expect(text).not.toMatch(/France|Mali/);
  });
});
