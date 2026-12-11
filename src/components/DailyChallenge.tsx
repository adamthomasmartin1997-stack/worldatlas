import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Flame, Share2, X } from 'lucide-react';
import { WorldMap } from './WorldMap';
import { CountrySearch } from './CountrySearch';
import { SOVEREIGN, countryPath, getCountry, todaysCountry } from '../data/countries';
import { TRIES, isFinished, readDay, saveDay, shareText, streak, type DayResult } from '../lib/daily';
import { bearing, compass, distanceKm } from '../lib/geo';
import { recordAnswer } from '../lib/review';

/** Distances rounded to the nearest 10 km: "1,040". */
const fmtKm = (km: number) => Math.max(10, Math.round(km / 10) * 10).toLocaleString('en-GB');

/**
 * Today's country, played right on the home page: three tries, a distance-and-direction hint after
 * each miss, then a result card with the streak and a spoiler-free share.
 */
export function DailyChallenge() {
  const target = todaysCountry();
  const [day, setDay] = useState<DayResult>(() => readDay());
  const [shared, setShared] = useState<'idle' | 'copied' | 'failed'>('idle');
  const done = isFinished(day);
  const days = useMemo(() => streak(), [done]); // eslint-disable-line react-hooks/exhaustive-deps -- recount when today finishes
  // The target's region, so the map opens close enough to tap a small country.
  const focus = useMemo(() => SOVEREIGN.filter((c) => c.region === target.region && c.hasShape).map((c) => c.cca3), [target]);

  const guess = (code: string) => {
    if (done || day.guesses.includes(code)) return;
    const found = code === target.cca3;
    const next = { guesses: [...day.guesses, code], found };
    setDay(next);
    saveDay(next);
    if (found || next.guesses.length >= TRIES) recordAnswer({ kind: 'map', ref: target.cca3, label: target.name }, found);
  };

  const last = getCountry(day.guesses[day.guesses.length - 1]);
  const hint = !done && last && last.cca3 !== target.cca3
    ? `Not ${last.name}. ${target.name} is ${fmtKm(distanceKm(last.latlng, target.latlng))} km ${compass(bearing(last.latlng, target.latlng))} of there.`
    : null;
  const left = TRIES - day.guesses.length;

  const share = async () => {
    const url = window.location.origin + window.location.pathname.replace(/[^/]*$/, '');
    const text = shareText(day, new Date(), days, url);
    try {
      if (navigator.share) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(text);
      setShared('copied');
    } catch { setShared('failed'); }
  };

  const classFor = (code: string | null) => {
    if (!code) return undefined;
    if (done && code === target.cca3) return day.found ? 'found' : 'active';
    if (day.guesses.includes(code)) return 'wrong';
    return undefined;
  };

  return (
    <section className="daily" aria-labelledby="daily-h">
      <div className="daily-head">
        <p className="daily-stamp">Today</p>
        <h2 id="daily-h" className="daily-title">Find {target.name}</h2>
        {!done && <p className={hint ? 'daily-status pen' : 'daily-status'} aria-live="polite">{hint ?? `Tap it on the map. ${left} ${left === 1 ? 'try' : 'tries'} left.`}{hint && ` ${left} ${left === 1 ? 'try' : 'tries'} left.`}</p>}
      </div>

      <div className="daily-map">
        <WorldMap
          label={`Map of ${target.region} for today's challenge: find ${target.name}. You can also type your guess below the map.`}
          focus={focus}
          onlyFocusRegion
          hideNames={!done}
          onSelect={done ? undefined : guess}
          classFor={classFor}
          pin={done ? target.cca3 : undefined}
          aspect={0.62}
        />
      </div>

      {done ? (
        <div className="daily-result" role="status">
          <p className="daily-outcome pen">
            {day.found ? <><Check size={22} aria-hidden="true" /> Found it in {day.guesses.length} {day.guesses.length === 1 ? 'try' : 'tries'}!</> : <><X size={22} aria-hidden="true" /> It was {target.name}. Tomorrow's another chance.</>}
          </p>
          <div className="daily-tries" aria-label={`Tries: ${day.guesses.map((g) => (g === target.cca3 ? 'right' : 'wrong')).join(', ')}`}>
            {day.guesses.map((g, i) => <span key={i} className={g === target.cca3 ? 'ok' : 'miss'} aria-hidden="true">{g === target.cca3 ? <Check size={22} strokeWidth={3.5} /> : <X size={22} strokeWidth={3.5} />}</span>)}
          </div>
          {days > 0 && <p className="daily-streak"><Flame size={20} aria-hidden="true" /> {days}-day streak</p>}
          <div className="daily-actions">
            <button type="button" className="btn btn-primary" onClick={share}><Share2 size={18} aria-hidden="true" /> Share my result</button>
            <Link className="btn" to={countryPath(target)}>All about {target.name} <ArrowRight size={18} aria-hidden="true" /></Link>
          </div>
          {shared === 'copied' && <p className="muted daily-note">Copied. Paste it to your friends: it doesn't give the answer away.</p>}
          {shared === 'failed' && <p className="muted daily-note">Couldn't share from here. Take a screenshot instead!</p>}
          <p className="muted daily-note">A new country every day at midnight.</p>
        </div>
      ) : (
        <div className="daily-type">
          <CountrySearch label="Type your guess instead" placeholder="Or type your guess…" onPick={(c) => guess(c.cca3)} />
        </div>
      )}
    </section>
  );
}
