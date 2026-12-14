import { describe, expect, it } from 'vitest';
import { springCurve } from './slide';

const points = (easing: string) => easing.slice('linear('.length, -1).split(', ').map(Number);

describe('springCurve', () => {
  it('starts at 0 and ends exactly at 1', () => {
    const p = points(springCurve(420, 32).easing);
    expect(p[0]).toBe(0);
    expect(p[p.length - 1]).toBe(1);
  });

  it('overshoots for a loose spring and not for a stiff, well-damped one', () => {
    expect(Math.max(...points(springCurve(520, 11).easing))).toBeGreaterThan(1.2);
    expect(Math.max(...points(springCurve(420, 45).easing))).toBeLessThanOrEqual(1.001);
  });

  it('settles in about the time motion takes', () => {
    // A loose spring wobbles for a while; a firm one is over in a few hundred ms.
    expect(springCurve(520, 11).duration).toBeGreaterThan(600);
    expect(springCurve(420, 32).duration).toBeLessThan(600);
    expect(springCurve(420, 32).duration).toBeGreaterThan(150);
  });
});
