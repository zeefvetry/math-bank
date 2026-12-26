/**
 * Cloudflare Pages Function：将 /api/* 同源代理到独立的 Workers API。
 *
 * 为什么需要同源代理：
 * - 认证使用 HttpOnly + SameSite=Lax Cookie，同源可避免跨站 Cookie 限制
 * - 前端只请求 /api/*，无需在浏览器暴露 Worker 域名
 *
 * 环境变量（Pages Project Settings → Environment variables）：
 * - API_ORIGIN：Worker 根地址，例如 https://math-quest-api.example.workers.dev
 */

interface PagesFunctionEnv {
  API_ORIGIN?: string;
}

interface PagesFunctionContext {
  request: Request;
  env: PagesFunctionEnv;
  waitUntil(promise: Promise<unknown>): void;
  next: (request?: Request) => Promise<Response>;
}

type PagesFunctionHandler = (context: PagesFunctionContext) => Promise<Response> | Response;

const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]);

function proxyError(status: number, code: string, message: string): Response {
  return new Response(
    JSON.stringify({ data: null, error: { code, message } }),
    {
      status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    },
  );
}

function parseApiOrigin(raw: string | undefined): URL | null {
  if (!raw) return null;
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === '127.0.0.1')) {
      return null;
    }
    if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}

export const onRequest: PagesFunctionHandler = async ({ request, env }) => {
  const origin = parseApiOrigin(env.API_ORIGIN);
  if (!origin) {
    return proxyError(503, 'API_PROXY_NOT_CONFIGURED', 'API 服务尚未配置，请检查 API_ORIGIN');
  }

  const incoming = new URL(request.url);
  if (!incoming.pathname.startsWith('/api/')) {
    return proxyError(404, 'NOT_FOUND', '资源不存在');
  }

  const target = new URL(incoming.pathname + incoming.search, origin);
  const headers = new Headers();
  request.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (HOP_BY_HOP.has(lower) || lower === 'host') return;
    headers.set(key, value);
  });

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  const body = hasBody ? await request.arrayBuffer() : undefined;
  let upstream: Response;
  try {
    upstream = await fetch(target.toString(), {
      method: request.method,
      headers,
      body: body && body.byteLength > 0 ? body : undefined,
      redirect: 'manual',
    });
  } catch {
    return proxyError(502, 'API_UPSTREAM_UNAVAILABLE', 'API 服务暂时不可用，请稍后重试');
  }

  const responseHeaders = new Headers();
  const headersWithCookies = upstream.headers as Headers & { getSetCookie?: () => string[] };
  const setCookies = typeof headersWithCookies.getSetCookie === 'function'
    ? headersWithCookies.getSetCookie()
    : [];
  upstream.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (HOP_BY_HOP.has(lower) || lower.startsWith('cf-') || lower === 'set-cookie') return;
    responseHeaders.set(key, value);
  });
  if (setCookies.length === 0) {
    const single = upstream.headers.get('set-cookie');
    if (single) setCookies.push(single);
  }
  for (const cookie of setCookies) {
    responseHeaders.append('Set-Cookie', cookie);
  }
  responseHeaders.set('Cache-Control', 'no-store');
  responseHeaders.set('X-Content-Type-Options', 'nosniff');

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
};
