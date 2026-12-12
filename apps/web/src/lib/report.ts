'use client';

// Basic error logging: send crashes to the room server's /api/log (no third parties,
// no names or tokens, path only). Capped per page so a crash loop can't spam.
import { serverConfig } from './config';

const MAX_REPORTS = 8;
const sent = new Set<string>();

/**
 * Reports that say nothing about this app: a cross-origin script's opaque "Script error." (an
 * extension or injected script), the browser's harmless ResizeObserver loop notice, and errors
 * thrown from a browser extension's own code. They'd only bury real bugs on the dashboard.
 */
function isNoise(e: Error): boolean {
  const msg = e.message ?? '';
  if (/^Script error\.?$/i.test(msg.trim())) return true;
  if (/ResizeObserver loop/i.test(msg)) return true;
  return /(?:chrome|moz|safari(?:-web)?)-extension:\/\//.test(e.stack ?? '');
}

export function reportError(kind: string, err: unknown, digest?: string): void {
  if (typeof window === 'undefined' || sent.size >= MAX_REPORTS) return;
  const e = err instanceof Error ? err : new Error(typeof err === 'string' ? err : 'Unknown error');
  if (isNoise(e)) return;
  const key = `${kind}:${e.message}`;
  if (sent.has(key)) return;
  sent.add(key);
  const body = JSON.stringify({
    kind,
    message: e.message || 'Unknown error',
    stack: e.stack?.slice(0, 2000),
    path: window.location.pathname,
    ua: navigator.userAgent.slice(0, 200),
    digest,
  });
  try {
    void fetch(`${serverConfig().httpOrigin}/api/log`, {
      method: 'POST',
      body,
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
    }).catch(() => undefined);
  } catch {
    // Reporting must never throw.
  }
}
