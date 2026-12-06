// Admin dashboard backend: error inbox, feedback inbox and usage stats, stored in D1.
// Nothing personal is stored: no player names, no tokens, page paths without query strings.

export const FEEDBACK_CATEGORIES = ['bug', 'idea', 'other'] as const;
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
    };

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

/** Errors that are "the same bug" share a fingerprint (numbers and ids are normalised away). */
export function fingerprint(e: Pick<ErrorReport, 'source' | 'kind' | 'message' | 'path'>): string {
  const msg = e.message.replace(/\b[0-9a-f]{8,}\b/gi, '#').replace(/\d+/g, '#').slice(0, 200);
  const path = (e.path ?? '').replace(/^\/[A-Z]{4}$/, '/:room');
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

export async function adminSummary(db: D1Database, now = Date.now()) {
  const since14 = now - 14 * DAY;
  const [totals, perDay, byCase, byPlayers, byReason, durations, openErrors, newFeedback, ratings] = await db.batch([
    db.prepare(
      `SELECT
         SUM(type = 'room_created') AS rooms,
         SUM(type = 'game_started') AS started,
         SUM(type = 'game_over' AND COALESCE(reason, '') != 'abandoned') AS finished,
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
  ]);
  const one = <T>(r: D1Result<T> | undefined): T => (rows(r as D1Result<T>)[0] ?? {}) as T;
  // Fill in missing days so the chart has 14 bars.
  const days = Array.from({ length: 14 }, (_, i) => ({ day: i, date: new Date(since14 + (i + 1) * DAY - 1).toISOString().slice(0, 10), started: 0, finished: 0 }));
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
  };
}

export async function adminErrors(db: D1Database, status: string) {
  const where = status === 'resolved' ? 'WHERE resolved = 1' : status === 'all' ? '' : 'WHERE resolved = 0';
  return rows(await db.prepare(`SELECT * FROM errors ${where} ORDER BY last_seen DESC LIMIT 200`).all());
}

export async function adminFeedback(db: D1Database, status: string) {
  const ok = (FEEDBACK_STATUSES as readonly string[]).includes(status);
  const stmt = ok
    ? db.prepare('SELECT * FROM feedback WHERE status = ? ORDER BY created_at DESC LIMIT 200').bind(status)
    : db.prepare('SELECT * FROM feedback ORDER BY created_at DESC LIMIT 200');
  return rows(await stmt.all());
}

export async function setErrorResolved(db: D1Database, id: number, resolved: boolean): Promise<void> {
  await db.prepare('UPDATE errors SET resolved = ? WHERE id = ?').bind(resolved ? 1 : 0, id).run();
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
