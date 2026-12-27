import type { GameEvent, PlayerView } from '@wasnt-me/engine';
import { describe, expect, it } from 'vitest';
import { myGame, ratingOf, ratingReason, statsOf, type MyGame } from './stats';

const cats = ['who', 'how', 'where'];
const answer = { who: 'pm', how: 'chai', where: 'pantry' };
function view(me: string | null, events: Array<[number, GameEvent]>, winner: string | null = 'a'): PlayerView {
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
  [2, { type: 'ranLogs', player: 'a' }],
  [2, { type: 'theory', player: 'b', theory: { who: 'dog', how: 'chai', where: 'roof' } }],
  [2, { type: 'disproved', by: 'a', to: 'b' }],
  [3, { type: 'theory', player: 'c', theory: { who: 'dog', how: 'chai', where: 'pantry' } }],
  [3, { type: 'disproved', by: 'a', to: 'c', left: true }],
  [4, { type: 'accused', player: 'b', accusation: { who: 'pm', how: 'chai', where: 'roof' }, correct: false }],
  [5, { type: 'accused', player: 'a', accusation: answer, correct: true }],
];

const base: MyGame = { won: false, seen: 0, theories: 0, logs: 0, showed: 0, turns: 5, wrongAccusations: 0, closest: 0, total: 3 };

describe('myGame', () => {
  it('counts only this player’s side of the log', () => {
    expect(myGame(view('a', log))).toEqual({ ...base, won: true, seen: 1, theories: 1, logs: 1, showed: 1, closest: 3 });
  });

  it('measures the closest call from theories and accusations', () => {
    const b = myGame(view('b', log))!;
    expect(b).toMatchObject({ won: false, theories: 1, wrongAccusations: 1, closest: 2, seen: 1 });
  });

  it('is null for a spectator', () => {
    expect(myGame(view(null, log))).toBeNull();
  });
});

describe('statsOf', () => {
  it('gives a spectator the table’s numbers', () => {
    expect(Object.fromEntries(statsOf(view(null, log)).map((s) => [s.key, s.value]))).toEqual({ turns: 5, theories: 3, shown: 3, logs: 1, accused: 2 });
  });
});

describe('ratingOf', () => {
  it('Sherlock: a clean win in four theories or fewer', () => {
    expect(ratingOf({ ...base, won: true, theories: 4 })).toBe('Sherlock');
    expect(ratingOf({ ...base, won: true, theories: 0 })).toBe('Sherlock');
  });

  it('Sharp: any other win', () => {
    expect(ratingOf({ ...base, won: true, theories: 5 })).toBe('Sharp');
    expect(ratingOf({ ...base, won: true, theories: 2, wrongAccusations: 1 })).toBe('Sharp');
  });

  it('Sharp: a loss within one card of the answer', () => {
    expect(ratingOf({ ...base, closest: 2 })).toBe('Sharp');
    expect(ratingOf({ ...base, closest: 3, total: 4 })).toBe('Sharp');
  });

  it('Rookie: everything else', () => {
    expect(ratingOf({ ...base, closest: 1 })).toBe('Rookie');
    expect(ratingOf({ ...base, closest: 2, total: 4 })).toBe('Rookie');
  });
});

describe('ratingReason', () => {
  it('never says "0 theories" for a win off everyone else\'s theories', () => {
    const g: MyGame = base;
    expect(ratingReason({ ...g, won: true, theories: 0, wrongAccusations: 0 }, 'Sherlock')).toBe("Cracked it off everyone else's theories");
    expect(ratingReason({ ...g, won: true, theories: 2, wrongAccusations: 0 }, 'Sherlock')).toBe('Cracked it in 2 theories, no wrong calls');
  });
});
