import type { MiddlewareHandler } from 'hono';
import { cors } from 'hono/cors';
import type { UserProfile } from '@math-quest/shared';
import { loadConfig, type AppConfig, type Bindings } from './config';
import { AppError } from './errors';
import { log } from './logger';

export type AppVariables = {
  requestId: string;
  config: AppConfig;
  user: UserProfile | null;
};

export type AppEnv = {
  Bindings: Bindings;
  Variables: AppVariables;
};

const buckets = new Map<string, { count: number; resetAt: number }>();

export function requestIdMiddleware(): MiddlewareHandler<{
  Bindings: Bindings;
  Variables: AppVariables;
}> {
  return async (c, next) => {
    const id = crypto.randomUUID();
    c.set('requestId', id);
    c.set('config', loadConfig(c.env));
    c.header('X-Request-Id', id);
    await next();
  };
}

export function securityHeadersMiddleware(): MiddlewareHandler {
  return async (c, next) => {
    await next();
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    c.header('X-Frame-Options', 'DENY');
    c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    c.header(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'",
    );
    if (c.get('config')?.env === 'prod') {
      c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
  };
}

/** 接口响应统一禁止缓存（含会话状态与用户私有数据），避免浏览器/代理复用 */
export function noStoreMiddleware(): MiddlewareHandler {
  return async (c, next) => {
    c.header('Cache-Control', 'no-store');
    await next();
  };
}

export function apiCorsMiddleware(): MiddlewareHandler<{
  Bindings: Bindings;
  Variables: AppVariables;
}> {
  return cors({
    origin: (origin, c) => {
      const allowed = c.get('config')?.allowedOrigins ?? [];
      if (!origin) return allowed[0] ?? '';
      return allowed.includes(origin) ? origin : '';
    },
    allowHeaders: ['Content-Type'],
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    credentials: true,
    maxAge: 600,
  });
}

export function rateLimitMiddleware(): MiddlewareHandler<{
  Bindings: Bindings;
  Variables: AppVariables;
}> {
  return async (c, next) => {
    const isAuthPath = c.req.path.startsWith('/api/auth/');
    const limit = isAuthPath ? 10 : 120;
    const windowMs = 60_000;
    const ip = c.req.header('CF-Connecting-IP') ?? c.req.header('X-Forwarded-For') ?? 'unknown';
    const key = `${isAuthPath ? 'auth' : 'api'}:${ip}`;
    const now = Date.now();
    if (buckets.size > 5000) {
      for (const [bucketKey, value] of buckets) {
        if (now >= value.resetAt) buckets.delete(bucketKey);
      }
    }
    const current = buckets.get(key);

    if (!current || now >= current.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
    } else {
      current.count += 1;
      if (current.count > limit) {
        log('warn', 'Rate limit exceeded', c.get('requestId'), { ip, path: c.req.path });
        throw new AppError('RATE_LIMITED', '请求过于频繁，请稍后再试', 429);
      }
    }
    await next();
  };
}
