import { useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Play } from 'lucide-react';
import { WorldMap } from '../components/WorldMap';
import { CountrySearch } from '../components/CountrySearch';
import { MultiLineChart } from '../components/MultiLineChart';
import { PageHeader, SourceNote } from '../components/ui';
import { useSeries } from '../components/useSeries';
import { countryPath, getCountry } from '../data/countries';
import { MEASURES, bucketOf, getMeasure, measurePath, ordinal, quintileCuts, rankCountries, type Measure } from '../data/measures';
import { NotFound } from './NotFound';

/** Every measure as a scrollable row of chips, the current one marked (same pattern as the era chips). */
export function MeasureNav({ current }: { current?: string }) {
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const ol = list.current, on = ol?.querySelector<HTMLElement>('[aria-current]');
    if (ol && on) ol.scrollLeft = on.offsetLeft - ol.offsetLeft - (ol.clientWidth - on.offsetWidth) / 2;
  }, [current]);
  return (
    <nav className="era-nav" aria-label="Measures">
      <ol ref={list}>
        {MEASURES.map((m) => (
          <li key={m.slug}>
            <Link to={measurePath(m)} className={`chip${m.slug === current ? ' on' : ''}`} aria-current={m.slug === current ? 'page' : undefined}>{m.name}</Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Legend({ cuts, m }: { cuts: number[]; m: Measure }) {
  const labels = [
    `Under ${m.short(cuts[0])}`,
    ...cuts.slice(0, -1).map((c, i) => `${m.short(c)} to ${m.short(cuts[i + 1])}`),
    `${m.short(cuts[cuts.length - 1])} and over`,
  ];
  return (
    <ul className="choro-legend" aria-label={`Map key, in ${m.unit}`}>
      <li className="choro-unit">Key ({m.unit}):</li>
      {labels.map((l, i) => <li key={l}><span className={`choro-swatch q${i}`} aria-hidden="true" />{l}</li>)}
      <li><span className="choro-swatch nodata" aria-hidden="true" />No data</li>
    </ul>
  );
}

function OverTime({ m, code }: { m: Measure; code: string }) {
  const c = getCountry(code)!;
  const s = useSeries(c.cca3, true);
  if (!m.series) return null;
  const data = s.data?.series[m.series.key] ?? [];
  return (
    <section className="container section" style={{ paddingTop: 0 }} aria-labelledby="time-h">
      <h2 id="time-h">{c.name} over time</h2>
      {!s.data && !s.error ? <p className="muted">Loading…</p> : data.length < 2 ? <p className="muted">No yearly figures for {c.name}.</p> : (
        <MultiLineChart title={`${m.name}: ${c.name}`} series={[{ key: c.cca3, label: c.name, data }]} format={m.format} axisFormat={m.series.axis} zeroBaseline={m.series.zero} />
      )}
      <SourceNote sources={m.sources} />
    </section>
  );
}

export function DataTopic() {
  const { measure } = useParams();
  const m = getMeasure(measure);
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const ranked = useMemo(() => (m ? rankCountries(m) : []), [m]);
  const cuts = useMemo(() => quintileCuts(ranked.map((r) => r.fact.value)), [ranked]);
  const byCode = useMemo(() => new Map(ranked.map((r) => [r.country.cca3, r])), [ranked]);
  if (!m) return <NotFound />;

  const picked = getCountry(params.get('c') ?? undefined);
  const pickedRow = picked ? byCode.get(picked.cca3) : undefined;
  const pick = (code: string) => setParams({ c: code.toLowerCase() }, { replace: true, preventScrollReset: true });
  const top = ranked.slice(0, 10);
  const bottom = ranked.slice(-10).reverse();
  const max = top[0]?.fact.value || 1;
  const years = [...new Set(ranked.map((r) => r.fact.year).filter((y): y is number => !!y))].sort();
  const yearText = years.length ? (years.length === 1 ? `${years[0]}` : `${years[0]}–${years[years.length - 1]}`) : null;
  const related = MEASURES.filter((x) => x.group === m.group && x.slug !== m.slug);
  const chartCountry = picked && m.series ? picked.cca3 : top[0]?.country.cca3;

  return (
    <>
      <PageHeader title={m.name} crumbs={[{ to: '/data', label: 'Data' }, { label: m.name }]}>
        <p>{m.explain}</p>
      </PageHeader>
      <div className="container"><MeasureNav current={m.slug} /></div>

      <section className="container section measure-grid" aria-labelledby="map-h">
        <div className="measure-map">
          <h2 id="map-h" className="sr-only">World map of {m.name.toLowerCase()}</h2>
          <div className="data-map">
            <WorldMap
              label={`World map of ${m.name.toLowerCase()}, shaded in five groups from lowest to highest. Every value is also in the ranking below.`}
              classFor={(c) => {
                if (!c) return 'nodata';
                if (picked && c === picked.cca3) return 'active';
                const r = byCode.get(c);
                return r ? `q${bucketOf(r.fact.value, cuts)}` : 'nodata';
              }}
              onSelect={(c) => (byCode.has(c) ? pick(c) : navigate(countryPath({ cca3: c })))}
              pin={picked?.cca3}
            />
          </div>
          <Legend cuts={cuts} m={m} />
          <p className="source-note">Each shade holds about a fifth of the {ranked.length} countries with data{yearText ? `, latest year ${yearText}` : ''}. Darker means more.{m.note ? ` ${m.note}` : ''}</p>
          <SourceNote sources={m.sources} />
        </div>

        <aside className="card measure-rank" aria-labelledby="rank-h">
          <h2 id="rank-h">Where does your country rank?</h2>
          <CountrySearch label={`Find a country's ${m.name.toLowerCase()}`} placeholder="Type a country…" onPick={(c) => pick(c.cca3)} />
          {picked ? (
            pickedRow ? (
              <div className="rank-result" role="status">
                <p className="rank-big"><span className="pen">{ordinal(pickedRow.rank)}</span> of {ranked.length}</p>
                <p><strong>{picked.name}</strong>: {m.format(pickedRow.fact.value)}{pickedRow.fact.year ? ` (${pickedRow.fact.year})` : ''}</p>
                {m.world && <p className="muted">World average: {m.format(m.world.value)}{m.world.year ? ` (${m.world.year})` : ''}</p>}
                <Link className="text-link" to={countryPath(picked)}>All about {picked.name} <ArrowRight size={16} aria-hidden="true" /></Link>
              </div>
            ) : <p role="status">There's no recent figure for {picked.name}.</p>
          ) : (
            <p className="muted">Or tap a country on the map.{m.world ? ` The world average is ${m.format(m.world.value)}.` : ''}</p>
          )}
          {m.game && (
            <Link className="btn btn-primary" to={`/games/higher-lower?metric=${m.game}`}><Play size={18} aria-hidden="true" /> Play Higher or lower</Link>
          )}
        </aside>
      </section>

      <section className="container section measure-lists" style={{ paddingTop: 0 }} aria-label="Highest and lowest">
        <div className="card">
          <h2>Highest 10</h2>
          <div className="chart-scroll">
            <table className="bar-chart">
              <caption className="sr-only">The 10 countries with the highest {m.name.toLowerCase()}</caption>
              <thead className="sr-only"><tr><th>Country</th><th>{m.name}</th></tr></thead>
              <tbody>
                {top.map((r) => (
                  <tr key={r.country.cca3}>
                    <th scope="row"><Link to={countryPath(r.country)}>{r.country.name}</Link></th>
                    <td><span className="bar" style={{ width: `${Math.max(1, (r.fact.value / max) * 70)}%` }} aria-hidden="true" /><span className="bar-value">{m.format(r.fact.value)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card">
          <h2>Lowest 10</h2>
          <ol className="low-list">
            {bottom.map((r) => (
              <li key={r.country.cca3}><span className="low-rank">{r.rank}</span><Link to={countryPath(r.country)}>{r.country.name}</Link><span className="low-value">{m.format(r.fact.value)}</span></li>
            ))}
          </ol>
        </div>
      </section>

      {m.series && chartCountry && <OverTime m={m} code={chartCountry} />}

      <section className="container section" style={{ paddingTop: 0 }} aria-labelledby="all-h">
        <details className="card full-ranking">
          <summary><h2 id="all-h">Full ranking <span className="muted">({ranked.length} countries)</span></h2></summary>
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th scope="col">Rank</th><th scope="col">Country</th><th scope="col">{m.name}</th><th scope="col">Year</th></tr></thead>
              <tbody>
                {ranked.map((r) => (
                  <tr key={r.country.cca3} className={picked?.cca3 === r.country.cca3 ? 'is-picked' : undefined}>
                    <td>{r.rank}</td><td><Link to={countryPath(r.country)}>{r.country.name}</Link></td><td>{m.format(r.fact.value)}</td><td>{r.fact.year ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <section className="container section" style={{ paddingTop: 0, paddingBottom: 'var(--space-16)' }} aria-labelledby="next-h">
        <h2 id="next-h">Keep going</h2>
        <ul className="chip-links">
          {related.map((x) => <li key={x.slug}><Link to={measurePath(x)}>{x.name}</Link></li>)}
          <li><Link to="/data#compare">Compare two countries</Link></li>
        </ul>
      </section>
    </>
  );
}
