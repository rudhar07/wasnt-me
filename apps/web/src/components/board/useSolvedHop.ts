'use client';

import { useState } from 'react';

/**
 * Counts the times `solved` has just turned true (not counting the first render), so the
 * board can play a one-off nudge each time the notes close in on a single answer.
 */
export function useSolvedHop(solved: boolean): number {
  const [prev, setPrev] = useState(solved);
  const [hops, setHops] = useState(0);
  if (solved !== prev) {
    setPrev(solved);
    if (solved) setHops((h) => h + 1);
  }
  return hops;
}
