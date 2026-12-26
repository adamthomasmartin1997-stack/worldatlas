import { describe, expect, it } from 'vitest';
import { WRITTEN_QUIZZES, questionsFor } from './quiz';
import { THEMES } from '../data/geography';
import { getCountry } from '../data/countries';

const files = Object.entries(WRITTEN_QUIZZES).map(([path, data]) => [path.match(/(\w+)\.json$/)![1], data] as const);
const THEME_SLUGS = new Set(THEMES.map((t) => t.slug));

/** Links in written quizzes must go to a country page or an Explore theme. */
function linkWorks(link: string) {
  const country = link.match(/^\/countries\/([a-z]{3})$/);
  if (country) return Boolean(getCountry(country[1]));
  const theme = link.match(/^\/explore\/([a-z-]+)(\?.*)?$/);
  return Boolean(theme && THEME_SLUGS.has(theme[1]));
}

describe('hand-written country quizzes', () => {
  it('covers at least 30 countries', () => expect(files.length).toBeGreaterThanOrEqual(30));

  for (const [code, quiz] of files) {
    it(`${code}: every question is well formed`, () => {
      expect(getCountry(code), 'file named after a country code').toBeTruthy();
      for (const topic of ['history', 'culture', 'sport'] as const) {
        const qs = quiz[topic] ?? [];
        expect(qs.length, `${topic} questions`).toBeGreaterThanOrEqual(3);
        for (const q of qs) {
          expect(q.options.length, q.q).toBe(4);
          expect(new Set(q.options).size, q.q).toBe(4);
          expect(q.answer, q.q).toBe(0);
          expect(q.explain, q.q).toBeTruthy();
          if (q.link) expect(linkWorks(q.link), q.link).toBe(true);
        }
      }
    });
  }

  it('keeps track of the right answer when options are shuffled', () => {
    const c = getCountry('jpn')!;
    for (const q of questionsFor(c, 'history')) {
      const original = WRITTEN_QUIZZES['../content/quizzes/jpn.json'].history!.find((x) => x.q === q.q)!;
      expect(q.options[q.answer]).toBe(original.options[0]);
    }
  });
});
