export type QuestionType = 'choice' | 'blank' | 'solution';
export type Difficulty = 'basic' | 'intermediate' | 'challenge';

export interface KnowledgePoint {
  id: string;
  subject: string;
  stage: string;
  name: string;
  parentId: string | null;
  sortOrder: number;
}

export interface Question {
  id: string;
  kpId: string;
  kpName: string;
  type: QuestionType;
  difficulty: Difficulty;
  stemMd: string;
  optionsJson: string[] | null;
  answer: string;
  solutionMd: string;
  source: string;
  tags: string[];
}

export interface ApiResponse<T> {
  data: T | null;
  error: { code: string; message: string } | null;
  meta?: { page?: number; pageSize?: number; total?: number };
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
}

export * from './grading';

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  choice: '选择题',
  blank: '填空题',
  solution: '解答题',
};

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  basic: '基础',
  intermediate: '进阶',
  challenge: '压轴',
};
