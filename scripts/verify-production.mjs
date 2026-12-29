#!/usr/bin/env node
/**
 * 线上验收脚本：检查静态资源、安全响应头、同源 API、D1 数据、管理接口与媒体/OCR 鉴权。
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
      return await fetch(`${baseUrl}${path}`, {
        redirect: 'manual',
        signal: AbortSignal.timeout(15000),
        ...init,
      });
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

await check('D1 就绪（知识点数据）', async () => {
  const { payload } = await jsonApi('/api/ready');
  assert(payload?.data?.status === 'ready', 'ready 返回异常');
  assert(payload.data.knowledgePoints >= 6, `知识点数量异常：${payload.data.knowledgePoints}`);
});

await check('题库列表、知识点与方法卡片需登录访问', async () => {
  for (const path of ['/api/knowledge-points', '/api/questions?pageSize=2', '/api/methods']) {
    const response = await fetchWithRetry(path);
    assert(response.status === 401, `${path} 未登录应返回 401，实际 ${response.status}`);
    const payload = await response.json().catch(() => null);
    assert(payload?.error?.code === 'UNAUTHORIZED', `${path} 错误码异常`);
    assert(payload?.data == null, `${path} 未登录不应返回内容`);
  }
});

await check('公开题目详情页可匿名访问并包含 SEO 元信息', async () => {
  const api = await fetchWithRetry('/api/questions/func-03');
  assert(api.status === 200, `未登录读取已发布题目应返回 200，实际 ${api.status}`);
  const apiPayload = await api.json().catch(() => null);
  assert(apiPayload?.data?.id === 'func-03', '公开题目接口返回数据异常');

  const page = await fetchWithRetry('/questions/func-03');
  assert(page.status === 200, `/questions/func-03 返回 HTTP ${page.status}`);
  const html = await page.text();
  assert(html.includes('<title>'), '题目页缺少 title');
  assert(html.includes('https://gzsx.us.ci/questions/func-03'), '题目页缺少 canonical/og:url');
  assert(html.includes('"@type":"QAPage"'), '题目页缺少 QAPage JSON-LD');
  assert(html.includes('答案与解析'), '题目页缺少预渲染正文');
  assert(html.includes('/assets/'), '题目页缺少前端资源引用');

  const missing = await fetchWithRetry('/questions/no-such-question-xyz');
  assert(missing.status === 404, `不存在的题目应返回 404，实际 ${missing.status}`);
  const missingHtml = await missing.text();
  assert(missingHtml.includes('noindex'), '404 题目页应标记 noindex');
});

await check('动态 sitemap 列出已发布题目', async () => {
  const response = await fetchWithRetry('/sitemap.xml');
  assert(response.status === 200, `sitemap 返回 HTTP ${response.status}`);
  assert(response.headers.get('content-type')?.includes('xml'), 'sitemap Content-Type 异常');
  const xml = await response.text();
  assert(xml.includes('<loc>https://gzsx.us.ci/</loc>'), 'sitemap 缺少首页');
  assert(xml.includes('<loc>https://gzsx.us.ci/questions/func-03</loc>'), 'sitemap 缺少题目详情页');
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
  const importProbe = await fetchWithRetry('/api/admin/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: '[]', dryRun: true }),
  });
  assert(importProbe.status === 401, `未登录调用批量导入接口应返回 401，实际 ${importProbe.status}`);
  const importPayload = await importProbe.json().catch(() => null);
  assert(importPayload?.error?.code === 'UNAUTHORIZED', '批量导入接口错误码异常');
});

await check('媒体可匿名读取（不存在的键返回 404），图片上传与 OCR 接口仍需登录', async () => {
  const media = await fetchWithRetry('/api/media/questions/00000000-0000-0000-0000-000000000000.png');
  assert(media.status === 404, `匿名读取不存在的题库图片应返回 404，实际 ${media.status}`);
  for (const path of ['/api/admin/uploads', '/api/admin/ocr']) {
    const response = await fetchWithRetry(path, { method: 'POST' });
    assert(response.status === 401, `未登录调用 ${path} 应返回 401，实际 ${response.status}`);
    const payload = await response.json().catch(() => null);
    assert(payload?.error?.code === 'UNAUTHORIZED', `${path} 错误码异常`);
  }
});

const failed = checks.filter((item) => !item.ok);
console.log(`\n结果：${checks.length - failed.length}/${checks.length} 通过`);
if (failed.length) {
  console.error('验收失败，请按上述 FAIL 项逐项排查。');
  process.exit(1);
}
console.log('线上验收全部通过。\n');
