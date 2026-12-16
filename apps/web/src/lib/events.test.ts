import { describe, expect, it } from 'vitest';
import { fenceName } from './events';

describe('fenceName', () => {
  it('fences off a right-to-left name, so the numbers after it stay put', () => {
    expect(fenceName('\u0645\u062D\u0645\u062F')).toBe('\u2068\u0645\u062D\u0645\u062F\u2069');
    expect(fenceName('\u05E9\u05DC\u05D5\u05DD 2')).toBe('\u2068\u05E9\u05DC\u05D5\u05DD 2\u2069');
  });

  it('leaves every other name exactly as it is', () => {
    for (const name of ['Arjun', 'प्रिया', '👨‍👩‍👧 2', 'Zoë']) expect(fenceName(name)).toBe(name);
  });
});
