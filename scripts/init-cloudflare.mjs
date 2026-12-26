#!/usr/bin/env node
/**
 * 使用 Cloudflare API 幂等创建生产所需的 D1 数据库与 KV 命名空间，
 * 并打印需要填入 GitHub Secrets / Variables 的值。
 *
 * 用法：
 *   CLOUDFLARE_API_TOKEN=xxx CLOUDFLARE_ACCOUNT_ID=xxx node scripts/init-cloudflare.mjs
 */
const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();

if (!token || !accountId) {
  console.error('需要 CLOUDFLARE_API_TOKEN 与 CLOUDFLARE_ACCOUNT_ID 环境变量');
  process.exit(1);
}

const base = `https://api.cloudflare.com/client/v4/accounts/${accountId}`;

async function cf(path, init = {}) {
  const response = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.success) {
    const detail = payload?.errors?.map((e) => e.message).join('; ') || `HTTP ${response.status}`;
    throw new Error(`${path}: ${detail}`);
  }
  return payload.result;
}

async function ensureD1(name) {
  const list = await cf('/d1/database?per_page=100');
  const existing = list.find((item) => item.name === name);
  if (existing) return { id: existing.uuid, created: false };
  const created = await cf('/d1/database', {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
  return { id: created.uuid, created: true };
}

async function ensureKv(title) {
  const list = await cf('/storage/kv/namespaces?per_page=100');
  const existing = list.find((item) => item.title === title);
  if (existing) return { id: existing.id, created: false };
  const created = await cf('/storage/kv/namespaces', {
    method: 'POST',
    body: JSON.stringify({ title }),
  });
  return { id: created.id, created: true };
}

const [d1, kv] = await Promise.all([
  ensureD1('math-quest-db'),
  ensureKv('math-quest-sessions'),
]);

console.log('\nCloudflare 资源已就绪（D1 与 KV）：\n');
console.log(`  D1  math-quest-db       database_id = ${d1.id}   # ${d1.created ? '新建' : '已存在'}`);
console.log(`  KV  math-quest-sessions id          = ${kv.id}   # ${kv.created ? '新建' : '已存在'}`);
console.log('\n两组 ID 已预置在 apps/api/wrangler.jsonc，通常无需再改。');
console.log('\n在 Cloudflare 的 Worker 项目 Math-bank → Settings → Variables and Secrets 中添加：');
console.log('  CLOUDFLARE_API_TOKEN      (Secret，需 Account:D1:Edit、Workers Scripts:Edit、Workers KV Storage:Edit 权限)');
console.log('  TURNSTILE_SECRET_KEY      (Secret，可选；与 VITE_TURNSTILE_SITE_KEY 成对配置)');
console.log('  VITE_TURNSTILE_SITE_KEY   (Variable，可选；Turnstile Widget 的 Site Key)');
console.log('');
