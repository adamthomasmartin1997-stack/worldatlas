import { useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Play } from 'lucide-react';
import { WorldMap } from '../components/WorldMap';
import { CountrySearch } from '../components/CountrySearch';
import { SourceNote } from '../components/ui';
import { KeepGoing } from '../components/ThemeParts';
import { REGIONS, SOVEREIGN, countryPath, getCountry, type Country } from '../data/countries';
import { FLAG_COLOURS, flagColourCounts, languagesByCountries, mostColourfulFlags, mostLanguages, type FlagColour } from '../data/culture';
import { flagUrl } from '../lib/difficulty';

const SOVEREIGN_SET = new Set(SOVEREIGN.map((c) => c.cca3));
const list = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

/** Countries in a list, grouped by region, as chips linking to each country. */
function ByRegion({ countries }: { countries: Country[] }) {
  return (
    <>
      {REGIONS.map((r) => {
        const inRegion = countries.filter((c) => c.region === r);
        if (!inRegion.length) return null;
        return (
          <div key={r} className="sub-group">
            <h3>{r} <span className="muted">({inRegion.length})</span></h3>
            <ul className="chip-links">
              {inRegion.map((c) => <li key={c.cca3}><Link to={countryPath(c)}>{c.name}</Link></li>)}
            </ul>
          </div>
        );
      })}
    </>
  );
}

// ---- Languages --------------------------------------------------------------------------------

