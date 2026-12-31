// Admin dashboard backend: error inbox, feedback inbox and usage stats, stored in D1.
// Nothing personal is stored: no player names, no tokens, page paths without query strings. The one
// exception is a chat report, which a player sends on purpose: it names who they're reporting and
// carries the room's last few chat lines.
// Players are counted by a salted SHA-256 of their device's random id, never the id itself.
import type { Arrival } from './protocol';

/** 'report' is a player reporting someone from the room chat (with the last few lines as context). */
export const FEEDBACK_CATEGORIES = ['bug', 'idea', 'other', 'report'] as const;
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];
export const FEEDBACK_STATUSES = ['new', 'read', 'done'] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export interface ErrorReport {
  source: 'server' | 'client';
  kind: string;
  message: string;
  stack?: string | undefined;
  path?: string | undefined;
  room?: string | null | undefined;
  ua?: string | undefined;
}

export interface FeedbackInput {
  category: FeedbackCategory;
  rating: number | null;
  message: string;
  room: string | null;
  path: string | null;
  ua: string | null;
}

export type AnalyticsEvent =
  | { type: 'room_created'; room: string }
  | {
      type: 'game_started';
      room: string;
      gameId: string;
      caseId: string;
      players: number;
      bots: number;
      leaker: boolean;
      includeOptional: boolean;
    }
  | {
      type: 'game_over';
      room: string;
      gameId: string;
      caseId: string;
      players: number;
      bots: number;
      leaker: boolean;
      reason: string;
      winnerBot: boolean;
      turns: number;
      durationMs: number;
    }
  | {
      /** Someone took a new place in a room (not a reconnect). `device` is hashed before it's stored. */
      type: 'player_joined';
      room: string;
      device: string;
      creator: boolean;
      via: Arrival;
    }
  | VisitEvent;

/** The landing page or a room link was opened (once per tab). */
export interface VisitEvent {
  type: 'visit';
  page: VisitPage;
  /** Normalised: 'whatsapp', 'google', 'direct', a utm tag, a referring site's host… */
  source: string;
}

export const VISIT_PAGES = ['landing', 'room'] as const;
export type VisitPage = (typeof VISIT_PAGES)[number];
/** The only event types a browser may send to /api/event. */
export const CLIENT_EVENT_TYPES = ['visit'] as const;

// ---------------------------------------------------------------------------
// Pure helpers (unit-tested)
// ---------------------------------------------------------------------------

/** Validate a feedback form submission. */
export function parseFeedback(raw: unknown, ua: string | null): FeedbackInput | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const message = typeof r.message === 'string' ? r.message.trim().slice(0, 2000) : '';
  if (message.length < 3) return null;
  const category = (FEEDBACK_CATEGORIES as readonly string[]).includes(r.category as string) ? (r.category as FeedbackCategory) : 'other';
  const rating = typeof r.rating === 'number' && Number.isInteger(r.rating) && r.rating >= 1 && r.rating <= 5 ? r.rating : null;
  const room = typeof r.room === 'string' && /^[A-Z]{4}$/.test(r.room) ? r.room : null;
  const path = typeof r.path === 'string' ? r.path.split(/[?#]/)[0]!.slice(0, 120) : null;
  return { category, rating, message, room, path, ua: ua ? ua.slice(0, 200) : null };
}

// Well-known sites by the names people know them by, so WhatsApp's web, app and link-shim hosts
// (and every Google country domain) add up to one row.
const KNOWN_SOURCES: Array<[RegExp, string]> = [
  [/(^|\.)(whatsapp\.(com|net)|wa\.me)$/, 'whatsapp'],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, 'linkedin'],
  [/(^|\.)instagram\.com$/, 'instagram'],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/, 'facebook'],
  [/(^|\.)(t\.co|twitter\.com|x\.com)$/, 'x'],
  [/(^|\.)threads\.(net|com)$/, 'threads'],
  [/(^|\.)reddit\.com$/, 'reddit'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'],
  [/(^|\.)(t\.me|telegram\.(org|me))$/, 'telegram'],
  [/(^|\.)(discord\.(com|gg)|discordapp\.com)$/, 'discord'],
  [/(^|\.)snapchat\.com$/, 'snapchat'],
  [/(^|\.)google(\.[a-z]{2,3}){1,2}$|^com\.google\.android/, 'google'],
  [/(^|\.)bing\.com$/, 'bing'],
  [/(^|\.)duckduckgo\.com$/, 'duckduckgo'],
  [/(^|\.)yahoo\.com$/, 'yahoo'],
];

