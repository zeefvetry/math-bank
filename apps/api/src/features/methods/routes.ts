import { Hono } from 'hono';
import { ok } from '../../lib/response';
import type { AppEnv } from '../../middleware';
import { listMethods } from './service';

export const methodRoutes = new Hono<AppEnv>();

methodRoutes.get('/methods', async (c) => ok(c, await listMethods(c.env.DB)));
