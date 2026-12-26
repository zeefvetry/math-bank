import { Hono } from 'hono';
import { badRequest } from '../../errors';
import { ok } from '../../lib/response';
import type { AppEnv } from '../../middleware';
import { requireUser } from '../auth/middleware';
import { getUserStats, submitAttempt } from './service';

export const practiceRoutes = new Hono<AppEnv>();

practiceRoutes.post('/attempts', async (c) => {
  const user = requireUser(c);
  const body = await c.req.json().catch(() => null);
  if (!body || typeof body !== 'object') throw badRequest('请求体无效');
  return ok(c, await submitAttempt(c.env.DB, user.id, body));
});

practiceRoutes.get('/stats', async (c) => {
  const user = requireUser(c);
  return ok(c, await getUserStats(c.env.DB, user.id));
});
