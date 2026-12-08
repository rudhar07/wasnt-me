import { POINTS, type PlayerView } from '@wasnt-me/engine';
import type { Gains } from './useTally';

/**
 * Splits each player's points for the finished game by reason: +3 for solving it, +1 for a right
 * Leaker vote, +2 for a Leaker who fooled the table. If the pieces don't add up to what the game
 * says they scored, that player just gets the total in one go.
 */
export function gainsOf(game: PlayerView): Gains | undefined {
  const scores = game.scores;
  if (!scores) return undefined;
  const out: Gains = {};
  for (const [id, total] of Object.entries(scores)) {
    if (!total) continue;
    const parts: number[] = [];
    if (game.result?.winner === id) parts.push(POINTS.solved);
    const votes = game.vote?.votes;
    if (game.leaker && votes) {
      if (id !== game.leaker && votes[id] === game.leaker) parts.push(POINTS.rightVote);
      if (id === game.leaker) {
        // The Leaker's own vote doesn't count either way.
        const cast = Object.entries(votes).flatMap(([voter, s]) => (voter === game.leaker ? [] : [s]));
        const right = cast.filter((s) => s === game.leaker).length;
        if (cast.length > 0 && right * 2 < cast.length) parts.push(POINTS.leakerFooledTable);
      }
    }
    out[id] = parts.reduce((a, b) => a + b, 0) === total ? parts : [total];
  }
  return out;
}
