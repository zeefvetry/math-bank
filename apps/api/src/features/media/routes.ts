import { Hono } from 'hono';
import type { AppEnv } from '../../middleware';
import { requireUser } from '../auth/middleware';
import { getMedia } from './service';

export const mediaRoutes = new Hono<AppEnv>();

/** 读取题目/方法配图：与内容接口一致，必须登录后访问 */
mediaRoutes.get('/media/*', async (c) => {
  requireUser(c);
  const key = c.req.path.slice('/api/media/'.length);
  const media = await getMedia(c.env, key);
  const headers: Record<string, string> = { 'Content-Type': media.contentType };
  if (media.etag) headers.ETag = media.etag;
  return c.body(media.body, 200, headers);
});
