'use client';

import type { Case } from '@wasnt-me/engine';

/**
 * A small floating Start bar for the host, shown only while the big Start button in the hero
 * is scrolled out of view. Its button is named just "Start" so it never doubles up with the
 * main button's name, and while hidden the whole bar is inert and hidden from screen readers.
 */
export function StartPill({ show, c, ready, status, onStart }: { show: boolean; c: Case; ready: boolean; status: string; onStart: () => void }) {
  const icon = c.categories[0]?.cards[0]?.emoji ?? '🕵️';
  return (
    <div
      aria-hidden={!show}
      inert={!show}
      className={`fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 transition-[translate,opacity] duration-300 ease-out sm:inset-x-auto sm:left-1/2 sm:w-[26rem] sm:-translate-x-1/2 ${
        show ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-6 opacity-0'
      }`}
    >
      <div
        className="flex items-center gap-3 rounded-full border-2 border-accent/60 bg-panel/95 py-1.5 pr-1.5 pl-2 backdrop-blur-md"
        style={{ boxShadow: '3px 4px 0 color-mix(in oklab, var(--color-accent) 55%, #000)' }}
      >
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full border-2 border-ink bg-panel-2 text-lg" style={{ rotate: '-6deg' }}>
          {icon}
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate text-sm font-bold">{c.title}</div>
          <div className={`truncate font-mono text-[10px] ${ready ? 'text-ok' : 'text-muted'}`}>{status}</div>
        </div>
        <button className="btn-primary min-h-10 shrink-0 rounded-full px-5" disabled={!ready} onClick={onStart}>
          Start
        </button>
      </div>
    </div>
  );
}
