// Cloudflare Worker entry: one Durable Object per room code.
import { cryptoRng } from '@wasnt-me/engine';
import { getServerByName, routePartykitRequest, Server, type Connection, type WSMessage } from 'partyserver';
import {
  adminErrors,
  adminFeedback,
  adminSummary,
  tzOffsetParam,
  bearer,
  pageParams,
  parseClientEvent,
  parseFeedback,
  recordError,
  recordEvent,
  recordFeedback,
  safeEqual,
  setErrorResolved,
  updateFeedback,
  deleteError,
  deleteFeedback,
  pruneOld,
} from './admin';
import { runAlarm } from './alarm';
import { generateRoomCode } from './codes';
import { errorFields, log, parseClientReport } from './log';
import { ROOM_CODE_RE, type ServerMessage } from './protocol';
import { RoomCore, type RoomSnapshot, type Transport } from './room';

export interface Env {
  Room: DurableObjectNamespace<RoomServer>;
  /** Optional comma-separated list of allowed web origins (e.g. https://wasntme.example). Unset = allow all. */
  ALLOWED_ORIGINS?: string;
  /** Rate limits (Workers Rate Limiting bindings). Optional so the app still runs without them. */
  CREATE_LIMITER?: RateLimit;
  CONNECT_LIMITER?: RateLimit;
  LOG_LIMITER?: RateLimit;
  FEEDBACK_LIMITER?: RateLimit;
  ADMIN_LIMITER?: RateLimit;
  ADMIN_GATE?: RateLimit;
  /** Admin dashboard storage (errors, feedback, usage events). */
  DB?: D1Database;
  /** Secret. Unset = admin API disabled. */
  ADMIN_PASSWORD?: string;
  /** Test/CI only: speed up bots (e.g. "0.2"). Unset in production. */
  BOT_DELAY_SCALE?: string;
}

const MAX_LOG_BYTES = 4096;
/** A visit beacon is a few dozen bytes; anything much bigger isn't one. */
const MAX_EVENT_BYTES = 512;

const STORAGE_KEY = 'room';

export class RoomServer extends Server<Env> {
  // Keep sockets in memory (no hibernation): the room state lives in memory and timers use alarms.
  static override options = { hibernate: false };

  private core: RoomCore | null = null;

  /** Alarm runs that failed in a row (sets how long to wait before the next retry). */
  private alarmFailures = 0;

  /**
   * The live socket for each connection id. partysocket reuses its id on every reconnect attempt,
   * so a slow, abandoned attempt can close after the newer socket has registered. partyserver's own
   * map would then forget the live socket; this one only lets the current socket go.
   */
  private readonly live = new Map<string, Connection>();

  private readonly transport: Transport = {
    send: (id, msg) => {
      try {
        this.live.get(id)?.send(JSON.stringify(msg));
      } catch {
        // Socket already closing; the close handler will clean up.
      }
    },
    close: (id, code, reason) => {
      try {
        this.live.get(id)?.close(code, reason);
      } catch {
        // Already closed.
      }
    },
    analytics: (e) => {
      this.ctx.waitUntil(recordEvent(this.env.DB, e).catch((err) => log('warn', 'analytics.failed', errorFields(err))));
    },
    // Heavy work (Hindsight) runs in small steps between events and is persisted after each step.
    defer: (fn) => {
      setTimeout(() => {
        void this.guard('deferred', async () => {
          fn();
          await this.save();
        });
      }, 0);
    },
  };

  override async onStart(): Promise<void> {
    const scale = Number(this.env.BOT_DELAY_SCALE);
    if (scale > 0 && scale <= 1) RoomCore.botDelayScale = scale;
    // A snapshot is persisted after every change so a game survives the object being evicted
    // (e.g. everyone's phone screen locks at once).
    const snap = await this.ctx.storage.get<RoomSnapshot>(STORAGE_KEY);
    if (snap) this.core = RoomCore.restore(snap, Date.now(), this.transport, cryptoRng());
  }

  /** RPC from the Worker: initialise this room if it's free. */
  async claim(code: string): Promise<boolean> {
    if (this.core && !this.core.expired) return false;
    this.core = RoomCore.create(code, Date.now(), this.transport, cryptoRng());
    await this.save();
    return true;
  }

  /**
   * Run a handler; log (never crash the room on) unexpected errors. When it was someone's message
   * (or their arrival), they're told it failed: a page that showed the move early takes it back
   * instead of waiting on a reply that will never come.
   */
  private async guard(event: string, fn: () => void | Promise<void>, from?: Connection): Promise<void> {
    try {
      await fn();
    } catch (err) {
      this.reportServerError(`room.${event}`, err);
      if (from) {
        const msg: ServerMessage = { type: 'error', code: 'SERVER_ERROR', message: 'Something went wrong on our side. Try that again.' };
        try {
          from.send(JSON.stringify(msg));
        } catch {
          // Socket already closing.
        }
      }
      await this.recover();
    }
  }

