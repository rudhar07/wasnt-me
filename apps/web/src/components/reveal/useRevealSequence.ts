'use client';

import { prefersFewerAnimations } from '@/lib/motionPref';
import { useEffect, useState } from 'react';

/** The beats of the end-of-game reveal, in order. */
export type RevealStage = 'sealed' | 'opening' | 'dealing' | 'verdict' | 'done';

const ORDER: RevealStage[] = ['sealed', 'opening', 'dealing', 'verdict', 'done'];

/** When each beat starts, in seconds from the reveal opening. */
export const OPEN_AT = 0.55;
export const DEAL_AT = 0.85;
/** Gap between one answer card coming out of the file (face-down) and the next. */
export const DEAL_GAP = 0.12;
/** Gap between one answer card turning face-up and the next, and how long a turn takes. */
export const FLIP_GAP = 0.26;
export const FLIP_TIME = 0.4;

/**
 * The reveal's beats: the file opens, the answer cards come out face-down, turn face-up one by
 * one, then the verdict stamp slams down and holds a moment before the report settles.
 */
export function revealTimeline(cards: number) {
  const firstFlip = DEAL_AT + cards * DEAL_GAP + 0.15;
  const flips = Array.from({ length: cards }, (_, i) => firstFlip + i * FLIP_GAP);
  const verdict = (flips.at(-1) ?? DEAL_AT) + FLIP_TIME;
  return { opening: OPEN_AT, dealing: DEAL_AT, flips, verdict, done: verdict + 0.9 };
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

/** Fewer animations (in-app or on the phone) gets the final state straight away. */
function prefersStill() {
  return prefersFewerAnimations();
}

function markPlayed(gameId: string) {
  try {
    window.sessionStorage.setItem(playedKey(gameId), '1');
  } catch {
    // Not remembered; it'll just play again next time.
  }
}

/**
 * A tap that skips the reveal must not also press a button that was still hidden under it: skipping
 * shows that block straight away, so the click that follows the tap would land on it. Hidden blocks
 * take no pointer events, so look for them by position, and eat the click if it lands inside one.
 */
function swallowHiddenClick(e: PointerEvent) {
  const hidden = [...document.querySelectorAll('[data-reveal-pending]')].filter((el) => {
    const r = el.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  });
  if (hidden.length === 0) return;
  const eat = (c: Event) => {
    if (!hidden.some((el) => el.contains(c.target as Node))) return;
    c.preventDefault();
    c.stopPropagation();
  };
  const stop = () => {
    window.removeEventListener('click', eat, true);
    window.removeEventListener('pointerdown', next, true);
  };
  // Only the click from this tap: the next tap, or a long press, ends it.
  const next = (n: Event) => n !== e && stop();
  window.addEventListener('click', eat, true);
  window.addEventListener('pointerdown', next, true);
  window.setTimeout(stop, 1500);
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
    const skip = (e: Event) => {
      if (e instanceof PointerEvent) swallowHiddenClick(e);
      setInstant(true);
      setStage('done');
    };
    // Capture, so a tap that lands on a visible button still skips (and still presses the button).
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
