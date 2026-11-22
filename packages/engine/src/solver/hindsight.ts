// Hindsight: for each player, the earliest turn at which exactly one answer was consistent
// with what they knew. Replays each player's OWN view of the log.
import { getCase } from '../case';
import { allAnswers } from '../clues';
import type { GameState, PlayerId, Selection } from '../types';
import { viewFor } from '../view';
import { isConsistent } from './consistency';
import { absorb, initialKnowledge } from './knowledge';

export interface HindsightResult {
  player: PlayerId;
  /** First turn at which only one answer fitted what they knew, or null if that never happened. */
  solvableTurn: number | null;
  /** First of their own turns at or after `solvableTurn` (when they could actually have accused). */
  firstChanceTurn: number | null;
  /** Turn of their correct accusation, if they won. */
  accusedTurn: number | null;
  /** Answers still possible for them when the game ended (1 = they had it). */
  remainingAtEnd: number;
  left: boolean;
}

export function hindsightFor(state: GameState, playerId: PlayerId): HindsightResult {
  const c = getCase(state.caseId);
  const view = viewFor(state, playerId);
  const k = initialKnowledge(view);
  let candidates: Selection[] = allAnswers(c, k.categories).filter((s) => isConsistent(k, s, c));
  let solvableTurn: number | null = candidates.length === 1 ? 1 : null;
  let accusedTurn: number | null = null;
  const ownTurns: number[] = [];

  for (const entry of view.log) {
    const e = entry.event;
    if (e.type === 'turnStarted' && e.player === playerId) ownTurns.push(e.turn);
    if (e.type === 'gameOver') break;
    if (e.type === 'accused' && e.correct) {
      if (e.player === playerId) accusedTurn = entry.turn;
      break; // the reveal itself isn't deduction
    }
    if (absorb(k, entry) && candidates.length > 1) {
      candidates = candidates.filter((s) => isConsistent(k, s, c));
      if (candidates.length === 1 && solvableTurn === null) solvableTurn = Math.max(1, entry.turn);
    }
  }

  const firstChanceTurn = solvableTurn === null ? null : (ownTurns.find((t) => t >= solvableTurn) ?? null);
  const player = state.players.find((p) => p.id === playerId);
  return { player: playerId, solvableTurn, firstChanceTurn, accusedTurn, remainingAtEnd: candidates.length, left: !!player?.left };
}

export function hindsight(state: GameState): HindsightResult[] {
  return state.players.map((p) => hindsightFor(state, p.id));
}
