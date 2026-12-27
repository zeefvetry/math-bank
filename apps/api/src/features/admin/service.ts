import { z } from 'zod';
import type {
  AdminOverview,
  AdminUserSummary,
  MethodCard,
  Question,
  UserProfile,
  UserRole,
} from '@math-quest/shared';
import type { AppConfig, Bindings } from '../../config';
import { badRequest, conflict, forbidden, notFound } from '../../errors';
import { hashPassword } from '../../lib/crypto';
import { mapQuestion, QUESTION_SELECT, type QuestionRow } from '../../lib/question-mapper';
import { log } from '../../logger';
import { passwordSchema } from '../auth/service';
import { deleteMediaObjects, extractMediaKeys } from '../media/service';
import { mapMethod } from '../methods/service';

// 拒绝被双重转义的 LaTeX 命令（如 \\frac、\\sqrt、\\perp）；
// 但允许数学环境内的换行符 \\（后接空格/换行，如 cases 环境）
const DOUBLE_ESCAPED_COMMAND = /\\\\[a-zA-Z]{2,}/;

function noDoubleEscapedCommand(value: string): boolean {
  return !DOUBLE_ESCAPED_COMMAND.test(value);
}

const LATEX_HINT =
  'LaTeX 命令请使用单个反斜杠（如 \\frac），不要输入成两个反斜杠；数学环境换行请写 \\\\ 后接空格或换行';

function latexText(min: number, max: number, label: string) {
  return z
    .string()
    .trim()
    .min(min, min > 0 ? `${label}不能为空` : `${label}格式无效`)
    .max(max, `${label}最多 ${max} 字符`)
    .refine(noDoubleEscapedCommand, `${label}：${LATEX_HINT}`);
}

function optionalLatexText(max: number, label: string) {
  return z
    .string()
    .trim()
    .max(max, `${label}最多 ${max} 字符`)
    .refine(noDoubleEscapedCommand, `${label}：${LATEX_HINT}`)
    .default('');
}

const customIdField = z
  .string()
  .trim()
  .regex(/^[a-z0-9][a-z0-9-]{1,47}$/, 'ID 仅支持小写字母、数字和连字符，长度 2-48')
  .optional();

const contentStatus = z.enum(['draft', 'published']);

export const questionInputSchema = z
  .object({
    id: customIdField,
    kpId: z.string().trim().min(1, '请选择知识点').max(64),
    type: z.enum(['choice', 'blank', 'solution']),
    difficulty: z.enum(['basic', 'intermediate', 'challenge']),
    stemMd: latexText(1, 4000, '题干'),
    optionsJson: z.array(latexText(1, 300, '选项')).max(8, '选项最多 8 个').nullable().optional(),
    answer: latexText(1, 600, '答案'),
    solutionMd: latexText(1, 20000, '解析'),
    source: optionalLatexText(80, '来源'),
    tags: z.array(z.string().trim().min(1).max(30)).max(20, '标签最多 20 个').default([]),
    status: contentStatus.default('draft'),
  })
  .superRefine((value, ctx) => {
    if (value.type === 'choice' && (!value.optionsJson || value.optionsJson.length < 2)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['optionsJson'],
        message: '选择题至少需要 2 个选项',
      });
    }
  });

