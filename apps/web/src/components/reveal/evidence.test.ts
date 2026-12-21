import type { GameEvent, PlayerView } from '@wasnt-me/engine';
import { describe, expect, it } from 'vitest';
import { passText, showText, tableRecords, unansweredWin } from './evidence';

const cats = ['who', 'how', 'where'];
function view(events: Array<[number, GameEvent]>, winner: string | null = 'b'): PlayerView {
  return {
    categories: cats,
    result: winner ? { reason: 'solved', winner } : { reason: 'cold', winner: null },
    log: events.map(([turn, event], seq) => ({ seq, turn, event })),
  } as unknown as PlayerView;
}
const T = { who: 'pm', how: 'chai', where: 'pantry' };

describe('tableRecords', () => {
  it('counts passes by turn and cards shown, ignoring cards picked for leavers', () => {
    const r = tableRecords(
      view([
        [2, { type: 'couldNotDisprove', player: 'a' }],
        [2, { type: 'disproved', by: 'c', to: 'b' }],
        [5, { type: 'couldNotDisprove', player: 'a', lie: true }],
        [6, { type: 'disproved', by: 'c', to: 'a', card: 'x' }],
        [7, { type: 'disproved', by: 'd', to: 'a', left: true }],
      ]),
    );
    expect(r.get('a')).toEqual({ passes: [2, 5], showed: 0 });
    expect(r.get('c')).toEqual({ passes: [], showed: 2 });
    expect(r.get('d')).toBeUndefined();
  });
  it('words them for the vote', () => {
    expect(passText([15, 19])).toEqual(['Couldn’t disprove ×2', 'turns 15, 19']);
    expect(passText([4])).toEqual(['Couldn’t disprove ×1', 'turn 4']);
    expect(passText([1, 2, 3, 4])).toEqual(['Couldn’t disprove ×4', 'turns …2, 3, 4']);
    expect(passText([])).toEqual([]);
    expect(showText(3)).toBe('Showed a card ×3');
    expect(showText(0)).toBeNull();
  });
});

describe('unansweredWin', () => {
  it('finds the unanswered theory the winner accused with', () => {
    const g = view([
      [2, { type: 'theory', player: 'b', theory: T }],
      [2, { type: 'couldNotDisprove', player: 'a' }],
      [2, { type: 'nobodyDisproved', player: 'b' }],
      [2, { type: 'accused', player: 'b', accusation: T, correct: true }],
    ]);
    expect(unansweredWin(g)).toEqual({ theoryTurn: 2, accusedTurn: 2 });
  });
  it('is null when the accusation differs from the unanswered theory, or nobody won', () => {
    const events: Array<[number, GameEvent]> = [
      [2, { type: 'theory', player: 'b', theory: T }],
      [2, { type: 'nobodyDisproved', player: 'b' }],
      [3, { type: 'accused', player: 'b', accusation: { ...T, where: 'roof' }, correct: true }],
    ];
    expect(unansweredWin(view(events))).toBeNull();
    expect(unansweredWin(view(events.slice(0, 2), null))).toBeNull();
  });
  it('names the first turn the same theory went unanswered, not a later repeat', () => {
    const g = view([
      [13, { type: 'theory', player: 'b', theory: T }],
      [13, { type: 'nobodyDisproved', player: 'b' }],
      [17, { type: 'theory', player: 'b', theory: T }],
      [17, { type: 'nobodyDisproved', player: 'b' }],
      [21, { type: 'accused', player: 'b', accusation: T, correct: true }],
    ]);
    expect(unansweredWin(g)).toEqual({ theoryTurn: 13, accusedTurn: 21 });
  });
  it('still finds it when another of their theories went unanswered in between', () => {
    const Y = { ...T, where: 'roof' };
    const g = view([
      [3, { type: 'theory', player: 'b', theory: T }],
      [3, { type: 'nobodyDisproved', player: 'b' }],
      [5, { type: 'theory', player: 'b', theory: Y }],
      [5, { type: 'nobodyDisproved', player: 'b' }],
      [7, { type: 'theory', player: 'b', theory: T }],
      [7, { type: 'nobodyDisproved', player: 'b' }],
      [9, { type: 'accused', player: 'b', accusation: T, correct: true }],
    ]);
    expect(unansweredWin(g)).toEqual({ theoryTurn: 3, accusedTurn: 9 });
  });
  it('is null when the winning theory was answered', () => {
    const g = view([
      [2, { type: 'theory', player: 'b', theory: T }],
      [2, { type: 'disproved', by: 'a', to: 'b' }],
      [4, { type: 'accused', player: 'b', accusation: T, correct: true }],
    ]);
    expect(unansweredWin(g)).toBeNull();
  });
});
