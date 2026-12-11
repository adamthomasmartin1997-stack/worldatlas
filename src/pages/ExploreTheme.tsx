import { useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Play } from 'lucide-react';
import { WorldMap } from '../components/WorldMap';
import { CountrySearch } from '../components/CountrySearch';
import { PageHeader, SourceNote } from '../components/ui';
import { useData } from '../components/useData';
import { REGIONS, SOVEREIGN, countryPath, fmt, getCountry, type Country } from '../data/countries';
import { bucketOf, ordinal, quintileCuts, rankCountries } from '../data/measures';
import {
  HIGHEST_POINT, THEMES, belowSeaLevel, doubleLandlocked, getTheme, landlockedByRegion, landlockedCountries, naturalWonders, themePath,
  type HeritageFile, type Theme,
} from '../data/geography';
import { Legend } from './DataTopic';
import { NotFound } from './NotFound';

/** The Geography themes as a row of chips, the current one marked (same pattern as the era and measure chips). */
export function ThemeNav({ current }: { current?: string }) {
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const ol = list.current, on = ol?.querySelector<HTMLElement>('[aria-current]');
    if (ol && on) ol.scrollLeft = on.offsetLeft - ol.offsetLeft - (ol.clientWidth - on.offsetWidth) / 2;
  }, [current]);
  return (
    <nav className="era-nav" aria-label="Geography themes">
      <ol ref={list}>
        {THEMES.map((t) => (
          <li key={t.slug}>
            <Link to={themePath(t)} className={`chip${t.slug === current ? ' on' : ''}`} aria-current={t.slug === current ? 'page' : undefined}>{t.name}</Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function KeepGoing({ current, extra }: { current: string; extra: { to: string; label: string }[] }) {
  return (
    <section className="container section" style={{ paddingTop: 0, paddingBottom: 'var(--space-16)' }} aria-labelledby="next-h">
      <h2 id="next-h">Keep going</h2>
      <ul className="chip-links">
        {THEMES.filter((t) => t.slug !== current).map((t) => <li key={t.slug}><Link to={themePath(t)}>{t.name}</Link></li>)}
        {extra.map((x) => <li key={x.to}><Link to={x.to}>{x.label}</Link></li>)}
      </ul>
    </section>
  );
}

/** ?c= picks a country on every theme page, so a link or a back button brings the same answer back. */
function usePicked() {
  const [params, setParams] = useSearchParams();
  const picked = getCountry(params.get('c') ?? undefined);
  const pick = (code: string) => setParams({ c: code.toLowerCase() }, { replace: true, preventScrollReset: true });
  return { picked: picked?.sovereign ? picked : undefined, pick };
}

const metres = (v: number) => `${fmt.format(v)} m`;

// ---- Highest and lowest points ----------------------------------------------------------------

function Mountains() {
  const { picked, pick } = usePicked();
  const navigate = useNavigate();
  const ranked = useMemo(() => rankCountries(HIGHEST_POINT), []);
  const cuts = useMemo(() => quintileCuts(ranked.map((r) => r.fact.value)), [ranked]);
  const byCode = useMemo(() => new Map(ranked.map((r) => [r.country.cca3, r])), [ranked]);
  const low = useMemo(() => belowSeaLevel(), []);
  const row = picked ? byCode.get(picked.cca3) : undefined;
  const top = ranked.slice(0, 10);
  const flattest = ranked.slice(-10).reverse();
  const max = top[0].fact.value;
  const peak = (c: Country) => c.highestPoint?.name ?? '';
  const lowOf = picked?.lowestPoint;

  return (
    <>
      <section className="container section measure-grid" aria-labelledby="map-h">
        <div className="measure-map">
          <h2 id="map-h" className="sr-only">World map of the highest point in each country</h2>
          <div className="data-map">
            <WorldMap
              label="World map of each country's highest point, shaded in five groups from lowest to highest. Every value is also in the table below."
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
          <Legend cuts={cuts} m={HIGHEST_POINT} />
          <p className="source-note">Each shade holds about a fifth of the {ranked.length} countries with a height. Darker means higher.</p>
          <SourceNote sources={['wikidata']} />
        </div>

        <aside className="card measure-rank" aria-labelledby="rank-h">
          <h2 id="rank-h">How high does your country go?</h2>
          <CountrySearch label="Find a country's highest point" placeholder="Type a country…" onPick={(c) => pick(c.cca3)} />
          {picked ? (
            row ? (
              <div className="rank-result" role="status">
                <p className="rank-big"><span className="pen">{ordinal(row.rank)}</span> of {ranked.length}</p>
                <p><strong>{picked.name}</strong> tops out at {peak(picked)}, {metres(row.fact.value)} above sea level.</p>
                {lowOf && lowOf.elevation != null && lowOf.elevation >= -450 && (
                  <p className="muted">Its lowest point is {lowOf.name}, {lowOf.elevation < 0 ? `${metres(-lowOf.elevation)} below` : lowOf.elevation === 0 ? 'at' : `${metres(lowOf.elevation)} above`} sea level.</p>
                )}
                <Link className="text-link" to={countryPath(picked)}>All about {picked.name} <ArrowRight size={16} aria-hidden="true" /></Link>
              </div>
            ) : <p role="status">There's no height for {picked.name}'s highest point.</p>
          ) : <p className="muted">Or tap a country on the map.</p>}
        </aside>
      </section>

      <section className="container section measure-lists" style={{ paddingTop: 0 }} aria-label="Highest and flattest">
        <div className="card">
          <h2>Highest 10</h2>
          <div className="chart-scroll">
            <table className="bar-chart">
              <caption className="sr-only">The 10 countries with the highest high points</caption>
              <thead className="sr-only"><tr><th>Country</th><th>Highest point</th></tr></thead>
              <tbody>
                {top.map((r) => (
                  <tr key={r.country.cca3}>
                    <th scope="row"><Link to={countryPath(r.country)}>{r.country.name}</Link><span className="bar-sub">{peak(r.country)}</span></th>
                    <td><span className="bar" style={{ width: `${Math.max(1, (r.fact.value / max) * 70)}%` }} aria-hidden="true" /><span className="bar-value">{metres(r.fact.value)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="source-note">Everest sits on the border of China and Nepal, so both share first place.</p>
        </div>
        <div className="card">
          <h2>Flattest 10</h2>
          <ol className="low-list">
            {flattest.map((r) => (
              <li key={r.country.cca3}><span className="low-rank">{r.rank}</span><Link to={countryPath(r.country)}>{r.country.name}</Link><span className="low-value">{metres(r.fact.value)}</span></li>
            ))}
          </ol>
          <p className="pen geo-note">Rising seas are a real worry when your highest point is only a few metres up.</p>
        </div>
      </section>

      <section className="container section" style={{ paddingTop: 0 }} aria-labelledby="low-h">
        <div className="card">
          <h2 id="low-h">Below sea level</h2>
          <p>{low.length} countries have dry land lower than the sea. The lowest is the shore of the Dead Sea.</p>
          <ol className="low-list">
            {low.map((p) => (
              <li key={p.country.cca3}>
                <span className="geo-place"><strong>{p.name}</strong> <Link to={countryPath(p.country)}>{p.country.name}</Link></span>
                <span className="low-value">−{metres(-p.elevation)}</span>
              </li>
            ))}
          </ol>
          <SourceNote sources={['wikidata']}>Places on the sea bed are left out. Lakes such as the Caspian Sea count, because their surface is below sea level.</SourceNote>
        </div>
      </section>

      <section className="container section" style={{ paddingTop: 0 }} aria-labelledby="all-h">
        <details className="card full-ranking">
          <summary><h2 id="all-h">Every country's highest point <span className="muted">({ranked.length})</span></h2></summary>
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th scope="col">Rank</th><th scope="col">Country</th><th scope="col">Highest point</th><th scope="col">Height</th></tr></thead>
              <tbody>
                {ranked.map((r) => (
                  <tr key={r.country.cca3} className={picked?.cca3 === r.country.cca3 ? 'is-picked' : undefined}>
                    <td>{r.rank}</td><td><Link to={countryPath(r.country)}>{r.country.name}</Link></td><td>{peak(r.country)}</td><td>{metres(r.fact.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <KeepGoing current="mountains" extra={[{ to: '/data/rainfall', label: 'Rainfall map' }, { to: '/data/area', label: 'Biggest countries' }]} />
    </>
  );
}

// ---- Landlocked -------------------------------------------------------------------------------

function Landlocked() {
  const { picked, pick } = usePicked();
  const navigate = useNavigate();
  const inland = useMemo(() => landlockedCountries(), []);
  const doubles = useMemo(() => doubleLandlocked(), []);
  const regions = useMemo(() => landlockedByRegion(), []);
  const inlandSet = useMemo(() => new Set(inland.map((c) => c.cca3)), [inland]);
  const doubleSet = useMemo(() => new Set(doubles.map((c) => c.cca3)), [doubles]);
  const sovereign = useMemo(() => new Set(SOVEREIGN.map((c) => c.cca3)), []);
  const maxRegion = Math.max(...regions.map((r) => r.list.length), 1);
  const neighbours = picked ? picked.borders.map((b) => getCountry(b)).filter((c): c is Country => Boolean(c)) : [];
  const coastalNeighbours = neighbours.filter((c) => !c.landlocked);

  return (
    <>
      <section className="container section measure-grid" aria-labelledby="map-h">
        <div className="measure-map">
          <h2 id="map-h" className="sr-only">World map of landlocked countries</h2>
          <div className="data-map">
            <WorldMap
              label={`World map with the ${inland.length} landlocked countries shaded. They are all listed below.`}
              classFor={(c) => {
                if (!c || !sovereign.has(c)) return 'nodata';
                if (picked && c === picked.cca3) return 'active';
                return doubleSet.has(c) ? 'q4' : inlandSet.has(c) ? 'q3' : 'q0';
              }}
              onSelect={(c) => (sovereign.has(c) ? pick(c) : navigate(countryPath({ cca3: c })))}
              pin={picked?.cca3}
            />
          </div>
          <ul className="choro-legend" aria-label="Map key">
            <li><span className="choro-swatch q0" aria-hidden="true" />Has a coast</li>
            <li><span className="choro-swatch q3" aria-hidden="true" />Landlocked</li>
            <li><span className="choro-swatch q4" aria-hidden="true" />Double landlocked</li>
          </ul>
          <SourceNote sources={['world-countries']} />
        </div>

        <aside className="card measure-rank" aria-labelledby="rank-h">
          <h2 id="rank-h">Can it reach the sea?</h2>
          <CountrySearch label="Check if a country is landlocked" placeholder="Type a country…" onPick={(c) => pick(c.cca3)} />
          {picked ? (
            <div className="rank-result" role="status">
              <p className="rank-big"><span className="pen">{picked.landlocked ? 'No coast' : 'Has a coast'}</span></p>
              {picked.landlocked ? (
                doubleSet.has(picked.cca3) ? (
                  <p><strong>{picked.name}</strong> is double landlocked: every neighbour is landlocked too.</p>
                ) : (
                  <p><strong>{picked.name}</strong> must cross a neighbour to reach the sea, such as {coastalNeighbours.slice(0, 3).map((c, i, a) => (
                    <span key={c.cca3}>{i > 0 && (i === a.length - 1 ? ' or ' : ', ')}<Link to={countryPath(c)}>{c.name}</Link></span>
                  ))}.</p>
                )
              ) : <p><strong>{picked.name}</strong> touches the sea.{neighbours.length ? ` It has ${neighbours.length} land neighbour${neighbours.length === 1 ? '' : 's'}.` : ' It has no land borders at all.'}</p>}
              <Link className="text-link" to={countryPath(picked)}>All about {picked.name} <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
          ) : <p className="muted">Or tap a country on the map. {inland.length} of the {SOVEREIGN.length} countries have no coast.</p>}
          <Link className="btn btn-primary" to="/games/border-chain"><Play size={18} aria-hidden="true" /> Play Border chain</Link>
        </aside>
      </section>

      <section className="container section measure-lists" style={{ paddingTop: 0 }} aria-label="Landlocked by region">
        <div className="card">
          <h2>Landlocked countries per region</h2>
          <div className="chart-scroll">
            <table className="bar-chart">
              <caption className="sr-only">How many landlocked countries each region has</caption>
              <thead className="sr-only"><tr><th>Region</th><th>Landlocked countries</th></tr></thead>
              <tbody>
                {regions.map((r) => (
                  <tr key={r.region}>
                    <th scope="row"><Link to={`/explore?region=${r.region.toLowerCase()}`}>{r.region}</Link></th>
                    <td><span className="bar" style={{ width: `${Math.max(1, (r.list.length / maxRegion) * 70)}%` }} aria-hidden="true" /><span className="bar-value">{r.list.length} of {r.total}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SourceNote sources={['world-countries']}>Kazakhstan, Turkmenistan and Azerbaijan touch the Caspian Sea, which is really a lake, so they count as landlocked.</SourceNote>
        </div>
        <div className="card">
          <h2>Double landlocked</h2>
          <p>Only {doubles.length} countries are surrounded entirely by other landlocked countries, so reaching the sea means crossing at least two borders:</p>
          <ul className="chip-links">
            {doubles.map((c) => <li key={c.cca3}><Link to={countryPath(c)}>{c.name}</Link></li>)}
          </ul>
          <p className="muted">Worked out by Worldwise from each country's land borders.</p>
        </div>
      </section>

      <section className="container section" style={{ paddingTop: 0 }} aria-labelledby="all-h">
        <h2 id="all-h">All {inland.length} landlocked countries</h2>
        {regions.filter((r) => r.list.length).map((r) => (
          <div key={r.region} className="sub-group">
            <h3>{r.region}</h3>
            <ul className="country-list">
              {r.list.map((c) => <li key={c.cca3}><Link to={countryPath(c)}>{c.name}</Link></li>)}
            </ul>
          </div>
        ))}
      </section>

      <KeepGoing current="landlocked" extra={[{ to: '/games/border-chain', label: 'Border chain game' }, { to: '/data/area', label: 'Biggest countries' }]} />
    </>
  );
}

// ---- Natural wonders --------------------------------------------------------------------------

function NaturalWonders() {
  const file = useData<HeritageFile>('heritage.json');
  const [params, setParams] = useSearchParams();
  const region = REGIONS.find((r) => r.toLowerCase() === params.get('region')) ?? null;
  const all = useMemo(() => (file ? naturalWonders(file) : []), [file]);
  const shown = useMemo(() => all.filter((w) => !region || w.countries.some((c) => c.region === region)), [all, region]);
  const dots = useMemo(() => shown.map((w) => ({ at: [w.lat, w.lon] as [number, number], className: `dot-${w.kind}` })), [shown]);
  const focus = useMemo(() => (region ? SOVEREIGN.filter((c) => c.region === region).map((c) => c.cca3) : undefined), [region]);
  const byCountry = useMemo(() => {
    const m = new Map<string, number>();
    for (const w of shown) for (const c of w.countries) m.set(c.cca3, (m.get(c.cca3) ?? 0) + 1);
    return m;
  }, [shown]);
  const navigate = useNavigate();
  const shared = shown.filter((w) => w.countries.length > 1);

  return (
    <>
      <section className="container section" aria-labelledby="map-h">
        <h2 id="map-h" className="sr-only">Map of natural World Heritage Sites</h2>
        <div className="segmented" role="group" aria-label="Region">
          <button className={!region ? 'on' : ''} aria-pressed={!region} onClick={() => setParams({}, { replace: true, preventScrollReset: true })}>World</button>
          {REGIONS.map((r) => (
            <button key={r} className={region === r ? 'on' : ''} aria-pressed={region === r} onClick={() => setParams({ region: r.toLowerCase() }, { replace: true, preventScrollReset: true })}>{r}</button>
          ))}
        </div>
        <div className="data-map">
          <WorldMap
            label={`Map of ${shown.length} natural World Heritage Sites${region ? ` in ${region}` : ''}, shown as dots. They are all listed below.`}
            focus={focus}
            classFor={(c) => (c && byCountry.has(c) ? 'q1' : 'q0')}
            onSelect={(c) => navigate(countryPath({ cca3: c }))}
            dots={dots}
          />
        </div>
        <ul className="choro-legend" aria-label="Map key">
          <li><span className="geo-dot dot-natural" aria-hidden="true" />Natural site</li>
          <li><span className="geo-dot dot-mixed" aria-hidden="true" />Nature and culture</li>
          <li><span className="choro-swatch q1" aria-hidden="true" />Country with a site here</li>
        </ul>
        {file ? (
          <SourceNote sources={['wikidata']}>UNESCO World Heritage Sites, checked {file.retrieved}. Worldwise keeps up to 15 of each country's best-known sites, so this isn't every site.</SourceNote>
        ) : <p className="muted">Loading sites…</p>}
      </section>

      {shared.length > 0 && (
        <section className="container section" style={{ paddingTop: 0 }} aria-labelledby="shared-h">
          <div className="card">
            <h2 id="shared-h">Wonders that cross borders</h2>
            <p>Nature ignores borders. {shared.length === 1 ? 'This site is' : `These ${shared.length} sites are`} shared by more than one country.</p>
            <ul className="geo-wonders">
              {shared.map((w) => (
                <li key={w.name}><strong>{w.name}</strong> <span className="geo-countries">{w.countries.map((c, i) => <span key={c.cca3}>{i > 0 && ', '}<Link to={countryPath(c)}>{c.name}</Link></span>)}</span></li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="container section" style={{ paddingTop: 0 }} aria-labelledby="all-h">
        <h2 id="all-h">{shown.length} natural wonders{region ? ` in ${region}` : ''}</h2>
        {(region ? [region] : REGIONS).map((r) => {
          const list = shown.filter((w) => w.countries[0].region === r || (region && w.countries.some((c) => c.region === r)));
          if (!list.length) return null;
          return (
            <div key={r} className="sub-group">
              <h3>{r} <span className="muted">({list.length})</span></h3>
              <ul className="geo-wonders">
                {list.map((w) => (
                  <li key={w.name}>
                    <strong>{w.name}</strong>{w.kind === 'mixed' && <span className="tag geo-tag">Nature and culture</span>}{' '}
                    <span className="geo-countries">{w.countries.map((c, i) => <span key={c.cca3}>{i > 0 && ', '}<Link to={countryPath(c)}>{c.name}</Link></span>)}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>

      <KeepGoing current="natural-wonders" extra={[{ to: '/data/forest', label: 'Forest map' }, { to: '/games/find-on-map', label: 'Find it on the map' }]} />
    </>
  );
}

const PAGES: Record<string, () => JSX.Element> = { mountains: Mountains, landlocked: Landlocked, 'natural-wonders': NaturalWonders };

export function ExploreTheme() {
  const { theme } = useParams();
  const t: Theme | undefined = getTheme(theme);
  if (!t) return <NotFound />;
  const Page = PAGES[t.slug];
  return (
    <>
      <PageHeader title={t.name} crumbs={[{ to: '/explore', label: 'Explore' }, { to: '/explore#geography', label: 'Geography' }, { label: t.name }]}>
        <p>{t.blurb}</p>
      </PageHeader>
      <div className="container"><ThemeNav current={t.slug} /></div>
      <Page key={t.slug} />
    </>
  );
}