export const methodInputSchema = z.object({
  id: customIdField,
  title: latexText(1, 80, '标题'),
  tagline: z
    .string()
    .trim()
    .max(120, '一句话定位最多 120 字符')
    .refine(noDoubleEscapedCommand, `一句话定位：${LATEX_HINT}`)
    .default(''),
  summary: latexText(1, 1200, '导语'),
  steps: z.array(latexText(1, 600, '步骤')).max(20, '步骤最多 20 条').default([]),
  formulas: z
    .array(
      z.object({
        latex: latexText(1, 600, '公式'),
        caption: z
          .string()
          .trim()
          .max(300, '公式说明最多 300 字符')
          .refine(noDoubleEscapedCommand, `公式说明：${LATEX_HINT}`)
          .optional(),
      }),
    )
    .max(20, '公式最多 20 个')
    .default([]),
  exampleMd: optionalLatexText(2000, '小例子'),
  pitfallMd: optionalLatexText(2000, '易错提醒'),
  questionIds: z
    .array(
      z
        .string()
        .trim()
        .min(1)
        .max(64)
        .regex(/^[a-z0-9][a-z0-9-]{1,63}$/, '关联题目 ID 格式无效'),
    )
    .max(30, '关联题目最多 30 道')
    .default([]),
  sortOrder: z.coerce.number().int().min(0, '排序不能为负').max(9999, '排序最大 9999').default(0),
  status: contentStatus.default('draft'),
});

export const adminListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: contentStatus.optional(),
  kpId: z.string().trim().max(64).optional(),
  type: z.enum(['choice', 'blank', 'solution']).optional(),
  difficulty: z.enum(['basic', 'intermediate', 'challenge']).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export const adminUserQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  role: z.enum(['user', 'admin']).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export const resetPasswordSchema = z.object({
  newPassword: passwordSchema,
});

export const roleSchema = z.object({
  role: z.enum(['user', 'admin']),
});

export const setupSchema = z.object({
  setupKey: z.string().trim().min(1, '请输入管理员激活码').max(200),
});

function parseInput<S extends z.ZodTypeAny>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw badRequest(result.error.issues[0]?.message ?? '参数无效');
  }
  return result.data;
}

// ---------- R2 配图自动清理 ----------

interface QuestionMediaRow {
  stem_md: string;
  options_json: string | null;
  answer: string;
  solution_md: string;
  source: string;
}

interface MethodMediaRow {
  title: string;
  tagline: string;
  summary: string;
  steps_json: string;
  formulas_json: string;
  example_md: string;
  pitfall_md: string;
}

const QUESTION_MEDIA_COLUMNS = 'stem_md, options_json, answer, solution_md, source';
const METHOD_MEDIA_COLUMNS =
  'title, tagline, summary, steps_json, formulas_json, example_md, pitfall_md';

function questionRowMediaKeys(row: QuestionMediaRow): string[] {
  return [
    ...extractMediaKeys(row.stem_md),
    ...extractMediaKeys(row.options_json),
    ...extractMediaKeys(row.answer),
    ...extractMediaKeys(row.solution_md),
    ...extractMediaKeys(row.source),
  ];
}

function questionDataMediaKeys(data: ReturnType<typeof normalizeQuestionInput>): string[] {
  return [
    ...extractMediaKeys(data.stemMd),
    ...extractMediaKeys(data.optionsJson),
    ...extractMediaKeys(data.answer),
    ...extractMediaKeys(data.solutionMd),
    ...extractMediaKeys(data.source),
  ];
}

function methodRowMediaKeys(row: MethodMediaRow): string[] {
  return [
    ...extractMediaKeys(row.title),
    ...extractMediaKeys(row.tagline),
    ...extractMediaKeys(row.summary),
    ...extractMediaKeys(row.steps_json),
    ...extractMediaKeys(row.formulas_json),
    ...extractMediaKeys(row.example_md),
    ...extractMediaKeys(row.pitfall_md),
  ];
}

function methodDataMediaKeys(data: ReturnType<typeof normalizeMethodInput>): string[] {
  return [
    ...extractMediaKeys(data.title),
    ...extractMediaKeys(data.tagline),
    ...extractMediaKeys(data.summary),
    ...extractMediaKeys(data.stepsJson),
    ...extractMediaKeys(data.formulasJson),
    ...extractMediaKeys(data.exampleMd),
    ...extractMediaKeys(data.pitfallMd),
  ];
}

