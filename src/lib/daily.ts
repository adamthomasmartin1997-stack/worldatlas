/**
 * The daily challenge: find today's country on the map in three tries. Progress and the streak are
 * kept in this browser only (like best scores and weak spots).
 */
export const TRIES = 3;
const KEY = 'atlas.daily.v1';

export interface DayResult { guesses: string[]; found: boolean }

/** Local calendar day, "2026-12-11": the challenge changes at the player's midnight. */
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function readAll(): Record<string, DayResult> {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; }
}
export function readDay(day = dayKey()): DayResult {
  return readAll()[day] ?? { guesses: [], found: false };
}
export function saveDay(result: DayResult, day = dayKey()): void {
  const all = readAll();
  all[day] = result;
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage unavailable: today's game just isn't remembered */ }
}

export const isFinished = (r: DayResult) => r.found || r.guesses.length >= TRIES;

/**
 * Days in a row with a finished challenge, counting back from today; if today isn't finished yet,
 * from yesterday, so a streak isn't shown as lost before the player has had a chance to play.
 */
export function streak(today = new Date(), all: Record<string, DayResult> = readAll()): number {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!all[dayKey(d)] || !isFinished(all[dayKey(d)])) d.setDate(d.getDate() - 1);
  let n = 0;
  while (all[dayKey(d)] && isFinished(all[dayKey(d)])) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/**
 * What a player shares: the result without the answer, so it doesn't spoil the day for friends.
 * "Worldwise · 11 December · found it in 2/3 ⬜🟩 · 4-day streak"
 */
export function shareText(r: DayResult, date: Date, days: number, url: string): string {
  const tries = r.guesses.map((_, i) => (r.found && i === r.guesses.length - 1 ? '🟩' : '🟥')).join('');
  const day = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  const outcome = r.found ? `found it in ${r.guesses.length}/${TRIES}` : `missed it (X/${TRIES})`;
  return `Worldwise daily · ${day}\nToday's country: ${outcome} ${tries}${days > 1 ? `\n${days}-day streak` : ''}\n${url}`;
}
