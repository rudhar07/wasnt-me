import type { Rng } from './types';

/** Cryptographically secure RNG (Web Crypto, available in Workers, Node and browsers). */
export function cryptoRng(): Rng {
  const buf = new Uint32Array(1);
  return {
    int(maxExclusive: number): number {
      assertRange(maxExclusive);
      // Rejection sampling to avoid modulo bias.
      const limit = Math.floor(0x1_0000_0000 / maxExclusive) * maxExclusive;
      for (;;) {
        crypto.getRandomValues(buf);
        const x = buf[0]!;
        if (x < limit) return x % maxExclusive;
      }
    },
  };
}

/** Deterministic RNG for tests and replays (sfc32). Not for dealing real games. */
export function seededRng(seed: number): Rng {
  let a = 0x9e3779b9;
  let b = 0x243f6a88;
  let c = 0xb7e15162;
  let d = seed >>> 0;
  const next = (): number => {
    a >>>= 0;
    b >>>= 0;
    c >>>= 0;
    d >>>= 0;
    let t = (a + b) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0;
    t = (t + d) | 0;
    c = (c + t) | 0;
    return t >>> 0;
  };
  for (let i = 0; i < 16; i++) next();
  return {
    int(maxExclusive: number): number {
      assertRange(maxExclusive);
      return next() % maxExclusive;
    },
  };
}

function assertRange(maxExclusive: number): void {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0 || maxExclusive > 0x1_0000_0000) {
    throw new RangeError(`rng.int: bad range ${maxExclusive}`);
  }
}

/** In-place Fisher–Yates shuffle. Returns the same array. */
export function shuffle<T>(items: T[], rng: Rng): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    const tmp = items[i]!;
    items[i] = items[j]!;
    items[j] = tmp;
  }
  return items;
}

const ID_ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';

export function randomId(rng: Rng, length = 10): string {
  let out = '';
  for (let i = 0; i < length; i++) out += ID_ALPHABET[rng.int(ID_ALPHABET.length)];
  return out;
}

export function pick<T>(items: readonly T[], rng: Rng): T {
  if (items.length === 0) throw new RangeError('pick from empty list');
  return items[rng.int(items.length)]!;
}

/** Deep copy of plain JSON data (game state is always plain JSON). */
export function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
