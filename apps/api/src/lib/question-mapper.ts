import type { Question } from '@math-quest/shared';

export interface QuestionRow {
  id: string;
  kp_id: string;
  kp_name: string;
  type: Question['type'];
  difficulty: Question['difficulty'];
  stem_md: string;
  options_json: string | null;
  answer: string;
  solution_md: string;
  source: string;
  tags_json: string;
  status: Question['status'];
  updated_at: string | null;
}

function parseJson<T>(value: string | null, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function mapQuestion(row: QuestionRow): Question {
  return {
    id: row.id,
    kpId: row.kp_id,
    kpName: row.kp_name,
    type: row.type,
    difficulty: row.difficulty,
    stemMd: row.stem_md,
    optionsJson: parseJson<string[] | null>(row.options_json, null),
    answer: row.answer,
    solutionMd: row.solution_md,
    source: row.source,
    tags: parseJson<string[]>(row.tags_json, []),
    status: row.status,
    updatedAt: row.updated_at ?? null,
  };
}

export const QUESTION_SELECT = `
  SELECT q.id, q.kp_id, k.name AS kp_name, q.type, q.difficulty, q.stem_md,
         q.options_json, q.answer, q.solution_md, q.source, q.tags_json,
         q.status, q.updated_at
  FROM questions q JOIN knowledge_points k ON k.id = q.kp_id
`;