/** 图片 key 是否仍被任意题目或方法卡片内容引用（多题共用图片时避免误删） */
async function isMediaKeyReferenced(db: D1Database, key: string): Promise<boolean> {
  const pattern = `%${key}%`;
  const row = await db
    .prepare(
      `SELECT 1 AS found FROM questions
        WHERE stem_md LIKE ? OR options_json LIKE ? OR answer LIKE ? OR solution_md LIKE ? OR source LIKE ?
       UNION ALL
       SELECT 1 AS found FROM methods
        WHERE title LIKE ? OR tagline LIKE ? OR summary LIKE ? OR steps_json LIKE ? OR formulas_json LIKE ?
           OR example_md LIKE ? OR pitfall_md LIKE ?
       LIMIT 1`,
    )
    .bind(
      pattern,
      pattern,
      pattern,
      pattern,
      pattern,
      pattern,
      pattern,
      pattern,
      pattern,
      pattern,
      pattern,
      pattern,
    )
    .first<{ found: number }>();
  return Boolean(row);
}

/**
 * 内容更新/删除后调用：候选图片经数据库确认已无任何引用后才从 R2 删除。
 * 必须在数据库写入之后调用，确保查询看到的是最新内容。
 */
async function cleanupUnreferencedMedia(
  db: D1Database,
  media: R2Bucket | undefined,
  keys: string[],
  context: { action: 'update' | 'delete'; entity: 'question' | 'method'; id: string },
): Promise<number> {
  const candidates = [...new Set(keys)];
  if (candidates.length === 0) return 0;
  const unreferenced: string[] = [];
  for (const key of candidates) {
    if (!(await isMediaKeyReferenced(db, key))) unreferenced.push(key);
  }
  if (unreferenced.length === 0) return 0;
  const deleted = await deleteMediaObjects(media, unreferenced);
  if (deleted.length > 0) {
    log('info', 'Cleaned up unreferenced media after content change', undefined, {
      ...context,
      candidates: candidates.length,
      deleted: deleted.length,
    });
  }
  return deleted.length;
}

