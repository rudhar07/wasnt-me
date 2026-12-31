import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';

// The real public/sw.js, run against a pretend worker scope.
const SOURCE = readFileSync(fileURLToPath(new URL('../../public/sw.js', import.meta.url)), 'utf8');
const ORIGIN = 'https://wasntme.cv';

type Req = { method: string; mode: string; url: string };
type Listener = (event: { request?: Req; waitUntil: (p: Promise<unknown>) => void; respondWith: (p: Promise<Response>) => void }) => void;

function load({ fetchImpl = vi.fn(), cached = new Map<string, Map<string, Response>>() } = {}) {
  const listeners: Record<string, Listener> = {};
  const caches = {
    open: vi.fn(async (name: string) => {
      if (!cached.has(name)) cached.set(name, new Map());
      const c = cached.get(name)!;
      return { add: vi.fn(async (r: Request) => void c.set(new URL(r.url, ORIGIN).pathname, new Response('offline page'))) };
    }),
    keys: vi.fn(async () => [...cached.keys()]),
    delete: vi.fn(async (name: string) => cached.delete(name)),
    match: vi.fn(async (url: string, opts: { cacheName: string }) => cached.get(opts.cacheName)?.get(url)),
  };
  const self = {
    location: { origin: ORIGIN },
    skipWaiting: vi.fn(async () => {}),
    clients: { claim: vi.fn(async () => {}) },
    registration: {},
    addEventListener: (type: string, fn: Listener) => void (listeners[type] = fn),
  };
  const run = new Function('self', 'caches', 'fetch', 'Request', 'Response', `${SOURCE}\nreturn { shouldHandle, CACHE, OFFLINE_URL };`);
  // Node's Request can't be given a path on its own; the worker's would resolve it against the site.
  const WorkerRequest = class extends Request {
    constructor(input: string, init?: RequestInit) {
      super(new URL(input, ORIGIN), init);
    }
  };
  const api = run(self, caches, fetchImpl, WorkerRequest, Response) as {
    shouldHandle: (r: Req, origin: string) => boolean;
    CACHE: string;
    OFFLINE_URL: string;
  };

  async function dispatch(type: string, request?: Req) {
    const waits: Promise<unknown>[] = [];
    let response: Promise<Response> | undefined;
    listeners[type]!({ request, waitUntil: (p) => void waits.push(p), respondWith: (p) => void (response = p) });
    await Promise.all(waits);
    return response;
  }
  return { api, cached, caches, self, dispatch };
}

const nav = (path: string, origin = ORIGIN): Req => ({ method: 'GET', mode: 'navigate', url: origin + path });

describe('service worker', () => {
  it('only steps in for page loads on this site, away from admin and preview images', () => {
    const { api } = load();
    expect(api.shouldHandle(nav('/'), ORIGIN)).toBe(true);
    expect(api.shouldHandle(nav('/ABCD?x=1'), ORIGIN)).toBe(true);
    expect(api.shouldHandle(nav('/administrator'), ORIGIN)).toBe(true);
    expect(api.shouldHandle(nav('/admin'), ORIGIN)).toBe(false);
    expect(api.shouldHandle(nav('/admin/stats'), ORIGIN)).toBe(false);
    expect(api.shouldHandle(nav('/_next/static/chunks/app.js'), ORIGIN)).toBe(false);
    expect(api.shouldHandle(nav('/opengraph-image'), ORIGIN)).toBe(false);
    expect(api.shouldHandle(nav('/ABCD/opengraph-image'), ORIGIN)).toBe(false);
    expect(api.shouldHandle(nav('/', 'https://wasnt-me-server.workers.dev'), ORIGIN)).toBe(false);
    expect(api.shouldHandle({ ...nav('/'), method: 'POST' }, ORIGIN)).toBe(false);
    // Scripts, styles, fonts, data fetches (including client-side page changes) are never touched.
    for (const mode of ['cors', 'no-cors', 'same-origin']) expect(api.shouldHandle({ ...nav('/ABCD'), mode }, ORIGIN)).toBe(false);
  });

  it('keeps one versioned cache holding just the offline page, and clears out older versions', async () => {
    const cached = new Map([
      ['wm-offline-v0', new Map()],
      ['someone-else', new Map()],
    ]);
    const { api, dispatch, self } = load({ cached });
    expect(api.CACHE).toMatch(/^wm-offline-v\d+$/);
    await dispatch('install');
    expect([...cached.get(api.CACHE)!.keys()]).toEqual([api.OFFLINE_URL]);
    expect(self.skipWaiting).toHaveBeenCalled();
    await dispatch('activate');
    expect([...cached.keys()].sort()).toEqual([api.CACHE, 'someone-else'].sort());
    expect(self.clients.claim).toHaveBeenCalled();
  });

  it('goes to the network first and shows the offline page only when that fails', async () => {
    const live = new Response('the real page', { status: 500 });
    const fetchImpl = vi.fn().mockResolvedValueOnce(live).mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const { dispatch } = load({ fetchImpl });
    await dispatch('install');
    // A server error is still the server's answer.
    expect(await dispatch('fetch', nav('/ABCD'))).toBe(live);
    expect(await (await dispatch('fetch', nav('/ABCD')))!.text()).toBe('offline page');
    // Not ours: the browser handles it as usual.
    expect(await dispatch('fetch', { ...nav('/_next/static/x.js'), mode: 'no-cors' })).toBeUndefined();
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('still answers with a plain message if the offline page was never stored', async () => {
    const { dispatch } = load({ fetchImpl: vi.fn().mockRejectedValue(new TypeError('offline')) });
    const res = (await dispatch('fetch', nav('/')))!;
    expect(res.status).toBe(503);
    expect(await res.text()).toMatch(/No connection/);
  });
});
