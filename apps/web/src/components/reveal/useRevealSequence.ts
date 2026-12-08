'use client';

import { useEffect, useState } from 'react';

/** The beats of the end-of-game reveal, in order. */
export type RevealStage = 'sealed' | 'opening' | 'dealing' | 'verdict' | 'done';

const ORDER: RevealStage[] = ['sealed', 'opening', 'dealing', 'verdict', 'done'];

/** When each beat starts, in seconds from the reveal opening. */
export const OPEN_AT = 0.55;
export const DEAL_AT = 0.85;
/** Gap between one answer card coming out and the next. */
export const DEAL_GAP = 0.2;

export function revealTimeline(cards: number) {
  const verdict = DEAL_AT + cards * DEAL_GAP + 0.3;
  return { opening: OPEN_AT, dealing: DEAL_AT, verdict, done: verdict + 0.25 };
}

/** Steps through the reveal's beats on a timer. */
export function useRevealSequence(cards: number) {
  const [stage, setStage] = useState<RevealStage>('sealed');

  useEffect(() => {
    const t = revealTimeline(cards);
    const timers = (['opening', 'dealing', 'verdict', 'done'] as const).map((s) => window.setTimeout(() => setStage(s), t[s] * 1000));
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [cards]);

  /** True once the reveal has reached (or passed) the given beat. */
  const reached = (s: RevealStage) => ORDER.indexOf(stage) >= ORDER.indexOf(s);
  return { stage, reached };
}
