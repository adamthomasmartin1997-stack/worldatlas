import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Copy, Heart, Play, RotateCcw, Shuffle, Timer } from 'lucide-react';
import { CountrySearch } from '../../components/CountrySearch';
import { PageHeader, SourceNote } from '../../components/ui';
import { countryPath, getCountry, type Country } from '../../data/countries';
import { dayKey } from '../../lib/daily';
import { flagUrl } from '../../lib/difficulty';
import { getBest, saveBest } from '../../lib/progress';
import {
  LIVES, MAX_POINTS, POINTS_LADDER, rarityRank, PROMPTS_PER_GAME, SECONDS_PER_PROMPT, dailySeed, fitting, pointsFor, promptsFor, rarest, readGame,
  saveGame, shareText, type SavedGame,
} from '../../lib/offTheMap';

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

const EMPTY: SavedGame = { answers: [], wrong: [], startedAt: null };

/**
 * Off the map: seven prompts, one country each. Anything that fits scores, but only the least-known
 * fitting country is worth 100. Each prompt has a 30-second clock and three lives: a guess that
 * doesn't fit costs a life, and running out of either scores 0. The clock only runs while a prompt
 * is showing, so there's time to read each result. The daily game is the same for everyone and can
 * be played once; practice deals a new random set every time.
 */
