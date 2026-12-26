import { Hono } from 'hono';
import { ok } from '../../lib/response';
import type { AppEnv } from '../../middleware';
import { getQuestionById, listKnowledgePoints, listQuestions } from './service';

export const questionRoutes = new Hono<AppEnv>();

questionRoutes.get('/knowledge-points', async (c) => ok(c, await listKnowledgePoints(c.env.DB)));

questionRoutes.get('/questions', async (c) => {
  const query = Object.fromEntries(new URL(c.req.url).searchParams.entries());
  const result = await listQuestions(c.env.DB, query);
  return ok(c, result.items, {
    page: result.page,
    pageSize: result.pageSize,
    total: result.total,
  });
});

questionRoutes.get('/questions/:id', async (c) =>
  ok(c, await getQuestionById(c.env.DB, c.req.param('id'))),
);