export async function getAdminOverview(db: D1Database): Promise<AdminOverview> {
  const row = await db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM users) AS users,
         (SELECT COUNT(*) FROM users WHERE role = 'admin') AS admins,
         (SELECT COUNT(*) FROM questions) AS q_total,
         (SELECT COUNT(*) FROM questions WHERE status = 'published') AS q_published,
         (SELECT COUNT(*) FROM methods) AS m_total,
         (SELECT COUNT(*) FROM methods WHERE status = 'published') AS m_published,
         (SELECT COUNT(*) FROM attempts) AS attempts,
         (SELECT COUNT(*) FROM wrong_book) AS wrong_book,
         (SELECT COUNT(*) FROM favorites) AS favorites`,
    )
    .first<{
      users: number;
      admins: number;
      q_total: number;
      q_published: number;
      m_total: number;
      m_published: number;
      attempts: number;
      wrong_book: number;
      favorites: number;
    }>();
  return {
    users: row?.users ?? 0,
    admins: row?.admins ?? 0,
    questions: {
      total: row?.q_total ?? 0,
      published: row?.q_published ?? 0,
      draft: (row?.q_total ?? 0) - (row?.q_published ?? 0),
    },
    methods: {
      total: row?.m_total ?? 0,
      published: row?.m_published ?? 0,
      draft: (row?.m_total ?? 0) - (row?.m_published ?? 0),
    },
    attempts: row?.attempts ?? 0,
    wrongBook: row?.wrong_book ?? 0,
    favorites: row?.favorites ?? 0,
  };
}

async function assertKnowledgePointExists(db: D1Database, kpId: string): Promise<void> {
  const row = await db.prepare('SELECT id FROM knowledge_points WHERE id = ?').bind(kpId).first();
  if (!row) throw badRequest('知识点不存在');
}

export function normalizeQuestionInput(input: z.infer<typeof questionInputSchema>) {
  const tags = [...new Set(input.tags.map((t) => t.trim()).filter(Boolean))];
  const options = input.type === 'choice' ? (input.optionsJson ?? []).map((o) => o.trim()) : null;
  return {
    kpId: input.kpId,
    type: input.type,
    difficulty: input.difficulty,
    stemMd: input.stemMd,
    optionsJson: options ? JSON.stringify(options) : null,
    answer: input.answer,
    solutionMd: input.solutionMd,
    source: input.source.trim() || '原创',
    tagsJson: JSON.stringify(tags),
    status: input.status,
  };
}

export async function listAdminQuestions(db: D1Database, rawQuery: unknown) {
  const { q, status, kpId, type, difficulty, page, pageSize } = parseInput(
    adminListQuerySchema,
    rawQuery,
  );
  const clauses: string[] = [];
  const params: string[] = [];
  if (status) {
    clauses.push('q.status = ?');
    params.push(status);
  }
  if (kpId) {
    clauses.push('q.kp_id = ?');
    params.push(kpId);
  }
  if (type) {
    clauses.push('q.type = ?');
    params.push(type);
  }
  if (difficulty) {
    clauses.push('q.difficulty = ?');
    params.push(difficulty);
  }
  if (q) {
    const pattern = `%${q}%`;
    clauses.push(
      '(q.id LIKE ? OR q.stem_md LIKE ? OR q.answer LIKE ? OR q.solution_md LIKE ? OR q.tags_json LIKE ?)',
    );
    params.push(pattern, pattern, pattern, pattern, pattern);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const countRow = await db
    .prepare(`SELECT COUNT(*) AS total FROM questions q ${where}`)
    .bind(...params)
    .first<{ total: number }>();
  const total = countRow?.total ?? 0;
  const result = await db
    .prepare(
      `${QUESTION_SELECT} ${where}
       ORDER BY (q.updated_at IS NULL), q.updated_at DESC, q.created_at DESC, q.id
       LIMIT ? OFFSET ?`,
    )
    .bind(...params, String(pageSize), String((page - 1) * pageSize))
    .all<QuestionRow>();
  return {
    items: (result.results ?? []).map(mapQuestion),
    total,
    page,
    pageSize,
  };
}

export async function getAdminQuestion(db: D1Database, id: string): Promise<Question> {
  const row = await db
    .prepare(`${QUESTION_SELECT} WHERE q.id = ?`)
    .bind(id)
    .first<QuestionRow>();
  if (!row) throw notFound('题目不存在');
  return mapQuestion(row);
}

export async function createAdminQuestion(db: D1Database, rawInput: unknown): Promise<Question> {
  const input = parseInput(questionInputSchema, rawInput);
  await assertKnowledgePointExists(db, input.kpId);
  const id = input.id || `q-${crypto.randomUUID().slice(0, 8)}`;
  const existing = await db.prepare('SELECT id FROM questions WHERE id = ?').bind(id).first();
  if (existing) throw conflict('题目 ID 已存在，请更换 ID');
  const data = normalizeQuestionInput(input);
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO questions
        (id, kp_id, type, difficulty, stem_md, options_json, answer, solution_md, source, tags_json, status, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      data.kpId,
      data.type,
      data.difficulty,
      data.stemMd,
      data.optionsJson,
      data.answer,
      data.solutionMd,
      data.source,
      data.tagsJson,
      data.status,
      now,
    )
    .run();
  return getAdminQuestion(db, id);
}

export async function updateAdminQuestion(
  env: Bindings,
  id: string,
  rawInput: unknown,
): Promise<Question> {
  const db = env.DB;
  const input = parseInput(questionInputSchema, rawInput);
  const existing = await db
    .prepare(`SELECT ${QUESTION_MEDIA_COLUMNS} FROM questions WHERE id = ?`)
    .bind(id)
    .first<QuestionMediaRow>();
  if (!existing) throw notFound('题目不存在');
  await assertKnowledgePointExists(db, input.kpId);
  const data = normalizeQuestionInput(input);
  await db
    .prepare(
      `UPDATE questions SET
         kp_id = ?, type = ?, difficulty = ?, stem_md = ?, options_json = ?, answer = ?,
         solution_md = ?, source = ?, tags_json = ?, status = ?, updated_at = ?
       WHERE id = ?`,
    )
    .bind(
      data.kpId,
      data.type,
      data.difficulty,
      data.stemMd,
      data.optionsJson,
      data.answer,
      data.solutionMd,
      data.source,
      data.tagsJson,
      data.status,
      new Date().toISOString(),
      id,
    )
    .run();
  const retainedKeys = new Set(questionDataMediaKeys(data));
  const staleKeys = questionRowMediaKeys(existing).filter((key) => !retainedKeys.has(key));
  await cleanupUnreferencedMedia(db, env.MEDIA, staleKeys, {
    action: 'update',
    entity: 'question',
    id,
  });
  return getAdminQuestion(db, id);
}

export async function setQuestionStatus(
  db: D1Database,
  id: string,
  rawInput: unknown,
): Promise<Question> {
  const { status } = parseInput(z.object({ status: contentStatus }), rawInput);
  const existing = await db.prepare('SELECT id FROM questions WHERE id = ?').bind(id).first();
  if (!existing) throw notFound('题目不存在');
  await db
    .prepare("UPDATE questions SET status = ?, updated_at = ? WHERE id = ?")
    .bind(status, new Date().toISOString(), id)
    .run();
  return getAdminQuestion(db, id);
}

export async function deleteAdminQuestion(
  env: Bindings,
  id: string,
): Promise<{ deleted: true; mediaDeleted: number }> {
  const db = env.DB;
  const existing = await db
    .prepare(`SELECT ${QUESTION_MEDIA_COLUMNS} FROM questions WHERE id = ?`)
    .bind(id)
    .first<QuestionMediaRow>();
  if (!existing) throw notFound('题目不存在');
  const attempts = await db
    .prepare('SELECT COUNT(*) AS total FROM attempts WHERE question_id = ?')
    .bind(id)
    .first<{ total: number }>();
  if ((attempts?.total ?? 0) > 0) {
    throw conflict('该题已有用户作答记录，无法删除；可将其下架为草稿');
  }
  await db.prepare('DELETE FROM questions WHERE id = ?').bind(id).run();
  const mediaDeleted = await cleanupUnreferencedMedia(
    db,
    env.MEDIA,
    questionRowMediaKeys(existing),
    { action: 'delete', entity: 'question', id },
  );
  return { deleted: true, mediaDeleted };
}

interface AdminMethodRow {
  id: string;
  title: string;
  tagline: string;
  summary: string;
  steps_json: string;
  formulas_json: string;
  example_md: string;
  pitfall_md: string;
  question_ids_json: string;
  sort_order: number;
  status: MethodCard['status'];
  updated_at: string | null;
}

const ADMIN_METHOD_SELECT = `SELECT id, title, tagline, summary, steps_json, formulas_json,
  example_md, pitfall_md, question_ids_json, sort_order, status, updated_at FROM methods`;

export async function listAdminMethods(db: D1Database): Promise<MethodCard[]> {
  const result = await db
    .prepare(`${ADMIN_METHOD_SELECT} ORDER BY sort_order, id`)
    .all<AdminMethodRow>();
  return (result.results ?? []).map(mapMethod);
}

export async function getAdminMethod(db: D1Database, id: string): Promise<MethodCard> {
  const row = await db
    .prepare(`${ADMIN_METHOD_SELECT} WHERE id = ?`)
    .bind(id)
    .first<AdminMethodRow>();
  if (!row) throw notFound('方法卡片不存在');
  return mapMethod(row);
}

async function assertQuestionsExist(db: D1Database, questionIds: string[]): Promise<void> {
  for (const id of [...new Set(questionIds)]) {
    const row = await db.prepare('SELECT id FROM questions WHERE id = ?').bind(id).first();
    if (!row) throw badRequest(`关联题目不存在：${id}`);
  }
}

export function normalizeMethodInput(input: z.infer<typeof methodInputSchema>) {
  const questionIds = [...new Set(input.questionIds.map((id) => id.trim()).filter(Boolean))];
  const formulas = input.formulas.map((f) => ({
    latex: f.latex,
    ...(f.caption?.trim() ? { caption: f.caption.trim() } : {}),
  }));
  const steps = input.steps.map((s) => s.trim()).filter(Boolean);
  return {
    title: input.title,
    tagline: input.tagline,
    summary: input.summary,
    stepsJson: JSON.stringify(steps),
    formulasJson: JSON.stringify(formulas),
    exampleMd: input.exampleMd,
    pitfallMd: input.pitfallMd,
    questionIds,
    questionIdsJson: JSON.stringify(questionIds),
    sortOrder: input.sortOrder,
    status: input.status,
  };
}

export async function createAdminMethod(db: D1Database, rawInput: unknown): Promise<MethodCard> {
  const input = parseInput(methodInputSchema, rawInput);
  await assertQuestionsExist(db, input.questionIds);
  const id = input.id || `method-${crypto.randomUUID().slice(0, 6)}`;
  const existing = await db.prepare('SELECT id FROM methods WHERE id = ?').bind(id).first();
  if (existing) throw conflict('方法卡片 ID 已存在，请更换 ID');
  const data = normalizeMethodInput(input);
  await db
    .prepare(
      `INSERT INTO methods
        (id, title, tagline, summary, steps_json, formulas_json, example_md, pitfall_md,
         question_ids_json, sort_order, status, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      data.title,
      data.tagline,
      data.summary,
      data.stepsJson,
      data.formulasJson,
      data.exampleMd,
      data.pitfallMd,
      data.questionIdsJson,
      data.sortOrder,
      data.status,
      new Date().toISOString(),
    )
    .run();
  return getAdminMethod(db, id);
}

