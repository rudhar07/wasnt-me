import type { PlayerId, PlayerView } from '@wasnt-me/engine';

/** What the whole table saw a player do when a theory came round to them. Public only. */
export interface TableRecord {
  /** Turns on which they said they couldn't disprove a theory (a Leaker's lie looks just like this). */
  passes: number[];
  /** How many times they showed a card (which card stays secret). */
  showed: number;
}

/**
 * Everyone's public record as answerers, for the Leaker vote. Built only from the public parts of
 * the log: who passed on which turn and how often each showed a card, never which card or a lie flag.
 */
export function tableRecords(game: PlayerView): Map<PlayerId, TableRecord> {
  const out = new Map<PlayerId, TableRecord>();
  const get = (id: PlayerId) => {
    let r = out.get(id);
    if (!r) out.set(id, (r = { passes: [], showed: 0 }));
    return r;
  };
  for (const { event: e, turn } of game.log) {
    if (e.type === 'couldNotDisprove') get(e.player).passes.push(turn);
    // A card picked for someone who had left says nothing about them.
    else if (e.type === 'disproved' && !e.left) get(e.by).showed += 1;
  }
  return out;
}

/**
 * ["Couldn’t disprove ×2", "turns 15, 19"]: a line each, so neither breaks mid-way on a card.
 * The last few turns only, so it fits on a phone.
 */
export function passText(passes: number[]): string[] {
  if (passes.length === 0) return [];
  const shown = passes.slice(-3);
  const turns = `turn${shown.length === 1 ? '' : 's'} ${passes.length > shown.length ? '…' : ''}${shown.join(', ')}`;
  return [`Couldn’t disprove ×${passes.length}`, turns];
}

export function showText(showed: number): string | null {
  return showed > 0 ? `Showed a card ×${showed}` : null;
}

/**
 * The winner's correct accusation came straight from a theory of theirs that nobody could
 * disprove: the same cards, and nobody answered it. Then the game ending early has a plain
 * reason worth one line. Returns that theory's turn, or null.
 */
export function unansweredWin(game: PlayerView): { theoryTurn: number; accusedTurn: number } | null {
  if (game.result?.reason !== 'solved' || !game.result.winner) return null;
  const winner = game.result.winner;
  let last = null as { turn: number; cards: string } | null;
  // Each theory of theirs nobody answered, by its cards, with the first turn that happened.
  const unanswered = new Map<string, number>();
  const key = (sel: Record<string, string | undefined>) => game.categories.map((k) => sel[k] ?? '').join('|');
  for (const { event: e, turn } of game.log) {
    if (e.type === 'theory' && e.player === winner) last = { turn, cards: key(e.theory) };
    else if (e.type === 'theory') last = null;
    else if (e.type === 'nobodyDisproved' && e.player === winner && last && !unanswered.has(last.cards)) unanswered.set(last.cards, last.turn);
    else if (e.type === 'accused' && e.player === winner && e.correct) {
      const theoryTurn = unanswered.get(key(e.accusation));
      return theoryTurn === undefined ? null : { theoryTurn, accusedTurn: turn };
    }
  }
  return null;
}
