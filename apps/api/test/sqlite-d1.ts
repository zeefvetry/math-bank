import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

type SqlParam = string | number | null | Uint8Array;

function normalizeParams(params: unknown[]): SqlParam[] {
  return params.map((p) => (p === undefined ? null : (p as SqlParam)));
}

export function createTestDb(): D1Database {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');

  const migrationsDir = fileURLToPath(new URL('../../../db/migrations', import.meta.url));
  for (const file of readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort()) {
    db.exec(readFileSync(`${migrationsDir}/${file}`, 'utf8'));
  }
  const seedPath = fileURLToPath(new URL('../../../db/seed.sql', import.meta.url));
  db.exec(readFileSync(seedPath, 'utf8'));

  const adapter = {
    prepare(sql: string) {
      let params: unknown[] = [];
      const stmt = {
        bind(...values: unknown[]) {
          params = values;
          return stmt;
        },
        all() {
          return { results: db.prepare(sql).all(...normalizeParams(params)), success: true, meta: {} };
        },
        first(columnName?: string) {
          const row = db.prepare(sql).get(...normalizeParams(params)) as
            | Record<string, unknown>
            | undefined;
          if (!row) return null;
          return columnName ? (row[columnName] ?? null) : row;
        },
        run() {
          const info = db.prepare(sql).run(...normalizeParams(params));
          return {
            success: true,
            meta: { changes: info.changes, last_row_id: Number(info.lastInsertRowid) },
          };
        },
      };
      return stmt;
    },
    async exec(sql: string) {
      db.exec(sql);
      return { count: 0, duration: 0 };
    },
    async batch(statements: Array<{ run: () => unknown }>) {
      const results: unknown[] = [];
      db.exec('BEGIN');
      try {
        for (const statement of statements) results.push(statement.run());
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      return results;
    },
  };

  return adapter as unknown as D1Database;
}
