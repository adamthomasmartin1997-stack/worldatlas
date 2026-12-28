import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PageHeader } from '../components/ui';
import { CountrySearch } from '../components/CountrySearch';
import { themeLink } from '../components/ExploreLinks';
import { THEMES, THEME_SECTIONS, themePath, type ThemeSection } from '../data/geography';
import { todaysCountry, type Country } from '../data/countries';
import { NotFound } from './NotFound';

/** Games and data pages that belong with each subject, for the "Play and compare" links. */
const RELATED: Record<ThemeSection, { to: string; label: string }[]> = {
  Geography: [{ to: '/games/find-on-map', label: 'Find it on the map' }, { to: '/games/border-chain', label: 'Border chain' }, { to: '/data/area', label: 'Biggest countries' }, { to: '/data/forest', label: 'Forest map' }],
  Culture: [{ to: '/games/flags', label: 'Flags quiz' }, { to: '/games/capitals', label: 'Capitals quiz' }, { to: '/data/population', label: 'Population map' }],
  Politics: [{ to: '/games/capitals', label: 'Capitals quiz' }, { to: '/data/gdp-per-person', label: 'GDP per person' }, { to: '/history', label: 'History timeline' }],
  Science: [{ to: '/data/research', label: 'Research spending' }, { to: '/data/researchers', label: 'Researchers per million' }, { to: '/history', label: 'Inventions in History' }],
  Sport: [{ to: '/games/flags', label: 'Flags quiz' }, { to: '/history', label: 'Sporting events in History' }],
};

/**
 * A subject's own top-level page (/geography, /culture, /politics, /science, /sport): its themes as
 * big cards, each showing where a country fits, and a country picker to change which one.
 */
export function Subject() {
  const id = useLocation().pathname.split('/')[1];
  const sec = THEME_SECTIONS.find((s) => s.id === id);
  const [country, setCountry] = useState<Country>(() => todaysCountry());
  if (!sec) return <NotFound />;
  const themes = THEMES.filter((t) => t.section === sec.name);
  const others = THEME_SECTIONS.filter((s) => s.id !== sec.id);

  return (
    <>
      <PageHeader title={sec.name}>
        <p className="muted">{sec.blurb} {themes.length} maps, each with a list beside it and a link to every country.</p>
      </PageHeader>

      <section className="container section" style={{ paddingTop: 0 }} aria-labelledby="themes-h">
        <div className="list-head">
          <h2 id="themes-h">Where does {country.name} fit?</h2>
          <CountrySearch label="Pick a country to see where it fits" placeholder="Pick another country…" onPick={(c) => c.sovereign && setCountry(c)} />
        </div>
        <ul className="subject-themes">
          {themes.map((t) => {
            const l = country.sovereign ? themeLink(t, country) : null;
            return (
              <li key={t.slug}>
                <Link to={l?.to ?? themePath(t)} className="card subject-theme">
                  <span className="subject-theme-name">{t.name}</span>
                  <span className="muted">{t.blurb}</span>
                  {l && <span className="pen subject-theme-fit">{country.name}: {l.text}</span>}
                  <span className="text-link subject-theme-go">Open the map <ArrowRight size={16} aria-hidden="true" /></span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {RELATED[sec.name].length > 0 && (
        <section className="container section" style={{ paddingTop: 0 }} aria-labelledby="related-h">
          <h2 id="related-h">Play and compare</h2>
          <ul className="chip-links">{RELATED[sec.name].map((r) => <li key={r.to}><Link to={r.to}>{r.label}</Link></li>)}</ul>
        </section>
      )}

      <section className="container section" style={{ paddingTop: 0, paddingBottom: 'var(--space-16)' }} aria-labelledby="more-h">
        <h2 id="more-h">Other subjects</h2>
        <ul className="chip-links">
          <li><Link to="/history">History</Link></li>
          {others.map((s) => <li key={s.id}><Link to={`/${s.id}`}>{s.name}</Link></li>)}
        </ul>
      </section>
    </>
  );
}
