// Whether a card someone just showed me is a big step for my notes: worth a fist-pump from Alibi
// instead of the usual "a clue!". Built only from what I can see myself (my hand, the face-up
// cards, hands put down by players who left, cards shown to me, and my own crossed-out rows), so
// it never gives anything away.

import type { CardId, LogEntry, PlayerId, PlayerView } from '@wasnt-me/engine';

/** A category is "nearly cracked" once this few of its cards (or fewer) could still be the answer. */
export const NEARLY_CRACKED = 2;

/**
 * True when `card` was still in play and crossing it out leaves its category with at most
 * NEARLY_CRACKED cards that could be the answer.
 */
export function crossesOutALot(categoryCards: readonly CardId[], outBefore: ReadonlySet<CardId>, card: CardId): boolean {
  if (!categoryCards.includes(card) || outBefore.has(card)) return false;
  const left = categoryCards.filter((c) => c !== card && !outBefore.has(c)).length;
  return left <= NEARLY_CRACKED;
}

/**
 * Cards I already knew weren't the answer before log entry `seq`: my hand, the face-up cards,
 * leavers' hands, cards shown to me earlier, and whatever my notes cross out (`notesOut`; the
 * card being shown now is left out of those, since auto-marking may have crossed it already).
 */
export function knownOutBefore(game: PlayerView, seq: number, meId: PlayerId, card: CardId, notesOut?: ReadonlySet<CardId>): Set<CardId> {
  const out = new Set<CardId>([...(game.me?.hand ?? []), ...game.faceUp]);
  for (const p of game.players) for (const c of p.revealedHand ?? []) out.add(c);
  for (const { seq: s, event: e } of game.log) {
    if (s < seq && e.type === 'disproved' && e.to === meId && e.card) out.add(e.card);
  }
  for (const c of notesOut ?? []) if (c !== card) out.add(c);
  return out;
}

/** Whether this log entry is a card shown to me that crosses out a lot (see crossesOutALot). */
export function isBigFind(
  game: PlayerView,
  entry: LogEntry,
  meId: PlayerId,
  categoryOf: (card: CardId) => readonly CardId[] | undefined,
  notesOut?: ReadonlySet<CardId>,
): boolean {
  const e = entry.event;
  if (e.type !== 'disproved' || e.to !== meId || !e.card) return false;
  const cards = categoryOf(e.card);
  if (!cards) return false;
  return crossesOutALot(cards, knownOutBefore(game, entry.seq, meId, e.card, notesOut), e.card);
}