export async function updateAdminMethod(
  env: Bindings,
  id: string,
  rawInput: unknown,
): Promise<MethodCard> {
  const db = env.DB;
  const input = parseInput(methodInputSchema, rawInput);
  const existing = await db
    .prepare(`SELECT ${METHOD_MEDIA_COLUMNS} FROM methods WHERE id = ?`)
    .bind(id)
    .first<MethodMediaRow>();
  if (!existing) throw notFound('方法卡片不存在');
  await assertQuestionsExist(db, input.questionIds);
  const data = normalizeMethodInput(input);
  await db
    .prepare(
      `UPDATE methods SET
         title = ?, tagline = ?, summary = ?, steps_json = ?, formulas_json = ?, example_md = ?,
         pitfall_md = ?, question_ids_json = ?, sort_order = ?, status = ?, updated_at = ?
       WHERE id = ?`,
    )
    .bind(
      data.title,
      data.tagline,
      data.summary,
      data.stepsJson,
      data.formulasJson,
      data.exampleMd,
      data.pitfallMd,
      data.questionIdsJson,
      data.sortOrder,
      data.status,
      new Date().toISOString(),
      id,
    )
    .run();
  const retainedKeys = new Set(methodDataMediaKeys(data));
  const staleKeys = methodRowMediaKeys(existing).filter((key) => !retainedKeys.has(key));
  await cleanupUnreferencedMedia(db, env.MEDIA, staleKeys, {
    action: 'update',
    entity: 'method',
    id,
  });
  return getAdminMethod(db, id);
}

