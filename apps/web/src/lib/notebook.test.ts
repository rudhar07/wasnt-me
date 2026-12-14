import { createGame, DEFAULT_SETTINGS, getCase, holds, seededRng, viewFor, type Clue, type GameState, type Settings } from '@wasnt-me/engine';
import { describe, expect, it } from 'vitest';
import type { GameEvent, PlayerView, Selection } from '@wasnt-me/engine';
import { ANSWER_COL, autoMarks, cellKey, deduceMarks, logsRuledOut, theoryOnTable, tipRuledOut } from './notebook';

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

describe('deduceMarks (Rookie: what follows for certain)', () => {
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
  const m = (v: PlayerView, card: string, col: string) => deduceMarks(v)[cellKey(card, col)];
  /** A theory made of these cards (one per category), and the events that answered it. */
  const theory = (ids: string[]): Selection => Object.fromEntries(state.categories.map((cat, i) => [cat, ids[i]!]));

  it('turns a pass into ✗s for every card of the theory in that player’s column', () => {
    const t = theory(state.categories.map((cat) => answer[cat]!));
    const v = view([
      { type: 'theory', player: 'p1', theory: t },
      { type: 'couldNotDisprove', player: 'p2' },
      { type: 'couldNotDisprove', player: 'p3' },
      { type: 'nobodyDisproved', player: 'p1' },
    ]);
    for (const id of Object.values(t)) {
      expect(m(v, id, 'p2')).toBe('x');
      expect(m(v, id, 'p3')).toBe('x');
      // Nobody else can hold it, and it isn't mine: it's the answer.
      expect(m(v, id, ANSWER_COL)).toBe('check');
    }
  });

  it('leaves passes as hints in Leaker mode, unless you are the Leaker', () => {
    const t = theory(state.categories.map((cat) => answer[cat]!));
    const events: GameEvent[] = [
      { type: 'theory', player: 'p1', theory: t },
      { type: 'couldNotDisprove', player: 'p2' },
    ];
    const base = view(events);
    const leaker = view(events, { leakerMode: true });
    expect(m(leaker, t.who!, 'p2')).toBeUndefined();
    expect(m({ ...leaker, me: { ...leaker.me!, isLeaker: true } }, t.who!, 'p2')).toBe('x');
    expect(m(base, t.who!, 'p2')).toBe('x');
  });

  it('crosses a card shown to you out of everyone else’s column', () => {
    const card = hand('p2')[0]!;
    const t = theory(state.categories.map((cat) => (c.categories.find((k) => k.id === cat)!.cards.some((k) => k.id === card) ? card : answer[cat]!)));
    const v = view([
      { type: 'theory', player: 'p1', theory: t },
      { type: 'disproved', by: 'p2', to: 'p1', card },
    ]);
    expect(m(v, card, 'p2')).toBe('check');
    expect(m(v, card, 'p3')).toBe('x');
    expect(m(v, card, ANSWER_COL)).toBe('x');
    // Your own column only ever gets its ticks.
    expect(m(v, card, 'p1')).toBeUndefined();
    expect(m(v, hand('p1')[0]!, 'p1')).toBe('check');
  });

  it('marks the last card not crossed out in a category as the answer', () => {
    const who = cats.find((k) => k.id === 'who')!.cards.map((k) => k.id);
    const rest = who.filter((id) => id !== answer.who && !hand('p1').includes(id));
    // A tip that rules out every other "who" card still in play.
    const tips = rest.length ? [{ type: 'ONE_OF' as const, category: 'who', cards: [answer.who!], sender: '@ops-bot' }] : [];
    const s2 = structuredClone(state);
    s2.players[0]!.clues = tips;
    const v = viewFor(s2, 'p1');
    const out = deduceMarks(v);
    expect(out[cellKey(answer.who!, ANSWER_COL)]).toBe('check');
    // And the answer is in nobody's hand.
    expect(out[cellKey(answer.who!, 'p2')]).toBe('x');
  });

  it('a player whose whole hand is found holds nothing else', () => {
    const events: GameEvent[] = [];
    // p2 shows p1 every one of their six cards over six theories.
    for (const card of hand('p2')) {
      const t = theory(state.categories.map((cat) => (c.categories.find((k) => k.id === cat)!.cards.some((k) => k.id === card) ? card : answer[cat]!)));
      events.push({ type: 'theory', player: 'p1', theory: t }, { type: 'disproved', by: 'p2', to: 'p1', card }, { type: 'turnStarted', player: 'p2', turn: 2 });
    }
    const v = view(events);
    for (const id of hand('p3')) expect(m(v, id, 'p2')).toBe('x');
    for (const id of Object.values(answer)) expect(m(v, id, 'p2')).toBe('x');
  });

  it('a player who could only hold as many cards as their hand count holds them all', () => {
    // p1 knows their own hand; every card of p2 and p3 crossed out of the answer and out of p2's column
    // except p2's own: then those six are p2's and the rest p3's.
    const events: GameEvent[] = [];
    const p3cards = hand('p3');
    // p2 passes on theories naming p3's cards (with answer cards filling the other slots).
    for (const card of p3cards) {
      const t = theory(state.categories.map((cat) => (c.categories.find((k) => k.id === cat)!.cards.some((k) => k.id === card) ? card : answer[cat]!)));
      events.push({ type: 'theory', player: 'p1', theory: t }, { type: 'couldNotDisprove', player: 'p2' }, { type: 'disproved', by: 'p3', to: 'p1', card });
    }
    const v = view(events);
    // p2 passed on every answer card and every p3 card: of the cards left, exactly six could be theirs.
    for (const id of hand('p2')) expect(m(v, id, 'p2')).toBe('check');
  });

  it('a player who showed someone else a card holds the one theory card they could', () => {
    const card = theirs('p2', 'who')!;
    const t = theory(state.categories.map((cat) => (cat === 'who' ? card : answer[cat]!)));
    const events: GameEvent[] = [
      // p2 passed on a theory with the answer cards: they hold none of those.
      { type: 'theory', player: 'p1', theory: theory(state.categories.map((cat) => answer[cat]!)) },
      { type: 'couldNotDisprove', player: 'p2' },
      { type: 'turnStarted', player: 'p2', turn: 2 },
      // Then p2 showed p3 a card from a theory with one of their cards and the answer's others.
      { type: 'theory', player: 'p3', theory: t },
      { type: 'disproved', by: 'p2', to: 'p3' },
    ];
    expect(m(view(events), card, 'p2')).toBe('check');
  });

  it('a wrong accusation rules out its last card once the others are known to be the answer', () => {
    const who = cats.find((k) => k.id === 'who')!.cards.map((k) => k.id);
    const wrongWho = who.find((id) => id !== answer.who && !hand('p1').includes(id))!;
    // Every card but the who is the answer (p2 and p3 passed on them).
    const t = theory(state.categories.map((cat) => answer[cat]!));
    const v = view([
      { type: 'theory', player: 'p1', theory: t },
      { type: 'couldNotDisprove', player: 'p2' },
      { type: 'couldNotDisprove', player: 'p3' },
      { type: 'nobodyDisproved', player: 'p1' },
      { type: 'accused', player: 'p2', accusation: { ...t, who: wrongWho }, correct: false },
    ]);
    expect(m(v, wrongWho, ANSWER_COL)).toBe('x');
  });

  it('a wrong accusation alone rules nothing out', () => {
    const t = theory(state.categories.map((cat) => answer[cat]!));
    const v = view([{ type: 'accused', player: 'p2', accusation: t, correct: false }]);
    for (const id of Object.values(t)) expect(m(v, id, ANSWER_COL)).toBeUndefined();
  });

  it('adds nothing when the facts disagree', () => {
    const card = hand('p2')[0]!;
    const t = theory(state.categories.map((cat) => (c.categories.find((k) => k.id === cat)!.cards.some((k) => k.id === card) ? card : answer[cat]!)));
    const v = view([
      { type: 'theory', player: 'p1', theory: t },
      { type: 'couldNotDisprove', player: 'p2' },
      { type: 'disproved', by: 'p2', to: 'p1', card },
    ]);
    expect(deduceMarks(v)).toEqual({});
  });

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

  it('has nothing for a spectator', () => {
    expect(deduceMarks(viewFor(state, null))).toEqual({});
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

describe('logsRuledOut', () => {
  it('crosses out the cards your own log run rules out, and not another player’s run', () => {
    const v = viewFor(newGame(), 'p1');
    const mine = { seq: 99, turn: 1, event: { type: 'ranLogs', player: 'p1', category: attrCat.id, attr: attr.id, answer: true } as GameEvent };
    const out = logsRuledOut({ ...v, log: [...v.log, mine] });
    expect(out.sort()).toEqual(attrCat.cards.filter((k) => !k.attrs[attr.id]).map((k) => k.id).sort());
    const theirs = { ...mine, event: { ...mine.event, player: 'p2' } as GameEvent };
    expect(logsRuledOut({ ...v, log: [...v.log, theirs] })).toEqual([]);
  });
});
