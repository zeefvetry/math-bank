import { Hono } from 'hono';
import { badRequest } from '../../errors';
import { ok } from '../../lib/response';
import type { AppEnv } from '../../middleware';
import { requireUser } from '../auth/middleware';
import {
  addFavorite,
  listFavorites,
  listWrongBook,
  removeFavorite,
  removeWrongBook,
  reviewWrongBook,
} from './service';

export const libraryRoutes = new Hono<AppEnv>();

libraryRoutes.get('/wrong-book', async (c) => {
  const user = requireUser(c);
  return ok(c, await listWrongBook(c.env.DB, user.id));
});

libraryRoutes.delete('/wrong-book/:questionId', async (c) => {
  const user = requireUser(c);
  await removeWrongBook(c.env.DB, user.id, c.req.param('questionId'));
  return ok(c, { removed: true });
});

libraryRoutes.post('/wrong-book/:questionId/review', async (c) => {
  const user = requireUser(c);
  await reviewWrongBook(c.env.DB, user.id, c.req.param('questionId'));
  return ok(c, { reviewed: true });
});

libraryRoutes.get('/favorites', async (c) => {
  const user = requireUser(c);
  return ok(c, await listFavorites(c.env.DB, user.id));
});

libraryRoutes.post('/favorites', async (c) => {
  const user = requireUser(c);
  const body = await c.req.json().catch(() => null);
  const questionId = (body as { questionId?: unknown } | null)?.questionId;
  if (typeof questionId !== 'string' || !questionId.trim() || questionId.length > 64) {
    throw badRequest('questionId 无效');
  }
  await addFavorite(c.env.DB, user.id, questionId.trim());
  return ok(c, { added: true });
});

libraryRoutes.delete('/favorites/:questionId', async (c) => {
  const user = requireUser(c);
  await removeFavorite(c.env.DB, user.id, c.req.param('questionId'));
  return ok(c, { removed: true });
});
