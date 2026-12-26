import { useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { WorldMap } from '../components/WorldMap';
import { CountrySearch } from '../components/CountrySearch';
import { SourceNote } from '../components/ui';
import { useData } from '../components/useData';
import { KeepGoing } from '../components/ThemeParts';
import { SOVEREIGN, countryPath, getCountry } from '../data/countries';
import { bucketOf, getMeasure, measurePath, ordinal, quintileCuts, rankCountries } from '../data/measures';
import { NOBEL_CUTS, NOBEL_KEY, PRIZES, PRIZE_NAME, byBirthCountry, firstYear, laureates, winnersOf, type NobelFile, type Prize } from '../data/science';
import { Legend } from './DataTopic';

const SOVEREIGN_SET = new Set(SOVEREIGN.map((c) => c.cca3));

// ---- Nobel prizes -----------------------------------------------------------------------------

export function NobelPrizes() {
  const file = useData<NobelFile>('nobel.json');
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const prize = (PRIZES as readonly string[]).includes(params.get('prize') ?? '') ? (params.get('prize') as Prize) : null;
  const picked = getCountry(params.get('c') ?? undefined);
  const country = picked?.sovereign ? picked : undefined;
  const set = (next: { prize?: Prize | null; c?: string }) => {
    const p: Record<string, string> = {};
    const pr = next.prize === undefined ? prize : next.prize;
    if (pr) p.prize = pr;
    const c = next.c ?? country?.cca3;
    if (c) p.c = c.toLowerCase();
    setParams(p, { replace: true, preventScrollReset: true });
  };

  const all = useMemo(() => (file ? laureates(file) : []), [file]);
  const winners = useMemo(() => winnersOf(all, prize), [all, prize]);
  const counts = useMemo(() => byBirthCountry(winners), [winners]);
  const byCode = useMemo(() => new Map(counts.map((r, i) => [r.country.cca3, { ...r, rank: counts.findIndex((x) => x.people.length === r.people.length) + 1, i }])), [counts]);
  const women = winners.filter((l) => l.female);
  const what = prize ? `${PRIZE_NAME[prize]} Prize` : 'Nobel Prize';
  const row = country ? byCode.get(country.cca3) : undefined;
  const top = counts.slice(0, 10);
  const max = top[0]?.people.length ?? 1;

  if (!file) return <section className="container section"><p className="muted" role="status">Loading the winners…</p></section>;
  const prizeCount = winners.reduce((n, l) => n + l.prizes.length, 0);

  return (
    <>
      <section className="container section" aria-labelledby="pick-h">
        <h2 id="pick-h" className="sr-only">Pick a prize</h2>
        <ul className="chip-links lang-chips" aria-label="Prizes">
          <li><button type="button" className={!prize ? 'on' : undefined} aria-pressed={!prize} onClick={() => set({ prize: null })}>All prizes</button></li>
          {PRIZES.map((p) => (
            <li key={p}><button type="button" className={p === prize ? 'on' : undefined} aria-pressed={p === prize} onClick={() => set({ prize: p })}>{PRIZE_NAME[p]}</button></li>
          ))}
        </ul>
      </section>

      <section className="container section measure-grid" style={{ paddingTop: 0 }} aria-labelledby="map-h">
        <div className="measure-map">
          <h2 id="map-h">Where {winners.length} {what} winners were born</h2>
          <p>{prizeCount} prizes since {firstYear(all, prize)}{prize === 'economics' ? ', when the economics prize was first given' : ''}. Each winner is counted once, in the country their birthplace is in today.</p>
          <div className="data-map">
            <WorldMap
              label={`World map of how many ${what} winners were born in each country, in five groups. The top countries are listed below, and you can search any country.`}
              classFor={(c) => {
                if (!c || !SOVEREIGN_SET.has(c)) return 'nodata';
                if (country && c === country.cca3) return 'active';
                const r = byCode.get(c);
                return r ? `q${bucketOf(r.people.length, NOBEL_CUTS)}` : 'nodata';
              }}
              onSelect={(c) => (SOVEREIGN_SET.has(c) ? set({ c }) : navigate(countryPath({ cca3: c })))}
              pin={country?.cca3}
            />
          </div>
          <ul className="choro-legend" aria-label="Map key, in number of winners born there">
            <li className="choro-unit">Key (winners born there):</li>
            {NOBEL_KEY.map((k, i) => <li key={k}><span className={`choro-swatch q${i}`} aria-hidden="true" />{k}</li>)}
            <li><span className="choro-swatch nodata" aria-hidden="true" />None</li>
          </ul>
          <SourceNote sources={['wikidata']}>
            Checked {file.retrieved}. People only: organisations that won the Peace Prize (such as the Red Cross) are left out. Where a birthplace has changed country (Königsberg is now Kaliningrad, Russia), today's country is used.
          </SourceNote>
        </div>

        <aside className="card measure-rank" aria-labelledby="rank-h">
          <h2 id="rank-h">Who was born there?</h2>
          <CountrySearch label="Find a country's Nobel winners" placeholder="Type a country…" onPick={(c) => set({ c: c.cca3 })} />
          {country ? (
            <div className="rank-result" role="status">
              <p className="rank-big"><span className="pen">{row?.people.length ?? 0}</span> {row?.people.length === 1 ? 'winner' : 'winners'}</p>
              {row ? (
                <>
                  <p><strong>{country.name}</strong> is {ordinal(row.rank)} for {what} winners born there.</p>
                  <ol className="nobel-list">
                    {row.people.slice(0, 12).map((l) => (
                      <li key={l.name}>
                        <span>{l.name}</span>
                        <span className="muted">{l.prizes.map((p) => `${PRIZE_NAME[p.prize]} ${p.year}`).join(', ')}</span>
                      </li>
                    ))}
                  </ol>
                  {row.people.length > 12 && <p className="muted">The first 12 of {row.people.length}, by year.</p>}
                </>
              ) : <p>No {what} winner so far was born in <strong>{country.name}</strong>.</p>}
              <Link className="text-link" to={countryPath(country)}>All about {country.name} <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
          ) : <p className="muted">Or tap a country on the map.</p>}
        </aside>
      </section>

      <section className="container section measure-lists" style={{ paddingTop: 0 }} aria-label="Nobel rankings">
        <div className="card">
          <h2>Most winners born there</h2>
          <div className="chart-scroll">
            <table className="bar-chart">
              <caption className="sr-only">The 10 countries where the most {what} winners were born</caption>
              <thead className="sr-only"><tr><th>Country</th><th>Winners</th></tr></thead>
              <tbody>
                {top.map((r) => (
                  <tr key={r.country.cca3}>
                    <th scope="row"><button type="button" className="link-button" onClick={() => set({ c: r.country.cca3 })}>{r.country.name}</button></th>
                    <td><span className="bar" style={{ width: `${Math.max(1, (r.people.length / max) * 70)}%` }} aria-hidden="true" /><span className="bar-value">{r.people.length}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SourceNote sources={['wikidata']}>Winners born in each country. {counts.length} countries have at least one.</SourceNote>
        </div>
        <div className="card">
          <h2>Women who won</h2>
          <p className="rank-big"><span className="pen">{women.length}</span> of {winners.length}</p>
          <p>{women.length ? `The first was ${women[0].name}, in ${women[0].prizes[0].year}.` : 'No woman has won this prize yet.'}{women.length > 1 && ` The latest: ${women[women.length - 1].name}, ${women[women.length - 1].prizes[women[women.length - 1].prizes.length - 1].year}.`}</p>
          {all.some((l) => l.prizes.length > 1) && !prize && (
            <p className="pen geo-note">Only {all.filter((l) => l.prizes.length > 1).length} people have won twice. Marie Curie is the only one to win in two sciences.</p>
          )}
          <SourceNote sources={['wikidata']} />
        </div>
      </section>

      <KeepGoing current="nobel-prizes" extra={[{ to: '/data/research', label: 'Spending on research map' }, { to: '/data/literacy', label: 'Adults who can read' }]} />
    </>
  );
}

// ---- Research ---------------------------------------------------------------------------------

const RESEARCH = ['research', 'researchers'] as const;

export function Research() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const slug = params.get('m') === 'researchers' ? 'researchers' : 'research';
  const m = getMeasure(slug)!;
  const picked = getCountry(params.get('c') ?? undefined);
  const country = picked?.sovereign ? picked : undefined;
  const set = (next: { m?: string; c?: string }) => {
    const p: Record<string, string> = { m: next.m ?? slug };
    const c = next.c ?? country?.cca3;
    if (c) p.c = c.toLowerCase();
    setParams(p, { replace: true, preventScrollReset: true });
  };
  const ranked = useMemo(() => rankCountries(m), [m]);
  const cuts = useMemo(() => quintileCuts(ranked.map((r) => r.fact.value)), [ranked]);
  const byCode = useMemo(() => new Map(ranked.map((r) => [r.country.cca3, r])), [ranked]);
  const both = RESEARCH.map((s) => { const mm = getMeasure(s)!; const r = rankCountries(mm); return { m: mm, ranked: r, row: country ? r.find((x) => x.country.cca3 === country.cca3) : undefined }; });
  const top = ranked.slice(0, 10);
  const max = top[0]?.fact.value ?? 1;

  return (
    <>
      <section className="container section" aria-labelledby="pick-h">
        <h2 id="pick-h" className="sr-only">Pick a measure</h2>
        <div className="segmented" role="group" aria-label="Measure">
          {RESEARCH.map((s) => (
            <button key={s} className={s === slug ? 'on' : ''} aria-pressed={s === slug} onClick={() => set({ m: s })}>{getMeasure(s)!.name}</button>
          ))}
        </div>
      </section>

      <section className="container section measure-grid" style={{ paddingTop: 0 }} aria-labelledby="map-h">
        <div className="measure-map">
          <h2 id="map-h">{m.name}</h2>
          <p>{m.explain}</p>
          <div className="data-map">
            <WorldMap
              label={`World map of ${m.name.toLowerCase()} in ${m.unit}, shaded in five groups. The top 10 are listed below, and the full ranking is on the Data map.`}
              classFor={(c) => {
                if (!c) return 'nodata';
                if (country && c === country.cca3) return 'active';
                const r = byCode.get(c);
                return r ? `q${bucketOf(r.fact.value, cuts)}` : 'nodata';
              }}
              onSelect={(c) => (SOVEREIGN_SET.has(c) ? set({ c }) : navigate(countryPath({ cca3: c })))}
              pin={country?.cca3}
            />
          </div>
          <Legend cuts={cuts} m={m} />
          <p className="source-note">Each shade holds about a fifth of the {ranked.length} countries with a figure. {m.note}</p>
          <SourceNote sources={m.sources}>{m.world && `World: ${m.format(m.world.value)} (${m.world.year}).`}</SourceNote>
        </div>

        <aside className="card measure-rank" aria-labelledby="rank-h">
          <h2 id="rank-h">How much science?</h2>
          <CountrySearch label="Find a country's research figures" placeholder="Type a country…" onPick={(c) => set({ c: c.cca3 })} />
          {country ? (
            <div className="rank-result" role="status">
              <p><strong>{country.name}</strong></p>
              <dl className="research-facts">
                {both.map(({ m: mm, ranked: r, row }) => (
                  <div key={mm.slug}>
                    <dt>{mm.name}</dt>
                    <dd>{row ? <><span className="pen">{ordinal(row.rank)}</span> of {r.length} · {mm.format(row.fact.value)} <span className="muted">({row.fact.year})</span></> : <span className="muted">No figure since 2010</span>}</dd>
                  </div>
                ))}
              </dl>
              <Link className="text-link" to={`/explore/nobel-prizes?c=${country.cca3.toLowerCase()}`}>Nobel winners born in {country.name} <ArrowRight size={16} aria-hidden="true" /></Link>
              <Link className="text-link" to={countryPath(country)}>All about {country.name} <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
          ) : <p className="muted">Or tap a country on the map.</p>}
        </aside>
      </section>

      <section className="container section measure-lists" style={{ paddingTop: 0 }} aria-label="Research rankings">
        <div className="card">
          <h2>Top 10</h2>
          <div className="chart-scroll">
            <table className="bar-chart">
              <caption className="sr-only">The 10 countries with the highest {m.name.toLowerCase()}</caption>
              <thead className="sr-only"><tr><th>Country</th><th>{m.unit}</th></tr></thead>
              <tbody>
                {top.map((r) => (
                  <tr key={r.country.cca3}>
                    <th scope="row"><button type="button" className="link-button" onClick={() => set({ c: r.country.cca3 })}>{r.country.name}</button></th>
                    <td><span className="bar" style={{ width: `${Math.max(1, (r.fact.value / max) * 70)}%` }} aria-hidden="true" /><span className="bar-value">{m.short(r.fact.value)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SourceNote sources={m.sources}>In {m.unit}, latest year for each country.</SourceNote>
        </div>
        <div className="card">
          <h2>Every country, ranked</h2>
          <p>All {ranked.length} countries with a figure, with how each compares to the world, are on the Data map.</p>
          <p><Link className="btn" to={`${measurePath(m)}${country ? `?c=${country.cca3.toLowerCase()}` : ''}`}>Open the {m.name.toLowerCase()} map <ArrowRight size={16} aria-hidden="true" /></Link></p>
          <p className="pen geo-note">Do richer countries always spend more? Compare it with GDP per person.</p>
          <p><Link className="text-link" to="/data/gdp-per-person">GDP per person map <ArrowRight size={16} aria-hidden="true" /></Link></p>
        </div>
      </section>

      <KeepGoing current="research" extra={[{ to: '/data/internet', label: 'Using the internet' }]} />
    </>
  );
}
