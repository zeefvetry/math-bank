import { Hono } from 'hono';
import { ok } from '../../lib/response';
import type { AppEnv } from '../../middleware';
import { requireUser } from '../auth/middleware';
import { getQuestionById, listKnowledgePoints, listQuestions, listQuestionSources } from './service';

export const questionRoutes = new Hono<AppEnv>();

questionRoutes.get('/knowledge-points', async (c) => {
  requireUser(c);
  return ok(c, await listKnowledgePoints(c.env.DB));
});

questionRoutes.get('/questions', async (c) => {
  requireUser(c);
  const query = Object.fromEntries(new URL(c.req.url).searchParams.entries());
  const result = await listQuestions(c.env.DB, query);
  return ok(c, result.items, {
    page: result.page,
    pageSize: result.pageSize,
    total: result.total,
  });
});

questionRoutes.get('/questions/sources', async (c) => {
  requireUser(c);
  return ok(c, await listQuestionSources(c.env.DB));
});

questionRoutes.get('/questions/:id', async (c) => {
  // 已发布题目允许匿名读取（公开题目详情页 /questions/:id 与搜索引擎抓取）
  return ok(c, await getQuestionById(c.env.DB, c.req.param('id')));
});
