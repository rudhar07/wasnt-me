import type { CaseRecord } from '../score/memory';

/**
 * How many cases in a row `winner` has now cracked in this room, counting the one just finished
 * (case number `n`). Worked out from the cases this tab saw end (`cases`, from sessionStorage), going
 * back from this one while the numbers run on with no gap and the same person cracked each. Someone
 * else winning, or a case that went cold or was dropped (no winner), ends it.
 *
 * A tab that joined late has no history to go on: then only a clean sweep (they've won every case
 * the room has played, `wins === n`) is certainly a streak, so that counts too.
 */
export function winStreak(cases: CaseRecord[], n: number, winner: string | null, wins: number): number {
  if (!winner || n < 1) return 0;
  const byN = new Map(cases.filter((r) => r.n !== n).map((r) => [r.n, r.winner]));
  byN.set(n, winner);
  let run = 0;
  for (let k = n; k >= 1 && byN.get(k) === winner; k--) run++;
  const sweep = wins === n ? n : 0;
  return Math.max(run, sweep);
}
