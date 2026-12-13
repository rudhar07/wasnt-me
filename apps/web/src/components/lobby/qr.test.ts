import { describe, expect, it } from 'vitest';
import { qrMatrix } from './qr';

/** Reads the 15 format bits from both copies (they must agree) and undoes the 0x5412 mask. */
function formatBits(m: boolean[][]): [number, number] {
  const size = m.length;
  const a: boolean[] = [];
  for (let i = 0; i <= 5; i++) a.push(m[i]![8]!);
  a.push(m[7]![8]!, m[8]![8]!, m[8]![7]!);
  for (let i = 9; i < 15; i++) a.push(m[8]![14 - i]!);
  const b: boolean[] = [];
  for (let i = 0; i < 8; i++) b.push(m[8]![size - 1 - i]!);
  for (let i = 8; i < 15; i++) b.push(m[size - 15 + i]![8]!);
  const num = (bits: boolean[]) => bits.reduce((n, on, i) => n | ((on ? 1 : 0) << i), 0) ^ 0x5412;
  return [num(a), num(b)];
}

describe('qrMatrix', () => {
  it('picks the smallest version that holds the link', () => {
    expect(qrMatrix('x').length).toBe(21);
    expect(qrMatrix('https://wasnt-me-game.vercel.app/ABCD').length).toBe(29);
    expect(qrMatrix('h'.repeat(150)).length).toBe(49);
    expect(() => qrMatrix('h'.repeat(400))).toThrow();
  });

  it('draws the three finder squares and the timing lines', () => {
    const m = qrMatrix('https://wasnt-me-game.vercel.app/ABCD');
    const size = m.length;
    for (const [x0, y0] of [
      [0, 0],
      [size - 7, 0],
      [0, size - 7],
    ] as const) {
      for (let i = 0; i < 7; i++) {
        expect(m[y0]![x0 + i]).toBe(true);
        expect(m[y0 + 6]![x0 + i]).toBe(true);
      }
      expect(m[y0 + 1]![x0 + 1]).toBe(false);
      expect(m[y0 + 3]![x0 + 3]).toBe(true);
    }
    for (let i = 8; i < size - 8; i++) expect(m[6]![i]).toBe(i % 2 === 0);
    expect(m[size - 8]![8]).toBe(true);
  });

  it('writes matching format bits for level M', () => {
    const [a, b] = formatBits(qrMatrix('http://localhost:3176/FYHZ'));
    expect(a).toBe(b);
    expect(a >>> 13).toBe(0); // level M
  });
});
