import { createGame, DEFAULT_SETTINGS, getCase, holds, seededRng, viewFor, type Clue, type GameState, type Settings } from '@wasnt-me/engine';
import { describe, expect, it } from 'vitest';
import type { GameEvent, PlayerView, Selection } from '@wasnt-me/engine';
import { ANSWER_COL, autoMarks, cellKey, theoryOnTable } from './notebook';

const ids = ['p1', 'p2', 'p3'];

function newGame(over: Partial<Settings> = {}): GameState {
  return createGame(
    { ...DEFAULT_SETTINGS, ...over },
    ids.map((id) => ({ id, name: `N${id}`, avatar: { emoji: '🦊', color: '#FF5A36' } })),
    seededRng(5),
    1000,
  );
}

/** A game whose first player holds exactly these tips. */
function withTips(clues: Clue[], over: Partial<Settings> = {}) {
  const s = newGame(over);
  s.players[0]!.clues = clues;
  return viewFor(s, 'p1');
}

const c = getCase(DEFAULT_SETTINGS.caseId);
const who = c.categories.find((k) => k.id === 'who')!;
const attrCat = c.categories.find((k) => k.attributes.length > 0)!;
const attr = attrCat.attributes[0]!;

describe('autoMarks and tips', () => {
  const tip: Clue = { type: 'DOUBLE_NO', category: 'who', cards: [who.cards[0]!.id, who.cards[1]!.id], sender: '@ops-bot' };

  it('Rookie leaves tips for the player to mark too: only your hand and shown cards mark themselves', () => {
    const view = withTips([tip]);
    const marks = autoMarks(view, 'rookie');
    for (const id of tip.cards) if (!view.me!.hand.includes(id)) expect(marks[cellKey(id, ANSWER_COL)]).toBeUndefined();
  });

  it('Detective leaves tips for the player to note', () => {
    const view = withTips([tip]);
    const marks = autoMarks(view, 'detective');
    for (const id of tip.cards) if (!view.me!.hand.includes(id)) expect(marks[cellKey(id, ANSWER_COL)]).toBeUndefined();
  });
});

describe('theoryOnTable', () => {
  it('is empty once the game is over, though the last theory stays in the view', () => {
    const view = withTips([]);
    const theory = Object.fromEntries(view.categories.map((cat) => [cat, c.categories.find((k) => k.id === cat)!.cards[0]!.id]));
    const last = { theorist: 'p1', theory, disprover: null, card: null };
    expect(theoryOnTable({ ...view, phase: 'POST_THEORY', lastTheory: last }).size).toBe(view.categories.length);
    expect(theoryOnTable({ ...view, phase: 'GAME_OVER', lastTheory: last }).size).toBe(0);
  });
});

describe('autoMarks during a game', () => {
  // Three players, six cards each, four categories (When included): p1 is "me".
  const state = newGame({ includeOptional: true });
  const hand = (id: string) => state.players.find((p) => p.id === id)!.hand;
  const answer = state.answer;
  const cats = c.categories.filter((k) => state.categories.includes(k.id));
  const theirs = (p: string, cat: string) => cats.find((k) => k.id === cat)!.cards.map((k) => k.id).find((id) => hand(p).includes(id));

  /** p1's view with these events appended to the log (and anything else overridden). */
  function view(events: GameEvent[], over: Partial<PlayerView> = {}): PlayerView {
    const v = viewFor(state, 'p1');
    let seq = v.log.length;
    return { ...v, log: [...v.log, ...events.map((event) => ({ seq: seq++, turn: 1, event }))], ...over } as PlayerView;
  }
  /** A theory made of these cards (one per category), and the events that answered it. */
  const theory = (ids: string[]): Selection => Object.fromEntries(state.categories.map((cat, i) => [cat, ids[i]!]));

  it('Rookie marks a card shown to you (who has it, and out of the answer); Detective leaves it to you', () => {
    const card = hand('p2')[0]!;
    const t = theory(state.categories.map((cat) => (c.categories.find((k) => k.id === cat)!.cards.some((k) => k.id === card) ? card : answer[cat]!)));
    const v = view([
      { type: 'theory', player: 'p1', theory: t },
      { type: 'disproved', by: 'p2', to: 'p1', card },
    ]);
    expect(autoMarks(v, 'rookie')[cellKey(card, 'p2')]).toBe('check');
    expect(autoMarks(v, 'rookie')[cellKey(card, ANSWER_COL)]).toBe('x');
    expect(autoMarks(v, 'detective')[cellKey(card, 'p2')]).toBeUndefined();
  });

  it('autoMarks never fill in deductions from a pass, in either mode', () => {
    const t = theory(state.categories.map((cat) => answer[cat]!));
    const v = view([
      { type: 'theory', player: 'p1', theory: t },
      { type: 'couldNotDisprove', player: 'p2' },
    ]);
    expect(autoMarks(v, 'rookie')[cellKey(t.who!, 'p2')]).toBeUndefined();
    expect(autoMarks(v, 'detective')[cellKey(t.who!, 'p2')]).toBeUndefined();
  });
});
