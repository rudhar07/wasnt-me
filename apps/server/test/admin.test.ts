import { describe, expect, it } from 'vitest';
import { fingerprint, parseFeedback, safeEqual } from '../src/admin';

describe('feedback validation', () => {
  it('accepts a normal submission and trims what it keeps', () => {
    const f = parseFeedback({ category: 'bug', rating: 4, message: '  Timer froze  ', room: 'KXRT', path: '/KXRT?token=x', name: 'Priya' }, 'UA');
    expect(f).toEqual({ category: 'bug', rating: 4, message: 'Timer froze', room: 'KXRT', path: '/KXRT', ua: 'UA' });
  });
  it('falls back safely on odd input', () => {
    expect(parseFeedback({ message: 'hello there', category: 'nope', rating: 9, room: 'bad' }, null)).toEqual({
      category: 'other', rating: null, message: 'hello there', room: null, path: null, ua: null,
    });
    expect(parseFeedback({ message: 'x' }, null)).toBeNull();
    expect(parseFeedback(null, null)).toBeNull();
    expect(parseFeedback({ message: 'y'.repeat(5000) }, null)!.message).toHaveLength(2000);
  });
});

describe('error fingerprints', () => {
  it('groups the same bug even when ids, numbers and room codes differ', () => {
    const a = fingerprint({ source: 'client', kind: 'error', message: 'Cannot read 12 of game a1b2c3d4e5', path: '/KXRT' });
    const b = fingerprint({ source: 'client', kind: 'error', message: 'Cannot read 99 of game ffff00001111', path: '/ABCD' });
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{16}$/);
    expect(fingerprint({ source: 'server', kind: 'error', message: 'Cannot read 12 of game a1b2c3d4e5', path: '/KXRT' })).not.toBe(a);
  });
});

describe('admin password check', () => {
  it('compares exactly', () => {
    expect(safeEqual('s3cret', 's3cret')).toBe(true);
    expect(safeEqual('s3cret', 's3creT')).toBe(false);
    expect(safeEqual('s3cret', 's3cret!')).toBe(false);
    expect(safeEqual('', 'x')).toBe(false);
  });
});