/**
 * Where a visit came from, as one short lowercase word: a utm_source/ref tag as given ("WhatsApp"
 * → "whatsapp"), or a referring site's hostname (or URL) reduced to a known name or its bare host.
 * Nothing at all is "direct"; anything unreadable is "other".
 */
export function normalizeSource(raw: unknown): string {
  if (typeof raw !== 'string') return 'direct';
  let s = raw.trim().toLowerCase().slice(0, 200);
  if (!s) return 'direct';
  // A URL (or an android-app:// referrer): its host only, never its path or query.
  const host = /^[a-z][a-z0-9+.-]*:\/\/([^/?#:@]+)/.exec(s)?.[1];
  if (host) s = host;
  // An Android app's package name is its site backwards ("com.linkedin.android"): read it as the site.
  const app = /^(com|org|net)\.([a-z0-9-]+)(\.|$)/.exec(s);
  if (app) for (const [re, name] of KNOWN_SOURCES) if (re.test(`${app[2]}.${app[1]}`)) return name;
  if (s.includes('.')) {
    for (const [re, name] of KNOWN_SOURCES) if (re.test(s)) return name;
    s = s.replace(/^(www|m|l|lm|mobile)\./, '');
  }
  for (const [re, name] of KNOWN_SOURCES) if (re.test(`${s}.com`)) return name;
  return /^[a-z0-9][a-z0-9._-]{0,39}$/.test(s) ? s : 'other';
}

/** Validate a browser's /api/event body: only known types, only known fields, nothing personal. */
export function parseClientEvent(raw: unknown): VisitEvent | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (!(CLIENT_EVENT_TYPES as readonly unknown[]).includes(r.type)) return null;
  if (!(VISIT_PAGES as readonly unknown[]).includes(r.page)) return null;
  if (r.source !== undefined && typeof r.source !== 'string') return null;
  return { type: 'visit', page: r.page as VisitPage, source: normalizeSource(r.source) };
}

/** Salt for player hashes: the same device gives the same hash here, and one useless anywhere else. */
export const PLAYER_SALT = 'wasnt-me:players:v1:7f3c9a1e';

/** Hex SHA-256 of the salted device id. */
export async function playerHash(device: string, salt = PLAYER_SALT): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${device}`));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Errors that are "the same bug" share a fingerprint (numbers and ids are normalised away). */
export function fingerprint(e: Pick<ErrorReport, 'source' | 'kind' | 'message' | 'path'>): string {
  const msg = e.message.replace(/\b[0-9a-f]{8,}\b/gi, '#').replace(/\d+/g, '#').slice(0, 200);
  // Room links work in any case (/abcd opens ABCD), and the page reports the path as typed.
  const path = (e.path ?? '').replace(/^\/[a-z]{4}$/i, '/:room');
  const text = `${e.source}|${e.kind}|${msg}|${path}`;
  // FNV-1a, 2 rounds → 16 hex chars.
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x811c9dc5) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

/** Constant-time string comparison (for the admin password). */
export function safeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export function bearer(req: Request): string | null {
  const h = req.headers.get('Authorization') ?? '';
  return h.startsWith('Bearer ') ? h.slice(7) : null;
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

export async function recordError(db: D1Database | undefined, e: ErrorReport, now = Date.now()): Promise<void> {
  if (!db) return;
  await db
    .prepare(
      `INSERT INTO errors (fingerprint, source, kind, message, stack, path, room, ua, count, first_seen, last_seen, resolved)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 1, ?9, ?9, 0)
       ON CONFLICT (fingerprint) DO UPDATE SET
         count = count + 1, last_seen = ?9, stack = COALESCE(?5, stack), room = COALESCE(?7, room), ua = COALESCE(?8, ua),
         resolved = 0`,
    )
    .bind(
      fingerprint(e),
      e.source,
      e.kind.slice(0, 64),
      e.message.slice(0, 500),
      e.stack?.slice(0, 2000) ?? null,
      e.path?.slice(0, 120) ?? null,
      e.room ?? null,
      e.ua?.slice(0, 200) ?? null,
      now,
    )
    .run();
}

export async function recordFeedback(db: D1Database, f: FeedbackInput, now = Date.now()): Promise<void> {
  await db
    .prepare('INSERT INTO feedback (created_at, category, rating, message, room, path, ua) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(now, f.category, f.rating, f.message, f.room, f.path, f.ua)
    .run();
}

export async function recordEvent(db: D1Database | undefined, e: AnalyticsEvent, now = Date.now()): Promise<void> {
  if (!db) return;
  if (e.type === 'room_created') {
    await db.prepare('INSERT INTO events (at, type, room) VALUES (?, ?, ?)').bind(now, e.type, e.room).run();
    return;
  }
  if (e.type === 'visit') {
    await db.prepare('INSERT INTO events (at, type, page, source) VALUES (?, ?, ?, ?)').bind(now, e.type, e.page, e.source).run();
    return;
  }
  if (e.type === 'player_joined') {
    const hash = await playerHash(e.device);
    // New device: its row is made now, so the first_seen it hands back is this very moment.
    const row = await db
      .prepare(
        `INSERT INTO players (hash, first_seen, last_seen, games) VALUES (?1, ?2, ?2, 1)
         ON CONFLICT (hash) DO UPDATE SET last_seen = MAX(last_seen, ?2), games = games + 1
         RETURNING first_seen`,
      )
      .bind(hash, now)
      .first<{ first_seen: number }>();
    const fresh = row ? Number(row.first_seen) === now : false;
    await db
      .prepare('INSERT INTO events (at, type, room, player, creator, via, first_seen) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(now, e.type, e.room, hash, e.creator ? 1 : 0, e.via, fresh ? 1 : 0)
      .run();
    return;
  }
  const over = e.type === 'game_over';
  await db
    .prepare(
      `INSERT INTO events (at, type, room, game_id, case_id, players, bots, leaker, include_optional, reason, winner_bot, turns, duration_ms)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      now,
      e.type,
      e.room,
      e.gameId,
      e.caseId,
      e.players,
      e.bots,
      e.leaker ? 1 : 0,
      e.type === 'game_started' ? (e.includeOptional ? 1 : 0) : null,
      over ? e.reason : null,
      over ? (e.winnerBot ? 1 : 0) : null,
      over ? e.turns : null,
      over ? e.durationMs : null,
    )
    .run();
}