export async function setMethodStatus(
  db: D1Database,
  id: string,
  rawInput: unknown,
): Promise<MethodCard> {
  const { status } = parseInput(z.object({ status: contentStatus }), rawInput);
  const existing = await db.prepare('SELECT id FROM methods WHERE id = ?').bind(id).first();
  if (!existing) throw notFound('方法卡片不存在');
  await db
    .prepare('UPDATE methods SET status = ?, updated_at = ? WHERE id = ?')
    .bind(status, new Date().toISOString(), id)
    .run();
  return getAdminMethod(db, id);
}

export async function deleteAdminMethod(
  env: Bindings,
  id: string,
): Promise<{ deleted: true; mediaDeleted: number }> {
  const db = env.DB;
  const existing = await db
    .prepare(`SELECT ${METHOD_MEDIA_COLUMNS} FROM methods WHERE id = ?`)
    .bind(id)
    .first<MethodMediaRow>();
  if (!existing) throw notFound('方法卡片不存在');
  await db.prepare('DELETE FROM methods WHERE id = ?').bind(id).run();
  const mediaDeleted = await cleanupUnreferencedMedia(
    db,
    env.MEDIA,
    methodRowMediaKeys(existing),
    { action: 'delete', entity: 'method', id },
  );
  return { deleted: true, mediaDeleted };
}

