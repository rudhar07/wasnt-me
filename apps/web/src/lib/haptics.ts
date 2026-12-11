import { prefersFewerAnimations } from './motionPref';

/** Named vibration patterns (ms on, off, on…). Android only: iOS Safari has no navigator.vibrate. */
export const HAPTICS = {
  /** A plain button press. */
  tap: 15,
  /** A card was shown to you: a soft double knock. */
  shown: [12, 60, 24],
  /** A wrong accusation: three short shakes. */
  wrong: [30, 50, 30, 50, 30],
  /** One tick of a running-out timer (play it once a second). */
  tick: 10,
} as const satisfies Record<string, number | readonly number[]>;

export type HapticKind = keyof typeof HAPTICS;

function vibrate(pattern: number | readonly number[]): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  if (prefersFewerAnimations()) return;
  try {
    navigator.vibrate(typeof pattern === 'number' ? pattern : [...pattern]);
  } catch {
    // Some browsers throw if vibration is blocked (e.g. before a user gesture); ignore.
  }
}

/**
 * A short phone buzz, for physical feedback on taps. Does nothing where vibration isn't
 * supported (iOS Safari, desktops) or when the player asked for reduced motion.
 */
export function buzz(ms = 8): void {
  vibrate(ms);
}

/** Play one of the named patterns. Same rules as buzz(): a no-op without support or with fewer animations. */
export function haptic(kind: HapticKind): void {
  vibrate(HAPTICS[kind]);
}
