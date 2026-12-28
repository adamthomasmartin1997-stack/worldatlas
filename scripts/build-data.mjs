/**
 * Builds the app's data files from open-licensed sources installed via npm.
 *
 *   node scripts/build-data.mjs
 *
 * Inputs (see data/sources.json for licences):
 *   - world-atlas      Natural Earth 1:50m country shapes (public domain)
 *   - world-countries  names, codes, capitals, regions, area, borders (ODbL 1.0)
 *
 * Outputs:
 *   - public/data/world-50m.json   TopoJSON, each geometry tagged with properties.cca3
 *   - src/data/countries.json      one compact record per country / territory
 *
 * Optional sources (written by scripts/importers/*, merged when present):
 *   - data/sources/wikidata.json    population, total area, highest point (CC0)
 *   - data/sources/worldbank.json   yearly population, GDP, life expectancy (CC BY 4.0)
 *   - data/sources/wikidata-cities.json  largest cities per country (CC0) -> public/data/cities.json
 *     -> also writes public/data/series/<iso>.json for charts
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';

const require = createRequire(import.meta.url);
const topo = structuredClone(require('world-atlas/countries-50m.json'));
const countries = require('world-countries');

// Natural Earth shapes without an ISO numeric code that we can still map.
const NAME_FALLBACK = { Kosovo: 'UNK' };

const byNumeric = new Map(countries.map((c) => [c.ccn3, c]));
for (const g of topo.objects.countries.geometries) {
  const match = byNumeric.get(g.id) ?? countries.find((c) => c.cca3 === NAME_FALLBACK[g.properties.name]);
  g.properties = { name: g.properties.name, cca3: match?.cca3 ?? null };
}
const withShape = new Set(topo.objects.countries.geometries.map((g) => g.properties.cca3).filter(Boolean));

// The 193 UN members plus the two UN observer states.
const SOVEREIGN_EXTRA = new Set(['VAT', 'PSE']);
// Not in the 195 above, but not dependent territories either.
const STATUS_OVERRIDE = { UNK: 'Partially recognised state', TWN: 'Partially recognised state', ESH: 'Disputed territory' };

const load = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null);
const wikidata = load('data/sources/wikidata.json');
const worldbank = load('data/sources/worldbank.json');
const wd = wikidata?.countries ?? {};
const wb = worldbank?.series ?? {};
const latest = (s) => (s?.length ? s[s.length - 1] : null);
const citySource = load('data/sources/wikidata-cities.json');
const geo = load('data/sources/wikidata-geography.json')?.countries ?? {};
const gov = load('data/sources/wikidata-government.json')?.countries ?? {};
const mottos = load('data/sources/wikidata-mottos.json')?.countries ?? {};
const govFixes = load('data/government-corrections.json') ?? {};
const languageRename = load('data/language-corrections.json')?.rename ?? {};
const languageRemove = load('data/language-corrections.json')?.remove ?? {};
const currencyFixes = load('data/currency-corrections.json') ?? {};
const fame = load('data/sources/wikidata-fame.json')?.countries ?? {};
// Landmark photos (data/photos, data/sources/landmarks.json) are kept for a future gallery but not built into the site yet.

/** Flags (flag-icons, MIT): copied per country, plus the colour families each flag uses, for similar-flag quiz options. */
const FLAG_DIR = dirname(require.resolve('flag-icons/package.json')) + '/flags/4x3';
// The colour families each flag covers at least 2% of, by area, largest first: measured by
// scripts/flag-colours.mjs (npm run data:flag-colours), which draws every flag and counts pixels.
const FLAG_COLOURS = load('data/flag-colours.json')?.flags ?? {};
function flagColours(cca2) {
  if (!existsSync(`${FLAG_DIR}/${cca2.toLowerCase()}.svg`)) return null;
  return FLAG_COLOURS[cca2.toUpperCase()] ?? null;
}
const orgs = load('data/memberships.json').organisations;
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** Government facts: offices, anthem and motto from Wikidata; memberships from the curated list. */
function government(c) {
  const g = gov[c.cca3] ?? {};
  const memberships = Object.entries(orgs)
    // The UN list is world-countries' unMember flag; Vatican City and Palestine are observer states, not members.
    .filter(([, o]) => (o.members === 'un-members' ? c.unMember && !['VAT', 'PSE'].includes(c.cca3) : o.members.includes(c.cca3)))
    .map(([key]) => key);
  const out = {
    headOfState: govFixes.headOfState?.[c.cca3] ?? cap(g.headOfStateOffice) ?? null,
    headOfGovernment: govFixes.headOfGovernment?.[c.cca3] ?? cap(g.headOfGovernmentOffice) ?? null,
    anthem: cap(g.anthem) ?? null,
    motto: mottos[c.cca3] ?? null,
    memberships,
  };
  return out.headOfState || memberships.length ? out : null;
}

