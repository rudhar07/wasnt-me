'use client';

// Basic error logging: send crashes to the room server's /api/log (no third parties,
// no names or tokens, path only). Capped per page so a crash loop can't spam.
import { serverConfig } from './config';

const MAX_REPORTS = 8;
const sent = new Set<string>();

export function reportError(kind: string, err: unknown, digest?: string): void {
  if (typeof window === 'undefined' || sent.size >= MAX_REPORTS) return;
  const e = err instanceof Error ? err : new Error(typeof err === 'string' ? err : 'Unknown error');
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
