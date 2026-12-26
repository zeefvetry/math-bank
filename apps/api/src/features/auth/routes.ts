import { Hono } from 'hono';
import { clearSessionCookie, readSessionCookie, writeSessionCookie } from '../../lib/cookie';
import { ok } from '../../lib/response';
import { log } from '../../logger';
import type { AppEnv } from '../../middleware';
import { requireUser } from './middleware';
import {
  changePassword,
  loginUser,
  mergeAnonymousData,
  registerUser,
  revokeSession,
} from './service';

export const authRoutes = new Hono<AppEnv>();

const clientIp = (c: { req: { header: (name: string) => string | undefined } }) =>
  c.req.header('CF-Connecting-IP') ?? c.req.header('X-Forwarded-For');

authRoutes.post('/register', async (c) => {
  const body = await c.req.json().catch(() => null);
  const { user, token } = await registerUser(
    c.env.DB,
    c.get('config'),
    body,
    c.req.header('CF-Turnstile-Token'),
    clientIp(c),
  );
  writeSessionCookie(c, token);
  log('info', 'User registered', c.get('requestId'), { userId: user.id });
  return c.json({ data: { user }, error: null }, 201);
});

authRoutes.post('/login', async (c) => {
  const body = await c.req.json().catch(() => null);
  const { user, token } = await loginUser(
    c.env.DB,
    c.get('config'),
    body,
    c.req.header('CF-Turnstile-Token'),
    clientIp(c),
  );
  writeSessionCookie(c, token);
  log('info', 'User logged in', c.get('requestId'), { userId: user.id });
  return ok(c, { user });
});

authRoutes.post('/logout', async (c) => {
  const token = readSessionCookie(c);
  if (token) await revokeSession(c.env.DB, token, c.env.SESSIONS);
  clearSessionCookie(c);
  return ok(c, { loggedOut: true });
});

authRoutes.get('/me', (c) => ok(c, { user: c.get('user') }));

authRoutes.post('/merge', async (c) => {
  const user = requireUser(c);
  const body = await c.req.json().catch(() => null);
  const merged = await mergeAnonymousData(c.env.DB, user.id, body);
  return ok(c, merged);
});

authRoutes.post('/password', async (c) => {
  const user = requireUser(c);
  const token = readSessionCookie(c);
  if (!token) throw new Error('Missing session cookie');
  const body = await c.req.json().catch(() => null);
  await changePassword(c.env.DB, user.id, token, body);
  log('info', 'Password changed', c.get('requestId'), { userId: user.id });
  return ok(c, { changed: true });
});