/** Extra World Bank indicators, latest value each. Literacy and research figures older than 2010 are left out as too out of date. */
const INDICATOR_KEYS = ['literacy', 'internet', 'urban', 'co2', 'forest', 'farmland', 'rainfall', 'research', 'researchers'];
const STALE_BEFORE_2010 = new Set(['literacy', 'research', 'researchers']);
function indicators(iso) {
  const out = {};
  for (const k of INDICATOR_KEYS) {
    const l = latest(wb[iso]?.[k]);
    if (!l || (STALE_BEFORE_2010.has(k) && l[0] < 2010)) continue;
    out[k] = { value: Math.round(l[1] * 10) / 10, year: l[0], source: 'world-bank' };
  }
  return Object.keys(out).length ? out : null;
}

/** What the economy is made of: the latest year that has all three sector shares (World Bank). */
function economyMix(iso) {
  const s = wb[iso];
  if (!s?.servicesShare || !s.industryShare || !s.agricultureShare) return null;
  const years = new Map(s.servicesShare.map(([y, v]) => [y, { services: v }]));
  for (const [y, v] of s.industryShare) if (years.has(y)) years.get(y).industry = v;
  for (const [y, v] of s.agricultureShare) if (years.has(y)) years.get(y).agriculture = v;
  const full = [...years].filter(([, v]) => v.industry != null && v.agriculture != null).sort((a, b) => b[0] - a[0])[0];
  if (!full) return null;
  const r1 = (x) => Math.round(x * 10) / 10;
  const exp = latest(s.exportsShare);
  return { year: full[0], services: r1(full[1].services), industry: r1(full[1].industry), agriculture: r1(full[1].agriculture), exports: exp ? { value: r1(exp[1]), year: exp[0] } : null, source: 'world-bank' };
}

/** Lowest point: a coastal country's lowest point can't be above sea level, so such elevations are dropped as source errors. */
function lowestPoint(c) {
  const lp = geo[c.cca3]?.lowestPoint;
  if (!lp) return null;
  const bad = !c.landlocked && lp.elevation != null && lp.elevation > 0;
  return { name: lp.name, elevation: bad ? null : lp.elevation };
}
if (wikidata) console.log(`Merging Wikidata (retrieved ${wikidata.retrieved.slice(0, 10)})`);
if (worldbank) console.log(`Merging World Bank (retrieved ${worldbank.retrieved.slice(0, 10)})`);

/**
 * Precedence rules — one place to decide which source wins for each field.
 *   population: World Bank (consistent yearly method) → Wikidata
 *   area:       Wikidata (total incl. overseas regions, traceable to an item) → mledoze/countries
 */
function population(iso) {
  const w = latest(wb[iso]?.population);
  if (w) return { value: w[1], year: w[0], source: 'world-bank' };
  const d = wd[iso]?.population;
  if (d?.value) return { value: d.value, year: d.year, source: 'wikidata' };
  return null;
}
function area(iso, fallback) {
  const w = wd[iso]?.area?.value;
  // Sanity guard: a value less than half or more than double the other source is treated as an
  // error in the source (e.g. Wikidata once listed Bosnia and Herzegovina as 10 km²), not a definition difference.
  const plausible = w && (!(fallback > 0) || (w / fallback > 0.5 && w / fallback < 2));
  if (plausible) return { value: Math.round(w), source: 'wikidata' };
  if (w) console.warn(`  area: ignoring Wikidata value ${w} km² for ${iso} (other source: ${fallback})`);
  if (fallback > 0) return { value: fallback, source: 'world-countries' };
  return null;
}

