/**
 * Where each card goes in the rematch reshuffle: scattered over the table, swept into one pile,
 * cut into two halves that riffle back together, then fanned out. Card backs only, so nothing
 * about anyone's old hand is shown.
 */

export const RESHUFFLE_MS = 1100;
export const RESHUFFLE_CARDS = 10;

export interface ShuffleCard {
  /** Where it lies on the old table, in px from the middle of the screen. */
  from: { x: number; y: number; rotate: number };
  /** Which half of the cut it goes to: -1 left, 1 right. */
  side: -1 | 1;
  /** Its place in the riffled pile, from the bottom (0) up. */
  order: number;
  /** Its angle in the closing fan, in degrees. */
  fan: number;
}

/** A small, repeatable shuffle of numbers in [0, 1) (mulberry32), so a layout is the same each time for a seed. */
function rand(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Lay out `n` cards for a screen `width` × `height`. Scattered cards stay inside the middle of the
 * screen (never further than 420px out), the halves alternate as they riffle back together, and
 * the fan spreads evenly over about 70 degrees.
 */
export function reshuffleLayout(n: number, width: number, height: number, seed = 1): ShuffleCard[] {
  const r = rand(seed);
  const spreadX = Math.min(420, width * 0.38);
  const spreadY = Math.min(320, height * 0.3);
  const span = 70;
  return Array.from({ length: n }, (_, i) => {
    const side: -1 | 1 = i % 2 ? 1 : -1;
    return {
      from: {
        x: Math.round((r() * 2 - 1) * spreadX),
        y: Math.round((r() * 2 - 1) * spreadY),
        rotate: Math.round((r() * 2 - 1) * 40),
      },
      side,
      // Left half is the even cards, right half the odd ones: dropping them in index order
      // alternates left, right, left… like a real riffle.
      order: i,
      fan: n > 1 ? -span / 2 + (span * i) / (n - 1) : 0,
    };
  });
}
