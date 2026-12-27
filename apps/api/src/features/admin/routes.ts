import { Hono } from 'hono';
import { badRequest } from '../../errors';
import { ok } from '../../lib/response';
import type { AppEnv } from '../../middleware';
import { requireAdmin, requireUser } from '../auth/middleware';
import { recognizeFormula, uploadImage } from '../media/service';
import { importAdminDrafts } from './import';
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

/** 从 multipart 表单中取出文件字段（兼容 Workers 与 Node 的类型声明差异） */
function formFile(form: FormData | null, names: string[]): File | null {
  if (!form) return null;
  for (const name of names) {
    const value = form.get(name);
    if (value && typeof value === 'object' && 'arrayBuffer' in value && 'type' in value) {
      return value as File;
    }
  }
  return null;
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

// ---------- 图片上传（R2）与图片转 LaTeX（Workers AI） ----------

adminRoutes.post('/uploads', async (c) => {
  requireAdmin(c);
  const form = await c.req.formData().catch(() => null);
  const file = formFile(form, ['file']);
  if (!file) throw badRequest('请选择要上传的图片文件');
  return ok(c, await uploadImage(c.env, file));
});

adminRoutes.post('/ocr', async (c) => {
  requireAdmin(c);
  const form = await c.req.formData().catch(() => null);
  const file = formFile(form, ['image', 'file']);
  if (!file) throw badRequest('请选择要识别的题目图片');
  return ok(c, await recognizeFormula(c.env, c.get('config').ocrModel, file));
});

// ---------- 批量导入（JSON / SQL 生成草稿） ----------

adminRoutes.post('/import', async (c) => {
  requireAdmin(c);
  const body = await readJson(c);
  return ok(c, await importAdminDrafts(c.env, body));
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
  return ok(c, await updateAdminQuestion(c.env, c.req.param('id'), body));
});

adminRoutes.patch('/questions/:id/status', async (c) => {
  requireAdmin(c);
  const body = await readJson(c);
  return ok(c, await setQuestionStatus(c.env.DB, c.req.param('id'), body));
});

adminRoutes.delete('/questions/:id', async (c) => {
  requireAdmin(c);
  return ok(c, await deleteAdminQuestion(c.env, c.req.param('id')));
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
  return ok(c, await updateAdminMethod(c.env, c.req.param('id'), body));
});

adminRoutes.patch('/methods/:id/status', async (c) => {
  requireAdmin(c);
  const body = await readJson(c);
  return ok(c, await setMethodStatus(c.env.DB, c.req.param('id'), body));
});

adminRoutes.delete('/methods/:id', async (c) => {
  requireAdmin(c);
  return ok(c, await deleteAdminMethod(c.env, c.req.param('id')));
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
