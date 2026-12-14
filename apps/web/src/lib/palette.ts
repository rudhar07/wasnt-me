// The desk's red scale and cream, for the few places that need a literal colour rather than a
// CSS variable: motion keyframes (which can't tween var() or color-mix()), canvas confetti, and
// hex-alpha strings. They mirror the tokens in app/globals.css; change both together.

/** Base: fills, primary buttons, string, stamps, pins. (--color-red) */
export const RED = '#a3322a';
/** Red on paper, and the red's own shadows. (--color-red-dark) */
export const RED_DARK = '#82241d';
/** Only red text and icons on the dark desk. (--color-red-light) */
export const RED_LIGHT = '#e07a64';
/** The one cream: light text on the desk and on red. (--color-cream) */
export const CREAM = '#ece3d0';

/** `hex` at opacity `alpha` (0–1), as rgb() so motion can tween it. */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255} / ${alpha})`;
}
