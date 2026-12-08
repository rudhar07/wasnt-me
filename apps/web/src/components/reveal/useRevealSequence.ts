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

const playedKey = (gameId: string) => `wasnt-me:reveal-played:${gameId}`;

/** Has this tab already watched the reveal for this game? (Storage can throw in private mode.) */
function alreadyPlayed(gameId: string) {
  try {
    return window.sessionStorage.getItem(playedKey(gameId)) === '1';
  } catch {
    return false;
  }
}

/** Phones set to reduce motion get the final state straight away. */
function prefersStill() {
  try {
    return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function markPlayed(gameId: string) {
  try {
    window.sessionStorage.setItem(playedKey(gameId), '1');
  } catch {
    // Not remembered; it'll just play again next time.
  }
}

/**
 * Steps through the reveal's beats on a timer. A tap, click or key press anywhere skips to the end.
 * It plays once per game: coming back from "View board", or reloading, shows the final state.
 * With reduced motion on, it never plays at all.
 */
export function useRevealSequence(gameId: string, cards: number) {
  const [replay] = useState(() => prefersStill() || alreadyPlayed(gameId));
  const [stage, setStage] = useState<RevealStage>(replay ? 'done' : 'sealed');
  // Skipped (or already seen): everything should snap to its final state rather than play out.
  const [instant, setInstant] = useState(replay);
  const playing = stage !== 'done';

  useEffect(() => {
    if (!playing) return;
    markPlayed(gameId);
    const t = revealTimeline(cards);
    const timers = (['opening', 'dealing', 'verdict', 'done'] as const).map((s) => window.setTimeout(() => setStage(s), t[s] * 1000));
    const skip = () => {
      setInstant(true);
      setStage('done');
    };
    // Capture, so a tap that lands on a button still skips (and still presses the button).
    window.addEventListener('pointerdown', skip, true);
    window.addEventListener('keydown', skip, true);
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener('pointerdown', skip, true);
      window.removeEventListener('keydown', skip, true);
    };
  }, [gameId, cards, playing]);

  /** True once the reveal has reached (or passed) the given beat. */
  const reached = (s: RevealStage) => ORDER.indexOf(stage) >= ORDER.indexOf(s);
  // `replay` never changes after mount, so it's safe to use for motion's `initial` (changing that later stalls animations).
  return { stage, reached, instant, replay };
}
