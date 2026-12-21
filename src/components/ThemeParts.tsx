import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { REGIONS, countryPath, getCountry, type Country } from '../data/countries';
import { THEMES, getTheme, themePath, type Theme } from '../data/geography';

/** The themes of one Explore section as a row of chips, the current one marked (same pattern as the era and measure chips). */
export function ThemeNav({ current }: { current: Theme }) {
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const ol = list.current, on = ol?.querySelector<HTMLElement>('[aria-current]');
    if (ol && on) ol.scrollLeft = on.offsetLeft - ol.offsetLeft - (ol.clientWidth - on.offsetWidth) / 2;
  }, [current]);
  return (
    <nav className="era-nav" aria-label={`${current.section} themes`}>
      <ol ref={list}>
        {THEMES.filter((t) => t.section === current.section).map((t) => (
          <li key={t.slug}>
            <Link to={themePath(t)} className={`chip${t.slug === current.slug ? ' on' : ''}`} aria-current={t.slug === current.slug ? 'page' : undefined}>{t.name}</Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function KeepGoing({ current, extra }: { current: string; extra: { to: string; label: string }[] }) {
  return (
    <section className="container section" style={{ paddingTop: 0, paddingBottom: 'var(--space-16)' }} aria-labelledby="next-h">
      <h2 id="next-h">Keep going</h2>
      <ul className="chip-links">
        {/* The other themes in the same section first, then the rest. */}
        {[...THEMES].sort((a, b) => Number(b.section === getTheme(current)?.section) - Number(a.section === getTheme(current)?.section)).filter((t) => t.slug !== current).map((t) => <li key={t.slug}><Link to={themePath(t)}>{t.name}</Link></li>)}
        {extra.map((x) => <li key={x.to}><Link to={x.to}>{x.label}</Link></li>)}
      </ul>
    </section>
  );
}

/** ?c= picks a country on every theme page, so a link or a back button brings the same answer back. */
export function usePicked() {
  const [params, setParams] = useSearchParams();
  const picked = getCountry(params.get('c') ?? undefined);
  const pick = (code: string) => setParams({ c: code.toLowerCase() }, { replace: true, preventScrollReset: true });
  return { picked: picked?.sovereign ? picked : undefined, pick };
}

/** Countries in a list, grouped by region, as chips linking to each country. */
export function ByRegion({ countries }: { countries: Country[] }) {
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