// ---------------------------------------------------------------------------
// Admin API
// ---------------------------------------------------------------------------

const DAY = 86_400_000;

function rows<T>(r: D1Result<T>): T[] {
  return r.results ?? [];
}

/** Midnight UTC at the start of the day `ms` falls on. */
export function utcDayStart(ms: number): number {
  return Math.floor(ms / DAY) * DAY;
}

/**
 * The admin's timezone as `?tz=`: minutes the way the browser's `Date#getTimezoneOffset()` gives them
 * (UTC minus local, so India is -330, New York 300). Anything missing or odd means UTC.
 */
export function tzOffsetParam(q: URLSearchParams): number {
  const raw = q.get('tz');
  if (raw === null || !/^-?\d{1,4}$/.test(raw.trim())) return 0;
  const n = Number(raw.trim());
  return Math.abs(n) <= 14 * 60 ? n : 0;
}

/** Midnight at the start of the local day `ms` falls on, for a zone `tzOffset` minutes behind UTC. */
export function localDayStart(ms: number, tzOffset = 0): number {
  const shift = tzOffset * 60_000;
  return utcDayStart(ms - shift) + shift;
}

/**
 * Today at a glance (since the admin's midnight, UTC by default): how the tables went and what needs a look.
 * `errors` = distinct bugs that happened today (`fresh` of them first seen today, `open` still unresolved).
 */
