import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { fmt, type Country } from '../data/countries';
import { THEMES, THEME_SECTIONS, doubleLandlocked, themePath, type Theme } from '../data/geography';
import { COMMONWEALTH_REALMS, currencies, isMonarchy, organisations } from '../data/politics';
import { SPORT, worldCupWins } from '../data/sport';

const DOUBLE = new Set(doubleLandlocked().map((c) => c.cca3));
const ORG_COUNT = organisations().length;
const CURRENCY_USERS = new Map(currencies().map((x) => [x.code, x.countries.length]));
const WC_WINS = new Map(worldCupWins().map((w) => [w.country.cca3, w.years.length]));

function list(items: string[]) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/**
 * One line about this country for each Explore theme, and the link that opens that theme with the
 * country already picked. Every line is read from the same data the theme page uses.
 */
export function themeLink(t: Theme, c: Country): { to: string; text: string } | null {
  const code = c.cca3.toLowerCase();
  const base = themePath(t);
  switch (t.slug) {
    case 'mountains':
      return c.highestPoint?.elevation != null
        ? { to: `${base}?c=${code}`, text: `Highest point: ${c.highestPoint.name}, ${fmt.format(Math.round(c.highestPoint.elevation))}\u00a0m` }
        : null;
    case 'landlocked':
      return { to: `${base}?c=${code}`, text: DOUBLE.has(c.cca3) ? 'Double landlocked: every neighbour is landlocked too' : c.landlocked ? 'Landlocked: no coast at all' : 'Has a coast' };
    case 'natural-wonders':
      return { to: `${base}?region=${c.region.toLowerCase()}`, text: `Nature's World Heritage Sites in ${c.region}` };
    case 'languages':
      return c.languages.length
        ? { to: `${base}?lang=${encodeURIComponent(c.languages[0].toLowerCase())}&c=${code}`, text: `Official: ${list(c.languages.slice(0, 3))}${c.languages.length > 3 ? ` and ${c.languages.length - 3} more` : ''}` }
        : null;
    case 'flag-colours': {
      const cols = c.flag?.colours ?? [];
      return cols.length ? { to: `${base}?colour=${cols[0]}`, text: `Its flag: ${list(cols)}` } : null;
    }
    case 'organisations': {
      const n = c.government?.memberships.length ?? 0;
      return { to: `${base}?c=${code}`, text: `In ${n} of ${ORG_COUNT} world organisations` };
    }
    case 'monarchies':
      if (!c.government?.headOfState) return null;
      return {
        to: `${base}?c=${code}`,
        text: COMMONWEALTH_REALMS.includes(c.cca3) && c.cca3 !== 'GBR' ? 'Shares the British monarch' : isMonarchy(c) ? 'Has a monarch' : `Head of state: ${c.government.headOfState}`,
      };
    case 'neighbours':
      return { to: `${base}?c=${code}`, text: c.borders.length ? `${c.borders.length} land neighbour${c.borders.length > 1 ? 's' : ''}` : 'No land borders at all' };
    case 'currencies': {
      const x = c.currencies[0];
      if (!x) return null;
      const n = CURRENCY_USERS.get(x.code) ?? 1;
      return { to: `${base}?cur=${x.code.toLowerCase()}&c=${code}`, text: `Uses the ${x.name === 'Euro' ? 'euro' : x.name}${n > 1 ? `, shared with ${n - 1} other${n > 2 ? 's' : ''}` : ''}` };
    }
    case 'world-cup': {
      const w = WC_WINS.get(c.cca3) ?? 0;
      const hosted = SPORT.worldCups.filter((x) => x.hosts.includes(c.cca3)).length;
      return { to: `${base}?c=${code}`, text: w ? `Won the men's World Cup ${w === 1 ? 'once' : `${w} times`}` : hosted ? `Hosted the World Cup${hosted > 1 ? ` ${hosted} times` : ''}` : "The men's World Cup, country by country" };
    }
    case 'olympics': {
      const n = SPORT.olympics.filter((g) => g.hosts.includes(c.cca3)).length;
      return { to: `${base}?c=${code}`, text: n ? `Hosted the Olympics ${n === 1 ? 'once' : `${n} times`}` : 'Every Olympic host, on a map' };
    }
    case 'nobel-prizes':
      return { to: `${base}?c=${code}`, text: `Nobel Prize winners born in ${c.name}` };
    case 'research': {
      const r = c.indicators?.research;
      return r ? { to: `${base}?c=${code}`, text: `Spends ${r.value.toFixed(1)}% of its GDP on research (${r.year})` } : { to: `${base}?m=researchers&c=${code}`, text: 'Research spending and researchers' };
    }
    default:
      return null;
  }
}

/** "France on the Explore maps": every theme as a link, grouped by section, each with France's own fact. */
export function CountryThemeLinks({ c }: { c: Country }) {
  if (!c.sovereign) return null;
  const groups = THEME_SECTIONS.map((s) => ({
    s,
    rows: THEMES.filter((t) => t.section === s.name).flatMap((t) => { const l = themeLink(t, c); return l ? [{ t, ...l }] : []; }),
  })).filter((g) => g.rows.length);
  if (!groups.length) return null;
  return (
    <section className="container section" style={{ paddingBottom: 0 }} aria-labelledby="themes-h">
      <h2 id="themes-h">{c.name} on the Explore maps</h2>
      <div className="theme-links">
        {groups.map(({ s, rows }) => (
          <div key={s.id}>
            <h3 className="panel-h"><Link to={`/explore#${s.id}`}>{s.name}</Link></h3>
            <ul>
              {rows.map((r) => (
                <li key={r.t.slug}>
                  <Link to={r.to}>
                    <span className="theme-links-name">{r.t.name} <ArrowRight size={16} aria-hidden="true" /></span>
                    <span className="muted">{r.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