export function OffTheMap() {
  const [params, setParams] = useSearchParams();
  const practice = params.get('mode') === 'practice';
  const today = dayKey();
  const [practiceSeed, setPracticeSeed] = useState(() => String(Math.random()));
  const prompts = useMemo(() => promptsFor(practice ? practiceSeed : dailySeed()), [practice, practiceSeed]);
  const [game, setGame] = useState<SavedGame>(() => (practice ? EMPTY : readGame(today)));
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const { answers } = game;
  const wrong = game.wrong ?? [];
  const startedAt = game.startedAt ?? null;
  const points = answers.map((a, k) => (a ? pointsFor(prompts[k], getCountry(a)!) : 0));
  const total = points.reduce((x, y) => x + y, 0);
  const done = answers.length >= PROMPTS_PER_GAME;
  const i = answers.length;
  const prompt = prompts[Math.min(i, PROMPTS_PER_GAME - 1)];
  const running = !done && startedAt != null;
  const misses = wrong[i] ?? [];
  const lives = LIVES - misses.length;
  const left = running ? Math.max(0, Math.ceil(SECONDS_PER_PROMPT - (now - startedAt) / 1000)) : SECONDS_PER_PROMPT;
  // '-7': games of seven prompts, kept apart from the first five-prompt version's bests.
  const bestKey = practice ? 'off-the-map-7-practice' : 'off-the-map-7';
  const best = getBest(bestKey);

  const update = (next: SavedGame) => {
    setGame(next);
    if (!practice) saveGame(next, today);
    if (next.answers.length === PROMPTS_PER_GAME && answers.length < PROMPTS_PER_GAME) {
      saveBest(bestKey, next.answers.reduce((s, a, k) => s + (a ? pointsFor(prompts[k], getCountry(a)!) : 0), 0));
    }
  };
  /** Ends the current prompt with an answer, or null when the time or lives ran out. */
  const finish = (cca3: string | null, wrongNow = misses) => {
    const w = [...wrong]; w[i] = wrongNow;
    update({ answers: [...answers, cca3], wrong: w, startedAt: null });
  };

  // The clock: tick while a prompt is showing, and end it when time runs out.
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [running]);
  useEffect(() => {
    if (running && left === 0) { setNote(''); finish(null); }
  });

  const start = () => { setNote(''); setNow(Date.now()); update({ ...game, wrong, startedAt: Date.now() }); };
  const answer = (c: Country) => {
    if (!running) return;
    if (!c.sovereign) { setNote(`${c.name} isn't an independent country, so it can't be played. Try another.`); return; }
    if (answers.includes(c.cca3)) { setNote(`You've already used ${c.name}. Each country can only be played once.`); return; }
    if (misses.includes(c.cca3)) { setNote(`You've already tried ${c.name}.`); return; }
    if (pointsFor(prompt, c) > 0) { setNote(''); finish(c.cca3); return; }
    const nextMisses = [...misses, c.cca3];
    if (nextMisses.length >= LIVES) { setNote(''); finish(null, nextMisses); return; }
    const w = [...wrong]; w[i] = nextMisses;
    update({ ...game, wrong: w });
    const n = LIVES - nextMisses.length;
    setNote(`${c.name} doesn't fit. ${n === 1 ? 'One life' : `${n} lives`} left.`);
  };
  const newPractice = () => { setPracticeSeed(String(Math.random())); setGame(EMPTY); setNote(''); };
  const switchMode = (p: boolean) => { setParams(p ? { mode: 'practice' } : {}, { replace: true }); setGame(p ? EMPTY : readGame(today)); setNote(''); };
  const share = async () => {
    try { await navigator.clipboard.writeText(shareText(points, today, location.href.split('?')[0])); setCopied(true); } catch { /* clipboard blocked */ }
  };

  return (
    <div className="dark play-screen">
      <PageHeader dark crumbs={[{ to: '/games', label: 'Games' }, { label: 'Off the map' }]} title="Off the map">
        <p className="muted">Name a country that fits each prompt. Any fitting country scores, but the less well known it is, the more it's worth. Only the least-known fitting country gets the full {MAX_POINTS}. You have {SECONDS_PER_PROMPT} seconds and {LIVES} lives for each prompt.</p>
      </PageHeader>
      <div className="container play-body">
        <div className="segmented" role="group" aria-label="Game">
          <button className={!practice ? 'on' : ''} aria-pressed={!practice} onClick={() => switchMode(false)}>Today's seven</button>
          <button className={practice ? 'on' : ''} aria-pressed={practice} onClick={() => switchMode(true)}>Practice</button>
        </div>

        <div className="quiz-card off-the-map">
          <div className="quiz-progress"><span>{done ? 'Finished' : `Prompt ${i + 1} of ${PROMPTS_PER_GAME}`}</span><span>Score {total}</span></div>
          <div className="progress-bar" aria-hidden="true"><span style={{ width: `${(i / PROMPTS_PER_GAME) * 100}%` }} /></div>

          {!done && !running && (
            <div className="ls-start">
              <p>{i === 0
                ? `Seven prompts. Each one gets ${SECONDS_PER_PROMPT} seconds and ${LIVES} lives, and the clock starts when you do.`
                : `Prompt ${i + 1} is ready. The clock starts when you press the button.`}</p>
              <div className="ls-ladder">
                <p><strong>How points work.</strong> Every country that fits is ranked from the rarest pick to the most obvious. The rarest pick scores {MAX_POINTS}, and each place after it is worth less:</p>
                <ol aria-label="Points by place">
                  {POINTS_LADDER.map((pts, k) => <li key={k}><span>{ordinal(k + 1)}</span> <strong>{pts}</strong></li>)}
                  <li><span>then</span> <strong>1–2</strong></li>
                </ol>
              </div>
              <button className="btn btn-primary" onClick={start}><Play size={18} aria-hidden="true" /> {i === 0 ? 'Start' : 'Next prompt'}</button>
            </div>
          )}

          {running && (
            <>
              <div className="ls-status">
                <span className={`ls-timer ${left <= 10 ? 'low' : ''}`} role="timer" aria-label={`${left} seconds left`}>
                  <Timer size={20} aria-hidden="true" /> 0:{String(left).padStart(2, '0')}
                </span>
                <span className="ls-lives" aria-label={`${lives} of ${LIVES} lives left`}>
                  {Array.from({ length: LIVES }, (_, n) => <Heart key={n} size={22} aria-hidden="true" className={n < lives ? 'on' : ''} />)}
                </span>
              </div>
              <div className="ls-clock" aria-hidden="true"><span style={{ width: `${(left / SECONDS_PER_PROMPT) * 100}%` }} /></div>
              <h2 className="ls-prompt"><span className="muted">Name a country</span> {prompt.text}</h2>
              <p className="muted">{fitting(prompt).length} countries fit.</p>
              <CountrySearch key={i} autoFocus label={`Name a country ${prompt.text}`} placeholder="Type a country…" onPick={answer} />
              {left === 10 && <p className="sr-only" role="status">10 seconds left</p>}
            </>
          )}
          {!done && note && <p className="pen ls-note" role="status">{note}</p>}

          {done && (
            <div className="ls-final" aria-live="polite">
              <h2>You scored <span className="pen">{total}</span> of {PROMPTS_PER_GAME * MAX_POINTS}</h2>
              <p className="muted">{best != null && best > total ? `Your best is ${best}.` : 'Your best so far.'} A perfect game means finding the single least-known answer every time.</p>
              <div className="quiz-actions">
                {practice
                  ? <button className="btn btn-primary" onClick={newPractice}><Shuffle size={18} aria-hidden="true" /> New prompts</button>
                  : <button className="btn btn-primary" onClick={share}><Copy size={18} aria-hidden="true" /> {copied ? 'Copied' : 'Copy my score'}</button>}
                {!practice && <button className="btn" onClick={() => switchMode(true)}><RotateCcw size={18} aria-hidden="true" /> Practice</button>}
                <Link className="btn" to="/games">More games</Link>
              </div>
              {!practice && <p className="muted">New prompts at midnight.</p>}
            </div>
          )}
          {answers.length > 0 && (
            <ol className="ls-results" aria-label="Your answers" aria-live="polite">
              {answers.map((_, n) => {
                // Newest first while playing; in order once finished.
                const k = done ? n : answers.length - 1 - n;
                const p = prompts[k], pts = points[k];
                const c = answers[k] ? getCountry(answers[k]!)! : null;
                const tried = (wrong[k] ?? []).map((w) => getCountry(w)?.name ?? w);
                return (
                  <li key={k} className={`ls-result ${pts > 0 ? 'correct' : 'incorrect'}`}>
                    <p className="ls-result-prompt"><span className="muted">{k + 1}.</span> A country {p.text}</p>
                    <p className="ls-result-answer">
                      {c ? (
                        <>
                          {c.flag && <img className="flag" src={flagUrl(c)} alt="" width={32} height={24} />}
                          <Link to={countryPath(c)}>{c.name}</Link>
                        </>
                      ) : <span>{tried.length >= LIVES ? 'Out of lives' : 'Out of time'}</span>}
                      <strong className="ls-points">{pts > 0 ? `+${pts}` : '0'}</strong>
                    </p>
                    {c && (() => { const r = rarityRank(p, c)!; return <p className="ls-rank">{r.rank === 1 ? `The rarest pick of the ${r.of} that fit.` : `${ordinal(r.rank)} rarest pick of the ${r.of} that fit.`}</p>; })()}
                    {tried.length > 0 && <p className="ls-tried">Didn't fit: {tried.join(', ')}</p>}
                    <p className="ls-rarest">Rarest picks: {rarest(p).map((t, m) => <span key={t.country.cca3}>{m > 0 && ', '}<Link to={countryPath(t.country)}>{t.country.name}</Link> ({t.points})</span>)}</p>
                  </li>
                );
              })}
            </ol>
          )}

        </div>
        <SourceNote sources={['world-countries', 'world-bank', 'wikidata']}>Prompts are built from each country's data. "Less well known" is ranked by how many Wikipedia languages have an article about the country.</SourceNote>
      </div>
    </div>
  );
}
