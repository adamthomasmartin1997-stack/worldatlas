import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy } from 'lucide-react';
import { PageHeader } from '../components/ui';
import { useData } from '../components/useData';
import { getCountry } from '../data/countries';

type Kind = 'mismatch' | 'dated' | 'claim';
interface Finding { where: string; text: string; flags: { kind: Kind; why: string }[] }
interface Piece { id: string; iso: string; section: string; status: 'draft' | 'reviewed'; words: number; findings: Finding[] }
interface ReviewFile { checked: string; summary: { pieces: number; reviewed: number; words: number; mismatch: number; dated: number; claim: number }; pieces: Piece[] }

const KIND_LABEL: Record<Kind, string> = { mismatch: 'Disagrees with our data', dated: 'Could go out of date', claim: 'Record or superlative' };
const KIND_TAG: Record<Kind, string> = { mismatch: 'tag-coral', dated: 'tag-sun', claim: 'tag' };
const STORE = 'ww-content-review';

function useTicks() {
  const [ticks, setTicks] = useState<Set<string>>(() => {
    try { return new Set(JSON.parse(localStorage.getItem(STORE) ?? '[]') as string[]); } catch { return new Set(); }
  });
  useEffect(() => { localStorage.setItem(STORE, JSON.stringify([...ticks])); }, [ticks]);
  const toggle = (id: string) => setTicks((t) => { const n = new Set(t); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return { ticks, toggle };
}

const pagePath = (p: Piece) => (p.section === 'profile' ? `/countries/${p.iso}` : `/countries/${p.iso}/${p.section}`);
const sectionName = (s: string) => (s === 'profile' ? 'Profile' : s[0].toUpperCase() + s.slice(1));

/**
 * A working page for the person checking the drafts: every written piece, what the checker
 * (scripts/check-content.mjs) flagged in it, and a tick to say "checked against sources".
 * Ticks stay in this browser; "Copy checked list" hands them to scripts/mark-reviewed.mjs.
 */
export function ContentReview() {
  const file = useData<ReviewFile>('content-review.json');
  const { ticks, toggle } = useTicks();
  const [kinds, setKinds] = useState<Set<Kind>>(new Set(['mismatch', 'dated', 'claim']));
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);

  const groups = useMemo(() => {
    if (!file) return [];
    const m = new Map<string, Piece[]>();
    for (const p of file.pieces) m.set(p.iso, [...(m.get(p.iso) ?? []), p]);
    const q = query.trim().toLowerCase();
    return [...m.entries()]
      .map(([iso, pieces]) => ({ iso, name: getCountry(iso)?.name ?? iso.toUpperCase(), pieces, mismatches: pieces.reduce((n, p) => n + p.findings.filter((f) => f.flags.some((x) => x.kind === 'mismatch')).length, 0) }))
      .filter((g) => !q || g.name.toLowerCase().includes(q))
      .sort((a, b) => b.mismatches - a.mismatches || a.name.localeCompare(b.name));
  }, [file, query]);

  if (!file) return <div className="container section"><p className="muted" role="status">Loading the checker's report…</p></div>;
  const s = file.summary;
  const done = file.pieces.filter((p) => p.status === 'reviewed' || ticks.has(p.id)).length;
  const newTicks = [...ticks].filter((id) => file.pieces.some((p) => p.id === id && p.status !== 'reviewed'));
  const copy = async () => {
    await navigator.clipboard.writeText(JSON.stringify(newTicks.sort(), null, 1));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const toggleKind = (k: Kind) => setKinds((ks) => { const n = new Set(ks); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  return (
    <>
      <PageHeader crumbs={[{ to: '/data', label: 'Data' }, { to: '/data/sources', label: 'Sources & licences' }, { label: 'Checking the drafts' }]} title="Checking the drafts">
        <p>Every written page on Worldwise starts as a draft. A person checks each fact against a source, then ticks it here. The checker has already compared the text with our own data and marked the sentences that most need a look.</p>
      </PageHeader>

      <section className="container section" style={{ paddingTop: 0 }} aria-labelledby="sum-h">
        <h2 id="sum-h" className="sr-only">Summary</h2>
        <ul className="review-stats">
          <li><strong>{done}</strong> of {s.pieces} pieces checked</li>
          <li><strong>{s.mismatch}</strong> {KIND_LABEL.mismatch.toLowerCase()}</li>
          <li><strong>{s.dated}</strong> sentences that {KIND_LABEL.dated.toLowerCase()}</li>
          <li><strong>{s.claim}</strong> records or superlatives</li>
        </ul>
        <p className="source-note">Checker last run {file.checked} on {s.words.toLocaleString('en-GB')} words. Ticks are saved in this browser only.</p>
        <div className="review-tools">
          <label className="lang-select"><span>Find a country</span><input className="input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Type a country…" /></label>
          <ul className="chip-links" aria-label="Show these flags">
            {(Object.keys(KIND_LABEL) as Kind[]).map((k) => (
              <li key={k}><button type="button" className={kinds.has(k) ? 'on' : undefined} aria-pressed={kinds.has(k)} onClick={() => toggleKind(k)}>{KIND_LABEL[k]}</button></li>
            ))}
          </ul>
          <button type="button" className="btn btn-primary" onClick={copy} disabled={!newTicks.length}>
            {copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />} {copied ? 'Copied' : `Copy checked list (${newTicks.length})`}
          </button>
        </div>
        <p className="muted">Paste the list into a file and run <code>node scripts/mark-reviewed.mjs list.json</code>, or send it to Claude, to mark those pages as checked on the site.</p>
      </section>

      <section className="container section" style={{ paddingTop: 0, paddingBottom: 'var(--space-16)' }} aria-label="Countries">
        {groups.map((g) => <CountryGroup key={g.iso} g={g} ticks={ticks} toggle={toggle} kinds={kinds} />)}
      </section>
    </>
  );
}

/** One country's pieces. Its findings are only drawn once it is opened, as there are thousands. */
function CountryGroup({ g, ticks, toggle, kinds }: { g: { iso: string; name: string; pieces: Piece[]; mismatches: number }; ticks: Set<string>; toggle: (id: string) => void; kinds: Set<Kind> }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="card review-country" onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary>
        <span className="review-name">{g.name}</span>
        <span className="muted">{g.pieces.filter((p) => p.status === 'reviewed' || ticks.has(p.id)).length} of {g.pieces.length} checked</span>
        {g.mismatches > 0 && <span className="tag tag-coral">{g.mismatches} to fix</span>}
      </summary>
      {open && g.pieces.map((p) => {
        const shown = p.findings.map((f) => ({ ...f, flags: f.flags.filter((x) => kinds.has(x.kind)) })).filter((f) => f.flags.length);
        const reviewed = p.status === 'reviewed';
        return (
          <div key={p.id} className="review-piece">
            <div className="review-piece-head">
              <h3><Link to={pagePath(p)}>{sectionName(p.section)}</Link> <span className="muted">{p.words} words</span></h3>
              <label className="review-tick">
                <input type="checkbox" checked={reviewed || ticks.has(p.id)} disabled={reviewed} onChange={() => toggle(p.id)} />
                {reviewed ? 'Checked and live' : 'Checked against sources'}
              </label>
            </div>
            {shown.length ? (
              <ul className="review-findings">
                {shown.map((f, i) => (
                  <li key={i}>
                    <p>{f.text}</p>
                    <p className="review-why">{f.flags.map((x, j) => <span key={j}><span className={`tag ${KIND_TAG[x.kind]}`}>{KIND_LABEL[x.kind]}</span> {x.why}</span>)}</p>
                    <p className="source-note">{f.where}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="muted">Nothing flagged. Still check every fact before ticking.</p>}
          </div>
        );
      })}
    </details>
  );
}
