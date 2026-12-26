#!/usr/bin/env node
/**
 * 线上验收脚本：检查静态资源、安全响应头、同源 API、D1 数据与管理接口鉴权。
 * 用法：node scripts/verify-production.mjs https://<worker>.<subdomain>.workers.dev
 */
import { setTimeout as delay } from 'node:timers/promises';

const rawBase = process.argv[2] || process.env.WORKER_URL || '';
if (!rawBase) {
  console.error('用法：node scripts/verify-production.mjs https://<worker>.<subdomain>.workers.dev');
  process.exit(1);
}
const baseUrl = rawBase.replace(/\/+$/, '');
const expectedEnv = process.env.EXPECT_ENV?.trim() || '';
const checks = [];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function fetchWithRetry(path, init = {}, retries = 2) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await fetch(`${baseUrl}${path}`, { redirect: 'manual', ...init });
    } catch (err) {
      lastError = err;
      if (attempt < retries) await delay(1500 * (attempt + 1));
    }
  }
  throw lastError;
}

async function check(name, fn) {
  try {
    await fn();
    checks.push({ name, ok: true });
    console.log(`  PASS  ${name}`);
  } catch (err) {
    checks.push({ name, ok: false, message: err.message });
    console.log(`  FAIL  ${name} — ${err.message}`);
  }
}

async function jsonApi(path) {
  const response = await fetchWithRetry(path);
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const code = payload?.error?.code;
    if (code === 'API_PROXY_NOT_CONFIGURED') {
      throw new Error('API 代理未配置，请确认已部署单 Worker 全栈版本');
    }
    throw new Error(`HTTP ${response.status} ${payload?.error?.message ?? ''}`.trim());
  }
  return { response, payload };
}

console.log(`\nMathQuest 线上验收：${baseUrl}\n`);

await check('首页 HTML 与 PWA 资源引用', async () => {
  const response = await fetchWithRetry('/');
  assert(response.status === 200, `HTTP ${response.status}`);
  const html = await response.text();
  assert(html.includes('MathQuest'), '缺少站点标题');
  assert(html.includes('/icon.svg'), '缺少图标引用');
  assert(html.includes('/manifest.webmanifest'), '缺少 manifest 引用');
});

await check('安全响应头（静态资源层）', async () => {
  const response = await fetchWithRetry('/');
  const required = ['x-content-type-options', 'referrer-policy', 'content-security-policy', 'permissions-policy'];
  for (const header of required) {
    assert(response.headers.get(header), `缺少 ${header}`);
  }
  assert(response.headers.get('x-content-type-options') === 'nosniff', 'X-Content-Type-Options 不为 nosniff');
  if (baseUrl.startsWith('https://')) {
    assert(response.headers.get('strict-transport-security'), '缺少 HSTS');
  }
});

await check('图标与 manifest 可访问', async () => {
  for (const path of ['/icon.svg', '/icon-192.png', '/icon-512.png', '/favicon.ico', '/apple-touch-icon.png', '/manifest.webmanifest', '/robots.txt']) {
    const response = await fetchWithRetry(path);
    assert(response.status === 200, `${path} 返回 HTTP ${response.status}`);
  }
});

await check('API 健康检查与生产环境标识', async () => {
  const { payload } = await jsonApi('/api/health');
  assert(payload?.data?.status === 'ok', 'health 返回异常');
  if (expectedEnv) {
    assert(payload.data.env === expectedEnv, `APP_ENV 应为 ${expectedEnv}，实际为 ${payload.data.env}`);
  } else {
    assert(
      payload.data.env === 'prod' || payload.data.env === 'staging',
      `APP_ENV 应为 prod 或 staging，实际为 ${payload.data.env}`,
    );
  }
  if (payload.data.env === 'staging') {
    console.log('  NOTE  APP_ENV=staging（未配置完整 Turnstile 密钥对，属预期）');
  }
});

await check('D1 就绪、知识点与方法卡片数据', async () => {
  const { payload } = await jsonApi('/api/ready');
  assert(payload?.data?.status === 'ready', 'ready 返回异常');
  assert(payload.data.knowledgePoints >= 6, `知识点数量异常：${payload.data.knowledgePoints}`);
  const kps = await jsonApi('/api/knowledge-points');
  assert(Array.isArray(kps.payload?.data) && kps.payload.data.length >= 6, 'knowledge-points 列表异常');
  const methods = await jsonApi('/api/methods');
  assert(
    Array.isArray(methods.payload?.data) && methods.payload.data.length >= 6,
    `方法卡片数量异常：${methods.payload?.data?.length ?? 0}`,
  );
  const first = methods.payload.data[0];
  assert(
    typeof first?.title === 'string' && Array.isArray(first.formulas) && first.formulas.length > 0,
    '方法卡片结构异常',
  );
});

await check('题库分页、筛选与详情（KaTeX 题干）', async () => {
  const { payload } = await jsonApi('/api/questions?pageSize=2&kpId=kp-func');
  assert(payload?.data?.length === 2, '分页返回题数不为 2');
  assert(payload.meta?.total >= 5, '知识点筛选总数异常');
  const first = payload.data[0];
  const detail = await jsonApi(`/api/questions/${encodeURIComponent(first.id)}`);
  assert(detail.payload?.data?.id === first.id, '题目详情 ID 不匹配');
  const stem = detail.payload.data.stemMd ?? detail.payload.data.stem_md ?? '';
  assert(stem.includes('$'), '题干缺少 LaTeX 公式');
});

await check('同源认证接口与 Cookie 会话', async () => {
  const { response, payload } = await jsonApi('/api/auth/me');
  assert(payload?.data?.user === null, '未登录时 user 应为空');
  assert(response.headers.get('cache-control')?.includes('no-store'), 'API 响应未禁用缓存');
});

await check('管理接口要求管理员身份', async () => {
  const response = await fetchWithRetry('/api/admin/overview');
  assert(response.status === 401, `未登录访问管理接口应返回 401，实际 ${response.status}`);
  const payload = await response.json().catch(() => null);
  assert(payload?.error?.code === 'UNAUTHORIZED', '管理接口错误码异常');
  const setup = await fetchWithRetry('/api/admin/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ setupKey: 'invalid-probe' }),
  });
  assert(setup.status === 401, `未登录调用激活接口应返回 401，实际 ${setup.status}`);
});

const failed = checks.filter((item) => !item.ok);
console.log(`\n结果：${checks.length - failed.length}/${checks.length} 通过`);
if (failed.length) {
  console.error('验收失败，请按上述 FAIL 项逐项排查。');
  process.exit(1);
}
console.log('线上验收全部通过。\n');
