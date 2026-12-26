import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { log } from './logger';

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'TURNSTILE_FAILED'
  | 'SERVICE_UNAVAILABLE'
  | 'UPSTREAM_ERROR'
  | 'INTERNAL_ERROR';

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly status: ContentfulStatusCode,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const badRequest = (message: string) => new AppError('VALIDATION_ERROR', message, 400);
export const unauthorized = (message = '请先登录') => new AppError('UNAUTHORIZED', message, 401);
export const forbidden = (message = '无权限执行此操作') => new AppError('FORBIDDEN', message, 403);
export const notFound = (message = '资源不存在') => new AppError('NOT_FOUND', message, 404);
export const conflict = (message: string) => new AppError('CONFLICT', message, 409);
export const serviceUnavailable = (message: string) =>
  new AppError('SERVICE_UNAVAILABLE', message, 503);
export const upstreamError = (message: string) => new AppError('UPSTREAM_ERROR', message, 502);

export function handleError(err: unknown, c: Context): Response {
  const requestId = c.get('requestId') as string | undefined;
  if (err instanceof AppError) {
    log('warn', err.message, requestId, { code: err.code, status: err.status });
    return c.json({ data: null, error: { code: err.code, message: err.message } }, err.status);
  }
  log('error', 'Unhandled error', requestId, {
    detail: err instanceof Error ? err.message : String(err),
  });
  return c.json(
    { data: null, error: { code: 'INTERNAL_ERROR', message: '服务器内部错误，请稍后重试' } },
    500,
  );
}
