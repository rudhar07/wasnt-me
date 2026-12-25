/** Typing out a line of text, one letter at a time. */

/** Fastest and slowest a letter lands (ms): short lines clatter out, long ones never drag. */
const FASTEST = 18;
const SLOWEST = 42;
/** About how long a whole line takes to type (ms). */
const LINE_MS = 1300;

/** How long each letter of a line `length` long waits after the one before it (ms). */
export function letterDelay(length: number): number {
  if (length <= 0) return SLOWEST;
  return Math.round(Math.min(SLOWEST, Math.max(FASTEST, LINE_MS / length)));
}

/** Every this many letters typed, a key clacks (not every one: a clack per letter is a buzz). */
export const CLACK_EVERY = 3;
