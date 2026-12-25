import type { LogEntry, PlayerView } from '@wasnt-me/engine';
import { describe, expect, it } from 'vitest';
import { crossesOutALot, isBigFind, knownOutBefore } from './bigFind';

const WHO = ['w1', 'w2', 'w3', 'w4', 'w5', 'w6'];
const categoryOf = (c: string) => (WHO.includes(c) ? WHO : undefined);

function game(log: LogEntry[], hand: string[] = [], faceUp: string[] = [], revealed: string[] | null = null): PlayerView {
  const players = [
    { id: 'me', revealedHand: null },
    { id: 'b', revealedHand: null },
    { id: 'c', revealedHand: revealed },
  ];
  return { me: { id: 'me', hand }, faceUp, players, log } as unknown as PlayerView;
}

const shown = (seq: number, card: string, to = 'me'): LogEntry => ({ seq, turn: 1, event: { type: 'disproved', by: 'b', to, card } });

describe('crossesOutALot', () => {
  it('fires when the card leaves two or fewer in play', () => {
    expect(crossesOutALot(WHO, new Set(['w1', 'w2', 'w3']), 'w4')).toBe(true);
    expect(crossesOutALot(WHO, new Set(['w1', 'w2', 'w3', 'w4']), 'w5')).toBe(true);
  });

  it('stays quiet while three or more are still in play', () => {
    expect(crossesOutALot(WHO, new Set(['w1', 'w2']), 'w3')).toBe(false);
    expect(crossesOutALot(WHO, new Set(), 'w1')).toBe(false);
  });

  it('stays quiet for a card already crossed out, or not in the category', () => {
    expect(crossesOutALot(WHO, new Set(['w1', 'w2', 'w3', 'w4']), 'w4')).toBe(false);
    expect(crossesOutALot(WHO, new Set(['w1', 'w2', 'w3']), 'x9')).toBe(false);
  });
});

describe('knownOutBefore', () => {
  it('counts my hand, face-up cards, leavers and cards shown to me earlier only', () => {
    const log = [shown(1, 'w3'), shown(2, 'w5', 'b'), shown(3, 'w6')];
    const out = knownOutBefore(game(log, ['w1'], ['w2'], ['w4']), 3, 'me', 'w6');
    expect([...out].sort()).toEqual(['w1', 'w2', 'w3', 'w4']);
  });

  it('adds my crossed-out notes, except the card being shown now', () => {
    const out = knownOutBefore(game([]), 1, 'me', 'w6', new Set(['w2', 'w6']));
    expect([...out]).toEqual(['w2']);
  });
});

describe('isBigFind', () => {
  it('fires for a card shown to me that narrows its category to two', () => {
    const log = [shown(1, 'w3'), shown(2, 'w4')];
    expect(isBigFind(game(log, ['w1'], ['w2']), log[1]!, 'me', categoryOf)).toBe(true);
  });

  it('never fires for a card shown to someone else', () => {
    const log = [shown(1, 'w3'), shown(2, 'w4', 'b')];
    expect(isBigFind(game(log, ['w1'], ['w2']), log[1]!, 'me', categoryOf)).toBe(false);
  });

  it('stays quiet early on, with lots still in play', () => {
    const log = [shown(1, 'w4')];
    expect(isBigFind(game(log, ['w1']), log[0]!, 'me', categoryOf)).toBe(false);
  });
});
