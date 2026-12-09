'use client';

import type { PlayerView } from '@wasnt-me/engine';
import { useCallback, useEffect, useRef, useState } from 'react';
import { feedbackFrom, type FeedbackItem } from './feedback';

interface Queue {
  current: FeedbackItem | null;
  next: FeedbackItem | null;
}

/**
 * The one feedback item to show right now. Only entries that arrive while the page is open
 * count (never old ones on load or reload). One shows at a time with at most one waiting
 * behind it: a newer arrival replaces the waiting one.
 */
export function useFeedback(game: PlayerView): { item: FeedbackItem | null; dismiss: (seq: number) => void } {
  const seen = useRef<{ gameId: string; seq: number } | null>(null);
  const [queue, setQueue] = useState<Queue>({ current: null, next: null });

  const arrive = useCallback((item: FeedbackItem) => {
    setQueue((q) => (q.current ? { current: q.current, next: item } : { current: item, next: null }));
  }, []);

  useEffect(() => {
    const last = game.log.at(-1)?.seq ?? 0;
    const prev = seen.current;
    seen.current = { gameId: game.gameId, seq: last };
    if (!prev || prev.gameId !== game.gameId) {
      setQueue({ current: null, next: null });
      return;
    }
    const fresh = game.log.filter((e) => e.seq > prev.seq);
    if (!fresh.length) return;
    for (const item of feedbackFrom(game, fresh)) arrive(item);
  }, [game, arrive]);

  const dismiss = useCallback((seq: number) => {
    setQueue((q) => (q.current?.seq === seq ? { current: q.next, next: null } : q));
  }, []);

  return { item: queue.current, dismiss };
}
