import type { Context, MiddlewareHandler } from 'hono';
import type { UserProfile } from '@math-quest/shared';
import { forbidden, unauthorized } from '../../errors';
import { readSessionCookie } from '../../lib/cookie';
import type { AppEnv } from '../../middleware';
import { getUserByToken } from './service';

export function attachUser(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    c.set('user', null);
    const token = readSessionCookie(c);
    if (token) c.set('user', await getUserByToken(c.env.DB, token));
    await next();
  };
}

export function requireUser(c: Context<AppEnv>): UserProfile {
  const user = c.get('user');
  if (!user) throw unauthorized();
  return user;
}

export function requireAdmin(c: Context<AppEnv>): UserProfile {
  const user = requireUser(c);
  if (user.role !== 'admin') throw forbidden('需要管理员权限');
  return user;
}
