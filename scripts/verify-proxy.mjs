#!/usr/bin/env node
/**
 * Pages Function /api/* 同源代理的本地单元测试（无需 Cloudflare 账号）。
 */
import { build } from 'esbuild';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const result = await build({
  entryPoints: [resolve(root, 'functions/api/[[path]].ts')],
  bundle: true,
  platform: 'neutral',
  format: 'esm',
  write: false,
});
const code = result.outputFiles[0].text;
const moduleUrl = `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
const { onRequest } = await import(moduleUrl);

const originalFetch = globalThis.fetch;
let captured = null;
let upstreamBehavior = () => new Response('ok');

globalThis.fetch = async (input, init) => {
  captured = { url: String(input), init };
  return upstreamBehavior(input, init);
};

function makeContext(path, { method = 'GET', body = undefined, headers = {}, env = {} } = {}) {
  return {
    env,
    request: new Request(`https://math-quest-web.pages.dev${path}`, { method, body, headers }),
    waitUntil: () => {},
    next: async () => new Response('fallback'),
  };
}

let passed = 0;
let failed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed += 1;
    console.log(`  FAIL  ${name} — ${err.message}`);
  }
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const env = { API_ORIGIN: 'https://math-quest-api.example.workers.dev' };

try {
  await test('未配置 API_ORIGIN 返回 503', async () => {
    const res = await onRequest(makeContext('/api/health', { env: {} }));
    assert(res.status === 503, `status=${res.status}`);
    const body = await res.json();
    assert(body.error.code === 'API_PROXY_NOT_CONFIGURED', '错误码不匹配');
  });

  await test('拒绝非 HTTPS 或带路径的 API_ORIGIN', async () => {
    for (const bad of ['http://evil.example.com', 'https://api.example.com/path', 'https://u:p@api.example.com']) {
      const res = await onRequest(makeContext('/api/health', { env: { API_ORIGIN: bad } }));
      assert(res.status === 503, `${bad} 未被拒绝`);
    }
  });

  await test('非 /api 路径返回 404', async () => {
    const res = await onRequest(makeContext('/favicon.ico', { env }));
    assert(res.status === 404, `status=${res.status}`);
  });

  await test('GET 转发保留查询参数并透传多个 Set-Cookie', async () => {
    captured = null;
    upstreamBehavior = () => {
      const res = new Response(JSON.stringify({ data: { ok: true } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'X-Request-Id': 'req-123', 'CF-RAY': 'ray-1' },
      });
      res.headers.append('Set-Cookie', 'mq_session=abc; HttpOnly; SameSite=Lax');
      res.headers.append('Set-Cookie', 'mq_theme=light; SameSite=Lax');
      return res;
    };
    const res = await onRequest(makeContext('/api/questions?page=2&kpId=kp-func', {
      env,
      headers: { host: 'math-quest-web.pages.dev', 'X-Forwarded-For': '1.2.3.4' },
    }));
    assert(res.status === 200, `status=${res.status}`);
    assert(captured.url === 'https://math-quest-api.example.workers.dev/api/questions?page=2&kpId=kp-func', `URL=${captured.url}`);
    assert(captured.init.headers.get('x-forwarded-for') === '1.2.3.4', '转发头丢失');
    assert(!captured.init.headers.has('host'), '不应透传 host');
    assert(res.headers.get('x-request-id') === 'req-123', 'X-Request-Id 丢失');
    assert(!res.headers.has('cf-ray'), 'CF-RAY 应被剥离');
    assert(res.headers.get('cache-control') === 'no-store', 'Cache-Control 未设置 no-store');
    const cookies = res.headers.getSetCookie();
    assert(cookies.length === 2, `Set-Cookie 数量应为 2，实际 ${cookies.length}`);
  });

  await test('POST 转发请求体与 Content-Type', async () => {
    captured = null;
    upstreamBehavior = () => new Response(JSON.stringify({ data: { status: 'ok' } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
    const body = JSON.stringify({ email: 'a@b.com', password: 'secret' });
    const res = await onRequest(makeContext('/api/auth/login', {
      method: 'POST',
      body,
      env,
      headers: { 'Content-Type': 'application/json' },
    }));
    assert(res.status === 200, `status=${res.status}`);
    assert(captured.init.method === 'POST', 'method 不匹配');
    assert(captured.init.headers.get('content-type') === 'application/json', 'Content-Type 丢失');
    const forwardedBody = typeof captured.init.body === 'string'
      ? captured.init.body
      : await new Response(captured.init.body).text();
    assert(forwardedBody === body, '请求体不匹配');
  });

  await test('上游不可达返回 502', async () => {
    upstreamBehavior = () => { throw new Error('network down'); };
    const res = await onRequest(makeContext('/api/health', { env }));
    assert(res.status === 502, `status=${res.status}`);
    const body = await res.json();
    assert(body.error.code === 'API_UPSTREAM_UNAVAILABLE', '错误码不匹配');
  });
} finally {
  globalThis.fetch = originalFetch;
}

console.log(`\n代理测试：${passed}/${passed + failed} 通过`);
if (failed) process.exit(1);
