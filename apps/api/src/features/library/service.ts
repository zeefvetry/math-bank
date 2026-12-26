import type { Question } from '@math-quest/shared';
import { badRequest, notFound } from '../../errors';
import { mapQuestion, type QuestionRow } from '../../lib/question-mapper';

interface LibraryRow extends QuestionRow {
  added_at: string;
  created_at: string;
  review_count?: number;
}

export async function listWrongBook(
  db: D1Database,
  userId: string,
): Promise<Array<Question & { addedAt: string; reviewCount: number }>> {
  const result = await db
    .prepare(
      `SELECT q.id, q.kp_id, k.name AS kp_name, q.type, q.difficulty, q.stem_md,
              q.options_json, q.answer, q.solution_md, q.source, q.tags_json,
              q.status, q.updated_at, w.added_at, w.review_count
       FROM wrong_book w
       JOIN questions q ON q.id = w.question_id
       JOIN knowledge_points k ON k.id = q.kp_id
       WHERE w.user_id = ? AND q.status = 'published' ORDER BY w.added_at DESC`,
    )
    .bind(userId)
    .all<LibraryRow>();
  return (result.results ?? []).map((row) => ({
    ...mapQuestion(row),
    addedAt: row.added_at,
    reviewCount: row.review_count ?? 0,
  }));
}

export async function listFavorites(
  db: D1Database,
  userId: string,
): Promise<Array<Question & { addedAt: string }>> {
  const result = await db
    .prepare(
      `SELECT q.id, q.kp_id, k.name AS kp_name, q.type, q.difficulty, q.stem_md,
              q.options_json, q.answer, q.solution_md, q.source, q.tags_json,
              q.status, q.updated_at, f.created_at AS added_at
       FROM favorites f
       JOIN questions q ON q.id = f.question_id
       JOIN knowledge_points k ON k.id = q.kp_id
       WHERE f.user_id = ? AND q.status = 'published' ORDER BY f.created_at DESC`,
    )
    .bind(userId)
    .all<LibraryRow>();
  return (result.results ?? []).map((row) => ({
    ...mapQuestion(row),
    addedAt: row.added_at,
  }));
}

async function assertQuestionExists(db: D1Database, questionId: string): Promise<void> {
  const row = await db
    .prepare("SELECT id FROM questions WHERE id = ? AND status = 'published'")
    .bind(questionId)
    .first();
  if (!row) throw notFound('题目不存在');
}

export async function addFavorite(db: D1Database, userId: string, questionId: string): Promise<void> {
  await assertQuestionExists(db, questionId);
  await db
    .prepare('INSERT OR IGNORE INTO favorites (user_id, question_id, created_at) VALUES (?, ?, ?)')
    .bind(userId, questionId, new Date().toISOString())
    .run();
}

export async function removeFavorite(db: D1Database, userId: string, questionId: string): Promise<void> {
  await db
    .prepare('DELETE FROM favorites WHERE user_id = ? AND question_id = ?')
    .bind(userId, questionId)
    .run();
}

export async function removeWrongBook(db: D1Database, userId: string, questionId: string): Promise<void> {
  await db
    .prepare('DELETE FROM wrong_book WHERE user_id = ? AND question_id = ?')
    .bind(userId, questionId)
    .run();
}

export async function reviewWrongBook(db: D1Database, userId: string, questionId: string): Promise<void> {
  const result = await db
    .prepare(
      'UPDATE wrong_book SET review_count = review_count + 1 WHERE user_id = ? AND question_id = ?',
    )
    .bind(userId, questionId)
    .run();
  if (!result.meta?.changes) throw badRequest('该题目不在错题本中');
}
