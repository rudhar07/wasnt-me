import { describe, expect, it } from 'vitest';
import { winStreak } from './streak';

const rec = (n: number, winner: string | null) => ({ n, winner, name: winner });

describe('winStreak', () => {
  it('counts back-to-back wins up to and including this case', () => {
    expect(winStreak([rec(1, 'b'), rec(2, 'a'), rec(3, 'a')], 4, 'a', 3)).toBe(3);
  });

  it('a first win is a streak of one', () => {
    expect(winStreak([rec(1, 'b')], 2, 'a', 1)).toBe(1);
  });

  it('breaks when someone else won the case before', () => {
    expect(winStreak([rec(1, 'a'), rec(2, 'b')], 3, 'a', 2)).toBe(1);
  });

  it('breaks on a cold or dropped case', () => {
    expect(winStreak([rec(1, 'a'), rec(2, null)], 3, 'a', 2)).toBe(1);
  });

  it('nobody has a streak when this case had no winner', () => {
    expect(winStreak([rec(1, 'a'), rec(2, 'a')], 3, null, 2)).toBe(0);
  });

  it('stops at a gap in what this tab saw', () => {
    expect(winStreak([rec(1, 'a'), rec(3, 'a')], 4, 'a', 3)).toBe(2);
  });

  it('with no history, a clean sweep of every case still counts', () => {
    expect(winStreak([], 3, 'a', 3)).toBe(3);
    expect(winStreak([], 3, 'a', 2)).toBe(1);
  });

  it('ignores a stale record for this very case', () => {
    expect(winStreak([rec(1, 'a'), rec(2, 'b')], 2, 'a', 2)).toBe(2);
  });
});
