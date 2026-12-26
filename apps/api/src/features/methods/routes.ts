import { Hono } from 'hono';
import { ok } from '../../lib/response';
import type { AppEnv } from '../../middleware';
import { requireUser } from '../auth/middleware';
import { listMethods } from './service';

export const methodRoutes = new Hono<AppEnv>();

methodRoutes.get('/methods', async (c) => {
  requireUser(c);
  return ok(c, await listMethods(c.env.DB));
});
