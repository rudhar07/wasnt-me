'use client';

import type { PlayerView } from '@wasnt-me/engine';
import { useCallback, useEffect, useRef, useState } from 'react';
import { momentsFrom, type Moment } from './moments';

/**
 * A queued moment older than this is dropped instead of played late. Longer than any one moment
 * runs: a theory nobody could answer arrives with its answer, which has to wait out the whole case
 * file. At the case file's own 1.5s the "Nobody had one" stamp had always just gone stale.
 */
const STALE_MS = 2500;

interface Queue {
  current: Moment | null;
  next: { moment: Moment; at: number } | null;
}

/**
 * The one table moment to show right now. Only entries that arrive while the page is open
 * count (never old ones on load or reload). At most one plays, with one waiting behind it:
 * a newer arrival replaces the waiting one, and an accusation cuts straight in.
 */
export function useTableMoments(game: PlayerView): { moment: Moment | null; done: (seq: number) => void } {
  const seen = useRef<{ gameId: string; seq: number } | null>(null);
  const [queue, setQueue] = useState<Queue>({ current: null, next: null });

  useEffect(() => {
    const last = game.log.at(-1)?.seq ?? 0;
    const prev = seen.current;
    seen.current = { gameId: game.gameId, seq: last };
    if (!prev || prev.gameId !== game.gameId) {
      setQueue({ current: null, next: null });
      return;
    }
    const fresh = game.log.filter((e) => e.seq > prev.seq);
    // Nobody is watching a background tab: don't save moments up to play stale on the way back.
    if (!fresh.length || document.visibilityState === 'hidden') return;
    // The theorist gets their own answer in the shown-card dialog (the card itself, or nobody):
    // playing the table's version underneath would run two animations at once. Their own theory's
    // case file is skipped too: the THEORY OUT stamp on their action bar already says it went in,
    // and the big folder in the middle of the screen covered the board, the notebook and the bar's
    // "waiting for…" line while their clock ran.
    const me = game.me?.id;
    const moments = momentsFrom(game, fresh).filter(
      (m) => !(me && ((m.kind === 'shown' && m.to === me) || ((m.kind === 'nobody' || m.kind === 'theory') && m.player === me))),
    );
    if (!moments.length) return;
    setQueue((q) => {
      let { current, next } = q;
      const now = Date.now();
      for (const m of moments) {
        if (!current) current = m;
        else if (m.kind === 'accused') {
          current = m;
          next = null;
        } else next = { moment: m, at: now };
      }
      return { current, next };
    });
  }, [game]);

  const done = useCallback((seq: number) => {
    setQueue((q) => {
      if (q.current?.seq !== seq) return q;
      const next = q.next && Date.now() - q.next.at < STALE_MS ? q.next.moment : null;
      return { current: next, next: null };
    });
  }, []);

  return { moment: queue.current, done };
}
