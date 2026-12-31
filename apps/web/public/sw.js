/* Wasn't Me service worker.
 *
 * One job: when a page can't load because there's no connection, show our own "No signal at
 * the desk" page (public/offline.html) instead of the browser's error page. That's all.
 *
 * - Only full page loads (navigations) on this site are touched, and always network first.
 *   The offline page is used only when the network fails outright; a slow or erroring server
 *   still answers as it always did.
 * - Nothing else is cached: not Next's JS/CSS chunks (a deploy on every push would leave stale
 *   ones), not fonts, images, link-preview images or anything from the room server. The game's
 *   socket is on another origin and service workers never see websockets anyway; a dropped
 *   socket mid-game is still the in-game "Connection lost" banner.
 * - /admin is left alone entirely.
 *
 * Bump VERSION whenever offline.html changes: the old cache is deleted on activate.
 */
const VERSION = 'v1';
const CACHE_PREFIX = 'wm-offline-';
const CACHE = CACHE_PREFIX + VERSION;
const OFFLINE_URL = '/offline.html';

/** Paths whose page loads are never answered here. */
const SKIP_PREFIXES = ['/admin', '/api', '/_next', '/_vercel'];

/** Should this request get the offline-page fallback? Only same-origin GET page loads. */
function shouldHandle(request, origin) {
  if (request.method !== 'GET' || request.mode !== 'navigate') return false;
  let url;
  try {
    url = new URL(request.url);
  } catch (e) {
    return false;
  }
  if (url.origin !== origin) return false;
  const path = url.pathname;
  if (SKIP_PREFIXES.some((p) => path === p || path.startsWith(p + '/'))) return false;
  // Link-preview pictures (/opengraph-image, /ABCD/opengraph-image...) opened directly.
  if (/\/(opengraph|twitter)-image/.test(path)) return false;
  return true;
}

/** Network first; the offline page only if the network fails outright. */
async function navigate(request) {
  try {
    return await fetch(request);
  } catch (e) {
    const offline = await caches.match(OFFLINE_URL, { cacheName: CACHE });
    return (
      offline ||
      new Response('No connection. Check your Wi-Fi or data and try again.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      })
    );
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // Straight from the network, not the browser's HTTP cache, so the copy is current.
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: 'reload' })))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  if (!shouldHandle(event.request, self.location.origin)) return;
  event.respondWith(navigate(event.request));
});
