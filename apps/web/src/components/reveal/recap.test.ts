import type { GameEvent, PlayerView } from '@wasnt-me/engine';
import { describe, expect, it } from 'vitest';
import { recapOf } from './recap';

const cats = ['who', 'how', 'where'];
const answer = { who: 'pm', how: 'chai', where: 'pantry' };
function view(me: string | null, events: Array<[number, GameEvent]>, winner: string | null = 'b'): PlayerView {
  return {
    me: me ? { id: me } : null,
    categories: cats,
    answer,
    result: winner ? { reason: 'solved', winner } : { reason: 'cold', winner: null },
    log: events.map(([turn, event], seq) => ({ seq, turn, event })),
  } as unknown as PlayerView;
}

const log: Array<[number, GameEvent]> = [
  [1, { type: 'theory', player: 'a', theory: { who: 'pm', how: 'rm_rf', where: 'roof' } }],
  [1, { type: 'disproved', by: 'b', to: 'a', card: 'rm_rf' }],
  [2, { type: 'theory', player: 'b', theory: { who: 'pm', how: 'chai', where: 'roof' } }],
  [2, { type: 'couldNotDisprove', player: 'c' }],
  [2, { type: 'disproved', by: 'a', to: 'b' }],
  [3, { type: 'theory', player: 'c', theory: { who: 'dog', how: 'chai', where: 'pantry' } }],
  [3, { type: 'couldNotDisprove', player: 'a' }],
  [3, { type: 'couldNotDisprove', player: 'b' }],
  [3, { type: 'nobodyDisproved', player: 'c' }],
  [4, { type: 'theory', player: 'b', theory: { who: 'pm', how: 'chai', where: 'pantry' } }],
  [4, { type: 'theory', player: 'b', theory: { who: 'pm', how: 'chai', where: 'roof' } }],
];

describe('recapOf', () => {
  it('lists only the cards this viewer saw change hands', () => {
    const r = recapOf(view('a', log));
    expect(r.shownToMe).toEqual([{ turn: 1, other: 'b', card: 'rm_rf' }]);
    // a showed b a card on turn 2, but this view of the log has no card in it: nothing to list.
    expect(r.shownByMe).toEqual([]);
  });

  it('finds the theories nobody could answer and the closest ones', () => {
    const r = recapOf(view('a', log));
    expect(r.unanswered).toEqual([{ turn: 3, player: 'c', theory: { who: 'dog', how: 'chai', where: 'pantry' } }]);
    expect(r.winnerBest).toMatchObject({ player: 'b', turn: 4, right: 3 });
    expect(r.myBest).toMatchObject({ player: 'a', turn: 1, right: 1 });
  });

  it('leaves out a theory nobody answered only because the Leaker lied', () => {
    const lied: Array<[number, GameEvent]> = [
      [5, { type: 'theory', player: 'a', theory: { who: 'dog', how: 'rm_rf', where: 'roof' } }],
      [5, { type: 'couldNotDisprove', player: 'b', lie: true }],
      [5, { type: 'couldNotDisprove', player: 'c' }],
      [5, { type: 'nobodyDisproved', player: 'a' }],
    ];
    expect(recapOf(view('a', [...log, ...lied])).unanswered.map((u) => u.turn)).toEqual([3]);
  });

  it('gives a spectator only the public parts, and no best for the winner themself', () => {
    const spectator = recapOf(view(null, log));
    expect(spectator.shownToMe).toEqual([]);
    expect(spectator.myBest).toBeNull();
    expect(recapOf(view('b', log)).myBest).toBeNull();
    expect(recapOf(view('a', log, null)).winnerBest).toBeNull();
  });
});
