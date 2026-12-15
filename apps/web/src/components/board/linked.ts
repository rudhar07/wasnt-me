'use client';

import { useSyncExternalStore } from 'react';

/**
 * The card being pointed at (or reached with the keyboard) on the board or in the notebook, so the
 * other one can light up the same card: the board and its notes read as one instrument on a wide
 * screen, where both are in sight. Kept outside React state so pointing at a card re-renders only
 * the two cards involved, not the whole game screen.
 */
export type Link = { card: string; from: 'board' | 'notebook' } | null;

let current: Link = null;
const listeners = new Set<() => void>();

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

function set(next: Link) {
  if (next?.card === current?.card && next?.from === current?.from) return;
  current = next;
  listeners.forEach((l) => l());
}

/** Points at a card from one side. */
export function linkCard(card: string, from: 'board' | 'notebook'): void {
  set({ card, from });
}

/** Stops pointing at a card (only if it's still the one pointed at, so a later point isn't lost). */
export function unlinkCard(card: string): void {
  if (current?.card === card) set(null);
}

export function currentLink(): Link {
  return current;
}

/** Hears every change of the card pointed at. */
export const onLinkChange = subscribe;

/** Which side is pointing at this card right now, if any. */
export function useLinked(card: string): 'board' | 'notebook' | null {
  return useSyncExternalStore(
    subscribe,
    () => (current?.card === card ? current.from : null),
    () => null,
  );
}