  /**
   * After a handler threw part-way: everyone gets the room as it really is now (so no screen keeps
   * a half-done change), and whatever did change is stored, with the next alarm set.
   */
  private async recover(): Promise<void> {
    try {
      this.core?.resync(Date.now());
      await this.save();
    } catch (err) {
      this.reportServerError('room.recover', err);
    }
  }

  override onException(err: unknown): void {
    this.reportServerError('room.exception', err);
  }

  private reportServerError(kind: string, err: unknown): void {
    const room = this.core?.code ?? null;
    const fields = errorFields(err);
    log('error', kind, { room, ...fields });
    this.ctx.waitUntil(recordError(this.env.DB, { source: 'server', kind, room, ...fields }).catch(() => undefined));
  }

  override async onConnect(conn: Connection): Promise<void> {
    await this.guard('connect', () => this.handleConnect(conn), conn);
  }

  override async onMessage(conn: Connection, message: WSMessage): Promise<void> {
    await this.guard('message', () => this.handleMessage(conn, message), conn);
  }

  override async onClose(conn: Connection): Promise<void> {
    await this.guard('close', () => this.handleClose(conn));
  }

  override async onError(conn: Connection): Promise<void> {
    await this.guard('error', () => this.handleClose(conn));
  }

  override async onAlarm(): Promise<void> {
    this.alarmFailures = await runAlarm(
      {
        run: async () => {
          if (!this.core) return;
          this.core.tick(Date.now());
          await this.save();
        },
        setAlarm: (at) => this.ctx.storage.setAlarm(at),
        report: (err) => this.reportServerError('room.alarm', err),
        now: () => Date.now(),
      },
      this.alarmFailures,
    );
  }

  private async handleConnect(conn: Connection): Promise<void> {
    if (!this.core || this.core.expired) {
      const msg: ServerMessage = { type: 'error', code: 'ROOM_NOT_FOUND', message: "That room doesn't exist (or it expired)." };
      conn.send(JSON.stringify(msg));
      conn.close(4004, 'Room not found');
      // Waking this object stored its name (partyserver does that on start): a code nobody made,
      // or an old link to an expired room, mustn't leave that behind for good.
      if (this.core) await this.save();
      else await this.ctx.storage.deleteAll();
      return;
    }
    const prev = this.live.get(conn.id);
    this.live.set(conn.id, conn);
    if (prev && prev !== conn) {
      try {
        // An abandoned earlier attempt from the same tab; its close event is ignored below.
        prev.close(1000, 'Replaced');
      } catch {
        // Already closed.
      }
    }
    this.core.connect(conn.id, Date.now());
    await this.save();
  }

  private async handleMessage(conn: Connection, message: WSMessage): Promise<void> {
    if (!this.core || this.live.get(conn.id) !== conn) return;
    this.core.receive(conn.id, typeof message === 'string' ? message : null, Date.now());
    await this.save();
  }

  private async handleClose(conn: Connection): Promise<void> {
    // A stale socket closing late must not disconnect the newer one that shares its id.
    if (this.live.get(conn.id) !== conn) return;
    this.live.delete(conn.id);
    if (!this.core) return;
    this.core.disconnect(conn.id, Date.now());
    await this.save();
  }

  private async save(): Promise<void> {
    const core = this.core;
    if (!core) return;
    if (core.expired) {
      this.core = null;
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();
      return;
    }
    try {
      if (core.takeDirty()) {
        try {
          await this.ctx.storage.put(STORAGE_KEY, core.snapshot());
        } catch (err) {
          core.markDirty(); // write it again next time
          throw err;
        }
      }
    } finally {
      // Set even when the write failed: the room still lives in memory, and without the alarm its
      // turn timers and bots would stop until someone sent a message.
      const wake = core.nextWakeAt();
      if (wake === null) await this.ctx.storage.deleteAlarm();
      else await this.ctx.storage.setAlarm(wake);
    }
  }
}

function originAllowed(req: Request, env: Env): boolean {
  if (!env.ALLOWED_ORIGINS) return true;
  const origin = req.headers.get('Origin');
  if (!origin) return true;
  return env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).includes(origin);
}

function corsHeaders(req: Request, env: Env): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '*';
  return {
    'Access-Control-Allow-Origin': env.ALLOWED_ORIGINS ? origin : '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

/** True if this caller is over the limit. Missing bindings (e.g. older local setups) never block. */
async function overLimit(limiter: RateLimit | undefined, key: string): Promise<boolean> {
  if (!limiter) return false;
  try {
    const { success } = await limiter.limit({ key });
    return !success;
  } catch (err) {
    log('warn', 'ratelimit.unavailable', errorFields(err));
    return false;
  }
}

function clientKey(req: Request): string {
  return req.headers.get('CF-Connecting-IP') ?? 'local';
}

function json(req: Request, env: Env, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(req, env) },
  });
}