const out = countries
  .map((c) => ({
    cca3: c.cca3,
    cca2: c.cca2,
    name: c.name.common,
    officialName: c.name.official,
    altNames: [...new Set([...c.altSpellings, c.name.official].filter((n) => n.length > 3))],
    sovereign: Boolean(c.unMember || SOVEREIGN_EXTRA.has(c.cca3)),
    status: c.unMember || SOVEREIGN_EXTRA.has(c.cca3) ? 'Sovereign state' : (STATUS_OVERRIDE[c.cca3] ?? 'Territory'),
    region: c.region,
    subregion: c.subregion || null,
    capital: c.capital ?? [],
    languages: [...new Set(Object.values(c.languages ?? {}).map((l) => languageRename[l] ?? l))].filter((l) => !languageRemove[c.cca3]?.includes(l)),
    currencies: currencyFixes.currencies?.[c.cca3] ?? Object.entries(c.currencies ?? {}).map(([code, v]) => ({ code, name: v.name })),
    area: area(c.cca3, c.area),
    highestPoint: wd[c.cca3]?.highestPoint ?? null,
    lowestPoint: lowestPoint(c),
    seas: geo[c.cca3]?.seas ?? [],
    wikidata: wd[c.cca3]?.wikidata ?? null,
    latlng: c.latlng,
    landlocked: c.landlocked,
    borders: currencyFixes.borders?.[c.cca3] ?? c.borders,
    callingCode: c.idd?.root ? c.idd.root + (c.idd.suffixes?.length === 1 ? c.idd.suffixes[0] : '') : null,
    tld: c.tld ?? [],
    demonym: c.demonyms?.eng?.m ?? null,
    hasShape: withShape.has(c.cca3),
    population: population(c.cca3),
    gdp: latest(wb[c.cca3]?.gdp) ? { value: Math.round(latest(wb[c.cca3].gdp)[1]), year: latest(wb[c.cca3].gdp)[0], source: 'world-bank' } : null,
    gdpPerCapita: latest(wb[c.cca3]?.gdpPerCapita) ? { value: Math.round(latest(wb[c.cca3].gdpPerCapita)[1]), year: latest(wb[c.cca3].gdpPerCapita)[0], source: 'world-bank' } : null,
    lifeExpectancy: latest(wb[c.cca3]?.lifeExpectancy) ? { value: Math.round(latest(wb[c.cca3].lifeExpectancy)[1] * 10) / 10, year: latest(wb[c.cca3].lifeExpectancy)[0], source: 'world-bank' } : null,
    government: government(c),
    economyMix: economyMix(c.cca3),
    indicators: indicators(c.cca3),
    flag: existsSync(`${FLAG_DIR}/${c.cca2.toLowerCase()}.svg`) ? { colours: flagColours(c.cca2) ?? [] } : null,
    fame: fame[c.cca3] ?? null,
    hasSeries: Boolean(wb[c.cca3]),
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

writeFileSync('public/data/world-50m.json', JSON.stringify(topo));
rmSync('public/data/flags', { recursive: true, force: true });
mkdirSync('public/data/flags', { recursive: true });
rmSync('public/data/photos', { recursive: true, force: true });
for (const c of out) if (c.flag) writeFileSync(`public/data/flags/${c.cca3.toLowerCase()}.svg`, readFileSync(`${FLAG_DIR}/${c.cca2.toLowerCase()}.svg`));

// Deep-dive extras, loaded on demand by the deep-dive pages:
// - heritage.json: each country's best-known World Heritage Sites with coordinates (Wikidata, CC0)
// - structure.json: population by age and sex, and jobs by sector (World Bank, CC BY 4.0)
// - src/data/sport.json: men's World Cups and the Olympic Games, hosts and winners (Wikidata, CC0)
{
  const sport = load('data/sources/wikidata-sport.json');
  if (sport) writeFileSync('src/data/sport.json', JSON.stringify(sport));
}
// - nobel.json: every Nobel Prize winner and the country they were born in, by today's borders (Wikidata, CC0)
{
  const nobel = load('data/sources/wikidata-nobel.json');
  if (nobel) {
    const people = nobel.people.map((p) => ({ n: p.name, b: p.born, ...(p.female ? { f: 1 } : {}), p: p.prizes.map((x) => [x.prize, x.year]) }));
    writeFileSync('public/data/nobel.json', JSON.stringify({ retrieved: nobel.retrieved, people }));
  }
  const heritage = load('data/sources/wikidata-heritage.json');
  if (heritage) {
    const count = new Map();
    for (const list of Object.values(heritage.countries)) for (const s of list) count.set(s.n, (count.get(s.n) ?? 0) + 1);
    // shared: a site listed under several countries (its single point may lie in another country)
    const top = Object.fromEntries(Object.entries(heritage.countries).map(([iso, list]) => [iso, list.slice(0, 15).map(({ n, lat, lon, kind }) => ({ n, lat, lon, kind, ...(count.get(n) > 1 ? { shared: 1 } : {}) }))]));
    writeFileSync('public/data/heritage.json', JSON.stringify({ retrieved: heritage.retrieved, countries: top }));
  }
  const structure = load('data/sources/worldbank-structure.json');
  if (structure) {
    const out = {};
    for (const [key, byIso] of Object.entries(structure.values)) {
      const [kind, a, b] = key.split(':');
      for (const [iso, [year, v]] of Object.entries(byIso)) {
        const c = (out[iso] ??= {});
        if (kind === 'age') ((c.ages ??= { year, male: {}, female: {} })[a === 'MA' ? 'male' : 'female'])[b] = v;
        else (c.jobs ??= { year })[a] = v;
      }
    }
    writeFileSync('public/data/structure.json', JSON.stringify({ retrieved: structure.retrieved, countries: out }));
  }
  // events.json: historical events for the History section and country timelines (Wikidata, CC0).
  // Compact keys; links to other events are kept only when that event is in the file too.
  const events = load('data/sources/wikidata-events.json');
  if (events) {
    // Continents, seas and large regions: a point for these is a centre point, not where something happened.
    const BROAD = /^(Earth|world|Africa|Europe|Asia|Oceania|Americas?|(North|South|Latin|Central) America|Middle East|Near East|Balkans|Levant|Anatolia|Mesopotamia|Caucasus|Scandinavia|Iberian Peninsula|Italian Peninsula|(North|South|East|West|Central|Eastern|Western|Northern|Southern|Southeast|South-East) (Europe|Asia|Africa)|.* (Ocean|Sea))$/i;
    const WIDE = new Set(['war', 'civil war', 'state', 'epidemic', 'expedition', 'rebellion', 'revolution', 'genocide']);
    const isoOfQid = new Map(Object.entries(wikidata?.countries ?? {}).map(([iso, c]) => [c.wikidata, iso]));
    const excluded = load('data/event-corrections.json')?.exclude ?? {};
    const ids = new Set(events.events.filter((e) => !excluded[e.id] && !/\bcancell?ed\b/i.test(e.description ?? '')).map((e) => e.id));
    const inSet = (list) => (list ?? []).map((x) => x.id).filter((id) => ids.has(id));
    // Named historical states and peoples that aren't modern countries (shown as plain text).
    const modern = new Set(Object.values(wikidata?.countries ?? {}).map((c) => c.wikidata));
    const others = (list) => (list ?? []).filter((x) => !modern.has(x.id) && !ids.has(x.id)).map((x) => x.label);
    const fixes = load('data/event-corrections.json')?.dates ?? {};
    const placeFixes = load('data/event-corrections.json')?.places ?? {};
    const yearOf = (d) => Number(d.match(/^-?\d+/)[0]);
    // Events that never happened (the cancelled 1940 Olympics) are dropped.
    const out = events.events.filter((e) => !excluded[e.id] && !/\bcancell?ed\b/i.test(e.description ?? '')).map((e) => {
      const fix = fixes[e.id] ?? {};
      // Capitalise names Wikidata starts in lower case ("car", "assassination of Julius Caesar"), but not "iPhone".
      const title = /^[a-z][a-z]/.test(e.label) ? e.label[0].toUpperCase() + e.label.slice(1) : e.label;
      const o = { id: e.id, k: e.kind, t: title, s: fix.s ?? e.start.date, sp: fix.sp ?? e.start.precision, n: e.sitelinks };
      if (e.description) o.d = e.description;
      const end = fix.e ?? e.end?.date;
      // An end before the start is a data error: keep the start, drop the end (and fix it in event-corrections.json).
      const precisionOf = (d) => (/^-?\d+-\d\d-\d\d$/.test(d) ? 'day' : /^-?\d+-\d\d$/.test(d) ? 'month' : 'year');
      if (end && end !== o.s && yearOf(end) >= yearOf(o.s)) { o.e = end; o.ep = fix.e ? precisionOf(fix.e) : e.end.precision; }
      else if (end && yearOf(end) < yearOf(o.s)) console.warn(`events: ${e.label} (${e.id}) ends before it starts; end dropped`);
      // Wikidata codes that differ from the site's (Kosovo is XKS there, UNK here).
      // Countries named in the event itself (its country and participants), by today's codes.
      const alias = (c) => ({ XKS: 'UNK' })[c] ?? c;
      const named = [...new Set([...(e.links.country ?? []), ...(e.links.participants ?? []), ...(e.links.origin ?? [])].map((x) => isoOfQid.get(x.id)).filter(Boolean).map(alias))];
      // Wide events (wars, empires, epidemics…) often carry the centre point of a continent or
      // region (World War II sits at 0°, 15° in the Congo). Keep their point only when it falls in a
      // country the event names; battles, sieges and treaties keep their real place.
      const place = e.place ? alias(e.place) : null;
      const locations = (e.links.location ?? []).map((l) => l.label);
      const vague = locations.length > 1 || locations.some((l) => BROAD.test(l));
      const keepPoint = place && (!WIDE.has(e.kind) || ((!named.length || named.includes(place)) && !vague));
      const cc = [...new Set([...(keepPoint ? [place] : []), ...named])];
      if (cc.length) o.c = cc;
      if (keepPoint) { o.p = place; if (e.coords) o.ll = e.coords; }
      const where = placeFixes[e.id];
      if (where) { o.p = where.p; o.ll = where.ll; o.c = [...new Set([where.p, ...(o.c ?? [])])]; }
      if (e.article) o.w = decodeURIComponent(e.article.split('/wiki/').pop());
      const partOf = inSet(e.links.partOf); if (partOf.length) o.of = partOf;
      const causes = inSet(e.links.causes); if (causes.length) o.ca = causes;
      const effects = inSet(e.links.effects); if (effects.length) o.ef = effects;
      const before = inSet([...(e.links.follows ?? []), ...(e.links.replaces ?? [])]); if (before.length) o.pr = before;
      const after = inSet([...(e.links.followedBy ?? []), ...(e.links.replacedBy ?? [])]); if (after.length) o.nx = after;
      const sides = [...new Set([...others(e.links.participants), ...others(e.links.country)])]; if (sides.length) o.h = sides.slice(0, 8);
      return o;
    });
    // Reverse links, so a war lists its battles and an event lists what it led to.
    const byId = new Map(out.map((o) => [o.id, o]));
    for (const o of out) {
      for (const parent of o.of ?? []) (byId.get(parent).sub ??= []).push(o.id);
      for (const cause of o.ca ?? []) { const c = byId.get(cause); if (!(c.ef ?? []).includes(o.id)) (c.ef ??= []).push(o.id); }
    }
    out.sort((x, y) => yearOf(x.s) - yearOf(y.s) || y.n - x.n); // corrections can move an event
    writeFileSync('public/data/events.json', JSON.stringify({ retrieved: events.retrieved.slice(0, 10), events: out }));
    // on-this-day.json: for each calendar day, the best-known events with an exact AD date (a small file
    // for the home page, so it doesn't need all of events.json). Never events about mass killing.
    const days = {};
    for (const o of out) {
      // From 1583 only: earlier day-exact dates depend on Julian/Gregorian calendar conversion, which Wikidata
      // doesn't always record reliably (the AD 79 eruption of Vesuvius came out as 23 November).
      if (o.sp !== 'day' || o.s.startsWith('-') || yearOf(o.s) < 1583 || ['genocide', 'massacre'].includes(o.k)) continue;
      (days[o.s.slice(5)] ??= []).push(o);
    }
    // At most one space mission and one sporting event per day, so a day isn't all launches.
    const capped = (list) => { const seen = new Set(); return list.filter((o) => !['spaceflight', 'sport'].includes(o.k) || (!seen.has(o.k) && seen.add(o.k))); };
    const onThisDay = Object.fromEntries(Object.entries(days).sort(([a], [b]) => a.localeCompare(b)).map(([md, list]) => [md, capped(list.sort((x, y) => y.n - x.n)).slice(0, 3).map(({ id, k, t, s, p }) => ({ id, k, t, y: Number(s.slice(0, 4)), ...(p ? { p } : {}) }))]));
    writeFileSync('public/data/on-this-day.json', JSON.stringify({ retrieved: events.retrieved.slice(0, 10), days: onThisDay }));
    console.log(`on-this-day.json: ${Object.keys(onThisDay).length} days`);
    console.log(`events.json: ${out.length} events`);
  }
}
writeFileSync('src/data/organisations.json', JSON.stringify(Object.fromEntries(Object.entries(orgs).map(([k, o]) => [k, { name: o.name, text: o.text, url: o.url, the: Boolean(o.the) }])), null, 1));
writeFileSync(
  'src/data/countries.json',
  JSON.stringify({ generatedAt: new Date().toISOString().slice(0, 10), world: indicators('WLD'), sources: ['natural-earth', 'world-countries', ...(wikidata ? ['wikidata'] : []), ...(worldbank ? ['world-bank'] : []), 'member-lists'], countries: out }, null, 0),
);
// Per-country time series for charts, loaded on demand by the country page.
if (worldbank) {
  rmSync('public/data/series', { recursive: true, force: true });
  mkdirSync('public/data/series', { recursive: true });
  for (const [iso, series] of Object.entries(wb)) {
    if (iso === 'WLD') continue;
    // Area and the economy shares aren't charted over time.
    const { surfaceArea, agricultureShare, industryShare, servicesShare, exportsShare, literacy, internet, urban, co2, forest, farmland, rainfall, ...charted } = series;
    writeFileSync(`public/data/series/${iso.toLowerCase()}.json`, JSON.stringify({ retrieved: worldbank.retrieved.slice(0, 10), indicators: worldbank.indicators, series: charted }));
  }
}

// City markers for country maps, loaded on demand (one small file for all countries).
// Three Wikidata sources are merged: capitals (always kept), type-based cities, and per-country settlements.
const settlementSource = load('data/sources/wikidata-settlements.json');
const additions = load('data/sources/wikidata-city-additions.json')?.countries ?? {};
const cityExclusions = load('data/city-corrections.json')?.exclude ?? {};
// Wikidata sometimes labels a city 'City of Valencia' or 'Seville city'.
const cleanName = (n) => n.replace(/^City of /, '').replace(/ city$/, '');
if (citySource || settlementSource) {
  const notCity = /metropol|métropole|greater |region|prefecture|county|province|district|municipality|agglomeration|randstad|urban area|conurbation|statistical/i;
  const near = (a, b) => Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos((a.lat * Math.PI) / 180)) < 0.12;
  const tidy = (list) => {
    const kept = [];
    for (const c of [...list].sort((a, b) => Number(b.capital) - Number(a.capital) || b.population - a.population)) {
      if (!c.capital && notCity.test(c.name)) continue;
      if (kept.some((k) => k.wikidata === c.wikidata || k.name === c.name || near(k, c))) continue;
      kept.push(c);
    }
    return kept.slice(0, 8);
  };
  const isos = new Set([...Object.keys(additions), ...Object.keys(citySource?.countries ?? {}), ...Object.keys(settlementSource?.settlements ?? {}), ...Object.keys(settlementSource?.capitals ?? {})]);
  const cities = {};
  for (const iso of isos) {
    const capital = settlementSource?.capitals?.[iso];
    const merged = [
      ...(capital ? [{ ...capital, capital: true }] : []),
      ...(citySource?.countries?.[iso] ?? []).map((c) => ({ ...c, capital: capital ? false : c.capital })),
      ...(additions[iso] ?? []),
      ...(settlementSource?.settlements?.[iso] ?? []),
    ].filter((c) => !(cityExclusions[iso] ?? []).includes(c.name)).map((c) => ({ ...c, name: cleanName(c.name) }));
    const list = tidy(merged);
    if (list.length) cities[iso] = list.map((c) => ({ n: c.name, lat: c.lat, lon: c.lon, p: c.population, ...(c.capital ? { c: 1 } : {}) }));
  }
  writeFileSync('public/data/cities.json', JSON.stringify(cities));
  console.log(`Wrote cities for ${Object.keys(cities).length} countries`);
}

// US states: outlines (us-atlas, US Census Bureau) + facts and cities (Wikidata). 50 states and DC.
const usStates = load('data/sources/wikidata-us-states.json')?.states;
if (usStates) {
  writeFileSync('public/data/us-states-10m.json', readFileSync(require.resolve('us-atlas/states-10m.json')));
  const near = (a, b, d) => Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos((a.lat * Math.PI) / 180)) < d;
  const states = {};
  for (const [fips, st] of Object.entries(usStates)) {
    if (Number(fips) > 56) continue; // territories (Puerto Rico, Guam, …) come later
    const cities = [];
    const stateExclusions = load('data/city-corrections.json')?.usStatesExclude?.[fips] ?? [];
    // Metro areas named after two cities use an en dash ('El Paso–Juárez'); real hyphenated cities use a hyphen.
    for (const c of [...st.cities].filter((x) => !x.name.includes('–') && !stateExclusions.includes(x.name)).sort((a, b) => b.population - a.population)) {
      if (cities.some((k) => k.n === c.name || near(k, c, 0.2))) continue; // duplicates, boroughs, neighbourhoods
      cities.push({ n: c.name, lat: c.lat, lon: c.lon, p: c.population });
    }
    states[fips] = {
      name: st.name, abbr: st.abbr, wikidata: st.wikidata, population: st.population, area: st.area,
      capital: st.capital ? { n: st.capital.name, lat: st.capital.lat, lon: st.capital.lon } : null,
      cities: cities.slice(0, 8),
    };
  }
  // The handful of cities shown on the national map.
  const HIGHLIGHTS = [['11', 'Washington, D.C.'], ['36', 'New York City'], ['06', 'Los Angeles'], ['17', 'Chicago'], ['12', 'Miami'], ['53', 'Seattle'], ['32', 'Las Vegas'], ['48', 'Houston']];
  const highlights = HIGHLIGHTS.map(([fips, name]) => {
    const c = states[fips]?.cities.find((x) => x.n === name) ?? (states[fips]?.capital?.n === name ? states[fips].capital : null);
    return c ? { n: name, lat: c.lat, lon: c.lon, ...(fips === '11' ? { c: 1 } : {}) } : null;
  }).filter(Boolean);
  writeFileSync('public/data/us-states.json', JSON.stringify({ retrieved: load('data/sources/wikidata-us-states.json').retrieved.slice(0, 10), states, highlights }));
  console.log(`Wrote ${Object.keys(states).length} US states; national-map cities: ${highlights.map((h) => h.n).join(', ')}`);
}

console.log(`Wrote ${out.length} countries (${out.filter((c) => c.sovereign).length} sovereign), ${withShape.size} with map shapes`);
