#!/usr/bin/env node
/**
 * 从 GitHub Actions Secrets 注入 Cloudflare 生产资源 ID，生成 CI 专用 wrangler 配置。
 * 生成文件 wrangler.ci.jsonc 已被 .gitignore 忽略，不会入库。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(root, 'apps/api/wrangler.jsonc');
const target = resolve(root, 'apps/api/wrangler.ci.jsonc');

const databaseId = process.env.CLOUDFLARE_D1_DATABASE_ID?.trim();
const namespaceId = process.env.CLOUDFLARE_KV_NAMESPACE_ID?.trim();
const allowedOrigins = process.env.ALLOWED_ORIGINS?.trim() ?? '';
const workerName = process.env.API_WORKER_NAME?.trim() || 'math-bank';

// 去掉 JSONC 行注释后再解析
const raw = readFileSync(source, 'utf8').replace(/^\s*\/\/.*$/gm, '');
const config = JSON.parse(raw);

const defaultDatabaseId = config.d1_databases?.find((db) => db.binding === 'DB')?.database_id;
const defaultNamespaceId = config.kv_namespaces?.find((kv) => kv.binding === 'SESSIONS')?.id;
const finalDatabaseId = databaseId || defaultDatabaseId;
const finalNamespaceId = namespaceId || defaultNamespaceId;

const failures = [];
if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(finalDatabaseId ?? '')) {
  failures.push('D1 database_id 无效：请设置 CLOUDFLARE_D1_DATABASE_ID 或更新 apps/api/wrangler.jsonc');
}
if (!/^[0-9a-f]{32}$/i.test(finalNamespaceId ?? '')) {
  failures.push('KV namespace id 无效：请设置 CLOUDFLARE_KV_NAMESPACE_ID 或更新 apps/api/wrangler.jsonc');
}
if (failures.length) {
  console.error('[prepare-wrangler] 配置校验失败：');
  for (const item of failures) console.error(`  - ${item}`);
  process.exit(1);
}

const turnstileReady = Boolean(
  process.env.TURNSTILE_SECRET_KEY?.trim() && process.env.VITE_TURNSTILE_SITE_KEY?.trim(),
);
const appEnv = turnstileReady ? 'prod' : 'staging';

config.name = workerName;
config.vars = {
  ...config.vars,
  APP_ENV: appEnv,
  ALLOWED_ORIGINS: allowedOrigins,
};
config.d1_databases = config.d1_databases.map((db) => (
  db.binding === 'DB' ? { ...db, database_id: finalDatabaseId } : db
));
config.kv_namespaces = config.kv_namespaces.map((kv) => (
  kv.binding === 'SESSIONS' ? { ...kv, id: finalNamespaceId } : kv
));

writeFileSync(target, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
console.log(`[prepare-wrangler] 已生成 ${target}（worker=${workerName}, APP_ENV=${appEnv}）`);
if (!turnstileReady) {
  console.log('[prepare-wrangler] 未配置完整 Turnstile 密钥对，使用 staging；补齐后自动切换 prod');
}
if (!config.assets?.directory) {
  console.warn('[prepare-wrangler] 警告：未配置 assets.directory，Worker 不会托管前端静态站点');
}
