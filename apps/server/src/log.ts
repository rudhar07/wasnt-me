// Basic structured logging. In production these lines land in Cloudflare Workers Logs
// (observability is enabled in wrangler.jsonc). No third-party services, no player names or tokens.

type Level = 'info' | 'warn' | 'error';

export function log(level: Level, event: string, fields: Record<string, unknown> = {}): void {
  const line = JSON.stringify({ level, event, ...fields, at: new Date().toISOString() });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

export function errorFields(err: unknown): { message: string; stack?: string } {
  if (err instanceof Error) return { message: err.message, stack: err.stack?.split('\n').slice(0, 8).join('\n') };
  return { message: String(err) };
}

const LOG_FIELD_LIMITS = { kind: 32, message: 500, stack: 2000, path: 120, ua: 200, digest: 64 } as const;

/** Validate and trim an error report sent by a browser. Returns null if it's junk. */
export function parseClientReport(raw: unknown): Record<string, string> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  if (typeof input.message !== 'string' || !input.message) return null;
  const out: Record<string, string> = {};
  for (const [key, max] of Object.entries(LOG_FIELD_LIMITS)) {
    const v = input[key];
    if (typeof v === 'string' && v) out[key] = v.slice(0, max);
  }
  // Only the path: drop query strings and fragments.
  if (out.path) out.path = out.path.split(/[?#]/)[0]!;
  return out;
}
