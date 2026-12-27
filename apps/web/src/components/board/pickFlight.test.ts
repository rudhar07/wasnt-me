import { describe, expect, it } from 'vitest';
import { easeOut, flightPoint } from './pickFlight';

describe('pick flight', () => {
  it('starts on the card and ends in the slot', () => {
    const a = { x: 10, y: 300 };
    const b = { x: 200, y: 40 };
    expect(flightPoint(a, b, 0)).toEqual(a);
    expect(flightPoint(a, b, 1)).toEqual(b);
  });

  it('arcs above the straight line, more for a longer flight, capped', () => {
    const mid = (d: number) => flightPoint({ x: 0, y: 0 }, { x: d, y: 0 }, 0.5).y;
    expect(mid(50)).toBeLessThan(0);
    expect(mid(100)).toBeLessThan(mid(50));
    expect(mid(1000)).toBe(-60);
    expect(mid(5000)).toBe(-60);
  });

  it('eases out and stays in 0..1', () => {
    expect(easeOut(0)).toBe(0);
    expect(easeOut(1)).toBe(1);
    expect(easeOut(2)).toBe(1);
    expect(easeOut(-1)).toBe(0);
    expect(easeOut(0.5)).toBeGreaterThan(0.5);
  });
});