interface AdminUserRow {
  id: string;
  email: string;
  display_name: string;
  role: UserRole;
  created_at: string;
  last_active_at: string | null;
  total_attempts: number;
  correct_attempts: number;
  wrong_count: number;
  favorite_count: number;
}

const ADMIN_USER_SELECT = `SELECT u.id, u.email, u.display_name, u.role, u.created_at,
    (SELECT MAX(s.last_seen_at) FROM sessions s WHERE s.user_id = u.id) AS last_active_at,
    (SELECT COUNT(*) FROM attempts a WHERE a.user_id = u.id) AS total_attempts,
    (SELECT COALESCE(SUM(a.is_correct), 0) FROM attempts a WHERE a.user_id = u.id) AS correct_attempts,
    (SELECT COUNT(*) FROM wrong_book w WHERE w.user_id = u.id) AS wrong_count,
    (SELECT COUNT(*) FROM favorites f WHERE f.user_id = u.id) AS favorite_count
  FROM users u`;

function mapAdminUser(row: AdminUserRow): AdminUserSummary {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    createdAt: row.created_at,
    lastActiveAt: row.last_active_at ?? null,
    totalAttempts: row.total_attempts ?? 0,
    correctAttempts: row.correct_attempts ?? 0,
    wrongCount: row.wrong_count ?? 0,
    favoriteCount: row.favorite_count ?? 0,
  };
}

