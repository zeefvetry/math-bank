import { z } from 'zod';
import type { UserProfile, UserRole } from '@math-quest/shared';
import type { AppConfig } from '../../config';
import { AppError, badRequest, conflict, unauthorized } from '../../errors';
import { generateToken, hashPassword, sha256Hex, verifyPassword } from '../../lib/crypto';
import { log } from '../../logger';

const emailSchema = z.string().trim().email('请输入有效邮箱').max(254);
export const passwordSchema = z
  .string()
  .min(8, '密码至少 8 位')
  .max(128, '密码最多 128 位')
  .regex(/[A-Za-z]/, '密码需包含字母')
  .regex(/[0-9]/, '密码需包含数字');

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: z.string().trim().min(1, '昵称不能为空').max(40).optional(),
  turnstileToken: z.string().optional(),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, '请输入密码').max(128),
  turnstileToken: z.string().optional(),
});

export const mergeSchema = z.object({
  wrongBook: z.array(z.string().max(64)).max(500).default([]),
  favorites: z.array(z.string().max(64)).max(500).default([]),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type MergeInput = z.infer<typeof mergeSchema>;

interface UserRow {
  id: string;
  email: string;
  display_name: string;
  password_hash: string;
  password_salt: string;
  role: UserRole;
  created_at: string;
}

interface SessionRow {
  id: string;
  email: string;
  display_name: string;
  role: UserRole;
  created_at: string;
  expires_at: string;
}

function toProfile(row: UserRow): UserProfile {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    createdAt: row.created_at,
  };
}

function parseInput<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw badRequest(result.error.issues[0]?.message ?? '参数无效');
  }
  return result.data;
}

export async function verifyTurnstile(
  config: AppConfig,
  token: string | undefined,
  ip?: string,
): Promise<void> {
  if (!config.turnstileSecretKey) return;
  if (!token) throw new AppError('TURNSTILE_FAILED', '请完成人机验证', 400);
  const body = new URLSearchParams({
    secret: config.turnstileSecretKey,
    response: token,
    ...(ip ? { remoteip: ip } : {}),
  });
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!response.ok) throw new AppError('TURNSTILE_FAILED', '人机验证服务暂不可用', 502);
  const result = (await response.json()) as { success?: boolean };
  if (!result.success) throw new AppError('TURNSTILE_FAILED', '人机验证失败，请重试', 400);
}

export async function createSession(
  db: D1Database,
  config: AppConfig,
  userId: string,
  kv?: KVNamespace,
): Promise<string> {
  const token = generateToken();
  const tokenHash = await sha256Hex(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + config.sessionTtlSeconds * 1000).toISOString();
  await db
    .prepare(
      'INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .bind(crypto.randomUUID(), userId, tokenHash, expiresAt, now.toISOString(), now.toISOString())
    .run();
  if (kv) {
    await kv.put(`session:${tokenHash}`, userId, {
      expirationTtl: config.sessionTtlSeconds,
    }).catch((err) => log('warn', 'Session KV cache write failed', undefined, { detail: String(err) }));
  }
  return token;
}

export async function registerUser(
  db: D1Database,
  config: AppConfig,
  rawInput: unknown,
  turnstileToken?: string,
  ip?: string,
): Promise<{ user: UserProfile; token: string }> {
  const input = parseInput(registerSchema, rawInput);
  await verifyTurnstile(config, turnstileToken ?? input.turnstileToken, ip);

  const email = input.email.toLowerCase();
  const existing = await db.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
  if (existing) throw conflict('该邮箱已注册');

  const { hash, salt } = await hashPassword(input.password);
  const userId = crypto.randomUUID();
  const displayName = input.displayName || email.split('@')[0];
  await db
    .prepare(
      'INSERT INTO users (id, email, display_name, password_hash, password_salt) VALUES (?, ?, ?, ?, ?)',
    )
    .bind(userId, email, displayName, hash, salt)
    .run();

  const token = await createSession(db, config, userId);
  return {
    user: { id: userId, email, displayName, role: 'user', createdAt: new Date().toISOString() },
    token,
  };
}

export async function loginUser(
  db: D1Database,
  config: AppConfig,
  rawInput: unknown,
  turnstileToken?: string,
  ip?: string,
): Promise<{ user: UserProfile; token: string }> {
  const input = parseInput(loginSchema, rawInput);
  await verifyTurnstile(config, turnstileToken ?? input.turnstileToken, ip);

  const row = await db
    .prepare(
      'SELECT id, email, display_name, password_hash, password_salt, role, created_at FROM users WHERE email = ?',
    )
    .bind(input.email.toLowerCase())
    .first<UserRow>();
  if (!row || !(await verifyPassword(input.password, row.password_hash, row.password_salt))) {
    throw unauthorized('邮箱或密码错误');
  }

  const token = await createSession(db, config, row.id);
  return {
    user: toProfile(row),
    token,
  };
}

export async function getUserByToken(db: D1Database, token: string): Promise<UserProfile | null> {
  const tokenHash = await sha256Hex(token);
  const row = await db
    .prepare(
      `SELECT u.id, u.email, u.display_name, u.role, u.created_at, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`,
    )
    .bind(tokenHash)
    .first<SessionRow>();
  if (!row || row.expires_at <= new Date().toISOString()) return null;
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    createdAt: row.created_at,
  };
}