function todaySummary(since: number, ev: Record<string, number | null>, err: Record<string, number | null>, feedback: number | null | undefined) {
  const n = (v: number | null | undefined) => Number(v ?? 0);
  return {
    since,
    rooms: n(ev.rooms),
    started: n(ev.started),
    finished: n(ev.finished),
    abandoned: n(ev.abandoned),
    errors: { seen: n(err.seen), fresh: n(err.fresh), open: n(err.open) },
    feedback: n(feedback),
  };
}

/**
 * Is it working? The landing funnel, players (unique, new, returning, weekly), how full rooms get,
 * how invites land and where visitors come from. Windows are rolling (the last 7 / 30 days up to
 * now); the per-day chart uses the same calendar days as the games chart.
 */
export async function growthSummary(db: D1Database, now = Date.now(), tzOffset = 0) {
  const shift = tzOffset * 60_000;
  const since14 = localDayStart(now, tzOffset) - 13 * DAY;
  const d7 = now - 7 * DAY;
  const d14 = now - 14 * DAY;
  const d30 = now - 30 * DAY;
  // Funnel steps after "rooms created" count rooms, not games, and only rooms created in the same
  // window: rematches (or a room made just before the window) would otherwise push a step past 100%.
  const roomsWith = (event: string, since: string) =>
    `COUNT(DISTINCT CASE WHEN ${event} AND at >= ${since} AND room IN (SELECT room FROM events WHERE type = 'room_created' AND at >= ${since}) THEN room END)`;
  const started = `type = 'game_started'`;
  const finished = `type = 'game_over' AND COALESCE(reason, '') != 'abandoned'`;
  const [funnel, perDay, weekly, retention, rooms, byVia, sources, allPlayers] = await db.batch([
    db.prepare(
      `SELECT
         SUM(type = 'visit' AND at >= ?1) AS visits7, SUM(type = 'visit') AS visits30,
         SUM(type = 'room_created' AND at >= ?1) AS rooms7, SUM(type = 'room_created') AS rooms30,
         ${roomsWith(started, '?1')} AS started7, ${roomsWith(started, '?2')} AS started30,
         ${roomsWith(finished, '?1')} AS finished7, ${roomsWith(finished, '?2')} AS finished30
       FROM events WHERE at >= ?2 AND type IN ('visit', 'room_created', 'game_started', 'game_over')`,
    ).bind(d7, d30),
    db.prepare(
      `SELECT CAST((at - ?1) / ${DAY} AS INTEGER) AS day, COUNT(DISTINCT player) AS players, SUM(first_seen) AS fresh
       FROM events WHERE type = 'player_joined' AND at >= ?1 GROUP BY day ORDER BY day`,
    ).bind(since14),
    db.prepare(
      `SELECT COUNT(DISTINCT CASE WHEN at >= ?1 THEN player END) AS thisWeek, COUNT(DISTINCT CASE WHEN at < ?1 THEN player END) AS lastWeek
       FROM events WHERE type = 'player_joined' AND at >= ?2`,
    ).bind(d7, d14),
    // Players first seen 8 to 30 days ago (so each has had a full week to come back), and how many
    // of them played again a week or more after their first time.
    db.prepare(
      `SELECT COUNT(*) AS cohort, COALESCE(SUM(last_seen >= first_seen + ${7 * DAY}), 0) AS returned
       FROM players WHERE first_seen >= ?1 AND first_seen < ?2`,
    ).bind(d30, now - 8 * DAY),
    // Each person once per room, however many joins were recorded for them there.
    db.prepare(
      `SELECT COUNT(DISTINCT room || ':' || player) AS joins, COUNT(DISTINCT room) AS rooms,
         COUNT(DISTINCT CASE WHEN via = 'invite_link' THEN room || ':' || player END) AS invited
       FROM events WHERE type = 'player_joined' AND at >= ?1`,
    ).bind(d30),
    db.prepare(`SELECT via AS key, COUNT(*) AS n FROM events WHERE type = 'player_joined' AND at >= ?1 GROUP BY via ORDER BY n DESC`).bind(d30),
    db.prepare(`SELECT source AS key, COUNT(*) AS n FROM events WHERE type = 'visit' AND at >= ?1 GROUP BY source ORDER BY n DESC, source LIMIT 8`).bind(d30),
    db.prepare(`SELECT COUNT(*) AS n FROM players`),
  ]);
  const one = <T>(r: D1Result<T> | undefined): T => (rows(r as D1Result<T>)[0] ?? {}) as T;
  const n = (v: number | null | undefined) => Number(v ?? 0);
  const f = one(funnel as D1Result<Record<string, number | null>>);
  const days = Array.from({ length: 14 }, (_, i) => ({ day: i, date: new Date(since14 + i * DAY - shift).toISOString().slice(0, 10), players: 0, fresh: 0 }));
  for (const r of rows(perDay as D1Result<{ day: number; players: number; fresh: number | null }>)) {
    const d = days[r.day];
    if (d) Object.assign(d, { players: n(r.players), fresh: n(r.fresh) });
  }
  const w = one(weekly as D1Result<{ thisWeek: number | null; lastWeek: number | null }>);
  const ret = one(retention as D1Result<{ cohort: number | null; returned: number | null }>);
  const r = one(rooms as D1Result<{ joins: number | null; rooms: number | null; invited: number | null }>);
  const rooms30 = n(f.rooms30);
  return {
    funnel: {
      d7: { visits: n(f.visits7), rooms: n(f.rooms7), started: n(f.started7), finished: n(f.finished7) },
      d30: { visits: n(f.visits30), rooms: rooms30, started: n(f.started30), finished: n(f.finished30) },
    },
    playersPerDay: days,
    weeklyActive: { thisWeek: n(w.thisWeek), lastWeek: n(w.lastWeek) },
    retention: { cohort: n(ret.cohort), returned: n(ret.returned), rate: n(ret.cohort) ? n(ret.returned) / n(ret.cohort) : null },
    /** Last 30 days: people per room that anyone joined (bots and older pages not counted). */
    humansPerRoom: n(r.rooms) ? n(r.joins) / n(r.rooms) : null,
    /** Last 30 days: players who came in on an invite link, per room created. */
    invites: { joined: n(r.invited), rooms: rooms30, perRoom: rooms30 ? n(r.invited) / rooms30 : null },
    byVia: rows(byVia as D1Result<{ key: string; n: number }>),
    sources: rows(sources as D1Result<{ key: string; n: number }>),
    totalPlayers: n(one(allPlayers as D1Result<{ n: number | null }>).n),
  };
}