/**
 * The request's text, or null once it's longer than `max` characters. Reads no further than it has
 * to: these routes are open to anyone, and reading a huge body whole could use up the Worker's memory.
 */
async function readText(req: Request, max: number): Promise<string | null> {
  if (!req.body) return '';
  const maxBytes = max * 3; // the most UTF-8 bytes `max` characters can take
  const reader = req.body.getReader();
  if (Number(req.headers.get('Content-Length')) > maxBytes) {
    await reader.cancel().catch(() => undefined);
    return null;
  }
  const decoder = new TextDecoder();
  let text = '';
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > maxBytes) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
  text += decoder.decode();
  return text.length > max ? null : text;
}

async function readJson(req: Request, max = 4096): Promise<unknown> {
  const body = await readText(req, max);
  if (body === null) return null;
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

async function handleAdmin(req: Request, env: Env, url: URL): Promise<Response> {
  if (!env.ADMIN_PASSWORD || !env.DB) return json(req, env, { error: 'Admin is not configured on this server.' }, 503);
  // Every admin request counts here first, right or wrong: checked only after a wrong password,
  // a guess that happens to be right would sail through however fast the guessing runs.
  if (await overLimit(env.ADMIN_GATE, `admin-all:${clientKey(req)}`)) return json(req, env, { error: 'Too many requests. Wait a minute.' }, 429);
  const given = bearer(req);
  if (!given || !safeEqual(given, env.ADMIN_PASSWORD)) {
    if (await overLimit(env.ADMIN_LIMITER, `admin:${clientKey(req)}`)) return json(req, env, { error: 'Too many attempts. Wait a minute.' }, 429);
    log('warn', 'admin.denied', {});
    return json(req, env, { error: 'Wrong password.' }, 401);
  }
  const db = env.DB;
  const parts = url.pathname.replace(/^\/api\/admin\/?/, '').split('/').filter(Boolean);
  const status = url.searchParams.get('status') ?? '';
  if (req.method === 'GET' && parts[0] === 'summary') return json(req, env, await adminSummary(db, Date.now(), tzOffsetParam(url.searchParams)));
  // Lists: { items, more, next }. `?limit=` (1–500, default 200) and `?before=<next>` page back through older rows.
  if (req.method === 'GET' && parts[0] === 'errors') return json(req, env, await adminErrors(db, status, pageParams(url.searchParams)));
  if (req.method === 'GET' && parts[0] === 'feedback') return json(req, env, await adminFeedback(db, status, pageParams(url.searchParams)));
  const id = Number(parts[1]);
  if (req.method === 'PATCH' && parts[0] === 'errors' && Number.isInteger(id)) {
    const body = (await readJson(req)) as { resolved?: unknown } | null;
    // A missing or garbled body isn't "unresolve": say so rather than quietly reopen the bug.
    if (typeof body?.resolved !== 'boolean') return json(req, env, { error: 'Send { resolved: true | false }.' }, 400);
    await setErrorResolved(db, id, body.resolved);
    return json(req, env, { ok: true });
  }
  if (req.method === 'DELETE' && (parts[0] === 'errors' || parts[0] === 'feedback') && Number.isInteger(id)) {
    const gone = parts[0] === 'errors' ? await deleteError(db, id) : await deleteFeedback(db, id);
    return gone ? json(req, env, { ok: true }) : json(req, env, { error: 'No such item.' }, 404);
  }
  if (req.method === 'PATCH' && parts[0] === 'feedback' && Number.isInteger(id)) {
    const body = ((await readJson(req)) ?? {}) as { status?: unknown; note?: unknown };
    if (!(await updateFeedback(db, id, body))) return json(req, env, { error: 'Nothing to update.' }, 400);
    return json(req, env, { ok: true });
  }
  return json(req, env, { error: 'Not found' }, 404);
}

async function handle(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(req.url);
  if (!originAllowed(req, env)) return new Response('Forbidden origin', { status: 403 });
  if (req.method === 'OPTIONS' && url.pathname.startsWith('/api/')) {
    return new Response(null, { status: 204, headers: corsHeaders(req, env) });
  }

  if (url.pathname === '/api/rooms') {
    if (req.method !== 'POST') return json(req, env, { error: 'Method not allowed' }, 405);
    if (await overLimit(env.CREATE_LIMITER, `create:${clientKey(req)}`)) {
      log('warn', 'ratelimit.create', {});
      return json(req, env, { error: 'Too many new rooms from your network. Wait a minute and try again.' }, 429);
    }
    const rng = cryptoRng();
    for (let attempt = 0; attempt < 12; attempt++) {
      const code = generateRoomCode(rng);
      const stub = await getServerByName(env.Room, code);
      if (await stub.claim(code)) {
        ctx.waitUntil(recordEvent(env.DB, { type: 'room_created', room: code }).catch(() => undefined));
        return json(req, env, { code });
      }
    }
    log('error', 'rooms.no_free_code', {});
    return json(req, env, { error: 'Could not find a free room code. Try again.' }, 503);
  }

  if (url.pathname === '/api/log') {
    // Browser error reports: small, rate-limited, logged as-is (no names, no tokens).
    if (req.method !== 'POST') return json(req, env, { error: 'Method not allowed' }, 405);
    if (await overLimit(env.LOG_LIMITER, `log:${clientKey(req)}`)) return new Response(null, { status: 204, headers: corsHeaders(req, env) });
    const report = parseClientReport(await readJson(req, MAX_LOG_BYTES));
    if (report) {
      log('error', 'client.error', report);
      ctx.waitUntil(
        recordError(env.DB, { source: 'client', kind: report.kind ?? 'error', message: report.message!, stack: report.stack, path: report.path, ua: report.ua }).catch(
          () => undefined,
        ),
      );
    }
    return new Response(null, { status: 204, headers: corsHeaders(req, env) });
  }

  if (url.pathname === '/api/event') {
    // Page visits for the landing funnel: fire-and-forget beacons, so always a bare 204 (nothing to
    // read, nothing to retry). Only known types and fields are kept; never an IP or a full URL.
    if (req.method !== 'POST') return json(req, env, { error: 'Method not allowed' }, 405);
    const done = new Response(null, { status: 204, headers: corsHeaders(req, env) });
    if (!env.DB || (await overLimit(env.LOG_LIMITER, `event:${clientKey(req)}`))) return done;
    const event = parseClientEvent(await readJson(req, MAX_EVENT_BYTES));
    if (event) ctx.waitUntil(recordEvent(env.DB, event).catch((err) => log('warn', 'analytics.failed', errorFields(err))));
    return done;
  }

  if (url.pathname === '/api/feedback') {
    if (req.method !== 'POST') return json(req, env, { error: 'Method not allowed' }, 405);
    if (!env.DB) return json(req, env, { error: 'Feedback is not configured on this server.' }, 503);
    if (await overLimit(env.FEEDBACK_LIMITER, `feedback:${clientKey(req)}`)) {
      return json(req, env, { error: 'Thanks! That’s plenty of feedback for one minute.' }, 429);
    }
    const fb = parseFeedback(await readJson(req), req.headers.get('User-Agent'));
    if (!fb) return json(req, env, { error: 'Write at least a few words.' }, 400);
    await recordFeedback(env.DB, fb);
    return json(req, env, { ok: true });
  }

  if (url.pathname.startsWith('/api/admin')) return handleAdmin(req, env, url);

  if (url.pathname === '/api/health') return json(req, env, { ok: true });
  if (url.pathname.startsWith('/api/')) return json(req, env, { error: 'Not found' }, 404);

  const routed = await routePartykitRequest(req, env, {
    onBeforeConnect: async (connectReq, lobby) => {
      if (!ROOM_CODE_RE.test(lobby.name)) return new Response('Bad room code', { status: 404 });
      if (await overLimit(env.CONNECT_LIMITER, `ws:${clientKey(connectReq)}`)) {
        log('warn', 'ratelimit.connect', { room: lobby.name });
        return new Response('Too many connections. Slow down.', { status: 429 });
      }
    },
    // Rooms only speak websocket. A plain request would still wake (and leave a stored key in)
    // a room for any name at all, with no code check and no rate limit.
    onBeforeRequest: () => new Response('Not found', { status: 404 }),
  });
  return routed ?? new Response('Not found', { status: 404 });
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    try {
      return await handle(req, env, ctx);
    } catch (err) {
      const path = new URL(req.url).pathname;
      log('error', 'worker.fetch_failed', { path, ...errorFields(err) });
      ctx.waitUntil(recordError(env.DB, { source: 'server', kind: 'worker.fetch_failed', path, ...errorFields(err) }).catch(() => undefined));
      // API callers are other origins: without CORS headers the page can't read this and tells
      // the player the server is unreachable instead.
      if (path.startsWith('/api/')) return json(req, env, { error: 'Something went wrong on the server. Try again.' }, 500);
      return new Response('Something went wrong. Wasn’t us.', { status: 500 });
    }
  },
  // Once a day (wrangler.jsonc triggers): the stats database lets go of what it no longer needs.
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    if (!env.DB) return;
    ctx.waitUntil(
      pruneOld(env.DB).then(
        (gone) => log('info', 'db.pruned', gone),
        (err) => log('error', 'db.prune_failed', errorFields(err)),
      ),
    );
  },
} satisfies ExportedHandler<Env>;
