import { createGame, DEFAULT_SETTINGS, getCase, seededRng, viewFor, type GameEvent, type GameState, type PlayerView, type Selection } from '@wasnt-me/engine';
import { describe, expect, it } from 'vitest';
import { guidedNotebook } from './guided';
import { ANSWER_COL, applyMark, cellKey, type NotebookData } from './notebook';

const ids = ['p1', 'p2', 'p3'];
const c = getCase(DEFAULT_SETTINGS.caseId);

function newGame(seed = 5): GameState {
  return createGame(
    { ...DEFAULT_SETTINGS, includeOptional: true, notebookMode: 'guided' },
    ids.map((id) => ({ id, name: `N${id}`, avatar: { emoji: '🦊', color: '#FF5A36' } })),
    seededRng(seed),
    1000,
  );
}

describe('guided notebook', () => {
  const state = newGame();
  const hand = (id: string) => state.players.find((p) => p.id === id)!.hand;
  const cats = c.categories.filter((k) => state.categories.includes(k.id));
  const catOf = (card: string) => cats.find((k) => k.cards.some((x) => x.id === card))!.id;

  function view(events: GameEvent[]): PlayerView {
    const v = viewFor(state, 'p1');
    let seq = v.log.length;
    return { ...v, log: [...v.log, ...events.map((event) => ({ seq: seq++, turn: 3, event }))] } as PlayerView;
  }
  const theory = (pick: Record<string, string>): Selection => Object.fromEntries(state.categories.map((cat) => [cat, pick[cat] ?? state.answer[cat]!]));

  it('marks your own hand: yours, nobody else’s, not the answer', () => {
    const g = guidedNotebook(view([]));
    const mine = hand('p1')[0]!;
    expect(g.marks[cellKey(mine, 'p1')]).toBe('check');
    expect(g.marks[cellKey(mine, 'p2')]).toBe('x');
    expect(g.marks[cellKey(mine, ANSWER_COL)]).toBe('x');
  });

  it('a pass crosses those cards off for that player, and says so', () => {
    const t = theory({});
    const g = guidedNotebook(view([{ type: 'theory', player: 'p1', theory: t }, { type: 'couldNotDisprove', player: 'p2' }]));
    for (const card of Object.values(t)) {
      if (hand('p1').includes(card)) continue;
      expect(g.marks[cellKey(card, 'p2')]).toBe('x');
    }
    const who = t.who!;
    if (!hand('p1').includes(who)) expect(g.why[who]).toMatch(/Np2 couldn’t show it \(turn 3\)/);
  });

  it('works out who showed which card when the others are ruled out', () => {
    // p2 showed p3 a card for a theory where p2 can only hold one of the three: the others are
    // the answer's (so nobody holds them).
    const held = hand('p2')[0]!;
    const t = theory({ [catOf(held)]: held });
    // Make the rest of the theory cards provably not p2's: p2 passed on them earlier.
    const others = Object.values(t).filter((id) => id !== held);
    const passT = theory(Object.fromEntries(others.map((id) => [catOf(id), id])));
    const v = view([
      { type: 'theory', player: 'p3', theory: passT },
      { type: 'couldNotDisprove', player: 'p2' },
      { type: 'theory', player: 'p3', theory: t },
      { type: 'disproved', by: 'p2', to: 'p3' },
    ]);
    const g = guidedNotebook(v);
    if (!hand('p1').includes(held)) {
      expect(g.marks[cellKey(held, 'p2')]).toBe('check');
      expect(g.marks[cellKey(held, ANSWER_COL)]).toBe('x');
      expect(g.why[held]).toMatch(/Np2 has it/);
    }
  });

  it('never rules out the real answer', () => {
    for (let seed = 1; seed <= 15; seed++) {
      const s = newGame(seed);
      const g = guidedNotebook(viewFor(s, 'p1'));
      for (const card of Object.values(s.answer)) expect(g.marks[cellKey(card, ANSWER_COL)]).not.toBe('x');
    }
  });

  it('gives a spectator nothing', () => {
    expect(guidedNotebook(viewFor(state, 'nobody')).marks).toEqual({});
  });
});

describe('ticking who holds a card crosses it out of Answer?', () => {
  const empty: NotebookData = { marks: {}, hideRuledOut: false, linkedOut: [] };
  const players = ['p1', 'p2', 'p3'];

  it('puts ✗ under Answer? with the ✓, and takes it back when the ✓ goes', () => {
    const ticked = applyMark(empty, {}, 'intern', 'p2', 'check', players);
    expect(ticked.marks[cellKey('intern', ANSWER_COL)]).toBe('x');
    const unticked = applyMark(ticked, {}, 'intern', 'p2', 'maybe', players);
    expect(unticked.marks[cellKey('intern', ANSWER_COL)]).toBeUndefined();
  });

  it('leaves an Answer? box the player marked themselves alone', () => {
    const mine = applyMark(empty, {}, 'intern', ANSWER_COL, 'maybe', players);
    const ticked = applyMark(mine, {}, 'intern', 'p2', 'check', players);
    expect(ticked.marks[cellKey('intern', ANSWER_COL)]).toBe('maybe');
  });

  it('a ✗ the player then confirms by hand stays when the ✓ goes', () => {
    const ticked = applyMark(empty, {}, 'intern', 'p2', 'check', players);
    const kept = applyMark(ticked, {}, 'intern', ANSWER_COL, 'x', players);
    const unticked = applyMark(kept, {}, 'intern', 'p2', '', players);
    expect(unticked.marks[cellKey('intern', ANSWER_COL)]).toBe('x');
  });

  it('a manual change to the ✗ wins', () => {
    const ticked = applyMark(empty, {}, 'intern', 'p2', 'check', players);
    const changed = applyMark(ticked, {}, 'intern', ANSWER_COL, 'maybe', players);
    expect(changed.marks[cellKey('intern', ANSWER_COL)]).toBe('maybe');
  });
});
