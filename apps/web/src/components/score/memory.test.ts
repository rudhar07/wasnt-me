import { beforeEach, describe, expect, it } from 'vitest';
import { loadCases, noteCase } from './memory';

describe('case history', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    (globalThis as { window?: unknown }).window = {
      sessionStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) },
    };
  });

  it('keeps one line per case, in order', () => {
    noteCase('ABCD', { n: 2, winner: 'b', name: 'Priya' });
    noteCase('ABCD', { n: 1, winner: null, name: null });
    noteCase('ABCD', { n: 2, winner: 'b', name: 'Priya' });
    expect(loadCases('ABCD').map((r) => r.n)).toEqual([1, 2]);
    expect(loadCases('WXYZ')).toEqual([]);
  });

  it('drops the oldest past twenty', () => {
    for (let n = 1; n <= 25; n++) noteCase('ABCD', { n, winner: null, name: null });
    const list = loadCases('ABCD');
    expect(list).toHaveLength(20);
    expect(list[0]!.n).toBe(6);
  });
});
