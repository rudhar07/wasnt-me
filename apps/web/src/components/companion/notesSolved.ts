'use client';

import { useSyncExternalStore } from 'react';

/**
 * Whether my notebook is down to one card in every category, shared from Alibi (who is told by
 * Game) to the action bar, so Accuse can light up when the notes point to one answer.
 */
let solved = false;
const listeners = new Set<() => void>();

export function setNotesSolved(next: boolean): void {
  if (solved === next) return;
  solved = next;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useNotesSolved(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => solved,
    () => false,
  );
}
