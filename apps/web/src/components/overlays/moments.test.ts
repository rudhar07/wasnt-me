import type { LogEntry, PlayerView } from '@wasnt-me/engine';
import { describe, expect, it } from 'vitest';
import { momentsFrom } from './moments';

const accused = (seq: number, turn: number): LogEntry[] => [
  { seq, turn, event: { type: 'accused', player: 'a', accusation: { who: 'intern' }, correct: false } },
  { seq: seq + 1, turn, event: { type: 'pip', player: 'a', turns: 2 } },
];

function game(turn: number, log: LogEntry[]): PlayerView {
  const players = ['a', 'b', 'c'].map((id, seat) => ({ id, name: id, seat, left: false, lockedOut: false, pipTurns: 0 }));
  return { categories: ['who'], phase: 'TURN', turn: { playerId: 'b', number: turn, deadline: null }, players, log } as unknown as PlayerView;
}

describe('momentsFrom', () => {
  it('plays a wrong accusation once the next turn has started', () => {
    const log = accused(5, 3);
    expect(momentsFrom(game(4, log), log)).toMatchObject([{ kind: 'accused', player: 'a', outcome: 'pip', turns: 2 }]);
  });

  it('leaves out what happened turns ago when a reconnect brings it all at once', () => {
    const log = [...accused(5, 3), ...accused(9, 6)];
    expect(momentsFrom(game(7, log), log).map((m) => m.seq)).toEqual([9]);
  });
});
