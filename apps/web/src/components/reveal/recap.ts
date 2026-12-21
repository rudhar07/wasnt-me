import type { CardId, PlayerId, PlayerView, Selection } from '@wasnt-me/engine';

/** A card that changed hands in secret: who showed it (or was shown it), on which turn. */
export interface RecapShow {
  turn: number;
  /** The other player: who showed it to you, or who you showed it to. */
  other: PlayerId;
  card: CardId;
}

/** A theory measured against the answer, now that the answer is out. */
export interface RecapTheory {
  turn: number;
  player: PlayerId;
  theory: Selection;
  /** How many of its cards were the answer. */
  right: number;
}

export interface Recap {
  shownToMe: RecapShow[];
  shownByMe: RecapShow[];
  /** Theories nobody could answer: the moments the table learned the most. */
  unanswered: Array<{ turn: number; player: PlayerId; theory: Selection }>;
  /** The winner's closest theory (the first one that got that close). */
  winnerBest: RecapTheory | null;
  /** Your own closest theory, when you didn't win. */
  myBest: RecapTheory | null;
}

/**
 * The case file as this viewer can tell it at game over. Built only from their own view of the
 * log (it already hides other people's secret cards) plus the answer, which is public now.
 */
export function recapOf(game: PlayerView): Recap {
  const me = game.me?.id ?? null;
  const answer = game.answer ?? {};
  const winner = game.result?.reason === 'solved' ? game.result.winner : null;
  const shownToMe: RecapShow[] = [];
  const shownByMe: RecapShow[] = [];
  const unanswered: Recap['unanswered'] = [];
  const best = new Map<PlayerId, RecapTheory>();
  let last: { turn: number; player: PlayerId; theory: Selection } | null = null;
  // The Leaker lied about this theory: it wasn't really unanswered.
  let lied = false;
  for (const { event: e, turn } of game.log) {
    if (e.type === 'theory') {
      last = { turn, player: e.player, theory: e.theory };
      lied = false;
      const right = game.categories.filter((cat) => answer[cat] && e.theory[cat] === answer[cat]).length;
      const prev = best.get(e.player);
      if (!prev || right > prev.right) best.set(e.player, { turn, player: e.player, theory: e.theory, right });
    } else if (e.type === 'disproved' && e.card && me) {
      if (e.to === me) shownToMe.push({ turn, other: e.by, card: e.card });
      else if (e.by === me) shownByMe.push({ turn, other: e.to, card: e.card });
    } else if (e.type === 'couldNotDisprove' && e.lie) {
      lied = true;
    } else if (e.type === 'nobodyDisproved' && last && last.player === e.player && !lied) {
      unanswered.push(last);
    }
  }
  return {
    shownToMe,
    shownByMe,
    unanswered,
    winnerBest: winner ? (best.get(winner) ?? null) : null,
    myBest: me && me !== winner ? (best.get(me) ?? null) : null,
  };
}
