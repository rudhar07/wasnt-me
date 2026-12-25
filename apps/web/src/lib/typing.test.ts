import { describe, expect, it } from 'vitest';
import { letterDelay } from './typing';

describe('letterDelay', () => {
  it('types a short line at a steady pace', () => {
    expect(letterDelay(10)).toBe(42);
  });
  it('speeds up a long line so it finishes in about the same time', () => {
    expect(letterDelay(52)).toBe(25);
    expect(letterDelay(52) * 52).toBeLessThanOrEqual(1300);
  });
  it('never goes faster than a typist could', () => {
    expect(letterDelay(500)).toBe(18);
  });
  it('copes with an empty line', () => {
    expect(letterDelay(0)).toBe(42);
  });
});
