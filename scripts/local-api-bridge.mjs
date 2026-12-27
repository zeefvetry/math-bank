import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const apiEntry = path.join(root, 'apps/api/src/index.ts');
const sharedEntry = path.join(root, 'packages/shared/src/index.ts');
const migrationsDir = path.join(root, 'db/migrations');
const seedPath = path.join(root, 'db/seed.sql');
const dataDir = path.join(root, '.data');
const dbPath = path.join(dataDir, 'dev.sqlite');

let appPromise;
let adapter;

const mediaDir = path.join(dataDir, 'media');
const mediaMetaDir = path.join(dataDir, 'media-meta');

async function valueToBuffer(value) {
  if (typeof value === 'string') return Buffer.from(value);
  if (value instanceof ArrayBuffer) return Buffer.from(value);
  if (ArrayBuffer.isView(value)) {
    return Buffer.from(value.buffer, value.byteOffset, value.byteLength);
  }
  if (value && typeof value.arrayBuffer === 'function') {
    return Buffer.from(await value.arrayBuffer());
  }
  return Buffer.alloc(0);
}

/** 本地预览用 R2 模拟：对象字节存 .data/media，元数据存 .data/media-meta */
const localMediaBucket = {
  async put(key, value, options = {}) {
    const filePath = path.join(mediaDir, key);
    mkdirSync(path.dirname(filePath), { recursive: true });
    writeFileSync(filePath, await valueToBuffer(value));
    const metaPath = path.join(mediaMetaDir, `${key}.json`);
    mkdirSync(path.dirname(metaPath), { recursive: true });
    writeFileSync(metaPath, JSON.stringify({ httpMetadata: options.httpMetadata ?? {} }), 'utf8');
  },
  async get(key) {
    const filePath = path.join(mediaDir, key);
    if (!existsSync(filePath)) return null;
    const buffer = readFileSync(filePath);
    let httpMetadata = {};
    try {
      const metaPath = path.join(mediaMetaDir, `${key}.json`);
      if (existsSync(metaPath)) {
        httpMetadata = JSON.parse(readFileSync(metaPath, 'utf8')).httpMetadata ?? {};
      }
    } catch {
      httpMetadata = {};
    }
    return {
      body: new Response(buffer).body,
      httpMetadata,
      size: buffer.length,
      httpEtag: `"local-${buffer.length}"`,
      async arrayBuffer() {
        return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
      },
    };
  },
  async delete(keys) {
    for (const key of Array.isArray(keys) ? keys : [keys]) {
      if (typeof key !== 'string' || !key.startsWith('questions/') || key.includes('..')) continue;
      rmSync(path.join(mediaDir, key), { force: true });
      rmSync(path.join(mediaMetaDir, `${key}.json`), { force: true });
    }
  },
};

function normalizeParams(params) {
  return params.map((p) => (p === undefined ? null : p));
}

function getDb() {
  if (adapter) return adapter;
  mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON');
  const created = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'users'")
    .get();
  if (!created) {
    for (const file of readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort()) {
      db.exec(readFileSync(path.join(migrationsDir, file), 'utf8'));
    }
    db.exec(readFileSync(seedPath, 'utf8'));
  }
  adapter = {
    prepare(sql) {
      let params = [];
      const stmt = {
        bind(...values) {
          params = values;
          return stmt;
        },
        all() {
          return { results: db.prepare(sql).all(...normalizeParams(params)), success: true, meta: {} };
        },
        first(columnName) {
          const row = db.prepare(sql).get(...normalizeParams(params));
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
    async exec(sql) {
      db.exec(sql);
      return { count: 0, duration: 0 };
    },
    async batch(statements) {
      const results = [];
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
  return adapter;
}

async function getApp() {
  if (!appPromise) {
    appPromise = build({
      entryPoints: [apiEntry],
      bundle: true,
      write: false,
      format: 'esm',
      platform: 'node',
      target: 'node22',
      alias: { '@math-quest/shared': sharedEntry },
      external: ['node:*'],
      logLevel: 'silent',
    }).then(async ({ outputFiles }) => {
      const code = outputFiles[0].text;
      const mod = await import(
        `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`
      );
      return mod.default;
    });
  }
  return appPromise;
}

export async function handleLocalApi(req, res, next) {
  if (!req.url?.startsWith('/api/')) return next();
  try {
    const app = await getApp();
    const url = new URL(req.url, `http://${req.headers.host ?? '127.0.0.1'}`);
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (Array.isArray(value)) {
        for (const item of value) headers.append(key, item);
      } else if (value) {
        headers.set(key, value);
      }
    }
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = chunks.length ? Buffer.concat(chunks) : undefined;
    const webRequest = new Request(url, {
      method: req.method,
      headers,
      body,
      ...(body ? { duplex: 'half' } : {}),
    });
    const webResponse = await app.fetch(webRequest, {
      DB: getDb(),
      APP_ENV: 'dev',
      ADMIN_SETUP_KEY: process.env.ADMIN_SETUP_KEY || 'mathquest-dev-admin',
      MEDIA: localMediaBucket,
    });
    res.statusCode = webResponse.status;
    webResponse.headers.forEach((value, key) => res.setHeader(key, value));
    res.end(Buffer.from(await webResponse.arrayBuffer()));
  } catch (error) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        data: null,
        error: { code: 'LOCAL_API_ERROR', message: error instanceof Error ? error.message : String(error) },
      }),
    );
  }
}
