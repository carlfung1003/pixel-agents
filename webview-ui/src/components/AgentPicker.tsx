import { useEffect, useMemo, useRef, useState } from 'react';

import { Modal } from './ui/Modal.js';

export interface SubagentEntry {
  name: string;
  category: string;
  trigger: string;
  summary: string;
  frequency: string;
}

interface AgentPickerProps {
  agents: SubagentEntry[];
  title: string;
  subtitle?: string;
  onPick: (entry: SubagentEntry) => void;
  onClose: () => void;
}

/** Searchable, category-grouped picker. Used by:
 *   (a) "Run Agent…" button on BottomToolbar → spawn a new terminal preloaded with the trigger
 *   (b) "▶" button on a selected character's overlay → dispatch trigger to that terminal
 */
export function AgentPicker({ agents, title, subtitle, onPick, onClose }: AgentPickerProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return agents;
    return agents.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.trigger.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q),
    );
  }, [agents, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, SubagentEntry[]>();
    for (const a of filtered) {
      const arr = map.get(a.category) ?? [];
      arr.push(a);
      map.set(a.category, arr);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [filtered]);

  return (
    <Modal isOpen onClose={onClose} title={title} className="w-[min(560px,92vw)]">
      {subtitle && <p className="text-xs text-text-muted px-2 mb-2">{subtitle}</p>}
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search by trigger, name, category…"
        className="w-full px-3 py-2 mb-3 text-sm bg-bg-dark border-2 border-border text-text outline-none"
      />
      <div className="max-h-[60vh] overflow-y-auto pr-1">
        {grouped.length === 0 && (
          <div className="text-text-muted text-sm p-3">No agents match "{query}".</div>
        )}
        {grouped.map(([category, entries]) => (
          <div key={category} className="mb-3">
            <div className="text-2xs uppercase tracking-wider text-text-muted border-b border-border pb-1 mb-1">
              {category} ({entries.length})
            </div>
            {entries.map((entry) => (
              <button
                key={entry.name}
                onClick={() => onPick(entry)}
                className="block w-full text-left px-3 py-2 my-1 bg-btn-bg hover:bg-btn-hover border-2 border-transparent hover:border-accent cursor-pointer"
              >
                <div className="flex justify-between gap-2 items-baseline">
                  <code className="text-sm font-bold text-accent-bright">{entry.trigger}</code>
                  <span className="text-2xs text-text-muted">
                    {entry.name} • {entry.frequency}
                  </span>
                </div>
                <div className="text-xs text-text-muted mt-1 truncate">{entry.summary}</div>
              </button>
            ))}
          </div>
        ))}
      </div>
    </Modal>
  );
}
