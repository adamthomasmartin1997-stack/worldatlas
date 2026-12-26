import { useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { WorldMap } from '../components/WorldMap';
import { CountrySearch } from '../components/CountrySearch';
import { SourceNote } from '../components/ui';
import { KeepGoing } from '../components/ThemeParts';
import { SOVEREIGN, countryPath, getCountry, type Country } from '../data/countries';
import { PLAYED_UNTIL, SPORT, homeWins, hostCounts, worldCupWins, type Games } from '../data/sport';

const SOVEREIGN_SET = new Set(SOVEREIGN.map((c) => c.cca3));
const name = (code: string) => getCountry(code)?.name ?? code;
const names = (codes: string[]) => codes.map(name).join(', ');
const yearsText = (ys: number[]) => ys.join(', ');

/** ?c= and one more setting kept in the address, so a link or the back button brings the same view. */
function useSportParams<K extends string>(key: string, values: readonly K[], fallback: K) {
  const [params, setParams] = useSearchParams();
  const v = (values as readonly string[]).includes(params.get(key) ?? '') ? (params.get(key) as K) : fallback;
  const picked = getCountry(params.get('c') ?? undefined);
  const country = picked?.sovereign ? picked : undefined;
  const set = (next: { v?: K; c?: string }) => {
    const p: Record<string, string> = { [key]: next.v ?? v };
    const c = next.c ?? country?.cca3;
    if (c) p.c = c.toLowerCase();
    setParams(p, { replace: true, preventScrollReset: true });
  };
  return { v, country, set };
}

// ---- World Cup --------------------------------------------------------------------------------

const WC_VIEWS = ['winners', 'hosts'] as const;

export function WorldCup() {
  const navigate = useNavigate();
  const { v: view, country, set } = useSportParams('show', WC_VIEWS, 'winners');
  const wins = useMemo(() => worldCupWins(), []);
  const hosts = useMemo(() => hostCounts(SPORT.worldCups), []);
  const winsBy = useMemo(() => new Map(wins.map((w) => [w.country.cca3, w.years])), [wins]);
  const hostsBy = useMemo(() => new Map(hosts.map((h) => [h.country.cca3, h.events.map((e) => e.year)])), [hosts]);
  const played = SPORT.worldCups.filter((c) => c.winner);
  const atHome = homeWins();
  const max = wins[0].years.length;

  const shade = (c: string) => {
    const n = (view === 'winners' ? winsBy.get(c) : hostsBy.get(c))?.length ?? 0;
    return n === 0 ? 'q0' : n === 1 ? 'q1' : n === 2 ? 'q2' : n <= 4 ? 'q3' : 'q4';
  };
  const myWins = country ? winsBy.get(country.cca3) ?? [] : [];
  const myHosts = country ? hostsBy.get(country.cca3) ?? [] : [];

  return (
    <>
      <section className="container section" aria-labelledby="pick-h">
        <h2 id="pick-h" className="sr-only">Show winners or hosts</h2>
        <div className="segmented" role="group" aria-label="Show">
          <button className={view === 'winners' ? 'on' : ''} aria-pressed={view === 'winners'} onClick={() => set({ v: 'winners' })}>Winners</button>
          <button className={view === 'hosts' ? 'on' : ''} aria-pressed={view === 'hosts'} onClick={() => set({ v: 'hosts' })}>Hosts</button>
        </div>
      </section>

      <section className="container section measure-grid" style={{ paddingTop: 0 }} aria-labelledby="map-h">
        <div className="measure-map">
          <h2 id="map-h">{view === 'winners' ? `Only ${wins.length} countries have won it` : `${hosts.length} countries have hosted it, or will`}</h2>
          <p>{played.length} men's World Cups have been played, from {played[0].year} to {PLAYED_UNTIL}. {view === 'winners' ? 'Darker means more wins.' : 'Darker means more tournaments hosted, including ones still to come.'}</p>
          <div className="data-map">
            <WorldMap
              label={`World map shading the countries that have ${view === 'winners' ? 'won' : 'hosted'} the men's World Cup. Every tournament is listed in the table below.`}
              classFor={(c) => (!c || !SOVEREIGN_SET.has(c) ? 'nodata' : country && c === country.cca3 ? 'active' : shade(c))}
              onSelect={(c) => (SOVEREIGN_SET.has(c) ? set({ c }) : navigate(countryPath({ cca3: c })))}
              pin={country?.cca3}
            />
          </div>
          <ul className="choro-legend" aria-label="Map key">
            <li className="choro-unit">Key ({view === 'winners' ? 'wins' : 'tournaments hosted'}):</li>
            {['None', '1', '2', '3 or 4', '5 or more'].map((k, i) => <li key={k}><span className={`choro-swatch q${i}`} aria-hidden="true" />{k}</li>)}
          </ul>
          <SourceNote sources={['wikidata']}>Men's FIFA World Cup, checked {SPORT.retrieved}. Hosts are shown as today's countries; England's 1966 win counts for the United Kingdom, and West Germany's wins for Germany.</SourceNote>
        </div>

        <aside className="card measure-rank" aria-labelledby="rank-h">
          <h2 id="rank-h">How has your country done?</h2>
          <CountrySearch label="Find a country's World Cup record" placeholder="Type a country…" onPick={(c) => set({ c: c.cca3 })} />
          {country ? (
            <div className="rank-result" role="status">
              <p className="rank-big"><span className="pen">{myWins.length}</span> {myWins.length === 1 ? 'win' : 'wins'}</p>
              <p><strong>{country.name}</strong> {myWins.length ? `won in ${yearsText(myWins)}.` : "hasn't won the men's World Cup."}</p>
              <p>{myHosts.length ? `Hosts: ${yearsText(myHosts)}${myHosts.some((y) => y > PLAYED_UNTIL) ? ' (including tournaments still to come)' : ''}.` : "It hasn't hosted one."}</p>
              <Link className="text-link" to={countryPath(country)}>All about {country.name} <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
          ) : <p className="muted">Or tap a country on the map.</p>}
        </aside>
      </section>

      <section className="container section measure-lists" style={{ paddingTop: 0 }} aria-label="World Cup rankings">
        <div className="card">
          <h2>Most wins</h2>
          <div className="chart-scroll">
            <table className="bar-chart">
              <caption className="sr-only">Countries by number of men's World Cup wins</caption>
              <thead className="sr-only"><tr><th>Country</th><th>Wins</th></tr></thead>
              <tbody>
                {wins.map((w) => (
                  <tr key={w.country.cca3}>
                    <th scope="row"><button type="button" className="link-button" onClick={() => set({ c: w.country.cca3 })}>{w.country.cca3 === 'GBR' ? 'England (UK)' : w.country.name}</button><span className="bar-sub">{yearsText(w.years)}</span></th>
                    <td><span className="bar" style={{ width: `${Math.max(1, (w.years.length / max) * 70)}%` }} aria-hidden="true" /><span className="bar-value">{w.years.length}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SourceNote sources={['wikidata']} />
        </div>
        <div className="card">
          <h2>Winning at home</h2>
          <p className="rank-big"><span className="pen">{atHome.length}</span> of {played.length}</p>
          <p>Hosts who went on to win: {atHome.map((c) => `${c.team ?? name(c.winner!)} ${c.year}`).join(', ')}.</p>
          {wins.every((w) => w.country.region === 'Europe' || w.country.subregion === 'South America') && <p className="pen geo-note">Every winner so far is from Europe or South America.</p>}
        </div>
      </section>

      <section className="container section" style={{ paddingTop: 0 }} aria-labelledby="all-h">
        <details className="card full-ranking" open>
          <summary><h2 id="all-h">Every men's World Cup <span className="muted">({SPORT.worldCups.length})</span></h2></summary>
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th scope="col">Year</th><th scope="col">Hosts</th><th scope="col">Winner</th></tr></thead>
              <tbody>
                {[...SPORT.worldCups].reverse().map((c) => (
                  <tr key={c.year} className={country && (c.hosts.includes(country.cca3) || c.winner === country.cca3) ? 'is-picked' : undefined}>
                    <td>{c.year}</td><td>{names(c.hosts)}</td><td>{c.winner ? (c.team ?? name(c.winner)) : <span className="muted">Still to come</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <KeepGoing current="world-cup" extra={[{ to: '/games/flags', label: 'Flags quiz' }]} />
    </>
  );
}

// ---- Olympics ---------------------------------------------------------------------------------

const SEASONS = ['both', 'summer', 'winter'] as const;
const SEASON_NAME = { both: 'Summer and Winter', summer: 'Summer', winter: 'Winter' } as const;

export function Olympics() {
  const navigate = useNavigate();
  const { v: season, country, set } = useSportParams('season', SEASONS, 'both');
  const games = useMemo(() => SPORT.olympics.filter((g) => season === 'both' || g.season === season), [season]);
  const counts = useMemo(() => hostCounts(games), [games]);
  const by = useMemo(() => new Map(counts.map((h) => [h.country.cca3, h.events])), [counts]);
  const past = games.filter((g) => g.year <= new Date().getFullYear());
  const max = counts[0]?.events.length ?? 1;
  const mine = country ? by.get(country.cca3) ?? [] : [];
  const shade = (c: string) => { const n = by.get(c)?.length ?? 0; return n === 0 ? 'q0' : n === 1 ? 'q1' : n === 2 ? 'q2' : n <= 4 ? 'q3' : 'q4'; };
  const label = (g: Games) => `${g.year} ${g.season === 'summer' ? 'Summer' : 'Winter'}`;
  const onlyOnce = (list: { country: Country; events: Games[] }[]) => list.filter((h) => h.events.length === 1).length;

  return (
    <>
      <section className="container section" aria-labelledby="pick-h">
        <h2 id="pick-h" className="sr-only">Pick Summer or Winter Games</h2>
        <div className="segmented" role="group" aria-label="Games">
          {SEASONS.map((s) => <button key={s} className={season === s ? 'on' : ''} aria-pressed={season === s} onClick={() => set({ v: s })}>{SEASON_NAME[s]}</button>)}
        </div>
      </section>

      <section className="container section measure-grid" style={{ paddingTop: 0 }} aria-labelledby="map-h">
        <div className="measure-map">
          <h2 id="map-h">{counts.length} countries have hosted the {SEASON_NAME[season]} Games</h2>
          <p>{past.length} Games held so far{season !== 'winter' ? `, since Athens in ${games[0].year}` : `, since Chamonix in ${games[0].year}`}, plus those already awarded. Darker means more Games hosted.</p>
          <div className="data-map">
            <WorldMap
              label={`World map shading the countries that have hosted the ${SEASON_NAME[season]} Olympic Games. Every Games is listed in the table below.`}
              classFor={(c) => (!c || !SOVEREIGN_SET.has(c) ? 'nodata' : country && c === country.cca3 ? 'active' : shade(c))}
              onSelect={(c) => (SOVEREIGN_SET.has(c) ? set({ c }) : navigate(countryPath({ cca3: c })))}
              pin={country?.cca3}
            />
          </div>
          <ul className="choro-legend" aria-label="Map key">
            <li className="choro-unit">Key (Games hosted):</li>
            {['None', '1', '2', '3 or 4', '5 or more'].map((k, i) => <li key={k}><span className={`choro-swatch q${i}`} aria-hidden="true" />{k}</li>)}
          </ul>
          <SourceNote sources={['wikidata']}>Checked {SPORT.retrieved}. Hosts are today's countries (Sarajevo 1984 counts for Bosnia and Herzegovina). The Games cancelled by war in 1916, 1940 and 1944 are left out.</SourceNote>
        </div>

        <aside className="card measure-rank" aria-labelledby="rank-h">
          <h2 id="rank-h">Has your country hosted?</h2>
          <CountrySearch label="Find the Games a country hosted" placeholder="Type a country…" onPick={(c) => set({ c: c.cca3 })} />
          {country ? (
            <div className="rank-result" role="status">
              <p className="rank-big"><span className="pen">{mine.length}</span> Games</p>
              <p><strong>{country.name}</strong> {mine.length ? `hosted ${mine.map(label).join(', ')}.` : `hasn't hosted the ${SEASON_NAME[season]} Games.`}</p>
              <Link className="text-link" to={countryPath(country)}>All about {country.name} <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
          ) : <p className="muted">Or tap a country on the map.</p>}
        </aside>
      </section>

      <section className="container section measure-lists" style={{ paddingTop: 0 }} aria-label="Olympic hosts">
        <div className="card">
          <h2>Most Games hosted</h2>
          <div className="chart-scroll">
            <table className="bar-chart">
              <caption className="sr-only">Countries by number of {SEASON_NAME[season]} Games hosted</caption>
              <thead className="sr-only"><tr><th>Country</th><th>Games</th></tr></thead>
              <tbody>
                {counts.slice(0, 10).map((h) => (
                  <tr key={h.country.cca3}>
                    <th scope="row"><button type="button" className="link-button" onClick={() => set({ c: h.country.cca3 })}>{h.country.name}</button></th>
                    <td><span className="bar" style={{ width: `${Math.max(1, (h.events.length / max) * 70)}%` }} aria-hidden="true" /><span className="bar-value">{h.events.length}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SourceNote sources={['wikidata']}>Includes Games already awarded but not yet held.</SourceNote>
        </div>
        <div className="card">
          <h2>Hosted just once</h2>
          <p className="rank-big"><span className="pen">{onlyOnce(counts)}</span> of {counts.length}</p>
          <p>Most hosts only ever get one Games.{!counts.some((h) => h.country.region === 'Africa') && ' No country in Africa has hosted one yet.'}</p>
        </div>
      </section>

      <section className="container section" style={{ paddingTop: 0 }} aria-labelledby="all-h">
        <details className="card full-ranking">
          <summary><h2 id="all-h">Every {SEASON_NAME[season]} Games <span className="muted">({games.length})</span></h2></summary>
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th scope="col">Year</th><th scope="col">Games</th><th scope="col">Host</th></tr></thead>
              <tbody>
                {[...games].reverse().map((g) => (
                  <tr key={label(g)} className={country && g.hosts.includes(country.cca3) ? 'is-picked' : undefined}>
                    <td>{g.year}</td><td>{g.season === 'summer' ? 'Summer' : 'Winter'}{g.year > new Date().getFullYear() && <span className="muted"> · still to come</span>}</td><td>{names(g.hosts)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <KeepGoing current="olympics" extra={[{ to: '/games/find-on-map', label: 'Find it on the map' }]} />
    </>
  );
}