export async function adminSummary(db: D1Database, now = Date.now(), tzOffset = 0) {
  // The last 14 calendar days in the admin's timezone (UTC unless `tzOffset` says otherwise), today
  // (so far) included: each bar is one whole dated day, not a 24 h window that straddles two dates.
  // One fixed offset for all 14 days: a clock change inside the fortnight shifts the older bars by an hour.
  const shift = tzOffset * 60_000;
  const today = localDayStart(now, tzOffset);
  const since14 = today - 13 * DAY;
  const [totals, perDay, byCase, byPlayers, byReason, durations, openErrors, newFeedback, ratings, todayEvents, todayErrors, todayFeedback] = await db.batch([
    db.prepare(
      `SELECT
         SUM(type = 'room_created') AS rooms,
         SUM(type = 'game_started') AS started,
         SUM(type = 'game_over' AND COALESCE(reason, '') != 'abandoned') AS finished,
         SUM(type = 'game_over' AND reason = 'abandoned') AS abandoned,
         SUM(type = 'game_started' AND at >= ?1) AS started24h,
         SUM(type = 'game_started' AND at >= ?2) AS started7d,
         SUM(type = 'room_created' AND at >= ?1) AS rooms24h,
         SUM(type = 'game_started' AND bots > 0) AS withBots,
         SUM(type = 'game_started' AND leaker = 1) AS withLeaker,
         SUM(type = 'game_started' AND include_optional = 1) AS withWhen,
         SUM(type = 'game_over' AND winner_bot = 1) AS botWins
       FROM events`,
    ).bind(now - DAY, now - 7 * DAY),
    db.prepare(
      `SELECT CAST((at - ?1) / ${DAY} AS INTEGER) AS day, SUM(type = 'game_started') AS started, SUM(type = 'game_over' AND COALESCE(reason, '') != 'abandoned') AS finished
       FROM events WHERE at >= ?1 GROUP BY day ORDER BY day`,
    ).bind(since14),
    db.prepare(`SELECT case_id AS key, COUNT(*) AS n FROM events WHERE type = 'game_started' GROUP BY case_id ORDER BY n DESC`),
    db.prepare(`SELECT players AS key, COUNT(*) AS n FROM events WHERE type = 'game_started' GROUP BY players ORDER BY players`),
    db.prepare(`SELECT reason AS key, COUNT(*) AS n FROM events WHERE type = 'game_over' GROUP BY reason ORDER BY n DESC`),
    db.prepare(
      `SELECT AVG(duration_ms) AS avgMs, AVG(turns) AS avgTurns FROM events WHERE type = 'game_over' AND reason != 'abandoned'`,
    ),
    db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(count), 0) AS hits FROM errors WHERE resolved = 0`),
    db.prepare(`SELECT COUNT(*) AS n FROM feedback WHERE status = 'new'`),
    db.prepare(`SELECT AVG(rating) AS avg, COUNT(rating) AS n FROM feedback WHERE rating IS NOT NULL`),
    db.prepare(
      `SELECT SUM(type = 'room_created') AS rooms, SUM(type = 'game_started') AS started,
         SUM(type = 'game_over' AND COALESCE(reason, '') != 'abandoned') AS finished, SUM(type = 'game_over' AND reason = 'abandoned') AS abandoned
       FROM events WHERE at >= ?1`,
    ).bind(today),
    db.prepare(`SELECT COUNT(*) AS seen, COALESCE(SUM(first_seen >= ?1), 0) AS fresh, COALESCE(SUM(resolved = 0), 0) AS open FROM errors WHERE last_seen >= ?1`).bind(today),
    db.prepare(`SELECT COUNT(*) AS n FROM feedback WHERE created_at >= ?1`).bind(today),
  ]);
  const one = <T>(r: D1Result<T> | undefined): T => (rows(r as D1Result<T>)[0] ?? {}) as T;
  // Fill in missing days so the chart has 14 bars.
  const days = Array.from({ length: 14 }, (_, i) => ({ day: i, date: new Date(since14 + i * DAY - shift).toISOString().slice(0, 10), started: 0, finished: 0 }));
  for (const r of rows(perDay as D1Result<{ day: number; started: number; finished: number }>)) {
    const d = days[r.day];
    if (d) Object.assign(d, { started: r.started ?? 0, finished: r.finished ?? 0 });
  }
  return {
    totals: one(totals as D1Result<Record<string, number | null>>),
    perDay: days,
    byCase: rows(byCase as D1Result<{ key: string; n: number }>),
    byPlayers: rows(byPlayers as D1Result<{ key: number; n: number }>),
    byReason: rows(byReason as D1Result<{ key: string; n: number }>),
    durations: one(durations as D1Result<{ avgMs: number | null; avgTurns: number | null }>),
    openErrors: one(openErrors as D1Result<{ n: number; hits: number }>),
    newFeedback: one(newFeedback as D1Result<{ n: number }>).n ?? 0,
    rating: one(ratings as D1Result<{ avg: number | null; n: number }>),
    today: todaySummary(
      today,
      one(todayEvents as D1Result<Record<string, number | null>>),
      one(todayErrors as D1Result<Record<string, number | null>>),
      one(todayFeedback as D1Result<{ n: number | null }>).n,
    ),
    growth: await growthSummary(db, now, tzOffset),
  };
}

export const ADMIN_PAGE_DEFAULT = 200;
export const ADMIN_PAGE_MAX = 500;

export interface PageParams {
  /** Rows per page (1–500, default 200). */
  limit: number;
  /** The `next` cursor from the previous page; null for the first page. */
  before: string | null;
  /** Only rows whose text contains this (any case). */
  q?: string | undefined;
  /** Feedback only: just this category. */
  category?: FeedbackCategory | undefined;
}

export interface Page<T> {
  items: T[];
  /** True if older rows exist past this page. */
  more: boolean;
  /** Pass back as `?before=` to get the next (older) page; null when there's nothing more. */
  next: string | null;
}

/**
 * `?limit=`, `?before=`, `?q=` and `?category=` from an admin list request. Anything odd falls back
 * to the defaults (no search, every category).
 */
export function pageParams(q: URLSearchParams): PageParams {
  const raw = q.get('limit');
  const n = raw === null || raw.trim() === '' ? NaN : Number(raw);
  const limit = Number.isFinite(n) ? Math.min(ADMIN_PAGE_MAX, Math.max(1, Math.floor(n))) : ADMIN_PAGE_DEFAULT;
  const b = q.get('before');
  const text = (q.get('q') ?? '').trim().slice(0, 100);
  const c = q.get('category');
  return {
    limit,
    before: b && parseCursor(b) ? b : null,
    q: text || undefined,
    category: (FEEDBACK_CATEGORIES as readonly string[]).includes(c ?? '') ? (c as FeedbackCategory) : undefined,
  };
}

/** A `LIKE` pattern that matches `text` anywhere, with its own % and _ taken literally. */
function contains(text: string): string {
  return `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/** `cols` contains `text` (any case), as a WHERE clause. */
function search(cols: string[], text: string): { sql: string; args: unknown[] } {
  const like = contains(text);
  return { sql: `(${cols.map((c) => `COALESCE(${c}, '') LIKE ? ESCAPE '\\'`).join(' OR ')})`, args: cols.map(() => like) };
}

function allOf(parts: Array<{ sql: string; args: unknown[] } | null>): { sql: string; args: unknown[] } | null {
  const got = parts.filter((p): p is { sql: string; args: unknown[] } => p !== null);
  return got.length ? { sql: got.map((p) => p.sql).join(' AND '), args: got.flatMap((p) => p.args) } : null;
}

/** Cursor = "<sort time>:<id>" of the last row shown; ties on time are split by id. */
function parseCursor(c: string | null | undefined): { at: number; id: number } | null {
  const m = /^(\d{1,16}):(\d{1,16})$/.exec(c ?? '');
  return m ? { at: Number(m[1]), id: Number(m[2]) } : null;
}

async function listPage(
  db: D1Database,
  table: 'errors' | 'feedback',
  timeCol: 'last_seen' | 'created_at',
  filter: { sql: string; args: unknown[] } | null,
  opts: Partial<PageParams>,
): Promise<Page<Record<string, unknown>>> {
  const limit = Math.min(ADMIN_PAGE_MAX, Math.max(1, Math.floor(opts.limit ?? ADMIN_PAGE_DEFAULT)));
  const cursor = parseCursor(opts.before);
  const where: string[] = [];
  const args: unknown[] = [];
  if (filter) {
    where.push(filter.sql);
    args.push(...filter.args);
  }
  if (cursor) {
    where.push(`(${timeCol} < ? OR (${timeCol} = ? AND id < ?))`);
    args.push(cursor.at, cursor.at, cursor.id);
  }
  const sql = `SELECT * FROM ${table} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY ${timeCol} DESC, id DESC LIMIT ?`;
  // One extra row tells us whether there's another page.
  const got = rows(await db.prepare(sql).bind(...args, limit + 1).all<Record<string, unknown>>());
  const more = got.length > limit;
  const items = more ? got.slice(0, limit) : got;
  const last = items.at(-1);
  return { items, more, next: more && last ? `${Number(last[timeCol])}:${Number(last.id)}` : null };
}

export async function adminErrors(db: D1Database, status: string, opts: Partial<PageParams> = {}) {
  const filter = status === 'resolved' ? { sql: 'resolved = 1', args: [] } : status === 'all' ? null : { sql: 'resolved = 0', args: [] };
  return listPage(db, 'errors', 'last_seen', allOf([filter, opts.q ? search(['message', 'kind', 'path', 'room'], opts.q) : null]), opts);
}

export async function adminFeedback(db: D1Database, status: string, opts: Partial<PageParams> = {}) {
  const ok = (FEEDBACK_STATUSES as readonly string[]).includes(status);
  return listPage(
    db,
    'feedback',
    'created_at',
    allOf([
      ok ? { sql: 'status = ?', args: [status] } : null,
      opts.category ? { sql: 'category = ?', args: [opts.category] } : null,
      opts.q ? search(['message', 'note', 'room', 'path'], opts.q) : null,
    ]),
    opts,
  );
}

export async function setErrorResolved(db: D1Database, id: number, resolved: boolean): Promise<void> {
  await db.prepare('UPDATE errors SET resolved = ? WHERE id = ?').bind(resolved ? 1 : 0, id).run();
}

/** Delete one bug-tab row for good (a request to delete data, or junk). False if there was none. */
export async function deleteError(db: D1Database, id: number): Promise<boolean> {
  const r = await db.prepare('DELETE FROM errors WHERE id = ?').bind(id).run();
  return (r.meta?.changes ?? 0) > 0;
}

/** Delete one piece of feedback (or chat report) for good. False if there was none. */
export async function deleteFeedback(db: D1Database, id: number): Promise<boolean> {
  const r = await db.prepare('DELETE FROM feedback WHERE id = ?').bind(id).run();
  return (r.meta?.changes ?? 0) > 0;
}

/**
 * How long the stats database keeps things (the Privacy page says the same):
 * - usage events and anonymous player rows: 13 months after they were last touched;
 * - fixed bugs: 90 days after they last happened; open ones stay until fixed;
 * - feedback and chat reports marked done: 12 months after they came in.
 */
export const KEEP = { eventsDays: 395, playersDays: 395, resolvedErrorsDays: 90, doneFeedbackDays: 365 } as const;

/** Drop everything past its keep-by date. Run once a day by the worker's schedule. */
export async function pruneOld(db: D1Database, now = Date.now()): Promise<Record<string, number>> {
  const before = (days: number) => now - days * DAY;
  const run = async (sql: string, t: number) => (await db.prepare(sql).bind(t).run()).meta?.changes ?? 0;
  return {
    events: await run('DELETE FROM events WHERE at < ?', before(KEEP.eventsDays)),
    players: await run('DELETE FROM players WHERE last_seen < ?', before(KEEP.playersDays)),
    errors: await run('DELETE FROM errors WHERE resolved = 1 AND last_seen < ?', before(KEEP.resolvedErrorsDays)),
    feedback: await run("DELETE FROM feedback WHERE status = 'done' AND created_at < ?", before(KEEP.doneFeedbackDays)),
  };
}

export async function updateFeedback(db: D1Database, id: number, patch: { status?: unknown; note?: unknown }): Promise<boolean> {
  const status = (FEEDBACK_STATUSES as readonly string[]).includes(patch.status as string) ? (patch.status as string) : null;
  const note = typeof patch.note === 'string' ? patch.note.slice(0, 1000) : null;
  if (!status && note === null) return false;
  await db
    .prepare('UPDATE feedback SET status = COALESCE(?, status), note = COALESCE(?, note) WHERE id = ?')
    .bind(status, note, id)
    .run();
  return true;
}