export async function revokeSession(
  db: D1Database,
  token: string,
  kv?: KVNamespace,
): Promise<void> {
  const tokenHash = await sha256Hex(token);
  await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
  if (kv) await kv.delete(`session:${tokenHash}`).catch(() => undefined);
}

export async function mergeAnonymousData(
  db: D1Database,
  userId: string,
  rawInput: unknown,
): Promise<{ wrongBook: number; favorites: number }> {
  const input = parseInput(mergeSchema, rawInput);
  const uniqueWrong = [...new Set(input.wrongBook)];
  const uniqueFav = [...new Set(input.favorites)];

  const existingIds = new Set<string>();
  for (const id of [...uniqueWrong, ...uniqueFav]) {
    const row = await db.prepare('SELECT id FROM questions WHERE id = ?').bind(id).first();
    if (row) existingIds.add(id);
  }

  let wrongBook = 0;
  for (const id of uniqueWrong) {
    if (!existingIds.has(id)) continue;
    const result = await db
      .prepare('INSERT OR IGNORE INTO wrong_book (user_id, question_id) VALUES (?, ?)')
      .bind(userId, id)
      .run();
    wrongBook += result.meta?.changes ?? 0;
  }
  let favorites = 0;
  for (const id of uniqueFav) {
    if (!existingIds.has(id)) continue;
    const result = await db
      .prepare('INSERT OR IGNORE INTO favorites (user_id, question_id) VALUES (?, ?)')
      .bind(userId, id)
      .run();
    favorites += result.meta?.changes ?? 0;
  }
  return { wrongBook, favorites };
}

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, '请输入当前密码').max(128),
  newPassword: passwordSchema,
});

export async function changePassword(
  db: D1Database,
  userId: string,
  currentToken: string,
  rawInput: unknown,
): Promise<void> {
  const input = parseInput(changePasswordSchema, rawInput);
  const row = await db
    .prepare('SELECT id, password_hash, password_salt FROM users WHERE id = ?')
    .bind(userId)
    .first<{ id: string; password_hash: string; password_salt: string }>();
  if (!row) throw unauthorized('账号不存在，请重新登录');
  if (!(await verifyPassword(input.currentPassword, row.password_hash, row.password_salt))) {
    throw badRequest('当前密码不正确');
  }
  if (await verifyPassword(input.newPassword, row.password_hash, row.password_salt)) {
    throw badRequest('新密码不能与当前密码相同');
  }
  const { hash, salt } = await hashPassword(input.newPassword);
  await db
    .prepare(
      "UPDATE users SET password_hash = ?, password_salt = ?, updated_at = datetime('now') WHERE id = ?",
    )
    .bind(hash, salt, userId)
    .run();
  // 保留当前会话，其余设备的会话全部失效
  const currentHash = await sha256Hex(currentToken);
  await db
    .prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?')
    .bind(userId, currentHash)
    .run();
  log('info', 'User changed password', undefined, { userId });
}
