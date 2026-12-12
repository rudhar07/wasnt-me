// Reads theories and their answers back out of the game log. Public log entries only, plus the
// card a player was shown themselves (the server already strips it for everyone else).
import { findCard, getCase, type CardId, type PlayerId, type PlayerView, type Selection } from '@wasnt-me/engine';
import { nameOf } from './events';

export type TheoryOutcome =
  | { kind: 'asking' }
  | { kind: 'shown'; by: PlayerId; card: CardId | null }
  | { kind: 'nobody' }
  /** The turn ended with no answer (the theorist left mid-ask). */
  | { kind: 'dropped' };

export interface TheoryRecord {
  seq: number;
  turn: number;
  player: PlayerId;
  theory: Selection;
  /** Players who said they couldn't disprove it, in the order they were asked. */
  passed: PlayerId[];
  outcome: TheoryOutcome;
}

/** Every theory in the log, oldest first, with who passed and how it ended. */
export function theoriesIn(game: PlayerView): TheoryRecord[] {
  const out: TheoryRecord[] = [];
  let cur: TheoryRecord | null = null;
  for (const { seq, turn, event: e } of game.log) {
    if (e.type === 'theory') {
      cur = { seq, turn, player: e.player, theory: e.theory, passed: [], outcome: { kind: 'asking' } };
      out.push(cur);
    } else if (!cur || cur.outcome.kind !== 'asking') continue;
    else if (e.type === 'couldNotDisprove') cur.passed.push(e.player);
    else if (e.type === 'disproved') cur.outcome = { kind: 'shown', by: e.by, card: e.card ?? null };
    else if (e.type === 'nobodyDisproved') cur.outcome = { kind: 'nobody' };
    else if (e.type === 'turnStarted' || e.type === 'gameOver') cur.outcome = { kind: 'dropped' };
  }
  return out;
}

/** The same cards in every category, whatever order they were picked in. */
export function sameTheory(a: Selection, b: Selection, categories: string[]): boolean {
  return categories.every((cat) => a[cat] === b[cat]);
}

/** My earlier theory with exactly these cards, if any (the latest one). */
export function earlierTheory(game: PlayerView, theory: Selection): TheoryRecord | null {
  const me = game.me?.id;
  if (!me) return null;
  const mine = theoriesIn(game).filter((t) => t.player === me && sameTheory(t.theory, theory, game.categories));
  return mine.at(-1) ?? null;
}

/**
 * Who gets asked about a theory, in order: everyone after the theorist going round by seat.
 * Players who have left are skipped, unless they already answered this theory: passed, or
 * showed the card (one who leaves while asked has a card shown for them as they go).
 */
export function askingOrder(game: PlayerView, theorist: PlayerId, passed: PlayerId[]): PlayerId[] {
  const seated = [...game.players].sort((a, b) => a.seat - b.seat);
  const i = seated.findIndex((p) => p.id === theorist);
  if (i < 0) return [];
  const showed = game.lastTheory?.theorist === theorist ? game.lastTheory.disprover : null;
  const order: PlayerId[] = [];
  for (let step = 1; step < seated.length; step++) {
    const p = seated[(i + step) % seated.length]!;
    if (!p.left || passed.includes(p.id) || p.id === showed) order.push(p.id);
  }
  return order;
}

/** How a theory turned out, in a few words for its theorist (or anyone watching). */
export function outcomeText(game: PlayerView, t: TheoryRecord): string {
  const me = game.me?.id ?? null;
  const o = t.outcome;
  if (o.kind === 'asking') return 'Still asking…';
  if (o.kind === 'nobody') return 'Nobody showed a card';
  if (o.kind === 'dropped') return 'No answer';
  const card = o.card ? findCard(getCase(game.caseId), o.card) : null;
  const to = t.player === me ? 'you' : nameOf(game, t.player, me);
  return card ? `${nameOf(game, o.by, me)} showed ${to} ${card.name}` : `${nameOf(game, o.by, me)} showed ${to} a card`;
}
