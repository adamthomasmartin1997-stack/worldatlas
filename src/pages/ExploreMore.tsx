import { useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { WorldMap } from '../components/WorldMap';
import { CountrySearch } from '../components/CountrySearch';
import { SourceNote } from '../components/ui';
import { ByRegion, KeepGoing, usePicked } from '../components/ThemeParts';
import { SOVEREIGN, countryPath, getCountry, type Country } from '../data/countries';
import { enclaves, mostNeighbours, noLandBorders, oneNeighbour } from '../data/geography';
import { currencies, noOwnCurrency, sharedCurrencies } from '../data/politics';

const SOVEREIGN_SET = new Set(SOVEREIGN.map((c) => c.cca3));
/** Currency names in a sentence: "the euro", but "the US dollar". */
const inSentence = (n: string) => (n === 'Euro' ? 'euro' : n);
const neighboursOf = (c: Country) => c.borders.map((b) => getCountry(b)).filter((x): x is Country => Boolean(x)).sort((a, b) => a.name.localeCompare(b.name));

// ---- Neighbours (Geography) -------------------------------------------------------------------

const NB_KEY = ['None', '1', '2 or 3', '4 to 6', '7 or more'];
const nbBucket = (n: number) => (n === 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4);

export function Neighbours() {
  const { picked, pick } = usePicked();
  const navigate = useNavigate();
  const top = useMemo(() => mostNeighbours(), []);
  const none = useMemo(() => noLandBorders(), []);
  const one = useMemo(() => oneNeighbour(), []);
  const inside = useMemo(() => enclaves(), []);
  const mine = picked ? neighboursOf(picked) : [];
  const max = top[0].borders.length;

  return (
    <>
      <section className="container section measure-grid" aria-labelledby="map-h">
        <div className="measure-map">
          <h2 id="map-h">How many countries does each one touch?</h2>
          <p>Counting land borders only. {none.length} countries have none at all, most of them islands.</p>
          <div className="data-map">
            <WorldMap
              label="World map shading each country by its number of land neighbours. The lists below give the same information."
              classFor={(c) => {
                if (!c || !SOVEREIGN_SET.has(c)) return 'nodata';
                if (picked && c === picked.cca3) return 'active';
                if (picked && picked.borders.includes(c)) return 'q4';
                return `q${nbBucket(getCountry(c)!.borders.length)}`;
              }}
              onSelect={(c) => (SOVEREIGN_SET.has(c) ? pick(c) : navigate(countryPath({ cca3: c })))}
              pin={picked?.cca3}
            />
          </div>
          <ul className="choro-legend" aria-label="Map key">
            <li className="choro-unit">Key (land neighbours):</li>
            {NB_KEY.map((k, i) => <li key={k}><span className={`choro-swatch q${i}`} aria-hidden="true" />{k}</li>)}
          </ul>
          <SourceNote sources={['world-countries']}>Neighbours include territories as well as countries (France borders Brazil through French Guiana).</SourceNote>
        </div>

        <aside className="card measure-rank" aria-labelledby="rank-h">
          <h2 id="rank-h">Who's next door?</h2>
          <CountrySearch label="Find a country's neighbours" placeholder="Type a country…" onPick={(c) => pick(c.cca3)} />
          {picked ? (
            <div className="rank-result" role="status">
              <p className="rank-big"><span className="pen">{mine.length}</span> {mine.length === 1 ? 'neighbour' : 'neighbours'}</p>
              {mine.length ? (
                <ul className="chip-links">
                  {mine.map((n) => <li key={n.cca3}>{n.sovereign ? <button type="button" onClick={() => pick(n.cca3)}>{n.name}</button> : <Link to={countryPath(n)}>{n.name}</Link>}</li>)}
                </ul>
              ) : <p><strong>{picked.name}</strong> has no land border with any country.</p>}
              <Link className="text-link" to={`/games/border-chain`}>Play Border chain <ArrowRight size={16} aria-hidden="true" /></Link>
              <Link className="text-link" to={countryPath(picked)}>All about {picked.name} <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
          ) : <p className="muted">Or tap a country on the map. Its neighbours light up.</p>}
        </aside>
      </section>

      <section className="container section measure-lists" style={{ paddingTop: 0 }} aria-label="Neighbour rankings">
        <div className="card">
          <h2>Most neighbours</h2>
          <div className="chart-scroll">
            <table className="bar-chart">
              <caption className="sr-only">The 10 countries with the most land neighbours</caption>
              <thead className="sr-only"><tr><th>Country</th><th>Neighbours</th></tr></thead>
              <tbody>
                {top.map((c) => (
                  <tr key={c.cca3}>
                    <th scope="row"><button type="button" className="link-button" onClick={() => pick(c.cca3)}>{c.name}</button></th>
                    <td><span className="bar" style={{ width: `${Math.max(1, (c.borders.length / max) * 70)}%` }} aria-hidden="true" /><span className="bar-value">{c.borders.length}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SourceNote sources={['world-countries']} />
        </div>
        <div className="card">
          <h2>Just one neighbour</h2>
          <p>{one.length} countries share a land border with only one other.</p>
          <ul className="chip-links">{one.map((c) => <li key={c.cca3}><button type="button" onClick={() => pick(c.cca3)}>{c.name}</button></li>)}</ul>
          {inside.length > 0 && <p className="pen geo-note">{inside.map((c) => c.name).join(', ')}: completely surrounded by one other country.</p>}
        </div>
      </section>

      <section className="container section" style={{ paddingTop: 0 }} aria-labelledby="none-h">
        <h2 id="none-h">No land borders <span className="muted">({none.length})</span></h2>
        <ByRegion countries={none} />
      </section>

      <KeepGoing current="neighbours" extra={[{ to: '/games/border-chain', label: 'Border chain game' }]} />
    </>
  );
}

// ---- Currencies (Politics) --------------------------------------------------------------------

export function Currencies() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const all = useMemo(() => currencies(), []);
  const shared = useMemo(() => sharedCurrencies(), []);
  const cur = all.find((x) => x.code.toLowerCase() === params.get('cur')) ?? shared[0];
  const picked = getCountry(params.get('c') ?? undefined);
  const country = picked?.sovereign ? picked : undefined;
  const users = useMemo(() => new Set(cur.countries.map((c) => c.cca3)), [cur]);
  const borrowers = useMemo(() => noOwnCurrency(), []);
  const set = (next: { cur?: string; c?: string }) => {
    const p: Record<string, string> = { cur: (next.cur ?? cur.code).toLowerCase() };
    const c = next.c ?? country?.cca3;
    if (c) p.c = c.toLowerCase();
    setParams(p, { replace: true, preventScrollReset: true });
  };
  const max = shared[0].countries.length;

  return (
    <>
      <section className="container section" aria-labelledby="pick-h">
        <h2 id="pick-h" className="sr-only">Pick a currency</h2>
        <ul className="chip-links lang-chips" aria-label="Currencies used in more than one country">
          {shared.map((x) => <li key={x.code}><button type="button" className={x === cur ? 'on' : undefined} aria-pressed={x === cur} onClick={() => set({ cur: x.code })}>{x.name}</button></li>)}
        </ul>
      </section>

      <section className="container section measure-grid" style={{ paddingTop: 0 }} aria-labelledby="map-h">
        <div className="measure-map">
          <h2 id="map-h">The {inSentence(cur.name)} is used in {cur.countries.length} {cur.countries.length === 1 ? 'country' : 'countries'}</h2>
          <div className="data-map">
            <WorldMap
              label={`World map with the countries that use the ${inSentence(cur.name)} shaded. They are all listed below.`}
              classFor={(c) => (!c || !SOVEREIGN_SET.has(c) ? 'nodata' : country && c === country.cca3 ? 'active' : users.has(c) ? 'q3' : 'q0')}
              onSelect={(c) => (SOVEREIGN_SET.has(c) ? set({ c }) : navigate(countryPath({ cca3: c })))}
              pin={country?.cca3}
            />
          </div>
          <ul className="choro-legend" aria-label="Map key">
            <li><span className="choro-swatch q3" aria-hidden="true" />Uses the {inSentence(cur.name)}</li>
            <li><span className="choro-swatch q0" aria-hidden="true" />Doesn't</li>
          </ul>
          <SourceNote sources={['world-countries']}>Official or legal currencies. Some countries use two (Panama uses the balboa and the US dollar). Checked by hand for Zimbabwe, Bulgaria, Cuba and Micronesia.</SourceNote>
        </div>

        <aside className="card measure-rank" aria-labelledby="rank-h">
          <h2 id="rank-h">What do they pay with?</h2>
          <CountrySearch label="Find a country's currency" placeholder="Type a country…" onPick={(c) => set({ c: c.cca3 })} />
          {country ? (
            <div className="rank-result" role="status">
              <p><strong>{country.name}</strong> uses:</p>
              <ul className="currency-list">
                {country.currencies.map((x) => {
                  const row = all.find((a) => a.code === x.code)!;
                  return (
                    <li key={x.code}>
                      <button type="button" className="link-button" onClick={() => set({ cur: x.code })}>{x.name}</button> <span className="muted">({x.code})</span>
                      <span className="muted">{row.countries.length > 1 ? ` · shared with ${row.countries.length - 1} other ${row.countries.length === 2 ? 'country' : 'countries'}` : ' · its own'}</span>
                    </li>
                  );
                })}
              </ul>
              <Link className="text-link" to={countryPath(country)}>All about {country.name} <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
          ) : <p className="muted">Or tap a country on the map.</p>}
        </aside>
      </section>

      <section className="container section measure-lists" style={{ paddingTop: 0 }} aria-label="Currency rankings">
        <div className="card">
          <h2>Shared currencies</h2>
          <div className="chart-scroll">
            <table className="bar-chart">
              <caption className="sr-only">Currencies used by more than one country</caption>
              <thead className="sr-only"><tr><th>Currency</th><th>Countries</th></tr></thead>
              <tbody>
                {shared.map((x) => (
                  <tr key={x.code}>
                    <th scope="row"><button type="button" className="link-button" onClick={() => set({ cur: x.code })}>{x.name}</button></th>
                    <td><span className="bar" style={{ width: `${Math.max(1, (x.countries.length / max) * 70)}%` }} aria-hidden="true" /><span className="bar-value">{x.countries.length}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SourceNote sources={['world-countries']}>Countries using each currency, out of {SOVEREIGN.length}.</SourceNote>
        </div>
        <div className="card">
          <h2>No money of their own</h2>
          <p className="rank-big"><span className="pen">{borrowers.length}</span> countries</p>
          <p>only use a currency they share with others, like the euro, the US dollar or the CFA franc. The other {SOVEREIGN.length - borrowers.length} have at least one currency of their own.</p>
          <p className="muted">{all.length} different currencies are in use across {SOVEREIGN.length} countries.</p>
        </div>
      </section>

      <section className="container section" style={{ paddingTop: 0 }} aria-labelledby="all-h">
        <h2 id="all-h">Countries using the {inSentence(cur.name)}</h2>
        <ByRegion countries={cur.countries} />
      </section>

      <KeepGoing current="currencies" extra={[{ to: '/data/gdp-per-person', label: 'GDP per person map' }]} />
    </>
  );
}
