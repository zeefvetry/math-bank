import { Hono } from 'hono';
import type { AppEnv } from '../../middleware';
import { getMedia } from './service';

export const mediaRoutes = new Hono<AppEnv>();

/** 读取题目/方法配图：公开可读（键为随机 UUID，供公开题目页与搜索引擎加载） */
mediaRoutes.get('/media/*', async (c) => {
  const key = c.req.path.slice('/api/media/'.length);
  const media = await getMedia(c.env, key);
  const headers: Record<string, string> = { 'Content-Type': media.contentType };
  if (media.etag) headers.ETag = media.etag;
  return c.body(media.body, 200, headers);
});
