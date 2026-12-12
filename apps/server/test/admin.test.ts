import { describe, expect, it } from 'vitest';
import { adminErrors, adminFeedback, fingerprint, pageParams, parseFeedback, recordError, recordFeedback, safeEqual } from '../src/admin';
import { fakeD1 } from './helpers/d1';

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

describe('admin lists', () => {
  async function seedErrors(n: number) {
    const db = fakeD1();
    for (let i = 0; i < n; i++) await recordError(db, { source: 'client', kind: `k${i}`, message: `boom`, path: `/p${i}` }, 1_000 + i);
    return db;
  }

  it('keeps the old response for a plain request (newest 200) and says there are more', async () => {
    const db = await seedErrors(250);
    const page = await adminErrors(db, '');
    expect(page.items).toHaveLength(200);
    expect(page.items[0]!.kind).toBe('k249');
    expect(page.more).toBe(true);
    expect(typeof page.next).toBe('string');
  });

  it('pages through every error with no gaps or repeats', async () => {
    const db = await seedErrors(250);
    const seen: string[] = [];
    let before: string | null = null;
    for (let i = 0; i < 10; i++) {
      const page = await adminErrors(db, 'all', { limit: 60, before });
      seen.push(...page.items.map((r) => String(r.kind)));
      if (!page.more) break;
      before = page.next;
    }
    expect(seen).toHaveLength(250);
    expect(new Set(seen).size).toBe(250);
  });

  it('keeps errors that share a timestamp apart across pages', async () => {
    const db = fakeD1();
    for (let i = 0; i < 5; i++) await recordError(db, { source: 'client', kind: `same${i}`, message: 'x' }, 5_000);
    const a = await adminErrors(db, '', { limit: 2 });
    const b = await adminErrors(db, '', { limit: 2, before: a.next });
    const c = await adminErrors(db, '', { limit: 2, before: b.next });
    expect([...a.items, ...b.items, ...c.items].map((r) => r.kind).sort()).toEqual(['same0', 'same1', 'same2', 'same3', 'same4']);
    expect(c.more).toBe(false);
    expect(c.next).toBeNull();
  });

  it('pages feedback the same way, per status', async () => {
    const db = fakeD1();
    for (let i = 0; i < 230; i++) await recordFeedback(db, { category: 'bug', rating: null, message: `m${i}`, room: null, path: null, ua: null }, 2_000 + i);
    const first = await adminFeedback(db, 'new');
    expect(first.items).toHaveLength(200);
    expect(first.more).toBe(true);
    const rest = await adminFeedback(db, 'new', { before: first.next });
    expect(rest.items).toHaveLength(30);
    expect(rest.more).toBe(false);
    expect(rest.items.at(-1)!.message).toBe('m0');
  });

  it('reads paging params leniently', () => {
    expect(pageParams(new URLSearchParams(''))).toEqual({ limit: 200, before: null });
    expect(pageParams(new URLSearchParams('limit=5000&before=12:3'))).toEqual({ limit: 500, before: '12:3' });
    expect(pageParams(new URLSearchParams('limit=abc&before=junk'))).toEqual({ limit: 200, before: null });
    expect(pageParams(new URLSearchParams('limit=0'))).toEqual({ limit: 1, before: null });
  });
});
