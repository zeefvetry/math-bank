export type AppEnv = 'dev' | 'staging' | 'prod';

/** Workers AI 绑定（只声明 OCR 用到的最小接口，便于单测注入假实现） */
export interface AiBinding {
  run(model: string, inputs: Record<string, unknown>): Promise<unknown>;
}

export interface Bindings {
  DB: D1Database;
  SESSIONS?: KVNamespace;
  /** R2 媒体桶（math-quest-media）：题目/方法卡片配图 */
  MEDIA?: R2Bucket;
  /** Workers AI 绑定：图片转 LaTeX（可选，未绑定时识别接口返回 503） */
  AI?: AiBinding;
  /** Workers Static Assets 绑定：同源托管前端构建产物（apps/web/dist） */
  ASSETS?: { fetch: typeof fetch };
  APP_ENV?: string;
  TURNSTILE_SECRET_KEY?: string;
  ALLOWED_ORIGINS?: string;
  /** 管理员激活码：登录用户在 #/admin 输入后可将当前账号提升为管理员 */
  ADMIN_SETUP_KEY?: string;
  /** 图片转 LaTeX 使用的 Workers AI 模型（默认 @cf/qwen/qwen3.8-27b） */
  OCR_MODEL?: string;
}

export const DEFAULT_OCR_MODEL = '@cf/qwen/qwen3.8-27b';

export interface AppConfig {
  env: AppEnv;
  allowedOrigins: string[];
  turnstileSecretKey?: string;
  sessionTtlSeconds: number;
  adminSetupKey?: string;
  ocrModel: string;
}

export function loadConfig(env: Bindings): AppConfig {
  const rawEnv = env.APP_ENV ?? 'dev';
  if (rawEnv !== 'dev' && rawEnv !== 'staging' && rawEnv !== 'prod') {
    throw new Error(`Invalid APP_ENV: ${rawEnv}`);
  }
  if (rawEnv === 'prod' && !env.TURNSTILE_SECRET_KEY) {
    throw new Error('TURNSTILE_SECRET_KEY is required in production');
  }
  return {
    env: rawEnv,
    allowedOrigins: (env.ALLOWED_ORIGINS ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    turnstileSecretKey: env.TURNSTILE_SECRET_KEY || undefined,
    sessionTtlSeconds: 7 * 24 * 60 * 60,
    // 仅本地 dev 兜底，方便本机预览；线上由部署脚本注入随机激活码
    adminSetupKey: env.ADMIN_SETUP_KEY || (rawEnv === 'dev' ? 'mathquest-dev-admin' : undefined),
    ocrModel: env.OCR_MODEL?.trim() || DEFAULT_OCR_MODEL,
  };
}
