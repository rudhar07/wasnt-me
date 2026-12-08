import { prefersFewerAnimations } from './motionPref';

/**
 * A short phone buzz, for physical feedback on taps. Does nothing where vibration isn't
 * supported (iOS Safari, desktops) or when the player asked for reduced motion.
 */
export function buzz(ms = 8): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  if (prefersFewerAnimations()) return;
  try {
    navigator.vibrate(ms);
  } catch {
    // Some browsers throw if vibration is blocked (e.g. before a user gesture); ignore.
  }
}