export async function listAdminUsers(db: D1Database, rawQuery: unknown) {
  const { q, role, page, pageSize } = parseInput(adminUserQuerySchema, rawQuery);
  const clauses: string[] = [];
  const params: string[] = [];
  if (role) {
    clauses.push('u.role = ?');
    params.push(role);
  }
  if (q) {
    const pattern = `%${q}%`;
    clauses.push('(u.email LIKE ? OR u.display_name LIKE ? OR u.id LIKE ?)');
    params.push(pattern, pattern, pattern);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const countRow = await db
    .prepare(`SELECT COUNT(*) AS total FROM users u ${where}`)
    .bind(...params)
    .first<{ total: number }>();
  const total = countRow?.total ?? 0;
  const result = await db
    .prepare(
      `${ADMIN_USER_SELECT} ${where}
       ORDER BY u.created_at DESC, u.id
       LIMIT ? OFFSET ?`,
    )
    .bind(...params, String(pageSize), String((page - 1) * pageSize))
    .all<AdminUserRow>();
  return {
    items: (result.results ?? []).map(mapAdminUser),
    total,
    page,
    pageSize,
  };
}

export async function resetUserPassword(
  db: D1Database,
  kv: KVNamespace | undefined,
  adminUserId: string,
  targetUserId: string,
  rawInput: unknown,
): Promise<{ reset: boolean }> {
  const { newPassword } = parseInput(resetPasswordSchema, rawInput);
  const target = await db
    .prepare('SELECT id, role FROM users WHERE id = ?')
    .bind(targetUserId)
    .first<{ id: string; role: UserRole }>();
  if (!target) throw notFound('用户不存在');
  if (target.id === adminUserId) {
    throw badRequest('请在“修改密码”中修改自己的账号密码');
  }
  const { hash, salt } = await hashPassword(newPassword);
  await db
    .prepare(
      "UPDATE users SET password_hash = ?, password_salt = ?, updated_at = datetime('now') WHERE id = ?",
    )
    .bind(hash, salt, targetUserId)
    .run();
  const sessions = await db
    .prepare('SELECT token_hash FROM sessions WHERE user_id = ?')
    .bind(targetUserId)
    .all<{ token_hash: string }>();
  await db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(targetUserId).run();
  if (kv) {
    for (const row of sessions.results ?? []) {
      await kv.delete(`session:${row.token_hash}`).catch(() => undefined);
    }
  }
  log('info', 'Admin reset user password', undefined, {
    adminUserId,
    targetUserId,
    revokedSessions: sessions.results?.length ?? 0,
  });
  return { reset: true };
}

export async function updateUserRole(
  db: D1Database,
  adminUserId: string,
  targetUserId: string,
  rawInput: unknown,
): Promise<AdminUserSummary> {
  const { role } = parseInput(roleSchema, rawInput);
  const target = await db
    .prepare('SELECT id, role FROM users WHERE id = ?')
    .bind(targetUserId)
    .first<{ id: string; role: UserRole }>();
  if (!target) throw notFound('用户不存在');
  if (target.id === adminUserId) {
    throw badRequest('不能修改自己的管理员身份');
  }
  if (target.role !== role) {
    await db
      .prepare("UPDATE users SET role = ?, updated_at = datetime('now') WHERE id = ?")
      .bind(role, targetUserId)
      .run();
    log('info', 'Admin updated user role', undefined, { adminUserId, targetUserId, role });
  }
  const row = await db
    .prepare(`${ADMIN_USER_SELECT} WHERE u.id = ?`)
    .bind(targetUserId)
    .first<AdminUserRow>();
  if (!row) throw notFound('用户不存在');
  return mapAdminUser(row);
}

/** 常量时间比较，避免激活码按字符逐位泄漏 */
function safeEqual(a: string, b: string): boolean {
  const left = new TextEncoder().encode(a);
  const right = new TextEncoder().encode(b);
  const length = Math.max(left.length, right.length);
  let diff = left.length ^ right.length;
  for (let i = 0; i < length; i += 1) {
    diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  }
  return diff === 0;
}

export async function activateAdmin(
  db: D1Database,
  config: AppConfig,
  userId: string,
  rawInput: unknown,
): Promise<UserProfile> {
  const { setupKey } = parseInput(setupSchema, rawInput);
  const expected = config.adminSetupKey;
  if (!expected) {
    throw badRequest('未配置管理员激活码，请在部署环境设置 ADMIN_SETUP_KEY 后重试');
  }
  if (!safeEqual(setupKey, expected)) {
    throw forbidden('管理员激活码不正确');
  }
  const row = await db
    .prepare('SELECT id, email, display_name, role, created_at FROM users WHERE id = ?')
    .bind(userId)
    .first<{
      id: string;
      email: string;
      display_name: string;
      role: UserRole;
      created_at: string;
    }>();
  if (!row) throw notFound('账号不存在，请重新登录');
  if (row.role !== 'admin') {
    await db
      .prepare("UPDATE users SET role = 'admin', updated_at = datetime('now') WHERE id = ?")
      .bind(userId)
      .run();
    log('info', 'User activated as admin', undefined, { userId });
  }
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    role: 'admin',
    createdAt: row.created_at,
  };
}

