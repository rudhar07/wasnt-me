// A small in-memory stand-in for D1 (node:sqlite), enough for the admin queries.
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

export function fakeD1(): D1Database & { raw: DatabaseSync } {
  const raw = new DatabaseSync(':memory:');
  // Every migration, in order, as `wrangler d1 migrations apply` runs them.
  const dir = new URL('../../migrations/', import.meta.url);
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.sql')).sort()) raw.exec(readFileSync(new URL(f, dir), 'utf8'));
  const stmt = (sql: string, args: unknown[]) => ({
    bind: (...a: unknown[]) => stmt(sql, a),
    all: async () => ({ results: raw.prepare(sql).all(...args).map((r) => ({ ...r })), success: true, meta: {} }),
    first: async () => (raw.prepare(sql).get(...args) as object | undefined) ?? null,
    run: async () => {
      const r = raw.prepare(sql).run(...(args as never[])) as { changes: number | bigint };
      return { results: [], success: true, meta: { changes: Number(r.changes) } };
    },
  });
  const db = {
    raw,
    prepare: (sql: string) => stmt(sql, []),
    batch: async (list: Array<{ all(): Promise<unknown> }>) => Promise.all(list.map((s) => s.all())),
  };
  return db as unknown as D1Database & { raw: DatabaseSync };
}
