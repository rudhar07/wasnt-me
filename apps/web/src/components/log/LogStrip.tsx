'use client';

import type { PlayerView } from '@wasnt-me/engine';
import { useMemo } from 'react';
import { describe, type EventLine } from '@/lib/events';
import { CardIcon } from '@/lib/cardIcons';
import { Ink } from '@/components/icons/Ink';

/** The strip's height in px: one line, with room for the 44px Expand button. */
export const STRIP_H = 52;

const TONE: Record<EventLine['tone'], string> = {
  normal: '',
  muted: 'text-muted',
  good: 'text-ok',
  bad: 'text-bad',
  private: 'text-ink',
};

/**
 * The desktop incident log folded down to one line, for windows too short to show the whole board
 * above the full log (a 1280x800 or 1366x768 laptop): the title, the newest line, and Expand to
 * open the log again. Visual only: the full log stays on the page for screen readers.
 */
export function LogStrip({ game, onExpand }: { game: PlayerView; onExpand: () => void }) {
  // The newest event, not the "Turn 3 · Arjun" chapter break.
  const last = useMemo(() => {
    for (let i = game.log.length - 1; i >= 0; i--) {
      const l = describe(game, game.log[i]!);
      if (l && l.icon !== 'turn') return { ...l, icon: l.icon };
    }
    return null;
  }, [game]);

  return (
    // The same lighter inks as the full log: the desk's own fall under 4.5:1 on the folder.
    <div
      className="case-folder hidden min-h-0 flex-1 items-center gap-3 px-3 [--color-accent-text:#efa08a] [--color-bad:#efa08a] [--color-muted:#c2b496] [--color-ok:#8fcb9f] lg:flex">
      <h2 aria-hidden className="panel-title shrink-0">
        Incident log
      </h2>
      <p aria-hidden className={`flex min-w-0 flex-1 items-center gap-2 font-ui text-[13px] ${last ? TONE[last.tone] : 'text-muted'}`}>
        {last && (
          <span className="flex w-5 shrink-0 justify-center">
            {last.card ? <CardIcon cardId={last.card} size={15} /> : <Ink name={last.icon} size={15} />}
          </span>
        )}
        <span className="truncate" title={last?.text}>
          {last?.text ?? 'Nothing yet.'}
        </span>
      </p>
      <button type="button" className="btn-ghost shrink-0 px-2.5 py-1 text-xs" aria-label="Expand incident log" aria-expanded={false} onClick={onExpand}>
        <span aria-hidden>▴</span>
        Expand
      </button>
    </div>
  );
}
