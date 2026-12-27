import { describe, expect, it } from 'vitest';
import { reshuffleLayout } from './reshuffle';

describe('reshuffleLayout', () => {
  it('is the same for the same seed', () => {
    expect(reshuffleLayout(10, 800, 600, 7)).toEqual(reshuffleLayout(10, 800, 600, 7));
  });

  it('keeps scattered cards near the middle, even on a big screen', () => {
    for (const c of reshuffleLayout(10, 3000, 2000, 3)) {
      expect(Math.abs(c.from.x)).toBeLessThanOrEqual(420);
      expect(Math.abs(c.from.y)).toBeLessThanOrEqual(320);
    }
    for (const c of reshuffleLayout(10, 360, 640, 3)) expect(Math.abs(c.from.x)).toBeLessThanOrEqual(360 * 0.38);
  });

  it('riffles the halves alternately and fans evenly from left to right', () => {
    const cards = reshuffleLayout(10, 800, 600);
    expect(cards.map((c) => c.side)).toEqual([-1, 1, -1, 1, -1, 1, -1, 1, -1, 1]);
    expect(cards[0]?.fan).toBe(-35);
    expect(cards[9]?.fan).toBe(35);
    expect(reshuffleLayout(1, 800, 600)[0]?.fan).toBe(0);
  });
});
