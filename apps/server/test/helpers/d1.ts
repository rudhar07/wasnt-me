// A small in-memory stand-in for D1 (node:sqlite), enough for the admin queries.
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

export function fakeD1(): D1Database & { raw: DatabaseSync } {
  const raw = new DatabaseSync(':memory:');
  raw.exec(readFileSync(new URL('../../migrations/0001_admin.sql', import.meta.url), 'utf8'));
  const stmt = (sql: string, args: unknown[]) => ({
    bind: (...a: unknown[]) => stmt(sql, a),
    all: async () => ({ results: raw.prepare(sql).all(...args).map((r) => ({ ...r })), success: true, meta: {} }),
    first: async () => (raw.prepare(sql).get(...args) as object | undefined) ?? null,
    run: async () => {
      raw.prepare(sql).run(...args);
      return { results: [], success: true, meta: {} };
    },
  });
  const db = {
    raw,
    prepare: (sql: string) => stmt(sql, []),
    batch: async (list: Array<{ all(): Promise<unknown> }>) => Promise.all(list.map((s) => s.all())),
  };
  return db as unknown as D1Database & { raw: DatabaseSync };
}
