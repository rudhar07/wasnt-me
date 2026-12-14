'use client';

import { useSyncExternalStore } from 'react';

/** A laptop window 900px tall or less (1280x800, 1366x768): the same line where the log shrinks. */
const LOW_DESK = '(min-width: 64rem) and (max-height: 900px)';

function subscribe(onChange: () => void) {
  const q = window.matchMedia(LOW_DESK);
  q.addEventListener('change', onChange);
  return () => q.removeEventListener('change', onChange);
}

export function useLowDesk(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(LOW_DESK).matches,
    () => false,
  );
}
