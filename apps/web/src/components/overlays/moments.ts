// Turns new log entries into "table moments": short animations everyone at the table sees.
// Public information only: a shown card is never identified here, only who showed whom.
import type { CardId, LogEntry, PlayerId, PlayerView } from '@wasnt-me/engine';

export type Moment =
  | { kind: 'theory'; seq: number; player: PlayerId; cards: CardId[]; next: PlayerId | null }
  | { kind: 'shown'; seq: number; by: PlayerId; to: PlayerId }
  /** Nobody could disprove a theory: its cards, which everyone saw already. */
  | { kind: 'nobody'; seq: number; player: PlayerId; cards: CardId[] }
  /** final: the game ended with it, so it plays a short cut and gets out of the reveal's way. */
  | {
      kind: 'accused';
      seq: number;
      player: PlayerId;
      cards: CardId[];
      outcome: 'closed' | 'pip' | 'out';
      /** Turns the accuser now sits out (a PIP); 0 otherwise. */
      turns: number;
      final: boolean;
    };

/** The next player still at the table after `id`, going round by seat. */
export function nextPlayer(game: PlayerView, id: PlayerId): PlayerId | null {
  const seated = [...game.players].sort((a, b) => a.seat - b.seat);
  const i = seated.findIndex((p) => p.id === id);
  if (i < 0) return null;
  for (let step = 1; step < seated.length; step++) {
    const p = seated[(i + step) % seated.length]!;
    if (!p.left) return p.id;
  }
  return null;
}

/** Moments for a batch of fresh log entries, in the order they happened. */
export function momentsFrom(game: PlayerView, fresh: LogEntry[]): Moment[] {
  const out: Moment[] = [];
  fresh.forEach(({ seq, turn, event: e }, i) => {
    // Only the turn on now and the one that just ended: after a dropped connection a whole run of
    // turns arrives at once, and an accusation from several turns back played as if it had just
    // happened ("sits out 2 turns" over a player already back from them). The log has those.
    if (turn < game.turn.number - 1) return;
    if (e.type === 'theory') {
      const cards = game.categories.map((cat) => e.theory[cat]).filter((k): k is CardId => !!k);
      out.push({ kind: 'theory', seq, player: e.player, cards, next: nextPlayer(game, e.player) });
    } else if (e.type === 'disproved') {
      // Deliberately ignores e.card: only the two players involved may know it.
      out.push({ kind: 'shown', seq, by: e.by, to: e.to });
    } else if (e.type === 'nobodyDisproved') {
      // The theory it answers: the last one made before it (maybe in an earlier batch).
      const theory = [...game.log].reverse().find((l) => l.seq < seq && l.event.type === 'theory')?.event;
      if (theory?.type !== 'theory') return;
      const cards = game.categories.map((cat) => theory.theory[cat]).filter((k): k is CardId => !!k);
      out.push({ kind: 'nobody', seq, player: e.player, cards });
    } else if (e.type === 'accused') {
      const cards = game.categories.map((cat) => e.accusation[cat]).filter((k): k is CardId => !!k);
      let outcome: 'closed' | 'pip' | 'out' = 'closed';
      let turns = 0;
      if (!e.correct) {
        const after = fresh.slice(i + 1).find(({ event: f }) => (f.type === 'lockedOut' || f.type === 'pip') && f.player === e.player)?.event;
        const accuser = game.players.find((p) => p.id === e.player);
        const locked = after ? after.type === 'lockedOut' : !!accuser?.lockedOut;
        outcome = locked ? 'out' : 'pip';
        turns = after?.type === 'pip' ? after.turns : (accuser?.pipTurns ?? 0);
      }
      const final = fresh.slice(i + 1).some(({ event: f }) => f.type === 'gameOver') || game.phase === 'GAME_OVER';
      // The game-ending accusation gets its own stamp on the reveal, which covers the table.
      // Playing it here too would run hidden underneath, with its sounds.
      if (final) return;
      out.push({ kind: 'accused', seq, player: e.player, cards, outcome, turns, final });
    }
  });
  return out;
}
