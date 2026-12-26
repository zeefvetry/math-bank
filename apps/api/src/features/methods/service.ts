import type { ContentStatus, MethodCard, MethodFormula } from '@math-quest/shared';

interface MethodRow {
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
  status: ContentStatus;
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

export function mapMethod(row: MethodRow): MethodCard {
  const steps = parseJson<unknown>(row.steps_json, []);
  const formulas = parseJson<unknown>(row.formulas_json, []);
  const questionIds = parseJson<unknown>(row.question_ids_json, []);
  return {
    id: row.id,
    title: row.title,
    tagline: row.tagline,
    summary: row.summary,
    steps: Array.isArray(steps) ? steps.filter((s): s is string => typeof s === 'string') : [],
    formulas: Array.isArray(formulas)
      ? formulas.filter(
          (f): f is MethodFormula =>
            Boolean(f) && typeof f === 'object' && typeof (f as MethodFormula).latex === 'string',
        )
      : [],
    exampleMd: row.example_md,
    pitfallMd: row.pitfall_md,
    questionIds: Array.isArray(questionIds)
      ? questionIds.filter((q): q is string => typeof q === 'string')
      : [],
    sortOrder: row.sort_order,
    status: row.status,
    updatedAt: row.updated_at ?? null,
  };
}

/** 公开方法卡片：仅返回已发布内容 */
export async function listMethods(db: D1Database): Promise<MethodCard[]> {
  const result = await db
    .prepare(
      `SELECT id, title, tagline, summary, steps_json, formulas_json,
              example_md, pitfall_md, question_ids_json, sort_order, status, updated_at
       FROM methods WHERE status = 'published' ORDER BY sort_order, id`,
    )
    .all<MethodRow>();
  return (result.results ?? []).map(mapMethod);
}
