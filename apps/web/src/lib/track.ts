'use client';

// Anonymous usage stats for the admin page: no cookies, no names, no third parties. A visit says
// only which page (landing or a room link) and where the visitor came from; a join says only how
// the player reached the room (the server counts their device by a salted hash of its random id).
// A browser that asks not to be tracked (Do Not Track or Global Privacy Control) sends neither.
import { isArrival, type Arrival } from '@wasnt-me/server/protocol';
import { serverConfig } from './config';

const VISIT_KEY = 'wm:visited';

/** False when the browser asks sites not to track it. */
export function trackingAllowed(): boolean {
  if (typeof navigator === 'undefined') return false;
  const n = navigator as Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string };
  const w = typeof window === 'undefined' ? undefined : (window as Window & { doNotTrack?: string });
  const dnt = n.doNotTrack ?? w?.doNotTrack ?? n.msDoNotTrack;
  return !(dnt === '1' || dnt === 'yes' || n.globalPrivacyControl === true);
}

/** Where a visit came from: a utm_source or ref tag on the link, else the referring site's host. */
export function visitSource(search: string, referrer: string, ownHost: string): string {
  const q = new URLSearchParams(search);
  const tag = q.get('utm_source')?.trim() || q.get('ref')?.trim();
  if (tag) return tag.slice(0, 60);
  try {
    const host = referrer ? new URL(referrer).hostname : '';
    return host && host !== ownHost ? host : '';
  } catch {
    return '';
  }
}

// Sent from this page load already: covers a tab whose session storage is blocked, where going from
// the start page into a room counted the same visit twice.
let visited = false;

/** One visit per tab: the first landing page or room link it opens. Fire and forget. */
export function sendVisit(page: 'landing' | 'room'): void {
  if (typeof window === 'undefined' || visited || !trackingAllowed()) return;
  visited = true;
  try {
    if (window.sessionStorage.getItem(VISIT_KEY)) return;
    window.sessionStorage.setItem(VISIT_KEY, '1');
  } catch {
    // No session storage: still send (at worst once per page load).
  }
  const body = JSON.stringify({ type: 'visit', page, source: visitSource(window.location.search, document.referrer, window.location.hostname) });
  const url = `${serverConfig().httpOrigin}/api/event`;
  try {
    // A string goes as text/plain: no CORS preflight, and the browser sends it even as the page closes.
    if (navigator.sendBeacon?.(url, body)) return;
    void fetch(url, { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(() => undefined);
  } catch {
    // Stats must never break the page.
  }
}

// How this tab is heading into a room, set by the landing page just before it goes there. The last
// one is kept for the tab too: a reload on the profile form (or a phone dropping the page while the
// host shares the link) would otherwise make the room's own host look like they came by invite.
const ARRIVAL_KEY = 'wm:arrival';
const arrivals = new Map<string, Arrival>();

export function setArrival(code: string, via: Arrival): void {
  arrivals.set(code, via);
  if (!trackingAllowed()) return;
  try {
    window.sessionStorage.setItem(ARRIVAL_KEY, `${code}:${via}`);
  } catch {
    // Storage blocked: the copy in memory lasts as long as the page.
  }
}

function savedArrival(code: string): Arrival | undefined {
  try {
    const [room, via] = (window.sessionStorage.getItem(ARRIVAL_KEY) ?? '').split(':');
    return room === code && isArrival(via) ? via : undefined;
  } catch {
    return undefined;
  }
}

/**
 * How this page reached room `code`: what the landing page said, else an invite link when the room's
 * URL was the page the tab loaded (opened from a message, typed into the address bar), else unknown.
 */
export function arrivalFor(code: string, loadedPath = initialPath()): Arrival {
  return arrivals.get(code) ?? savedArrival(code) ?? (loadedPath?.toUpperCase() === `/${code}` ? 'invite_link' : 'unknown');
}

function initialPath(): string | null {
  try {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    return nav ? new URL(nav.name).pathname : null;
  } catch {
    return null;
  }
}

/**
 * A page address for Vercel Web Analytics with the room code taken out: every room page counts as
 * "/[room]", so the dashboard never lists live room codes (anyone holding one could walk in).
 * Null (don't count it) for anything but the start page and a room: the admin page, and "page not
 * found" addresses, which can be a room link with something stuck to it ("/KXRT.", "/KXRT/foo").
 */
export function scrubRoomUrl(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.pathname === '/') return url;
    if (!/^\/[A-Za-z]{4}\/?$/.test(u.pathname)) return null;
    u.pathname = '/[room]';
    return u.toString();
  } catch {
    return null;
  }
}
