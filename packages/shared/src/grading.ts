import type { QuestionType } from './index';

export interface GradableQuestion {
  type: QuestionType;
  answer: string;
}

export function normalizeAnswer(value: string): string {
  return value.trim().replace(/\s+/g, '').toLowerCase();
}

export function gradeAnswer(question: GradableQuestion, learnerAnswer: string): boolean {
  const submitted = normalizeAnswer(learnerAnswer);
  if (!submitted) return false;
  if (question.type === 'choice') {
    return submitted.toUpperCase() === question.answer.trim().toUpperCase();
  }
  return submitted === normalizeAnswer(question.answer);
}
