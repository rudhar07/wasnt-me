'use client';

// Basic error logging: send crashes to the room server's /api/log (no third parties,
// no names or tokens, path only). Capped per page so a crash loop can't spam.
import { serverConfig } from './config';

const MAX_REPORTS = 8;
const sent = new Set<string>();

/** The stack's frame lines (Chrome "    at …", Firefox/Safari "fn@url:line:col"), without the message line. */
function frames(stack: string): string[] {
  return stack.split('\n').filter((l) => /^\s+at\s/.test(l) || /@\S+:\d+:\d+\)?\s*$/.test(l));
}

const EXTENSION = /(?:chrome|moz|safari(?:-web)?)-extension:\/\//;

/**
 * Reports that say nothing about this app: a cross-origin script's opaque "Script error." (an
 * extension or injected script), the browser's harmless ResizeObserver loop notice, and errors
 * thrown from a browser extension's own code. They'd only bury real bugs on the dashboard.
 * "Thrown from" means the top frame: an extension that wraps fetch or addEventListener shows up
 * lower down in the stacks of this app's own errors, and those are real.
 */
function isNoise(message: string, stack: string | undefined): boolean {
  if (/^Script error\.?$/i.test(message.trim())) return true;
  if (/ResizeObserver loop/i.test(message)) return true;
  if (!stack) return false;
  const top = frames(stack)[0];
  return top !== undefined && EXTENSION.test(top);
}

function messageOf(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  try {
    const json = JSON.stringify(err);
    if (json && json !== '{}') return json.slice(0, 500);
  } catch {
    // fall through
  }
  return String(err);
}

/**
 * Send one error report. `where` is a location for errors that aren't Error objects (a plain
 * message from window.onerror, a rejected promise with a string): it stands in for the stack, so
 * the report never carries a made-up stack pointing at this file.
 */
export function reportError(kind: string, err: unknown, digest?: string, where?: string): void {
  if (typeof window === 'undefined' || sent.size >= MAX_REPORTS) return;
  const message = messageOf(err) || 'Unknown error';
  const stack = err instanceof Error ? err.stack : where;
  if (isNoise(message, stack)) return;
  const key = `${kind}:${message}`;
  if (sent.has(key)) return;
  sent.add(key);
  const body = JSON.stringify({
    kind,
    message,
    stack: stack?.slice(0, 2000),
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
