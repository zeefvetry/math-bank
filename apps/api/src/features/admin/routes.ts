import { Hono } from 'hono';
import { badRequest } from '../../errors';
import { ok } from '../../lib/response';
import type { AppEnv } from '../../middleware';
import { requireAdmin, requireUser } from '../auth/middleware';
import {
  activateAdmin,
  createAdminMethod,
  createAdminQuestion,
  deleteAdminMethod,
  deleteAdminQuestion,
  getAdminMethod,
  getAdminOverview,
  getAdminQuestion,
  listAdminMethods,
  listAdminQuestions,
  listAdminUsers,
  resetUserPassword,
  setMethodStatus,
  setQuestionStatus,
  updateAdminMethod,
  updateAdminQuestion,
  updateUserRole,
} from './service';

export const adminRoutes = new Hono<AppEnv>();

async function readJson(c: { req: { json: () => Promise<unknown> } }): Promise<unknown> {
  const body = await c.req.json().catch(() => null);
  if (!body || typeof body !== 'object') throw badRequest('请求体无效');
  return body;
}

/** 登录用户凭激活码将自己的账号提升为管理员（仅用于首次开通/找回管理入口） */
adminRoutes.post('/setup', async (c) => {
  const user = requireUser(c);
  const body = await readJson(c);
  const profile = await activateAdmin(c.env.DB, c.get('config'), user.id, body);
  return ok(c, { user: profile });
});

adminRoutes.get('/overview', async (c) => {
  requireAdmin(c);
  return ok(c, await getAdminOverview(c.env.DB));
});

// ---------- 题目管理 ----------

adminRoutes.get('/questions', async (c) => {
  requireAdmin(c);
  const query = Object.fromEntries(new URL(c.req.url).searchParams.entries());
  const result = await listAdminQuestions(c.env.DB, query);
  return ok(c, result.items, {
    page: result.page,
    pageSize: result.pageSize,
    total: result.total,
  });
});

adminRoutes.post('/questions', async (c) => {
  requireAdmin(c);
  const body = await readJson(c);
  return ok(c, await createAdminQuestion(c.env.DB, body));
});

adminRoutes.get('/questions/:id', async (c) => {
  requireAdmin(c);
  return ok(c, await getAdminQuestion(c.env.DB, c.req.param('id')));
});

adminRoutes.put('/questions/:id', async (c) => {
  requireAdmin(c);
  const body = await readJson(c);
  return ok(c, await updateAdminQuestion(c.env.DB, c.req.param('id'), body));
});

adminRoutes.patch('/questions/:id/status', async (c) => {
  requireAdmin(c);
  const body = await readJson(c);
  return ok(c, await setQuestionStatus(c.env.DB, c.req.param('id'), body));
});

adminRoutes.delete('/questions/:id', async (c) => {
  requireAdmin(c);
  await deleteAdminQuestion(c.env.DB, c.req.param('id'));
  return ok(c, { deleted: true });
});

// ---------- 方法卡片管理 ----------

adminRoutes.get('/methods', async (c) => {
  requireAdmin(c);
  return ok(c, await listAdminMethods(c.env.DB));
});

adminRoutes.post('/methods', async (c) => {
  requireAdmin(c);
  const body = await readJson(c);
  return ok(c, await createAdminMethod(c.env.DB, body));
});

adminRoutes.get('/methods/:id', async (c) => {
  requireAdmin(c);
  return ok(c, await getAdminMethod(c.env.DB, c.req.param('id')));
});

adminRoutes.put('/methods/:id', async (c) => {
  requireAdmin(c);
  const body = await readJson(c);
  return ok(c, await updateAdminMethod(c.env.DB, c.req.param('id'), body));
});

adminRoutes.patch('/methods/:id/status', async (c) => {
  requireAdmin(c);
  const body = await readJson(c);
  return ok(c, await setMethodStatus(c.env.DB, c.req.param('id'), body));
});

adminRoutes.delete('/methods/:id', async (c) => {
  requireAdmin(c);
  await deleteAdminMethod(c.env.DB, c.req.param('id'));
  return ok(c, { deleted: true });
});

// ---------- 注册用户管理 ----------

adminRoutes.get('/users', async (c) => {
  requireAdmin(c);
  const query = Object.fromEntries(new URL(c.req.url).searchParams.entries());
  const result = await listAdminUsers(c.env.DB, query);
  return ok(c, result.items, {
    page: result.page,
    pageSize: result.pageSize,
    total: result.total,
  });
});

adminRoutes.patch('/users/:id/role', async (c) => {
  const admin = requireAdmin(c);
  const body = await readJson(c);
  return ok(c, await updateUserRole(c.env.DB, admin.id, c.req.param('id'), body));
});

adminRoutes.post('/users/:id/reset-password', async (c) => {
  const admin = requireAdmin(c);
  const body = await readJson(c);
  return ok(c, await resetUserPassword(c.env.DB, c.env.SESSIONS, admin.id, c.req.param('id'), body));
});
