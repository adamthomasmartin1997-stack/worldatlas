import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, ExternalLink } from 'lucide-react';
import { WorldMap } from '../components/WorldMap';
import { CountrySearch } from '../components/CountrySearch';
import { SourceNote } from '../components/ui';
import { ByRegion, KeepGoing } from '../components/ThemeParts';
import { REGIONS, SOVEREIGN, countryPath, getCountry } from '../data/countries';
import { COMMONWEALTH_REALMS, isMonarchy, monarchies, mostMemberships, orgSlug, organisations } from '../data/politics';

const SOVEREIGN_SET = new Set(SOVEREIGN.map((c) => c.cca3));
const theName = (o: { name: string; the: boolean }) => (o.the ? `the ${o.name}` : o.name);
const capFirst = (s: string) => s[0].toUpperCase() + s.slice(1);

// ---- World organisations ----------------------------------------------------------------------

export function Organisations() {
  const [params, setParams] = useSearchParams();
  const all = useMemo(() => organisations(), []);
  const org = all.find((o) => orgSlug(o.key) === params.get('org')) ?? all.find((o) => o.key === 'EU')!;
  const picked = getCountry(params.get('c') ?? undefined);
  const country = picked?.sovereign ? picked : undefined;
  const members = useMemo(() => new Set(org.members.map((c) => c.cca3)), [org]);
  const set = (next: { org?: string; c?: string }) => {
    const p: Record<string, string> = { org: orgSlug(next.org ?? org.key) };
    const c = next.c ?? country?.cca3;
    if (c) p.c = c.toLowerCase();
    setParams(p, { replace: true, preventScrollReset: true });
  };
  const most = useMemo(() => mostMemberships(), []);
  const max = all[0].members.length;
  const theirs = country ? all.filter((o) => country.government?.memberships.includes(o.key)) : [];

  return (
    <>
      <section className="container section" aria-labelledby="pick-h">
        <h2 id="pick-h" className="sr-only">Pick an organisation</h2>
        <ul className="chip-links lang-chips" aria-label="Organisations">
          {all.map((o) => (
            <li key={o.key}><button type="button" className={o === org ? 'on' : undefined} aria-pressed={o === org} onClick={() => set({ org: o.key })}>{o.name}</button></li>
          ))}
        </ul>
      </section>

      <section className="container section measure-grid" style={{ paddingTop: 0 }} aria-labelledby="map-h">
        <div className="measure-map">
          <h2 id="map-h">{capFirst(theName(org))}: {org.members.length} member{org.members.length === 1 ? '' : 's'}</h2>
          <p>{org.text}</p>
          <div className="data-map">
            <WorldMap
              label={`World map with the ${org.members.length} members of ${theName(org)} shaded. They are all listed below.`}
              classFor={(c) => {
                if (!c || !SOVEREIGN_SET.has(c)) return 'nodata';
                if (country && c === country.cca3) return 'active';
                return members.has(c) ? 'q3' : 'q0';
              }}
              onSelect={(c) => (SOVEREIGN_SET.has(c) ? set({ c }) : undefined)}
              pin={country?.cca3}
            />
          </div>
          <ul className="choro-legend" aria-label="Map key">
            <li><span className="choro-swatch q3" aria-hidden="true" />Member</li>
            <li><span className="choro-swatch q0" aria-hidden="true" />Not a member</li>
          </ul>
          <SourceNote sources={['member-lists']}>
            Checked against <a href={org.url} target="_blank" rel="noreferrer">{theName(org)}'s own list <ExternalLink size={14} aria-hidden="true" /></a>. Full members only, not observers or partners.
          </SourceNote>
        </div>

        <aside className="card measure-rank" aria-labelledby="rank-h">
          <h2 id="rank-h">Which clubs is it in?</h2>
          <CountrySearch label="Find a country's organisations" placeholder="Type a country…" onPick={(c) => set({ c: c.cca3 })} />
          {country ? (
            <div className="rank-result" role="status">
              <p className="rank-big"><span className="pen">{theirs.length}</span> of {all.length}</p>
              <p><strong>{country.name}</strong> {theirs.length ? 'is a member of:' : "isn't a member of any of them."}</p>
              {theirs.length > 0 && (
                <ul className="chip-links">
                  {theirs.map((o) => <li key={o.key}><button type="button" className={o === org ? 'on' : undefined} aria-pressed={o === org} onClick={() => set({ org: o.key })}>{o.name}</button></li>)}
                </ul>
              )}
              <Link className="text-link" to={countryPath(country)}>All about {country.name} <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
          ) : <p className="muted">Or tap a country on the map.</p>}
        </aside>
      </section>

      <section className="container section measure-lists" style={{ paddingTop: 0 }} aria-label="Organisation rankings">
        <div className="card">
          <h2>Biggest organisations</h2>
          <div className="chart-scroll">
            <table className="bar-chart">
              <caption className="sr-only">Number of member countries in each organisation</caption>
              <thead className="sr-only"><tr><th>Organisation</th><th>Members</th></tr></thead>
              <tbody>
                {all.map((o) => (
                  <tr key={o.key}>
                    <th scope="row"><button type="button" className="link-button" onClick={() => set({ org: o.key })}>{o.name}</button></th>
                    <td><span className="bar" style={{ width: `${Math.max(1, (o.members.length / max) * 70)}%` }} aria-hidden="true" /><span className="bar-value">{o.members.length}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SourceNote sources={['member-lists']}>Member countries out of {SOVEREIGN.length}.</SourceNote>
        </div>
        <div className="card">
          <h2>In the most of these</h2>
          <ol className="low-list">
            {most.map((c) => (
              <li key={c.cca3}><Link to={countryPath(c)}>{c.name}</Link><span className="low-value">{c.government?.memberships.length ?? 0} of {all.length}</span></li>
            ))}
          </ol>
          <p className="muted">Only these {all.length} organisations are counted.</p>
        </div>
      </section>

      <section className="container section" style={{ paddingTop: 0 }} aria-labelledby="all-h">
        <h2 id="all-h">Members of {theName(org)}</h2>
        <ByRegion countries={org.members} />
      </section>

      <KeepGoing current="organisations" extra={[{ to: '/data#compare', label: 'Compare two countries' }]} />
    </>
  );
}

// ---- Kings, queens and presidents -------------------------------------------------------------

export function Monarchies() {
  const [params, setParams] = useSearchParams();
  const picked = getCountry(params.get('c') ?? undefined);
  const country = picked?.sovereign ? picked : undefined;
  const pick = (code: string) => setParams({ c: code.toLowerCase() }, { replace: true, preventScrollReset: true });
  const list = useMemo(() => monarchies(), []);
  const mon = useMemo(() => new Set(list.map((c) => c.cca3)), [list]);
  const realms = useMemo(() => new Set(COMMONWEALTH_REALMS), []);
  const own = list.filter((c) => !realms.has(c.cca3));
  const byRegion = REGIONS.map((r) => ({ region: r, n: list.filter((c) => c.region === r).length, total: SOVEREIGN.filter((c) => c.region === r).length }))
    .sort((a, b) => b.n - a.n);
  const maxRegion = Math.max(...byRegion.map((r) => r.n), 1);
  const g = country?.government;

  return (
    <>
      <section className="container section measure-grid" aria-labelledby="map-h">
        <div className="measure-map">
          <h2 id="map-h">{list.length} of {SOVEREIGN.length} countries have a monarch</h2>
          <div className="data-map">
            <WorldMap
              label={`World map of the ${list.length} monarchies, with the countries that share the British monarch shaded darker. They are all listed below.`}
              classFor={(c) => {
                if (!c || !SOVEREIGN_SET.has(c)) return 'nodata';
                if (country && c === country.cca3) return 'active';
                return realms.has(c) ? 'q4' : mon.has(c) ? 'q3' : 'q0';
              }}
              onSelect={(c) => (SOVEREIGN_SET.has(c) ? pick(c) : undefined)}
              pin={country?.cca3}
            />
          </div>
          <ul className="choro-legend" aria-label="Map key">
            <li><span className="choro-swatch q3" aria-hidden="true" />Has its own monarch</li>
            <li><span className="choro-swatch q4" aria-hidden="true" />Shares the British monarch</li>
            <li><span className="choro-swatch q0" aria-hidden="true" />No monarch</li>
          </ul>
          <SourceNote sources={['wikidata']}>A monarchy here means the head of state is a king, queen, emperor, sultan, emir, prince, grand duke or the pope. In the United Arab Emirates the president is chosen from among the seven emirs.</SourceNote>
        </div>

        <aside className="card measure-rank" aria-labelledby="rank-h">
          <h2 id="rank-h">Who's in charge?</h2>
          <CountrySearch label="Find who leads a country" placeholder="Type a country…" onPick={(c) => pick(c.cca3)} />
          {country ? (
            <div className="rank-result" role="status">
              <p className="rank-big"><span className="pen">{isMonarchy(country) ? 'Monarchy' : 'No monarch'}</span></p>
              {g?.headOfState && g.headOfState === g.headOfGovernment ? (
                <p><strong>{country.name}</strong>: the {g.headOfState} leads both the state and the government.</p>
              ) : (
                <>
                  {g?.headOfState && <p><strong>Head of state</strong>: {g.headOfState}{realms.has(country.cca3) && country.cca3 !== 'GBR' ? ', who is also the British monarch' : ''}</p>}
                  {g?.headOfGovernment && <p><strong>Runs the government</strong>: {g.headOfGovernment}</p>}
                </>
              )}
              <Link className="text-link" to={countryPath(country)}>All about {country.name} <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
          ) : <p className="muted">Or tap a country on the map. The head of state represents the country; the head of government runs it day to day.</p>}
        </aside>
      </section>

      <section className="container section measure-lists" style={{ paddingTop: 0 }} aria-label="Monarchies">
        <div className="card">
          <h2>Monarchies per region</h2>
          <div className="chart-scroll">
            <table className="bar-chart">
              <caption className="sr-only">How many monarchies each region has</caption>
              <thead className="sr-only"><tr><th>Region</th><th>Monarchies</th></tr></thead>
              <tbody>
                {byRegion.map((r) => (
                  <tr key={r.region}>
                    <th scope="row">{r.region}</th>
                    <td><span className="bar" style={{ width: `${Math.max(1, (r.n / maxRegion) * 70)}%` }} aria-hidden="true" /><span className="bar-value">{r.n} of {r.total}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="pen geo-note">Most monarchs today don't run the country: elected governments do.</p>
        </div>
        <div className="card">
          <h2>One monarch, {COMMONWEALTH_REALMS.length} countries</h2>
          <p>These Commonwealth countries are independent, but they share the British monarch as their own king or queen:</p>
          <ul className="chip-links">
            {list.filter((c) => realms.has(c.cca3)).map((c) => <li key={c.cca3}><Link to={countryPath(c)}>{c.name}</Link></li>)}
          </ul>
        </div>
      </section>

      <section className="container section" style={{ paddingTop: 0 }} aria-labelledby="own-h">
        <h2 id="own-h">The {own.length} countries with their own monarch</h2>
        <div className="table-scroll">
          <table className="data-table">
            <thead><tr><th scope="col">Country</th><th scope="col">Head of state</th></tr></thead>
            <tbody>
              {own.map((c) => (
                <tr key={c.cca3} className={country?.cca3 === c.cca3 ? 'is-picked' : undefined}>
                  <td><Link to={countryPath(c)}>{c.name}</Link></td><td>{c.government?.headOfState}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <SourceNote sources={['wikidata']}>Titles as Wikidata gives them.</SourceNote>
      </section>

      <section className="container section" style={{ paddingTop: 0 }} aria-labelledby="all-h">
        <h2 id="all-h">All {list.length} monarchies</h2>
        <ByRegion countries={list} />
      </section>

      <KeepGoing current="monarchies" extra={[{ to: '/history', label: 'History timeline' }]} />
    </>
  );
}
