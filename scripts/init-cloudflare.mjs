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

console.log('\nCloudflare 资源已就绪，请将以下值填入 GitHub 仓库 Settings → Secrets and variables → Actions：\n');
console.log('Secrets:');
console.log(`  CLOUDFLARE_D1_DATABASE_ID   = ${d1.id}   # ${d1.created ? '新建' : '已存在'}`);
console.log(`  CLOUDFLARE_KV_NAMESPACE_ID  = ${kv.id}   # ${kv.created ? '新建' : '已存在'}`);
console.log('  CLOUDFLARE_API_TOKEN        = (创建 Token 时勾选 Account:D1:Edit、Account:Workers:Edit、Account:Storage:Edit、Account:Cloudflare Pages:Edit)');
console.log('  CLOUDFLARE_ACCOUNT_ID       = <你的 Account ID>');
console.log('  TURNSTILE_SECRET_KEY        = <Turnstile Site 的 Secret Key>');
console.log('\nVariables:');
console.log('  VITE_TURNSTILE_SITE_KEY     = <Turnstile Widget 的 Site Key，生产构建注入前端>');
console.log('  ALLOWED_ORIGINS             = https://math-quest-web.pages.dev');
console.log('  PAGES_PROJECT_NAME          = math-quest-web');
console.log('  API_WORKER_NAME             = math-quest-api');
console.log('');
