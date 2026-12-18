import { describe, expect, it, vi } from 'vitest';

// The Worker entry pulls in partyserver (which needs the Workers runtime); stand in for the routing bits.
vi.mock('partyserver', () => ({
  Server: class {},
  getServerByName: vi.fn(),
  routePartykitRequest: vi.fn(async () => null),
}));

const { default: worker } = await import('../src/index');
import type { Env } from '../src/index';
import { fakeD1 } from './helpers/d1';

const ctx = { waitUntil: () => undefined, passThroughOnException: () => undefined } as unknown as ExecutionContext;
const ORIGIN = 'https://wasntme.example';

function call(path: string, init: RequestInit = {}, env: Partial<Env> = {}) {
  const headers = new Headers(init.headers);
  if (!headers.has('Origin')) headers.set('Origin', ORIGIN);
  return worker.fetch(new Request(`https://api.example${path}`, { ...init, headers }), env as Env, ctx);
}

describe('worker routes', () => {
  it('turns away plain requests to a room before they reach it: rooms only speak websocket', async () => {
    const { routePartykitRequest } = await import('partyserver');
    await call('/parties/room/anything-at-all');
    const opts = vi.mocked(routePartykitRequest).mock.calls.at(-1)![2] as { onBeforeRequest: (r: Request) => Response };
    expect(opts.onBeforeRequest(new Request('https://api.example/parties/room/anything-at-all')).status).toBe(404);
  });

  it('answers the health check', async () => {
    const res = await call('/api/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it('answers a CORS preflight for every API route', async () => {
    for (const p of ['/api/rooms', '/api/log', '/api/event', '/api/feedback', '/api/admin/errors', '/api/admin/feedback/3', '/api/health']) {
      const res = await call(p, { method: 'OPTIONS', headers: { 'Access-Control-Request-Method': 'POST' } }, { ALLOWED_ORIGINS: ORIGIN });
      expect(res.status, p).toBe(204);
      expect(res.headers.get('Access-Control-Allow-Origin'), p).toBe(ORIGIN);
      expect(res.headers.get('Access-Control-Allow-Methods'), p).toContain('PATCH');
    }
  });

  it('refuses other origins when a list is set', async () => {
    const res = await call('/api/rooms', { method: 'POST', headers: { Origin: 'https://evil.example' } }, { ALLOWED_ORIGINS: ORIGIN });
    expect(res.status).toBe(403);
  });

  it('an unknown API path is a 404 the page can read (with CORS headers)', async () => {
    const res = await call('/api/nope');
    expect(res.status).toBe(404);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });

  it('a server error on an API route still carries CORS headers, so the page shows it instead of "can\'t reach the server"', async () => {
    const db = fakeD1();
    db.raw.exec('DROP TABLE feedback');
    const res = await call('/api/feedback', { method: 'POST', body: JSON.stringify({ message: 'hello there' }) }, { DB: db });
    expect(res.status).toBe(500);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(((await res.json()) as { error: string }).error).toBeTruthy();
  });

  it('serves admin lists with paging', async () => {
    const db = fakeD1();
    const env = { DB: db, ADMIN_PASSWORD: 'pw' };
    for (let i = 0; i < 3; i++) await call('/api/feedback', { method: 'POST', body: JSON.stringify({ message: `note ${i}` }) }, env);
    const auth = { Authorization: 'Bearer pw' };
    const a = (await (await call('/api/admin/feedback?limit=2', { headers: auth }, env)).json()) as { items: unknown[]; more: boolean; next: string };
    expect(a.items).toHaveLength(2);
    expect(a.more).toBe(true);
    const b = (await (await call(`/api/admin/feedback?limit=2&before=${a.next}`, { headers: auth }, env)).json()) as { items: unknown[]; more: boolean };
    expect(b.items).toHaveLength(1);
    expect(b.more).toBe(false);
    expect((await call('/api/admin/feedback', { headers: { Authorization: 'Bearer nope' } }, env)).status).toBe(401);
  });

  it('refuses a bug update with no resolved flag instead of reopening the bug', async () => {
    const env = { DB: fakeD1(), ADMIN_PASSWORD: 'pw' };
    const auth = { Authorization: 'Bearer pw' };
    for (const body of ['', 'garbage', '{}', '{"resolved":"yes"}']) {
      expect((await call('/api/admin/errors/1', { method: 'PATCH', headers: auth, body }, env)).status).toBe(400);
    }
  });

  it('keys rate limits per client IP and per route', async () => {
    const keys: string[] = [];
    const limiter = { limit: async ({ key }: { key: string }) => (keys.push(key), { success: false }) } as RateLimit;
    const env = { CREATE_LIMITER: limiter, LOG_LIMITER: limiter, FEEDBACK_LIMITER: limiter, DB: fakeD1() };
    const ip = { 'CF-Connecting-IP': '203.0.113.9' };
    expect((await call('/api/rooms', { method: 'POST', headers: ip }, env)).status).toBe(429);
    expect((await call('/api/log', { method: 'POST', headers: ip, body: '{}' }, env)).status).toBe(204);
    expect((await call('/api/feedback', { method: 'POST', headers: ip, body: '{}' }, env)).status).toBe(429);
    expect((await call('/api/event', { method: 'POST', headers: ip, body: '{}' }, env)).status).toBe(204);
    expect(keys).toEqual(['create:203.0.113.9', 'log:203.0.113.9', 'feedback:203.0.113.9', 'event:203.0.113.9']);
  });
});

describe('visit beacons', () => {
  async function beacon(body: string, env: Partial<Env>, init: RequestInit = {}) {
    const pending: Promise<unknown>[] = [];
    const c = { waitUntil: (p: Promise<unknown>) => pending.push(p), passThroughOnException: () => undefined } as unknown as ExecutionContext;
    const headers = new Headers(init.headers);
    headers.set('Origin', ORIGIN);
    // sendBeacon posts a string as text/plain, which needs no CORS preflight.
    headers.set('Content-Type', 'text/plain;charset=UTF-8');
    const res = await worker.fetch(new Request('https://api.example/api/event', { method: 'POST', body, ...init, headers }), env as Env, c);
    await Promise.all(pending);
    return res;
  }
  const visits = (db: ReturnType<typeof fakeD1>) => db.raw.prepare("SELECT type, page, source FROM events").all();

  it('records a valid visit, with its source normalised', async () => {
    const db = fakeD1();
    const res = await beacon(JSON.stringify({ type: 'visit', page: 'landing', source: 'l.instagram.com' }), { DB: db });
    expect(res.status).toBe(204);
    expect(visits(db)).toEqual([{ type: 'visit', page: 'landing', source: 'instagram' }]);
  });

  it('quietly drops junk, other event types, oversized bodies and other methods', async () => {
    const db = fakeD1();
    for (const body of ['not json', '{}', JSON.stringify({ type: 'room_created', room: 'ABCD' }), JSON.stringify({ type: 'visit', page: 'nope' }), JSON.stringify({ type: 'visit', page: 'room', source: 'x'.repeat(600) })]) {
      expect((await beacon(body, { DB: db })).status, body.slice(0, 30)).toBe(204);
    }
    expect(visits(db)).toEqual([]);
    expect((await call('/api/event', {}, { DB: db })).status).toBe(405);
  });

  it('drops visits over the rate limit, and answers fine with no database', async () => {
    const db = fakeD1();
    const limiter = { limit: async () => ({ success: false }) } as unknown as RateLimit;
    const body = JSON.stringify({ type: 'visit', page: 'room' });
    expect((await beacon(body, { DB: db, LOG_LIMITER: limiter })).status).toBe(204);
    expect(visits(db)).toEqual([]);
    expect((await beacon(body, {})).status).toBe(204);
  });
});

describe('oversized requests', () => {
  /** A body that keeps coming: counts how much of it the Worker asked for. */
  function endless() {
    const seen = { bytes: 0, cancelled: false };
    const chunk = new TextEncoder().encode('x'.repeat(1024));
    const body = new ReadableStream<Uint8Array>({
      pull(c) {
        if (seen.bytes > 5_000_000) return c.close();
        seen.bytes += chunk.byteLength;
        c.enqueue(chunk);
      },
      cancel() {
        seen.cancelled = true;
      },
    });
    return { seen, init: { method: 'POST', body, duplex: 'half' } as RequestInit };
  }

  it.each([
    ['/api/feedback', 400],
    ['/api/log', 204],
    ['/api/event', 204],
  ])('%s stops reading a huge body early', async (path, status) => {
    const { seen, init } = endless();
    const res = await call(path, init, { DB: fakeD1() });
    expect(res.status).toBe(status);
    expect(seen.cancelled).toBe(true);
    expect(seen.bytes).toBeLessThan(20_000);
  });

  it('still takes a long note in a script that needs three bytes a letter', async () => {
    const db = fakeD1();
    const message = 'क'.repeat(1900);
    const res = await call('/api/feedback', { method: 'POST', body: JSON.stringify({ message }) }, { DB: db });
    expect(res.status).toBe(200);
    expect((db.raw.prepare('SELECT message FROM feedback').get() as { message: string }).message).toBe(message);
  });
});
