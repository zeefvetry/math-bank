import type { Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { AppConfig } from '../config';
import type { AppEnv } from '../middleware';

export const SESSION_COOKIE = 'mq_session';

type AuthContext = Context<AppEnv>;

function options(config: AppConfig, isHttps: boolean) {
  return {
    httpOnly: true,
    // 生产为 prod，或任何通过 HTTPS 访问的环境（如 staging）都带 Secure
    secure: config.env === 'prod' || isHttps,
    sameSite: 'Lax' as const,
    path: '/',
    maxAge: config.sessionTtlSeconds,
  };
}

export function readSessionCookie(c: AuthContext): string | undefined {
  return getCookie(c, SESSION_COOKIE);
}

export function writeSessionCookie(c: AuthContext, token: string): void {
  const isHttps = new URL(c.req.url).protocol === 'https:';
  setCookie(c, SESSION_COOKIE, token, options(c.get('config'), isHttps));
}

export function clearSessionCookie(c: AuthContext): void {
  deleteCookie(c, SESSION_COOKIE, { path: '/', sameSite: 'Lax' });
}
