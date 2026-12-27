import { prefersFewerAnimations } from './motionPref';
import { readStorage } from './storage';
import { storedPref } from './storedPref';

/** Named vibration patterns (ms on, off, on…). Android only: iOS Safari has no navigator.vibrate. */
export const HAPTICS = {
  /** A plain button press. */
  tap: 15,
  /** Your turn just started. */
  yourTurn: 30,
  /** A theory you have to answer: a firmer double knock, since the table waits on you. */
  mustShow: [35, 60, 35],
  /** A card was shown to you: a soft double knock. */
  shown: [20, 40, 20],
  /** The accusation stamp starts inking under a held finger: a light tick. */
  inking: 12,
  /** The rubber stamp lands on an accusation: a firm thud. */
  stamp: 70,
  /** A wrong accusation: three short shakes. */
  wrong: [30, 50, 30, 50, 30],
  /** One tick of a running-out timer (play it once a second). */
  tick: 10,
} as const satisfies Record<string, number | readonly number[]>;

export type HapticKind = keyof typeof HAPTICS;

const vibrationPref = storedPref<boolean>({
  key: 'wm:vibrate',
  fallback: true,
  parse: (raw) => raw !== '0',
  format: (on) => (on ? '1' : '0'),
});

/** Vibration on/off, remembered per browser. On until the player turns it off. */
export const useVibration = vibrationPref.use;

/** A phone or tablet that can buzz. Desktop Chrome has navigator.vibrate too, with nothing to shake. */
export function canVibrate(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && navigator.maxTouchPoints > 0;
}

function vibrate(pattern: number | readonly number[]): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  if (!vibrationPref.read() || prefersFewerAnimations()) return;
  try {
    navigator.vibrate(typeof pattern === 'number' ? pattern : [...pattern]);
  } catch {
    // Some browsers throw if vibration is blocked (e.g. before a user gesture); ignore.
  }
}

/** Sound on? Game-moment buzzes follow the sound switch (same key as lib/sound's setting). */
function soundOn(): boolean {
  return typeof window !== 'undefined' && readStorage('wm:sound') === '1';
}

/**
 * A phone buzz. With a number (or a short pattern): a press tick of that many ms (taps on buttons).
 * With a named kind: that game moment's pattern, only while sound is on. Either way a no-op
 * where vibration isn't supported (iOS Safari, desktops), with Vibration switched off in
 * Settings, or with Fewer animations on.
 */
export function buzz(kind: number | readonly number[] | HapticKind = 8): void {
  if (typeof kind !== 'string') return vibrate(kind);
  if (!soundOn()) return;
  vibrate(HAPTICS[kind]);
}

/** Play one of the named patterns. Same rules as buzz(kind). */
export function haptic(kind: HapticKind): void {
  buzz(kind);
}
