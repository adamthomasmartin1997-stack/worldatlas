import { describe, expect, it } from 'vitest';
import { byBirthCountry, firstYear, laureates, winnersOf, type NobelFile } from './science';
import { getMeasure, rankCountries } from './measures';

const file = Object.values(import.meta.glob<NobelFile>('../../public/data/nobel.json', { eager: true, import: 'default' }))[0];
const all = laureates(file);

describe('Nobel prizes', () => {
  it('has every winner placed in a birth country', () => {
    expect(all.length).toBeGreaterThanOrEqual(1000);
    expect(all.filter((l) => !l.country)).toEqual([]);
  });
  it('counts people who won twice once, with both prizes', () => {
    const curie = all.find((l) => l.name === 'Marie Curie')!;
    expect(curie.prizes.map((p) => `${p.prize} ${p.year}`)).toEqual(['physics 1903', 'chemistry 1911']);
    expect(curie.country?.cca3).toBe('POL');
    expect(all.filter((l) => l.prizes.length > 1).map((l) => l.name).sort()).toEqual(['Frederick Sanger', 'John Bardeen', 'Karl Barry Sharpless', 'Linus Pauling', 'Marie Curie'].sort());
  });
  it('uses today\'s borders for birthplaces', () => {
    expect(all.find((l) => l.name === 'Günter Grass')?.country?.cca3).toBe('POL');
    expect(all.find((l) => l.name === 'Subrahmanyan Chandrasekhar')?.country?.cca3).toBe('PAK');
  });
  it('ranks the USA first and filters by prize', () => {
    expect(byBirthCountry(all)[0].country.cca3).toBe('USA');
    const econ = winnersOf(all, 'economics');
    expect(econ.every((l) => l.prizes.every((p) => p.prize === 'economics'))).toBe(true);
    expect(firstYear(all, 'economics')).toBe(1969);
    expect(firstYear(all, null)).toBe(1901);
  });
});

describe('Research measures', () => {
  it('has research spending and researchers for over 100 countries', () => {
    expect(rankCountries(getMeasure('research')!).length).toBeGreaterThan(100);
    expect(rankCountries(getMeasure('researchers')!).length).toBeGreaterThan(100);
  });
});
