'use client';

/** A suspect's mood: how their face reads on a card, in a reveal or in a reaction. */
export type SuspectMood = 'neutral' | 'smug' | 'sweating' | 'caught';

/**
 * The illustrated mugshot for a suspect ("who") card, drawn in Alibi's style. Returns null for
 * cards that have no portrait (yet), so callers can fall back to their icon art.
 */
export function SuspectPortrait(_props: { cardId: string; mood?: SuspectMood; size?: number; className?: string; title?: string | null }) {
  return null;
}

/** True when `cardId` has an illustrated portrait. */
export function hasPortrait(_cardId: string): boolean {
  return false;
}
