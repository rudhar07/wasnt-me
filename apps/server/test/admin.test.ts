import { describe, expect, it } from 'vitest';
import {
  adminErrors,
  adminFeedback,
  adminSummary,
  deleteError,
  deleteFeedback,
  pruneOld,
  fingerprint,
  normalizeSource,
  pageParams,
  parseClientEvent,
  parseFeedback,
  playerHash,
  recordError,
  recordEvent,
  recordFeedback,
  safeEqual,
  tzOffsetParam,
} from '../src/admin';
import { fakeD1 } from './helpers/d1';

describe('feedback validation', () => {
  it('accepts a normal submission and trims what it keeps', () => {
    const f = parseFeedback({ category: 'bug', rating: 4, message: '  Timer froze  ', room: 'KXRT', path: '/KXRT?token=x', name: 'Priya' }, 'UA');
    expect(f).toEqual({ category: 'bug', rating: 4, message: 'Timer froze', room: 'KXRT', path: '/KXRT', ua: 'UA' });
  });
  it('keeps a chat report as a report', () => {
    expect(parseFeedback({ category: 'report', message: 'Reported player: "Ravi"\n\nRavi: rude stuff', room: 'KXRT' }, null)).toMatchObject({
      category: 'report',
      room: 'KXRT',
    });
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
    expect(fingerprint({ source: 'client', kind: 'error', message: 'Cannot read 12 of game a1b2c3d4e5', path: '/qrst' })).toBe(a);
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

  it('searches feedback text, notes and rooms, any case, per category and status', async () => {
    const db = fakeD1();
    const add = (message: string, category: 'bug' | 'idea' | 'other', room: string | null = null) =>
      recordFeedback(db, { category, rating: null, message, room, path: null, ua: null }, Date.now());
    await add('The TIMER froze', 'bug');
    await add('Timer could be longer', 'idea');
    await add('Loved it', 'other', 'KXRT');
    await add('100% fun_game', 'other');
    await add('100 fun games', 'other');
    const texts = async (q: string, category?: 'bug' | 'idea' | 'other', status = 'all') =>
      (await adminFeedback(db, status, { q, category })).items.map((r) => r.message).sort();
    expect(await texts('timer')).toEqual(['The TIMER froze', 'Timer could be longer']);
    expect(await texts('timer', 'bug')).toEqual(['The TIMER froze']);
    expect(await texts('kxrt')).toEqual(['Loved it']);
    expect(await texts('100%')).toEqual(['100% fun_game']); // % and _ are plain characters
    expect(await texts('n_g')).toEqual(['100% fun_game']);
    expect(await texts('timer', undefined, 'done')).toEqual([]);
    expect((await adminFeedback(db, 'new', { category: 'other' })).items).toHaveLength(3);
  });

  it('searches errors by message, kind and path', async () => {
    const db = fakeD1();
    await recordError(db, { source: 'client', kind: 'react', message: 'Cannot read x', path: '/ABCD' }, 1);
    await recordError(db, { source: 'server', kind: 'room.handler_failed', message: 'boom', path: '/api' }, 2);
    expect((await adminErrors(db, 'open', { q: 'HANDLER' })).items.map((r) => r.message)).toEqual(['boom']);
    expect((await adminErrors(db, 'open', { q: 'cannot' })).items.map((r) => r.message)).toEqual(['Cannot read x']);
  });

  it('reads paging params leniently', () => {
    expect(pageParams(new URLSearchParams(''))).toEqual({ limit: 200, before: null });
    expect(pageParams(new URLSearchParams('limit=5000&before=12:3'))).toEqual({ limit: 500, before: '12:3' });
    expect(pageParams(new URLSearchParams('limit=abc&before=junk'))).toEqual({ limit: 200, before: null });
    expect(pageParams(new URLSearchParams('limit=0'))).toEqual({ limit: 1, before: null });
    expect(pageParams(new URLSearchParams('q=%20timer%20&category=bug'))).toMatchObject({ q: 'timer', category: 'bug' });
    expect(pageParams(new URLSearchParams('q=%20&category=nope'))).toMatchObject({ q: undefined, category: undefined });
    expect(pageParams(new URLSearchParams(`q=${'x'.repeat(300)}`)).q).toHaveLength(100);
  });
});

describe('admin summary', () => {
  const at = (iso: string) => Date.parse(iso);

  it('counts games per calendar day in UTC, today included', async () => {
    const db = fakeD1();
    const now = at('2026-12-14T09:30:00Z');
    const start = (iso: string, id: string) =>
      recordEvent(db, { type: 'game_started', room: 'ABCD', gameId: id, caseId: 'manor', players: 4, bots: 0, leaker: false, includeOptional: false }, at(iso));
    await start('2026-12-13T23:59:00Z', 'late'); // yesterday, just before midnight
    await start('2026-12-14T00:01:00Z', 'early'); // today, just after
    await start('2026-12-14T09:00:00Z', 'now');
    await start('2026-11-30T23:00:00Z', 'old'); // 14 days back: before the chart starts
    await start('2026-12-01T00:00:00Z', 'first'); // the chart's first day
    const s = await adminSummary(db, now);
    expect(s.perDay).toHaveLength(14);
    expect(s.perDay[0]).toMatchObject({ date: '2026-12-01', started: 1 });
    expect(s.perDay.at(-2)).toMatchObject({ date: '2026-12-13', started: 1 });
    expect(s.perDay.at(-1)).toMatchObject({ date: '2026-12-14', started: 2 });
    expect(s.perDay.reduce((n, d) => n + d.started, 0)).toBe(4);
  });

  it('sums up today since midnight UTC: tables, bugs and feedback', async () => {
    const db = fakeD1();
    const now = at('2026-12-14T09:30:00Z');
    const game = { room: 'ABCD', caseId: 'manor', players: 4, bots: 0, leaker: false, winnerBot: false, turns: 9, durationMs: 60_000 };
    await recordEvent(db, { type: 'room_created', room: 'ABCD' }, at('2026-12-13T22:00:00Z'));
    await recordEvent(db, { type: 'room_created', room: 'ABCD' }, at('2026-12-14T01:00:00Z'));
    await recordEvent(db, { type: 'room_created', room: 'EFGH' }, at('2026-12-14T02:00:00Z'));
    await recordEvent(db, { type: 'game_over', gameId: 'a', reason: 'solved', ...game }, at('2026-12-14T03:00:00Z'));
    await recordEvent(db, { type: 'game_over', gameId: 'b', reason: 'cold', ...game }, at('2026-12-14T04:00:00Z'));
    await recordEvent(db, { type: 'game_over', gameId: 'c', reason: 'abandoned', ...game }, at('2026-12-14T05:00:00Z'));
    await recordEvent(db, { type: 'game_over', gameId: 'd', reason: 'abandoned', ...game }, at('2026-12-13T05:00:00Z'));
    await recordError(db, { source: 'client', kind: 'error', message: 'old one', path: '/' }, at('2026-12-10T05:00:00Z'));
    await recordError(db, { source: 'client', kind: 'error', message: 'old one', path: '/' }, at('2026-12-14T06:00:00Z')); // back again today
    await recordError(db, { source: 'server', kind: 'error', message: 'new one', path: '/' }, at('2026-12-14T07:00:00Z'));
    await recordError(db, { source: 'server', kind: 'error', message: 'quiet', path: '/' }, at('2026-12-12T07:00:00Z'));
    await recordFeedback(db, { category: 'bug', rating: null, message: 'today', room: null, path: null, ua: null }, at('2026-12-14T08:00:00Z'));
    await recordFeedback(db, { category: 'bug', rating: null, message: 'before', room: null, path: null, ua: null }, at('2026-12-13T08:00:00Z'));
    const s = await adminSummary(db, now);
    expect(s.today).toEqual({
      since: at('2026-12-14T00:00:00Z'),
      rooms: 2,
      started: 0,
      finished: 2,
      abandoned: 1,
      errors: { seen: 2, fresh: 1, open: 2 },
      feedback: 1,
    });
    expect(s.totals.abandoned).toBe(2);
  });

  it('gives zeros, not nulls, on an empty day', async () => {
    const s = await adminSummary(fakeD1(), at('2026-12-14T09:30:00Z'));
    expect(s.today).toMatchObject({ rooms: 0, started: 0, finished: 0, abandoned: 0, errors: { seen: 0, fresh: 0, open: 0 }, feedback: 0 });
  });

  it("counts days and today in the admin's own timezone when told it", async () => {
    const db = fakeD1();
    // 03:30 on the 15th in India (UTC+5:30, getTimezoneOffset -330) is still the 14th in UTC.
    const now = at('2026-12-14T22:00:00Z');
    const start = (iso: string, id: string) =>
      recordEvent(db, { type: 'game_started', room: 'ABCD', gameId: id, caseId: 'manor', players: 4, bots: 0, leaker: false, includeOptional: false }, at(iso));
    await start('2026-12-14T18:00:00Z', 'late14'); // 23:30 on the 14th in India
    await start('2026-12-14T19:00:00Z', 'early15'); // 00:30 on the 15th in India
    await start('2026-12-14T21:00:00Z', 'now15');
    const ist = await adminSummary(db, now, -330);
    expect(ist.today.since).toBe(at('2026-12-14T18:30:00Z'));
    expect(ist.today.started).toBe(2);
    expect(ist.perDay.at(-1)).toMatchObject({ date: '2026-12-15', started: 2 });
    expect(ist.perDay.at(-2)).toMatchObject({ date: '2026-12-14', started: 1 });
    const utc = await adminSummary(db, now);
    expect(utc.today.since).toBe(at('2026-12-14T00:00:00Z'));
    expect(utc.today.started).toBe(3);
    expect(utc.perDay.at(-1)).toMatchObject({ date: '2026-12-14', started: 3 });
    // West of UTC: 17:00 on the 14th in New York (offset 300) after midnight UTC on the 15th.
    const ny = await adminSummary(db, at('2026-12-15T01:00:00Z'), 300);
    expect(ny.today.since).toBe(at('2026-12-14T05:00:00Z'));
    expect(ny.perDay.at(-1)).toMatchObject({ date: '2026-12-14', started: 3 });
  });

  it('reads ?tz= leniently, UTC when missing or odd', () => {
    expect(tzOffsetParam(new URLSearchParams(''))).toBe(0);
    expect(tzOffsetParam(new URLSearchParams('tz=-330'))).toBe(-330);
    expect(tzOffsetParam(new URLSearchParams('tz=300'))).toBe(300);
    expect(tzOffsetParam(new URLSearchParams('tz=abc'))).toBe(0);
    expect(tzOffsetParam(new URLSearchParams('tz=1.5'))).toBe(0);
    expect(tzOffsetParam(new URLSearchParams('tz=9999'))).toBe(0);
  });
});

describe('visit events from the browser', () => {
  it('accepts only a visit to a known page, with nothing else kept', () => {
    expect(parseClientEvent({ type: 'visit', page: 'landing', source: 'WhatsApp', name: 'Priya', ip: '1.2.3.4' })).toEqual({ type: 'visit', page: 'landing', source: 'whatsapp' });
    expect(parseClientEvent({ type: 'visit', page: 'room' })).toEqual({ type: 'visit', page: 'room', source: 'direct' });
    expect(parseClientEvent({ type: 'visit', page: 'admin' })).toBeNull();
    expect(parseClientEvent({ type: 'game_over', page: 'room' })).toBeNull();
    expect(parseClientEvent({ type: 'player_joined', page: 'room' })).toBeNull();
    expect(parseClientEvent({ type: 'visit', page: 'room', source: 42 })).toBeNull();
    expect(parseClientEvent([{ type: 'visit', page: 'room' }])).toBeNull();
    expect(parseClientEvent(null)).toBeNull();
    expect(parseClientEvent('visit')).toBeNull();
  });

  it('names traffic sources the way people know them, host only', () => {
    expect(normalizeSource('')).toBe('direct');
    expect(normalizeSource(undefined)).toBe('direct');
    expect(normalizeSource('web.whatsapp.com')).toBe('whatsapp');
    expect(normalizeSource('wa.me')).toBe('whatsapp');
    expect(normalizeSource('l.instagram.com')).toBe('instagram');
    expect(normalizeSource('www.linkedin.com')).toBe('linkedin');
    expect(normalizeSource('lnkd.in')).toBe('linkedin');
    expect(normalizeSource('www.google.co.in')).toBe('google');
    expect(normalizeSource('android-app://com.google.android.gm')).toBe('google');
    // Android apps give their package name (the page sends just that, without the android-app://).
    expect(normalizeSource('com.linkedin.android')).toBe('linkedin');
    expect(normalizeSource('android-app://com.whatsapp/')).toBe('whatsapp');
    expect(normalizeSource('org.telegram.messenger')).toBe('telegram');
    expect(normalizeSource('com.instagram.android')).toBe('instagram');
    expect(normalizeSource('com.reddit.frontpage')).toBe('reddit');
    expect(normalizeSource('com.twitter.android')).toBe('x');
    expect(normalizeSource('com.facebook.katana')).toBe('facebook');
    expect(normalizeSource('com.example.app')).toBe('com.example.app');
    expect(normalizeSource('t.co')).toBe('x');
    expect(normalizeSource('https://news.ycombinator.com/item?id=1')).toBe('news.ycombinator.com');
    expect(normalizeSource('www.example.org')).toBe('example.org');
    expect(normalizeSource('Newsletter')).toBe('newsletter');
    expect(normalizeSource('instagram')).toBe('instagram');
    expect(normalizeSource('<script>')).toBe('other');
    expect(normalizeSource('x'.repeat(60))).toBe('other');
  });
});

describe('player counts', () => {
  const at = (iso: string) => Date.parse(iso);
  const DEVICE = 'device-0123456789abcdef';

  it('hashes the device id with a salt: stable, and never the id itself', async () => {
    const h = await playerHash(DEVICE);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(await playerHash(DEVICE)).toBe(h);
    expect(await playerHash(DEVICE, 'other-salt')).not.toBe(h);
    expect(await playerHash('device-fedcba9876543210')).not.toBe(h);
  });

  it('stores only the hash, and marks a device the first time it plays', async () => {
    const db = fakeD1();
    const join = (room: string, via: 'created' | 'invite_link', when: string) =>
      recordEvent(db, { type: 'player_joined', room, device: DEVICE, creator: via === 'created', via }, at(when));
    await join('ABCD', 'created', '2026-12-01T10:00:00Z');
    await join('EFGH', 'invite_link', '2026-12-09T10:00:00Z');
    const dump = JSON.stringify([db.raw.prepare('SELECT * FROM players').all(), db.raw.prepare('SELECT * FROM events').all()]);
    expect(dump).not.toContain(DEVICE);
    const hash = await playerHash(DEVICE);
    expect(db.raw.prepare('SELECT * FROM players').all()).toEqual([
      { hash, first_seen: at('2026-12-01T10:00:00Z'), last_seen: at('2026-12-09T10:00:00Z'), games: 2 },
    ]);
    expect(db.raw.prepare("SELECT room, player, creator, via, first_seen FROM events WHERE type = 'player_joined' ORDER BY at").all()).toEqual([
      { room: 'ABCD', player: hash, creator: 1, via: 'created', first_seen: 1 },
      { room: 'EFGH', player: hash, creator: 0, via: 'invite_link', first_seen: 0 },
    ]);
  });

  it('records a visit with its page and source only', async () => {
    const db = fakeD1();
    await recordEvent(db, { type: 'visit', page: 'room', source: 'whatsapp' }, 5);
    expect(db.raw.prepare("SELECT at, type, page, source, room, player FROM events").all()).toEqual([
      { at: 5, type: 'visit', page: 'room', source: 'whatsapp', room: null, player: null },
    ]);
  });
});

describe('growth summary', () => {
  const at = (iso: string) => Date.parse(iso);
  const DAY = 86_400_000;
  const now = at('2026-12-30T12:00:00Z');
  const ago = (days: number) => now - days * DAY;
  const dev = (name: string) => `device-${name}-0123456789abcdef`;
  type Via = 'created' | 'invite_link' | 'code' | 'rematch' | 'unknown';
  const join = (db: D1Database, name: string, room: string, via: Via, when: number) =>
    recordEvent(db, { type: 'player_joined', room, device: dev(name), creator: via === 'created', via }, when);
  const game = { caseId: 'manor', players: 3, bots: 0, leaker: false, includeOptional: false };
  const over = { caseId: 'manor', players: 3, bots: 0, leaker: false, winnerBot: false, turns: 9, durationMs: 60_000 };

  it('is all zeros (and no made-up rates) with no data', async () => {
    const g = (await adminSummary(fakeD1(), now)).growth;
    expect(g.funnel.d7).toEqual({ visits: 0, rooms: 0, started: 0, finished: 0 });
    expect(g.playersPerDay).toHaveLength(14);
    expect(g.retention).toEqual({ cohort: 0, returned: 0, rate: null });
    expect(g.humansPerRoom).toBeNull();
    expect(g.invites).toEqual({ joined: 0, rooms: 0, perRoom: null });
    expect(g.sources).toEqual([]);
  });

  it('builds the funnel for the last 7 and 30 days', async () => {
    const db = fakeD1();
    for (const d of [1, 2, 3, 20, 40]) await recordEvent(db, { type: 'visit', page: 'landing', source: 'direct' }, ago(d));
    for (const [room, d] of [['ABCD', 1], ['EFGH', 20], ['JKMN', 40]] as const) await recordEvent(db, { type: 'room_created', room }, ago(d));
    await recordEvent(db, { type: 'game_started', room: 'ABCD', gameId: 'a', ...game }, ago(1));
    await recordEvent(db, { type: 'game_started', room: 'EFGH', gameId: 'b', ...game }, ago(20));
    await recordEvent(db, { type: 'game_over', room: 'ABCD', gameId: 'a', reason: 'solved', ...over }, ago(1));
    await recordEvent(db, { type: 'game_over', room: 'EFGH', gameId: 'b', reason: 'abandoned', ...over }, ago(20));
    const { funnel } = (await adminSummary(db, now)).growth;
    expect(funnel.d7).toEqual({ visits: 3, rooms: 1, started: 1, finished: 1 });
    expect(funnel.d30).toEqual({ visits: 4, rooms: 2, started: 2, finished: 1 });
  });

  it('counts a room once in the funnel however many rematches it plays, so no step passes 100%', async () => {
    const db = fakeD1();
    await recordEvent(db, { type: 'room_created', room: 'ABCD' }, ago(2));
    await recordEvent(db, { type: 'room_created', room: 'EFGH' }, ago(2));
    await recordEvent(db, { type: 'room_created', room: 'JKMN' }, ago(7.01)); // made just before the 7 days, played just inside
    for (const [room, d] of [['ABCD', 1.9], ['ABCD', 1.8], ['ABCD', 1.7], ['JKMN', 6.99]] as const) {
      await recordEvent(db, { type: 'game_started', room, gameId: `${room}${d}`, ...game }, ago(d));
      await recordEvent(db, { type: 'game_over', room, gameId: `${room}${d}`, reason: 'solved', ...over }, ago(d - 0.01));
    }
    const s = await adminSummary(db, now);
    expect(s.growth.funnel.d7).toEqual({ visits: 0, rooms: 2, started: 1, finished: 1 });
    expect(s.growth.funnel.d30).toEqual({ visits: 0, rooms: 3, started: 2, finished: 2 });
    expect(s.totals.started).toBe(4); // the games themselves are still all counted in the totals
  });

  it('counts unique and new players per day, and weekly actives', async () => {
    const db = fakeD1();
    await join(db, 'old', 'AAAA', 'created', ago(25));
    await join(db, 'old', 'BBBB', 'created', at('2026-12-29T10:00:00Z'));
    await join(db, 'old', 'CCCC', 'code', at('2026-12-29T11:00:00Z')); // same player, same day: once
    await join(db, 'new', 'BBBB', 'invite_link', at('2026-12-29T10:05:00Z'));
    await join(db, 'mid', 'DDDD', 'invite_link', ago(10));
    const g = (await adminSummary(db, now)).growth;
    expect(g.playersPerDay.at(-2)).toMatchObject({ date: '2026-12-29', players: 2, fresh: 1 });
    expect(g.playersPerDay.at(-1)).toMatchObject({ date: '2026-12-30', players: 0, fresh: 0 });
    expect(g.playersPerDay.reduce((n, d) => n + d.fresh, 0)).toBe(2); // 'new' and 'mid'
    expect(g.weeklyActive).toEqual({ thisWeek: 2, lastWeek: 1 });
    expect(g.totalPlayers).toBe(3);
  });

  it('measures 7-day retention over players first seen 8 to 30 days ago', async () => {
    const db = fakeD1();
    await join(db, 'back', 'AAAA', 'created', ago(20));
    await join(db, 'back', 'BBBB', 'created', ago(5)); // 15 days later: returned
    await join(db, 'soon', 'AAAA', 'invite_link', ago(20));
    await join(db, 'soon', 'CCCC', 'code', ago(17)); // only 3 days later: not a week
    await join(db, 'once', 'AAAA', 'invite_link', ago(12));
    await join(db, 'fresh', 'DDDD', 'created', ago(3)); // too new to judge
    await join(db, 'ancient', 'EEEE', 'created', ago(45)); // too old
    const { retention } = (await adminSummary(db, now)).growth;
    expect(retention).toEqual({ cohort: 3, returned: 1, rate: 1 / 3 });
  });

  it('works out people per room, invite conversion, arrivals and top sources', async () => {
    const db = fakeD1();
    await recordEvent(db, { type: 'room_created', room: 'AAAA' }, ago(2));
    await recordEvent(db, { type: 'room_created', room: 'BBBB' }, ago(2));
    await join(db, 'a', 'AAAA', 'created', ago(2));
    await join(db, 'b', 'AAAA', 'invite_link', ago(2));
    await join(db, 'c', 'AAAA', 'invite_link', ago(2));
    await join(db, 'c', 'AAAA', 'invite_link', ago(1.9)); // counted twice by an older server: still one person
    await join(db, 'd', 'BBBB', 'created', ago(2));
    await join(db, 'e', 'BBBB', 'code', ago(2));
    await join(db, 'f', 'BBBB', 'invite_link', ago(2));
    for (const s of ['whatsapp', 'whatsapp', 'whatsapp', 'google', 'direct', 'direct']) await recordEvent(db, { type: 'visit', page: 'room', source: s }, ago(3));
    await recordEvent(db, { type: 'visit', page: 'room', source: 'linkedin' }, ago(31)); // outside 30 days
    const g = (await adminSummary(db, now)).growth;
    expect(g.humansPerRoom).toBe(3);
    expect(g.invites).toEqual({ joined: 3, rooms: 2, perRoom: 1.5 });
    expect(g.byVia).toEqual([
      { key: 'invite_link', n: 4 },
      { key: 'created', n: 2 },
      { key: 'code', n: 1 },
    ]);
    expect(g.sources).toEqual([
      { key: 'whatsapp', n: 3 },
      { key: 'direct', n: 2 },
      { key: 'google', n: 1 },
    ]);
  });
});

describe('deleting and keep-by dates', () => {
  it('deletes one error or feedback row, and says when there was none', async () => {
    const db = fakeD1();
    db.raw.exec("INSERT INTO feedback (created_at, category, message) VALUES (1, 'bug', 'x')");
    const fb = db.raw.prepare('SELECT id FROM feedback').get() as { id: number };
    expect(await deleteFeedback(db, fb.id)).toBe(true);
    expect(await deleteFeedback(db, fb.id)).toBe(false);
    await recordError(db, { source: 'client', kind: 'error', message: 'boom', path: '/' }, 1);
    const er = db.raw.prepare('SELECT id FROM errors').get() as { id: number };
    expect(await deleteError(db, er.id)).toBe(true);
    expect(db.raw.prepare('SELECT COUNT(*) AS n FROM errors').get()).toEqual({ n: 0 });
  });

  it('prunes only what is past its keep-by date', async () => {
    const db = fakeD1();
    const DAY = 86_400_000;
    const now = 1_000 * DAY;
    const old = now - 400 * DAY;
    const recent = now - 10 * DAY;
    db.raw.exec(`INSERT INTO events (at, type) VALUES (${old}, 'room_created'), (${recent}, 'room_created')`);
    db.raw.exec(`INSERT INTO players (hash, first_seen, last_seen) VALUES ('a', ${old}, ${old}), ('b', ${old}, ${recent})`);
    db.raw.exec(`INSERT INTO errors (fingerprint, source, kind, message, first_seen, last_seen, resolved) VALUES
      ('f1','client','e','fixed long ago',${old},${now - 100 * DAY},1),
      ('f2','client','e','open and old',${old},${old},0),
      ('f3','client','e','fixed lately',${old},${recent},1)`);
    db.raw.exec(`INSERT INTO feedback (created_at, category, message, status) VALUES
      (${old},'bug','done old','done'), (${old},'bug','still new','new'), (${recent},'bug','done lately','done')`);
    expect(await pruneOld(db, now)).toEqual({ events: 1, players: 1, errors: 1, feedback: 1 });
    const left = (t: string, c: string) => (db.raw.prepare(`SELECT ${c} AS v FROM ${t} ORDER BY ${c}`).all() as { v: unknown }[]).map((r) => r.v);
    expect(left('players', 'hash')).toEqual(['b']);
    expect(left('errors', 'message')).toEqual(['fixed lately', 'open and old']);
    expect(left('feedback', 'message')).toEqual(['done lately', 'still new']);
  });
});
