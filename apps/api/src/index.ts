import { Hono } from 'hono';
import { handleError } from './errors';
import { ok } from './lib/response';
import {
  apiCorsMiddleware,
  noStoreMiddleware,
  rateLimitMiddleware,
  requestIdMiddleware,
  securityHeadersMiddleware,
  type AppEnv,
} from './middleware';
import { attachUser } from './features/auth/middleware';
import { adminRoutes } from './features/admin/routes';
import { authRoutes } from './features/auth/routes';
import { libraryRoutes } from './features/library/routes';
import { mediaRoutes } from './features/media/routes';
import { methodRoutes } from './features/methods/routes';
import { practiceRoutes } from './features/practice/routes';
import { questionRoutes } from './features/questions/routes';
import { publicPageRoutes } from './features/seo/pages';

const app = new Hono<AppEnv>();

app.onError((err, c) => handleError(err, c));
app.use('*', requestIdMiddleware());
app.use('*', securityHeadersMiddleware());
app.use('/api/*', noStoreMiddleware());
app.use('/api/*', apiCorsMiddleware());
app.use('/api/*', rateLimitMiddleware());
app.use('/api/*', attachUser());

app.get('/api/health', (c) => ok(c, { status: 'ok', env: c.get('config').env }));
app.get('/api/ready', async (c) => {
  const row = await c.env.DB.prepare('SELECT COUNT(*) AS total FROM knowledge_points').first<{
    total: number;
  }>();
  return ok(c, { status: 'ready', knowledgePoints: row?.total ?? 0 });
});

app.route('/api/auth', authRoutes);
app.route('/api/admin', adminRoutes);
app.route('/api', questionRoutes);
app.route('/api', mediaRoutes);
app.route('/api', methodRoutes);
app.route('/api', practiceRoutes);
app.route('/api', libraryRoutes);
// 公开页面（免登录可看）：题目详情真实路径 + 动态 sitemap，供搜索引擎抓取
app.route('/', publicPageRoutes);

app.notFound((c) => {
  const isApi = c.req.path.startsWith('/api/');
  const isRead = c.req.method === 'GET' || c.req.method === 'HEAD';
  if (!isApi && isRead && c.env.ASSETS) {
    return c.env.ASSETS.fetch(c.req.raw);
  }
  return c.json({ data: null, error: { code: 'NOT_FOUND', message: '接口不存在' } }, 404);
});

export default app;
