'use client';

import { useEffect, useState } from 'react';

/**
 * One shared ticker for every clock on the game screen (top bar, turn note, action bar, Alibi).
 * Each clock used to run its own 250ms timer, started whenever it mounted, so for a moment each
 * second two of them on screen at once could read 10s and 9s. Here they all re-render on the
 * same tick and agree.
 */
const listeners = new Set<() => void>();
let timer: number | undefined;

/** Run `fn` on the shared tick (four times a second) until the returned function is called. */
export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  if (timer === undefined) timer = window.setInterval(() => listeners.forEach((l) => l()), 250);
  return () => {
    listeners.delete(fn);
    if (!listeners.size && timer !== undefined) {
      window.clearInterval(timer);
      timer = undefined;
    }
  };
}

function secondsLeft(deadline: number, clockOffset: number): number {
  return Math.max(0, Math.ceil((deadline - (Date.now() + clockOffset)) / 1000));
}

/** Seconds left until `deadline` (server time), on the shared tick; null with no deadline. */
export function useTurnClock(deadline: number | null, clockOffset: number): number | null {
  // The state only forces re-renders, and only when the whole second shown changes: the tick
  // runs four times a second so a new second shows promptly, but re-rendering every clock's
  // tree on each tick (the top bar, the action bar, Alibi) did three times the work for nothing.
  // The time is still read fresh on every render, so a new deadline never shows a stale,
  // too-high value for the first tick.
  const [, setShown] = useState<number | null>(null);
  useEffect(() => {
    if (deadline === null) return;
    return subscribe(() => setShown(secondsLeft(deadline, clockOffset)));
  }, [deadline, clockOffset]);
  if (deadline === null) return null;
  return secondsLeft(deadline, clockOffset);
}
