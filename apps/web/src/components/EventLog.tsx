'use client';

import type { PlayerView } from '@wasnt-me/engine';
import { useEffect, useMemo, useRef } from 'react';
import { describe, type EventLine } from '@/lib/events';

const TONE: Record<EventLine['tone'], string> = {
  normal: '',
  muted: 'text-muted',
  good: 'text-ok',
  bad: 'text-bad',
  private: 'text-ink bg-accent/10 border-l-2 border-accent',
};

export function EventLog({ game }: { game: PlayerView }) {
  const lines = useMemo(() => game.log.map((e) => describe(game, e)).filter((l): l is EventLine => !!l), [game]);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    // Scroll only the log itself (scrollIntoView would also scroll the whole page).
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines.length]);

  return (
    <div className="panel flex min-h-0 flex-1 flex-col">
      <h2 className="panel-title border-b border-line p-3">Incident log</h2>
      <ol ref={list} className="relative min-h-0 flex-1 overflow-y-auto p-2 font-mono text-xs leading-relaxed" aria-live="polite" data-testid="event-log">
        {lines.map((l) => (
          <li key={l.seq} className={`flex gap-2 rounded px-2 py-1 ${TONE[l.tone]}`}>
            <span aria-hidden className="w-5 shrink-0 text-center">
              {l.icon}
            </span>
            <span>
              {l.tone === 'private' && <span className="sr-only">Private: </span>}
              {l.text}
              {l.tone === 'private' && <span className="ml-1 text-[10px] text-accent">🔒 private</span>}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
