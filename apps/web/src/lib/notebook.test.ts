import { createGame, DEFAULT_SETTINGS, getCase, holds, seededRng, viewFor, type Clue, type GameState, type Settings } from '@wasnt-me/engine';
import { describe, expect, it } from 'vitest';
import { ANSWER_COL, autoMarks, cellKey, theoryOnTable, tipRuledOut } from './notebook';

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

describe('tipRuledOut', () => {
  it('rules out both cards of "it wasn’t X, and it wasn’t Y"', () => {
    const view = withTips([{ type: 'DOUBLE_NO', category: 'who', cards: [who.cards[0]!.id, who.cards[1]!.id], sender: '@ops-bot' }]);
    expect(tipRuledOut(view).map((t) => t.cards)).toEqual([[who.cards[0]!.id, who.cards[1]!.id]]);
  });

  it('rules out every card a trait tip excludes, and only those', () => {
    const clue: Clue = { type: 'ATTRIBUTE', category: attrCat.id, attr: attr.id, value: true, sender: '@ops-bot' };
    const out = tipRuledOut(withTips([clue]))[0]!.cards;
    for (const card of attrCat.cards) expect(out.includes(card.id)).toBe(!holds(clue, { [attrCat.id]: card.id }, c));
    expect(out.length).toBeGreaterThan(0);
    expect(out.length).toBeLessThan(attrCat.cards.length);
  });

  it('rules out every card left off an "it was one of these" shortlist', () => {
    const list = [who.cards[1]!.id, who.cards[3]!.id, who.cards[4]!.id];
    const out = tipRuledOut(withTips([{ type: 'ONE_OF', category: 'who', cards: list, sender: '@ops-bot' }]))[0]!.cards;
    expect(out).toEqual(who.cards.map((k) => k.id).filter((id) => !list.includes(id)));
  });

  it('rules out the pivot and everything after it for "it happened before …"', () => {
    const when = c.categories.find((k) => k.ordered)!;
    const view = withTips([{ type: 'TIME_ORDER', category: when.id, card: when.cards[2]!.id, before: true, sender: '@on-call' }], { includeOptional: true });
    expect(tipRuledOut(view)[0]!.cards).toEqual(when.cards.slice(2).map((k) => k.id));
  });

  it('leaves tips that tie two categories to the player', () => {
    const a = { category: 'who', card: who.cards[0]!.id };
    const b = { category: c.categories[1]!.id, card: c.categories[1]!.cards[0]!.id };
    const view = withTips([
      { type: 'PAIR_NOT', a, b, sender: '@ops-bot' },
      { type: 'IF_THEN', a, b, sender: '@cofounder' },
      {
        type: 'EITHER',
        a: { category: 'who', attr: who.attributes[0]!.id, value: true },
        b: { category: c.categories[1]!.id, attr: c.categories[1]!.attributes[0]!.id, value: false },
        sender: '@on-call',
      },
    ]);
    expect(tipRuledOut(view)).toEqual([]);
  });

  it('ignores a tip about a category switched off for this game', () => {
    const opt = c.categories.find((k) => k.optional);
    if (!opt) return;
    const view = withTips([{ type: 'DOUBLE_NO', category: opt.id, cards: [opt.cards[0]!.id, opt.cards[1]!.id], sender: '@ops-bot' }], { includeOptional: false });
    expect(tipRuledOut(view)).toEqual([]);
  });

  it('has nothing for a spectator', () => {
    expect(tipRuledOut(viewFor(newGame(), null))).toEqual([]);
  });
});

describe('autoMarks and tips', () => {
  const tip: Clue = { type: 'DOUBLE_NO', category: 'who', cards: [who.cards[0]!.id, who.cards[1]!.id], sender: '@ops-bot' };

  it('Rookie crosses out what a tip proves under Answer?', () => {
    const marks = autoMarks(withTips([tip]), 'rookie');
    expect(marks[cellKey(who.cards[0]!.id, ANSWER_COL)]).toBe('x');
    expect(marks[cellKey(who.cards[1]!.id, ANSWER_COL)]).toBe('x');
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
