import type { Context } from 'hono';
import type { ApiResponse } from '@math-quest/shared';

export function ok<T>(c: Context, data: T, meta?: ApiResponse<T>['meta']) {
  return c.json({ data, error: null, ...(meta ? { meta } : {}) } satisfies ApiResponse<T>);
}
