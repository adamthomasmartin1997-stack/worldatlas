import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Copy, RotateCcw, Shuffle } from 'lucide-react';
import { CountrySearch } from '../../components/CountrySearch';
import { PageHeader, SourceNote } from '../../components/ui';
import { countryPath, getCountry, type Country } from '../../data/countries';
import { dayKey } from '../../lib/daily';
import { flagUrl } from '../../lib/difficulty';
import { getBest, saveBest } from '../../lib/progress';
import {
  MAX_POINTS, PROMPTS_PER_GAME, dailySeed, fitting, pointsFor, promptsFor, rarest, readGame, saveGame, shareText,
} from '../../lib/offTheMap';

/**
 * Off the map: five prompts, one country each. Anything that fits scores, but only the least-known
 * fitting country is worth 100. The daily game is the same for everyone and can be played once;
 * practice deals a new random set every time.
 */
export function OffTheMap() {
  const [params, setParams] = useSearchParams();
  const practice = params.get('mode') === 'practice';
  const today = dayKey();
  const [practiceSeed, setPracticeSeed] = useState(() => String(Math.random()));
  const prompts = useMemo(() => promptsFor(practice ? practiceSeed : dailySeed()), [practice, practiceSeed]);
  const [answers, setAnswers] = useState<string[]>(() => (practice ? [] : readGame(today).answers));
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState(false);

  const picked = answers.map((a) => getCountry(a)!);
  const points = picked.map((c, i) => pointsFor(prompts[i], c));
  const total = points.reduce((a, b) => a + b, 0);
  const done = answers.length >= PROMPTS_PER_GAME;
  const i = answers.length;
  const prompt = prompts[Math.min(i, PROMPTS_PER_GAME - 1)];
  const bestKey = practice ? 'off-the-map-practice' : 'off-the-map';
  const best = getBest(bestKey);

  const answer = (c: Country) => {
    if (done) return;
    if (!c.sovereign) { setNote(`${c.name} isn't an independent country, so it can't be played. Try another.`); return; }
    if (answers.includes(c.cca3)) { setNote(`You've already used ${c.name}. Each country can only be played once.`); return; }
    setNote('');
    const next = [...answers, c.cca3];
    setAnswers(next);
    if (!practice) saveGame({ answers: next }, today);
    if (next.length === PROMPTS_PER_GAME) {
      const sum = next.reduce((s, a, k) => s + pointsFor(prompts[k], getCountry(a)!), 0);
      saveBest(bestKey, sum);
    }
  };
  const newPractice = () => { setPracticeSeed(String(Math.random())); setAnswers([]); setNote(''); };
  const switchMode = (p: boolean) => { setParams(p ? { mode: 'practice' } : {}, { replace: true }); setAnswers(p ? [] : readGame(today).answers); setNote(''); };
  const share = async () => {
    try { await navigator.clipboard.writeText(shareText(points, today, location.href.split('?')[0])); setCopied(true); } catch { /* clipboard blocked */ }
  };

  return (
    <div className="dark play-screen">
      <PageHeader dark crumbs={[{ to: '/games', label: 'Games' }, { label: 'Off the map' }]} title="Off the map">
        <p className="muted">Name a country that fits each prompt. Any fitting country scores, but the less well known it is, the more it's worth. Only the least-known fitting country gets the full {MAX_POINTS}.</p>
      </PageHeader>
      <div className="container play-body">
        <div className="segmented" role="group" aria-label="Game">
          <button className={!practice ? 'on' : ''} aria-pressed={!practice} onClick={() => switchMode(false)}>Today's five</button>
          <button className={practice ? 'on' : ''} aria-pressed={practice} onClick={() => switchMode(true)}>Practice</button>
        </div>

        <div className="quiz-card off-the-map">
          <div className="quiz-progress"><span>{done ? 'Finished' : `Prompt ${i + 1} of ${PROMPTS_PER_GAME}`}</span><span>Score {total}</span></div>
          <div className="progress-bar" aria-hidden="true"><span style={{ width: `${(i / PROMPTS_PER_GAME) * 100}%` }} /></div>

          {!done && (
            <>
              <h2 className="ls-prompt"><span className="muted">Name a country</span> {prompt.text}</h2>
              <p className="muted">{fitting(prompt).length} countries fit. One answer, no second tries.</p>
              <CountrySearch key={i} label={`Name a country ${prompt.text}`} placeholder="Type a country…" onPick={answer} />
              {note && <p className="pen ls-note" role="status">{note}</p>}
            </>
          )}

          {done && (
            <div className="ls-final" aria-live="polite">
              <h2>You scored <span className="pen">{total}</span> of {PROMPTS_PER_GAME * MAX_POINTS}</h2>
              <p className="muted">{best != null && best > total ? `Your best is ${best}.` : 'Your best so far.'} A perfect game means finding the single least-known answer five times.</p>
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
              {(done ? picked : [...picked].reverse()).map((c, n) => {
                // Newest first while playing; in order once finished.
                const k = done ? n : picked.length - 1 - n;
                const p = prompts[k], pts = points[k];
                const top = rarest(p);
                return (
                  <li key={k} className={`ls-result ${pts > 0 ? 'correct' : 'incorrect'}`}>
                    <p className="ls-result-prompt"><span className="muted">{k + 1}.</span> A country {p.text}</p>
                    <p className="ls-result-answer">
                      {c.flag && <img className="flag" src={flagUrl(c)} alt="" width={32} height={24} />}
                      <Link to={countryPath(c)}>{c.name}</Link>
                      <strong className="ls-points">{pts > 0 ? `+${pts}` : "Doesn't fit · 0"}</strong>
                    </p>
                    <p className="ls-rarest">Rarest picks: {top.map((t, n) => <span key={t.country.cca3}>{n > 0 && ', '}<Link to={countryPath(t.country)}>{t.country.name}</Link> ({t.points})</span>)}</p>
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
