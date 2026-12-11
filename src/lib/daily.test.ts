import { describe, expect, it } from 'vitest';
import { dayKey, isFinished, shareText, streak, type DayResult } from './daily';

const won = (n: number): DayResult => ({ guesses: Array.from({ length: n }, (_, i) => `C${i}`), found: true });
const lost: DayResult = { guesses: ['A', 'B', 'C'], found: false };

describe('daily challenge', () => {
  it('is finished when found or out of tries', () => {
    expect(isFinished(won(1))).toBe(true);
    expect(isFinished(lost)).toBe(true);
    expect(isFinished({ guesses: ['A'], found: false })).toBe(false);
  });

  it('counts a streak of finished days, not breaking it before today is played', () => {
    const today = new Date(2026, 11, 11);
    const days = { [dayKey(new Date(2026, 11, 9))]: won(2), [dayKey(new Date(2026, 11, 10))]: lost };
    expect(streak(today, days)).toBe(2); // today not played yet: counts back from yesterday
    expect(streak(today, { ...days, [dayKey(today)]: won(1) })).toBe(3);
    expect(streak(today, { [dayKey(new Date(2026, 11, 8))]: won(1) })).toBe(0); // a gap breaks it
    expect(streak(today, { ...days, [dayKey(today)]: { guesses: ['A'], found: false } })).toBe(2); // unfinished today
  });

  it('shares the result without giving away the country', () => {
    const text = shareText({ guesses: ['FRA', 'DNK'], found: true }, new Date(2026, 11, 11), 4, 'https://example.org');
    expect(text).toContain('found it in 2/3 🟥🟩');
    expect(text).toContain('4-day streak');
    expect(text).not.toMatch(/Denmark|France|DNK|FRA/);
    expect(shareText(lost, new Date(2026, 11, 11), 1, 'u')).toContain('missed it (X/3) 🟥🟥🟥');
  });
});
