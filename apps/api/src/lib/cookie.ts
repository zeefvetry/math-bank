import type { Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { AppConfig } from '../config';
import type { AppEnv } from '../middleware';

export const SESSION_COOKIE = 'mq_session';

type AuthContext = Context<AppEnv>;

function options(config: AppConfig) {
  return {
    httpOnly: true,
    secure: config.env === 'prod',
    sameSite: 'Lax' as const,
    path: '/',
    maxAge: config.sessionTtlSeconds,
  };
}

export function readSessionCookie(c: AuthContext): string | undefined {
  return getCookie(c, SESSION_COOKIE);
}

export function writeSessionCookie(c: AuthContext, token: string): void {
  setCookie(c, SESSION_COOKIE, token, options(c.get('config')));
}

export function clearSessionCookie(c: AuthContext): void {
  deleteCookie(c, SESSION_COOKIE, { path: '/', sameSite: 'Lax' });
}
