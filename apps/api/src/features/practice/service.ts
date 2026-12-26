import { z } from 'zod';
import { gradeAnswer } from '@math-quest/shared';
import { badRequest, notFound } from '../../errors';

export const attemptSchema = z.object({
  questionId: z.string().min(1).max(64),
  learnerAnswer: z.string().max(2000),
  mode: z.enum(['sequence', 'random']).optional(),
  anonymousId: z.string().max(64).optional(),
  selfGrade: z.enum(['correct', 'incorrect']).optional(),
});

export type AttemptInput = z.infer<typeof attemptSchema>;

export async function submitAttempt(
  db: D1Database,
  userId: string,
  rawInput: unknown,
): Promise<{ isCorrect: boolean; answer: string; solutionMd: string; inWrongBook: boolean }> {
  const parsed = attemptSchema.safeParse(rawInput);
  if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? '提交参数无效');
  const input = parsed.data;

  const question = await db
    .prepare("SELECT id, type, answer, solution_md FROM questions WHERE id = ? AND status = 'published'")
    .bind(input.questionId)
    .first<{ id: string; type: 'choice' | 'blank' | 'solution'; answer: string; solution_md: string }>();
  if (!question) throw notFound('题目不存在');

  // 解答题按参考答案自评，避免长文本精确匹配误判
  const isCorrect =
    question.type === 'solution' && input.selfGrade
      ? input.selfGrade === 'correct'
      : gradeAnswer(question, input.learnerAnswer);
  const now = new Date().toISOString();
  const sessionId = crypto.randomUUID();
  await db
    .prepare(
      'INSERT INTO practice_sessions (id, user_id, anonymous_id, mode, total, correct, started_at, finished_at) VALUES (?, ?, ?, ?, 1, ?, ?, ?)',
    )
    .bind(
      sessionId,
      userId,
      input.anonymousId ?? null,
      input.mode ?? 'sequence',
      isCorrect ? 1 : 0,
      now,
      now,
    )
    .run();

  await db
    .prepare(
      'INSERT INTO attempts (id, session_id, user_id, question_id, learner_answer, is_correct, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    )
    .bind(crypto.randomUUID(), sessionId, userId, input.questionId, input.learnerAnswer, isCorrect ? 1 : 0, now)
    .run();

  if (isCorrect) {
    await db
      .prepare('DELETE FROM wrong_book WHERE user_id = ? AND question_id = ?')
      .bind(userId, input.questionId)
      .run();
  } else {
    await db
      .prepare(
        `INSERT INTO wrong_book (user_id, question_id, added_at, review_count) VALUES (?, ?, ?, 0)
         ON CONFLICT(user_id, question_id) DO UPDATE SET added_at = excluded.added_at`,
      )
      .bind(userId, input.questionId, now)
      .run();
  }

  return {
    isCorrect,
    answer: question.answer,
    solutionMd: question.solution_md,
    inWrongBook: !isCorrect,
  };
}

export async function getUserStats(db: D1Database, userId: string) {
  const totals = await db
    .prepare('SELECT COUNT(*) AS total, COALESCE(SUM(is_correct), 0) AS correct FROM attempts WHERE user_id = ?')
    .bind(userId)
    .first<{ total: number; correct: number }>();
  const wrong = await db
    .prepare('SELECT COUNT(*) AS total FROM wrong_book WHERE user_id = ?')
    .bind(userId)
    .first<{ total: number }>();
  const favorites = await db
    .prepare('SELECT COUNT(*) AS total FROM favorites WHERE user_id = ?')
    .bind(userId)
    .first<{ total: number }>();
  const daily = await db
    .prepare(
      `SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS total, SUM(is_correct) AS correct
       FROM attempts WHERE user_id = ? AND created_at >= datetime('now', '-7 days')
       GROUP BY day ORDER BY day`,
    )
    .bind(userId)
    .all<{ day: string; total: number; correct: number }>();
  const byTopic = await db
    .prepare(
      `SELECT k.id, k.name, COUNT(a.id) AS total, COALESCE(SUM(a.is_correct), 0) AS correct
       FROM attempts a JOIN questions q ON q.id = a.question_id
       JOIN knowledge_points k ON k.id = q.kp_id
       WHERE a.user_id = ? GROUP BY k.id ORDER BY k.sort_order`,
    )
    .bind(userId)
    .all<{ id: string; name: string; total: number; correct: number }>();

  const total = totals?.total ?? 0;
  const correct = totals?.correct ?? 0;
  return {
    totalAttempts: total,
    correctAttempts: correct,
    accuracy: total ? Number((correct / total).toFixed(4)) : 0,
    wrongCount: wrong?.total ?? 0,
    favoriteCount: favorites?.total ?? 0,
    daily: daily.results ?? [],
    byTopic: byTopic.results ?? [],
  };
}
