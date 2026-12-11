import { useId, useState, type ReactNode } from 'react';
import { SlidersHorizontal } from 'lucide-react';

/**
 * Games start straight away on their defaults. The settings sit behind a
 * "Change" button with a one-line summary, so the first question is above the fold.
 */
export function GameSettings({ summary, children }: { summary: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="game-settings">
      <div className="game-settings-bar">
        <SlidersHorizontal size={18} aria-hidden="true" />
        <span>{summary}</span>
        <button type="button" className="text-link" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
          {open ? 'Done' : 'Change'}
        </button>
      </div>
      <div id={id} className="game-settings-panel" hidden={!open}>{children}</div>
    </div>
  );
}
