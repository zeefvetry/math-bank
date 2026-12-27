import { z } from 'zod';
import type { KnowledgePoint, Question } from '@math-quest/shared';
import { badRequest, notFound } from '../../errors';
import { mapQuestion, QUESTION_SELECT, type QuestionRow } from '../../lib/question-mapper';

export const questionQuerySchema = z.object({
  kpId: z.string().max(64).optional(),
  source: z.string().trim().max(120).optional(),
  type: z.enum(['choice', 'blank', 'solution']).optional(),
  difficulty: z.enum(['basic', 'intermediate', 'challenge']).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export type QuestionQuery = z.infer<typeof questionQuerySchema>;

export async function listKnowledgePoints(db: D1Database): Promise<KnowledgePoint[]> {
  const result = await db
    .prepare(
      'SELECT id, subject, stage, name, parent_id, sort_order FROM knowledge_points ORDER BY sort_order',
    )
    .all<{
      id: string;
      subject: string;
      stage: string;
      name: string;
      parent_id: string | null;
      sort_order: number;
    }>();
  return (result.results ?? []).map((row) => ({
    id: row.id,
    subject: row.subject,
    stage: row.stage,
    name: row.name,
    parentId: row.parent_id,
    sortOrder: row.sort_order,
  }));
}

export async function listQuestions(
  db: D1Database,
  rawQuery: unknown,
): Promise<{ items: Question[]; total: number; page: number; pageSize: number }> {
  const parsed = questionQuerySchema.safeParse(rawQuery);
  if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? '筛选参数无效');
  const { kpId, source, type, difficulty, q, page, pageSize } = parsed.data;

  // 公开题库只返回已发布内容，草稿仅管理后台可见
  const clauses: string[] = ["q.status = 'published'"];
  const params: string[] = [];
  if (kpId) {
    clauses.push('q.kp_id = ?');
    params.push(kpId);
  }
  if (source) {
    clauses.push('q.source = ?');
    params.push(source);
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
    clauses.push(
      '(q.stem_md LIKE ? OR q.answer LIKE ? OR q.solution_md LIKE ? OR q.tags_json LIKE ? OR q.source LIKE ?)',
    );
    const pattern = `%${q}%`;
    params.push(pattern, pattern, pattern, pattern, pattern);
  }
  const where = `WHERE ${clauses.join(' AND ')}`;
  const countSql = `SELECT COUNT(*) AS total FROM questions q ${where}`;
  const countRow = await db.prepare(countSql).bind(...params).first<{ total: number }>();
  const total = countRow?.total ?? 0;

  const dataSql = `${QUESTION_SELECT} ${where} ORDER BY q.kp_id, q.id LIMIT ? OFFSET ?`;
  const result = await db
    .prepare(dataSql)
    .bind(...params, String(pageSize), String((page - 1) * pageSize))
    .all<QuestionRow>();

  return {
    items: (result.results ?? []).map(mapQuestion),
    total,
    page,
    pageSize,
  };
}

export async function listQuestionSources(db: D1Database): Promise<string[]> {
  const result = await db
    .prepare("SELECT DISTINCT source FROM questions WHERE status = 'published' ORDER BY source")
    .all<{ source: string }>();
  return (result.results ?? []).map((row) => row.source).filter(Boolean);
}

export async function getQuestionById(db: D1Database, id: string): Promise<Question> {
  const row = await db
    .prepare(`${QUESTION_SELECT} WHERE q.id = ? AND q.status = 'published'`)
    .bind(id)
    .first<QuestionRow>();
  if (!row) throw notFound('题目不存在');
  return mapQuestion(row);
}
