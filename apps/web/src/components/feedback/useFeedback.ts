'use client';

import type { PlayerView } from '@wasnt-me/engine';
import { useCallback, useEffect, useRef, useState } from 'react';
import { feedbackFrom, type FeedbackItem } from './feedback';

/** How long a sheet stays up before it slides away on its own. */
export const FEEDBACK_MS = 2600;

interface Queue {
  current: FeedbackItem | null;
  next: FeedbackItem | null;
}

/**
 * The one feedback item to show right now. Only entries that arrive while the page is open
 * count (never old ones on load or reload). One shows at a time with at most one waiting
 * behind it: a newer arrival replaces the waiting one. `held` keeps it back while a dialog
 * covers the bottom of the screen, so it isn't spent unseen.
 */
export function useFeedback(game: PlayerView, held = false): { item: FeedbackItem | null; dismiss: (seq: number) => void } {
  const seen = useRef<{ gameId: string; seq: number } | null>(null);
  const [queue, setQueue] = useState<Queue>({ current: null, next: null });
  // Delayed arrivals check this, so nothing pops up over the reveal or in a different game.
  const live = useRef({ gameId: game.gameId, over: game.phase === 'GAME_OVER' });
  useEffect(() => {
    live.current = { gameId: game.gameId, over: game.phase === 'GAME_OVER' };
  }, [game.gameId, game.phase]);
  const timers = useRef(new Set<number>());

  const arrive = useCallback((item: FeedbackItem, gameId: string) => {
    if (live.current.gameId !== gameId || live.current.over) return;
    setQueue((q) => (q.current ? { current: q.current, next: item } : { current: item, next: null }));
  }, []);

  // Not cancelled by the next update (bots move fast and would swallow it), only on unmount.
  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach((t) => window.clearTimeout(t));
      pending.clear();
    };
  }, []);

  useEffect(() => {
    const last = game.log.at(-1)?.seq ?? 0;
    const prev = seen.current;
    seen.current = { gameId: game.gameId, seq: last };
    if (!prev || prev.gameId !== game.gameId || game.phase === 'GAME_OVER') {
      setQueue({ current: null, next: null });
      return;
    }
    const fresh = game.log.filter((e) => e.seq > prev.seq);
    if (!fresh.length) return;
    // Within one batch, a later item never jumps ahead of an earlier one still waiting for its
    // animation (a wrong accusation's "Oops" before the "Still on a PIP" that follows it).
    let wait = 0;
    for (const item of feedbackFrom(game, fresh)) {
      wait = Math.max(wait, item.delayMs ?? 0);
      if (!wait) {
        arrive(item, game.gameId);
        continue;
      }
      const t = window.setTimeout(() => {
        timers.current.delete(t);
        arrive(item, game.gameId);
      }, wait);
      timers.current.add(t);
    }
  }, [game, arrive]);

  const dismiss = useCallback((seq: number) => {
    setQueue((q) => (q.current?.seq === seq ? { current: q.next, next: null } : q));
  }, []);

  // Each item gets its own clock; a tap or swipe can end it sooner.
  // While held (a dialog is up), the item waits unseen and its clock doesn't run.
  const current = held ? null : queue.current;
  useEffect(() => {
    if (!current) return;
    const t = window.setTimeout(() => dismiss(current.seq), FEEDBACK_MS);
    return () => window.clearTimeout(t);
  }, [current, dismiss]);

  return { item: current, dismiss };
}