export function Languages() {
  const [params, setParams] = useSearchParams();
  const all = useMemo(() => languagesByCountries(), []);
  const language = all.find((l) => l.language.toLowerCase() === (params.get('lang') ?? 'english')) ?? all[0];
  const picked = getCountry(params.get('c') ?? undefined);
  const country = picked?.sovereign ? picked : undefined;
  const has = useMemo(() => new Set(language.countries.map((c) => c.cca3)), [language]);
  const set = (next: { lang?: string; c?: string }) => {
    const p: Record<string, string> = { lang: (next.lang ?? language.language).toLowerCase() };
    const c = next.c === undefined ? country?.cca3 : next.c;
    if (c) p.c = c.toLowerCase();
    setParams(p, { replace: true, preventScrollReset: true });
  };
  const top = all.slice(0, 10);
  const most = useMemo(() => mostLanguages(), []);
  const alphabetical = useMemo(() => [...all].sort((a, b) => a.language.localeCompare(b.language)), [all]);

  return (
    <>
      <section className="container section" aria-labelledby="pick-h">
        <h2 id="pick-h" className="sr-only">Pick a language</h2>
        <ul className="chip-links lang-chips" aria-label="Most widespread languages">
          {top.slice(0, 8).map((l) => (
            <li key={l.language}><button type="button" className={l === language ? 'on' : undefined} aria-pressed={l === language} onClick={() => set({ lang: l.language })}>{l.language}</button></li>
          ))}
        </ul>
        <label className="lang-select">
          <span>Or pick any of {all.length} languages</span>
          <select className="input" value={language.language} onChange={(e) => set({ lang: e.target.value })}>
            {alphabetical.map((l) => <option key={l.language} value={l.language}>{l.language} ({l.countries.length})</option>)}
          </select>
        </label>
      </section>

      <section className="container section measure-grid" style={{ paddingTop: 0 }} aria-labelledby="map-h">
        <div className="measure-map">
          <h2 id="map-h">{language.language} is official in {language.countries.length} {language.countries.length === 1 ? 'country' : 'countries'}</h2>
          <div className="data-map">
            <WorldMap
              label={`World map with the countries where ${language.language} is an official language shaded. They are all listed below.`}
              classFor={(c) => {
                if (!c || !SOVEREIGN_SET.has(c)) return 'nodata';
                if (country && c === country.cca3) return 'active';
                return has.has(c) ? 'q3' : 'q0';
              }}
              onSelect={(c) => (SOVEREIGN_SET.has(c) ? set({ c }) : undefined)}
              pin={country?.cca3}
            />
          </div>
          <ul className="choro-legend" aria-label="Map key">
            <li><span className="choro-swatch q3" aria-hidden="true" />{language.language} is official</li>
            <li><span className="choro-swatch q0" aria-hidden="true" />It isn't</li>
          </ul>
          <SourceNote sources={['world-countries']}>Official and national languages only, not every language people speak.</SourceNote>
        </div>

        <aside className="card measure-rank" aria-labelledby="rank-h">
          <h2 id="rank-h">What do they speak?</h2>
          <CountrySearch label="Find a country's official languages" placeholder="Type a country…" onPick={(c) => set({ c: c.cca3 })} />
          {country ? (
            <div className="rank-result" role="status">
              <p className="rank-big"><span className="pen">{country.languages.length}</span> official language{country.languages.length === 1 ? '' : 's'}</p>
              <p><strong>{country.name}</strong>:</p>
              <ul className="chip-links">
                {country.languages.map((l) => (
                  <li key={l}><button type="button" className={l === language.language ? 'on' : undefined} aria-pressed={l === language.language} onClick={() => set({ lang: l })}>{l}</button></li>
                ))}
              </ul>
              <p className="muted">Pick one to see everywhere else it's official.</p>
              <Link className="text-link" to={countryPath(country)}>All about {country.name} <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
          ) : <p className="muted">Or tap a country on the map.</p>}
        </aside>
      </section>

      <section className="container section measure-lists" style={{ paddingTop: 0 }} aria-label="Language rankings">
        <div className="card">
          <h2>Official in the most countries</h2>
          <div className="chart-scroll">
            <table className="bar-chart">
              <caption className="sr-only">The 10 languages that are official in the most countries</caption>
              <thead className="sr-only"><tr><th>Language</th><th>Countries</th></tr></thead>
              <tbody>
                {top.map((l) => (
                  <tr key={l.language}>
                    <th scope="row"><button type="button" className="link-button" onClick={() => set({ lang: l.language })}>{l.language}</button></th>
                    <td><span className="bar" style={{ width: `${Math.max(1, (l.countries.length / top[0].countries.length) * 70)}%` }} aria-hidden="true" /><span className="bar-value">{l.countries.length}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SourceNote sources={['world-countries']}>Number of the {SOVEREIGN.length} countries where each language is official.</SourceNote>
        </div>
        <div className="card">
          <h2>Most official languages</h2>
          <ol className="low-list">
            {most.map((c) => (
              <li key={c.cca3}><Link to={countryPath(c)}>{c.name}</Link><span className="low-value">{c.languages.length}</span></li>
            ))}
          </ol>
          <p className="pen geo-note">{most[0].name}'s {most[0].languages.length} include {list(most[0].languages.slice(0, 3))}.</p>
        </div>
      </section>

      <section className="container section" style={{ paddingTop: 0 }} aria-labelledby="all-h">
        <h2 id="all-h">Where {language.language} is official</h2>
        <ByRegion countries={language.countries} />
      </section>

      <KeepGoing current="languages" extra={[{ to: '/games/who-am-i', label: 'Who am I? game' }, { to: '/data/population', label: 'Population map' }]} />
    </>
  );
}

// ---- Flag colours -----------------------------------------------------------------------------

const COLOUR_NAME: Record<FlagColour, string> = { red: 'Red', white: 'White', blue: 'Blue', yellow: 'Yellow', green: 'Green', black: 'Black', orange: 'Orange' };

export function FlagColours() {
  const [params, setParams] = useSearchParams();
  const colour = (FLAG_COLOURS as readonly string[]).includes(params.get('colour') ?? '') ? (params.get('colour') as FlagColour) : 'red';
  const counts = useMemo(() => flagColourCounts(), []);
  const flags = counts.find((x) => x.colour === colour)!.countries;
  const has = useMemo(() => new Set(flags.map((c) => c.cca3)), [flags]);
  const colourful = useMemo(() => mostColourfulFlags(), []);
  const total = SOVEREIGN.length;
  const max = counts[0].countries.length;
  const navigate = useNavigate();
  const pick = (c: FlagColour) => setParams({ colour: c }, { replace: true, preventScrollReset: true });

  return (
    <>
      <section className="container section" aria-labelledby="pick-h">
        <h2 id="pick-h" className="sr-only">Pick a colour</h2>
        <ul className="chip-links colour-chips" aria-label="Flag colours">
          {FLAG_COLOURS.map((c) => (
            <li key={c}><button type="button" className={c === colour ? 'on' : undefined} aria-pressed={c === colour} onClick={() => pick(c)}><span className={`flag-swatch fc-${c}`} aria-hidden="true" />{COLOUR_NAME[c]}</button></li>
          ))}
        </ul>
      </section>

      <section className="container section" style={{ paddingTop: 0 }} aria-labelledby="map-h">
        <h2 id="map-h">{COLOUR_NAME[colour]} is on {flags.length} of {total} flags</h2>
        <div className={`data-map flag-map fc-${colour}`}>
          <WorldMap
            label={`World map with the countries whose flag has ${colour} in it shaded ${colour}. They are all shown below. Select a country to open its page.`}
            classFor={(c) => (!c || !SOVEREIGN_SET.has(c) ? 'nodata' : has.has(c) ? 'flag-has' : 'nodata')}
            onSelect={(c) => navigate(countryPath({ cca3: c }))}
          />
        </div>
        <ul className="choro-legend" aria-label="Map key">
          <li><span className={`flag-swatch fc-${colour}`} aria-hidden="true" />Flag has {colour}</li>
          <li><span className="choro-swatch nodata" aria-hidden="true" />It doesn't, or not a country</li>
        </ul>
        <SourceNote sources={['flag-icons']}>Worked out by Worldwise: each flag is drawn and its colours measured by area. A colour counts if it covers at least 2% of the flag, so thin outlines and tiny details are left out, and shades are grouped (gold counts as yellow or orange).</SourceNote>
      </section>

      <section className="container section measure-lists" style={{ paddingTop: 0 }} aria-label="Flag colour rankings">
        <div className="card">
          <h2>The most used colours</h2>
          <div className="chart-scroll">
            <table className="bar-chart">
              <caption className="sr-only">How many of the {total} flags use each colour</caption>
              <thead className="sr-only"><tr><th>Colour</th><th>Flags</th></tr></thead>
              <tbody>
                {counts.map((x) => (
                  <tr key={x.colour}>
                    <th scope="row"><button type="button" className="link-button" onClick={() => pick(x.colour)}>{COLOUR_NAME[x.colour]}</button></th>
                    <td><span className={`bar flag-bar fc-${x.colour}`} style={{ width: `${Math.max(1, (x.countries.length / max) * 70)}%` }} aria-hidden="true" /><span className="bar-value">{x.countries.length}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SourceNote sources={['flag-icons']}>Out of {total} countries' flags.</SourceNote>
        </div>
        <div className="card">
          <h2>Most colourful flags</h2>
          <ol className="low-list">
            {colourful.map((c) => (
              <li key={c.cca3}>
                <Link to={countryPath(c)}>{c.name}</Link>
                <span className="low-value swatch-row" aria-label={c.flag!.colours.join(', ')}>
                  {c.flag!.colours.map((col) => <span key={col} className={`flag-swatch fc-${col}`} />)}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="container section" style={{ paddingTop: 0 }} aria-labelledby="flags-h">
        <h2 id="flags-h">The {flags.length} flags with {colour}</h2>
        <ul className="flag-grid">
          {flags.map((c) => (
            <li key={c.cca3}>
              <Link to={countryPath(c)}><img src={flagUrl(c)} alt="" loading="lazy" width="96" height="72" /><span>{c.name}</span></Link>
            </li>
          ))}
        </ul>
        <Link className="btn btn-primary" to="/games/flags"><Play size={18} aria-hidden="true" /> Play the Flags quiz</Link>
      </section>

      <KeepGoing current="flag-colours" extra={[{ to: '/games/flags?level=hard', label: 'Flags quiz on hard' }]} />
    </>
  );
}
