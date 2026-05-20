import { useEffect, useMemo, useRef, useState } from 'react';

import { Modal } from './ui/Modal.js';

export interface RecentSession {
  sessionId: string;
  projectDir: string;
  jsonlFile: string;
  folderName: string;
  sessionName?: string;
  lastUserPreview?: string;
  sizeKb: number;
  mtimeMs: number;
  isAttached?: boolean;
}

interface SessionPickerProps {
  sessions: RecentSession[];
  onPick: (s: RecentSession) => void;
  onClose: () => void;
  onRefresh?: () => void;
}

function timeAgo(ms: number): string {
  const diff = (Date.now() - ms) / 1000;
  if (diff < 60) return `${Math.round(diff)}s ago`;
  if (diff < 3600) return `${Math.round(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.round(diff / 3600)}h ago`;
  return `${Math.round(diff / 86400)}d ago`;
}

export function SessionPicker({ sessions, onPick, onClose, onRefresh }: SessionPickerProps) {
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
    if (!q) return sessions;
    return sessions.filter(
      (s) =>
        (s.sessionName || '').toLowerCase().includes(q) ||
        s.folderName.toLowerCase().includes(q) ||
        (s.lastUserPreview || '').toLowerCase().includes(q) ||
        s.sessionId.toLowerCase().includes(q),
    );
  }, [sessions, query]);

  return (
    <Modal isOpen onClose={onClose} title="Resume session" className="w-[min(640px,94vw)]">
      <p className="text-xs text-text-muted px-2 mb-2">
        Pick a recent Claude Code session to resume in a new terminal. The character will represent
        that session and supports ▶ dispatch.
      </p>
      <div className="flex gap-2 mb-3">
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name, project, or recent message…"
          className="flex-1 px-3 py-2 text-sm bg-bg-dark border-2 border-border text-text outline-none"
        />
        {onRefresh && (
          <button
            onClick={onRefresh}
            className="px-3 py-2 text-sm bg-btn-bg hover:bg-btn-hover border-2 border-border text-text cursor-pointer"
            title="Re-scan ~/.claude/projects/"
          >
            ↻
          </button>
        )}
      </div>
      <div className="max-h-[60vh] overflow-y-auto pr-1">
        {filtered.length === 0 && (
          <div className="text-text-muted text-sm p-3">
            {sessions.length === 0
              ? 'No sessions found in ~/.claude/projects/. Spawn some via + Agent first.'
              : `No sessions match "${query}".`}
          </div>
        )}
        {filtered.map((s) => (
          <button
            key={s.sessionId}
            onClick={() => onPick(s)}
            className="block w-full text-left px-3 py-2 my-1 bg-btn-bg hover:bg-btn-hover border-2 border-transparent hover:border-accent cursor-pointer"
          >
            <div className="flex justify-between gap-2 items-baseline">
              <code className="text-sm font-bold text-accent-bright truncate">
                {s.sessionName || s.sessionId.slice(0, 8)}
              </code>
              <span className="text-2xs text-text-muted shrink-0">
                {s.folderName} · {s.sizeKb} KB · {timeAgo(s.mtimeMs)}
                {s.isAttached ? ' · ⚡ active' : ''}
              </span>
            </div>
            {s.lastUserPreview && (
              <div className="text-xs text-text-muted mt-1 truncate">› {s.lastUserPreview}</div>
            )}
          </button>
        ))}
      </div>
    </Modal>
  );
}
