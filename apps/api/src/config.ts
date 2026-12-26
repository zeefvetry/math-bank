export type AppEnv = 'dev' | 'staging' | 'prod';

export interface Bindings {
  DB: D1Database;
  SESSIONS?: KVNamespace;
  /** Workers Static Assets 绑定：同源托管前端构建产物（apps/web/dist） */
  ASSETS?: { fetch: typeof fetch };
  APP_ENV?: string;
  TURNSTILE_SECRET_KEY?: string;
  ALLOWED_ORIGINS?: string;
}

export interface AppConfig {
  env: AppEnv;
  allowedOrigins: string[];
  turnstileSecretKey?: string;
  sessionTtlSeconds: number;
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
  };
}
