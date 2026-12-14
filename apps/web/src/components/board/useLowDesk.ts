'use client';

import { useSyncExternalStore } from 'react';

/** A laptop window 900px tall or less (1280x800, 1366x768): the same line where the log shrinks. */
const LOW_DESK = '(min-width: 64rem) and (max-height: 900px)';
/** A phone turned sideways: globals.css's `short` variant. */
const SIDEWAYS = '(orientation: landscape) and (max-height: 500px)';

function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const q = window.matchMedia(query);
      q.addEventListener('change', onChange);
      return () => q.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export function useLowDesk(): boolean {
  return useMedia(LOW_DESK);
}

/** Either kind of screen with height for little more than the board's cards: a short laptop or a sideways phone. */
export function useShortTable(): boolean {
  return useMedia(`${LOW_DESK}, ${SIDEWAYS}`);
}
