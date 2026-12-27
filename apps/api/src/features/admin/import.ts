import { z } from 'zod';
import type {
  ImportIssue,
  ImportKind,
  ImportResult,
  ImportSummary,
} from '@math-quest/shared';
import type { Bindings } from '../../config';
import { badRequest } from '../../errors';
import { log } from '../../logger';
import {
  methodInputSchema,
  normalizeMethodInput,
  normalizeQuestionInput,
  questionInputSchema,
} from './service';

export const IMPORT_LIMITS = {
  /** 导入文本上限（UTF-8 字节） */
  contentBytes: 2 * 1024 * 1024,
  questions: 200,
  methods: 50,
  knowledgePoints: 50,
} as const;

const ID_BATCH_SIZE = 80;
const WRITE_BATCH_SIZE = 50;

export const importRequestSchema = z.object({
  content: z.string().min(1, '请粘贴或上传要导入的内容').max(2_000_000, '导入内容过大（上限约 2 MB）'),
  format: z.enum(['auto', 'json', 'sql']).default('auto'),
  dryRun: z.boolean().default(false),
});

// ---------- 通用工具 ----------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function pickField(record: Record<string, unknown>, keys: readonly string[]): unknown {
  for (const key of keys) {
    if (record[key] !== undefined) return record[key];
  }
  return undefined;
}

function rawItemId(raw: unknown): string | null {
  if (!isRecord(raw)) return null;
  const id = pickField(raw, ['id']);
  return typeof id === 'string' && id.trim() ? id.trim() : null;
}

function formatZodError(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return '数据校验失败';
  if (/[\u4e00-\u9fa5]/.test(issue.message)) return issue.message;
  const field = issue.path.join('.') || '字段';
  if (issue.code === 'invalid_type') return `${field} 格式无效`;
  return `${field}：${issue.message}`;
}

function parseArrayLike(raw: unknown, label: string): unknown {
  if (raw === undefined || raw === null) return [];
  if (typeof raw === 'string') {
    const text = raw.trim();
    if (!text) return [];
    try {
      const parsed: unknown = JSON.parse(text);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      throw new Error(`${label} 不是有效的 JSON 数组`);
    }
    throw new Error(`${label} 不是有效的 JSON 数组`);
  }
  if (!Array.isArray(raw)) throw new Error(`${label} 必须是数组`);
  return raw;
}

function generateId(prefix: 'q' | 'method', taken: Set<string>): string {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const id =
      prefix === 'q'
        ? `q-${crypto.randomUUID().slice(0, 8)}`
        : `method-${crypto.randomUUID().slice(0, 6)}`;
    if (!taken.has(id)) return id;
  }
  return `${prefix}-${crypto.randomUUID().slice(0, 18)}`;
}

// ---------- SQL 解析（仅 INSERT ... VALUES，不执行原始 SQL） ----------

const TABLE_COLUMNS = {
  questions: [
    'id',
    'kp_id',
    'type',
    'difficulty',
    'stem_md',
    'options_json',
    'answer',
    'solution_md',
    'source',
    'tags_json',
    'created_at',
    'status',
    'updated_at',
  ],
  methods: [
    'id',
    'title',
    'tagline',
    'summary',
    'steps_json',
    'formulas_json',
    'example_md',
    'pitfall_md',
    'question_ids_json',
    'sort_order',
    'created_at',
    'status',
    'updated_at',
  ],
  knowledge_points: ['id', 'subject', 'stage', 'name', 'parent_id', 'sort_order'],
} as const;

type SqlTable = keyof typeof TABLE_COLUMNS;
type SqlValue = string | number | null;

interface RawImportData {
  questions: unknown[];
  methods: unknown[];
  knowledgePoints: unknown[];
}

class SqlInsertParser {
  private pos = 0;
  private readonly sql: string;

  constructor(sql: string) {
    this.sql = sql;
  }

  parse(): RawImportData {
    const data: RawImportData = { questions: [], methods: [], knowledgePoints: [] };
    this.skipTrivia();
    if (this.eof()) throw badRequest('SQL 内容为空');
    while (!this.eof()) {
      this.parseStatement(data);
      this.skipTrivia();
    }
    return data;
  }

  private eof(): boolean {
    return this.pos >= this.sql.length;
  }

  private fail(message: string, at = this.pos): never {
    const line = this.sql.slice(0, at).split('\n').length;
    throw badRequest(`SQL 解析失败（第 ${line} 行）：${message}`);
  }

  private skipTrivia(): void {
    while (!this.eof()) {
      const ch = this.sql[this.pos];
      if (/\s/.test(ch)) {
        this.pos += 1;
        continue;
      }
      if (ch === '-' && this.sql[this.pos + 1] === '-') {
        this.pos += 2;
        while (!this.eof() && this.sql[this.pos] !== '\n') this.pos += 1;
        continue;
      }
      if (ch === '/' && this.sql[this.pos + 1] === '*') {
        const start = this.pos;
        this.pos += 2;
        let closed = false;
        while (this.pos < this.sql.length - 1) {
          if (this.sql[this.pos] === '*' && this.sql[this.pos + 1] === '/') {
            this.pos += 2;
            closed = true;
            break;
          }
          this.pos += 1;
        }
        if (!closed) this.fail('块注释未闭合', start);
        continue;
      }
      break;
    }
  }

  private matchKeyword(keyword: string): boolean {
    this.skipTrivia();
    const end = this.pos + keyword.length;
    if (end > this.sql.length) return false;
    if (this.sql.slice(this.pos, end).toLowerCase() !== keyword.toLowerCase()) return false;
    const next = this.sql[end];
    if (next && /[A-Za-z0-9_$]/.test(next)) return false;
    return true;
  }

  private consumeKeyword(keyword: string): boolean {
    if (!this.matchKeyword(keyword)) return false;
    this.pos += keyword.length;
    return true;
  }

  private expectKeyword(keyword: string): void {
    if (!this.consumeKeyword(keyword)) this.fail(`此处应为 ${keyword.toUpperCase()}`);
  }

  private peekChar(ch: string): boolean {
    this.skipTrivia();
    return this.sql[this.pos] === ch;
  }

  private consumeChar(ch: string): boolean {
    if (!this.peekChar(ch)) return false;
    this.pos += 1;
    return true;
  }

  private expectChar(ch: string): void {
    if (!this.consumeChar(ch)) this.fail(`此处应为 ${ch}`);
  }

  private parseIdentifier(): string {
    this.skipTrivia();
    const ch = this.sql[this.pos];
    if (ch === '"' || ch === '`') {
      const quote = ch;
      const start = this.pos;
      this.pos += 1;
      let out = '';
      while (!this.eof()) {
        const cur = this.sql[this.pos];
        if (cur === quote) {
          if (this.sql[this.pos + 1] === quote) {
            out += quote;
            this.pos += 2;
            continue;
          }
          this.pos += 1;
          if (!out) this.fail('标识符不能为空', start);
          return out;
        }
        out += cur;
        this.pos += 1;
      }
      this.fail('标识符引号未闭合', start);
    }
    const match = /^[A-Za-z_][A-Za-z0-9_]*/.exec(this.sql.slice(this.pos));
    if (!match) this.fail('需要表名或列名');
    this.pos += match[0].length;
    return match[0];
  }

  private parseString(): string {
    const start = this.pos;
    this.pos += 1;
    let out = '';
    while (this.pos < this.sql.length) {
      const ch = this.sql[this.pos];
      if (ch === "'") {
        if (this.sql[this.pos + 1] === "'") {
          out += "'";
          this.pos += 2;
          continue;
        }
        this.pos += 1;
        return out;
      }
      // SQLite 字符串中反斜杠是普通字符，LaTeX 的 \frac 等无需二次转义
      out += ch;
      this.pos += 1;
    }
    this.fail('字符串未闭合', start);
  }

  private parseValue(): SqlValue {
    this.skipTrivia();
    const start = this.pos;
    const ch = this.sql[this.pos];
    if (ch === undefined) this.fail('缺少值');
    if (ch === "'") return this.parseString();
    if (ch === '-' || ch === '+' || ch === '.' || (ch >= '0' && ch <= '9')) {
      const match = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(this.sql.slice(start));
      if (!match) this.fail('数字格式无效', start);
      this.pos += match[0].length;
      return Number(match[0]);
    }
    if (this.consumeKeyword('NULL')) return null;
    this.fail('仅支持字符串、数字和 NULL 字面量', start);
  }

  private parseStatement(data: RawImportData): void {
    this.skipTrivia();
    const start = this.pos;
    if (!this.consumeKeyword('INSERT')) {
      this.fail(
        '仅支持 INSERT INTO questions / methods / knowledge_points ... VALUES 语句，不支持其他 SQL',
        start,
      );
    }
    if (this.consumeKeyword('OR')) {
      if (!this.consumeKeyword('IGNORE')) this.fail('仅支持 INSERT 或 INSERT OR IGNORE');
    }
    this.expectKeyword('INTO');
    const tableName = this.parseIdentifier().toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(TABLE_COLUMNS, tableName)) {
      this.fail(`不支持导入到表 ${tableName}（仅支持 questions / methods / knowledge_points）`);
    }
    const table = tableName as SqlTable;
    const allowedColumns: readonly string[] = TABLE_COLUMNS[table];
    let columns: string[];
    if (this.peekChar('(')) {
      this.expectChar('(');
      columns = [];
      if (this.peekChar(')')) this.fail('列名列表不能为空');
      while (true) {
        const column = this.parseIdentifier().toLowerCase();
        if (!allowedColumns.includes(column)) this.fail(`表 ${table} 不存在列 ${column}`);
        if (columns.includes(column)) this.fail(`列 ${column} 重复`);
        columns.push(column);
        if (this.consumeChar(',')) continue;
        break;
      }
      this.expectChar(')');
    } else {
      columns = [...allowedColumns];
    }
    this.expectKeyword('VALUES');
    const bucket =
      table === 'questions'
        ? data.questions
        : table === 'methods'
          ? data.methods
          : data.knowledgePoints;
    while (true) {
      this.expectChar('(');
      const values: SqlValue[] = [];
      if (this.peekChar(')')) this.fail('VALUES 行不能为空');
      while (true) {
        values.push(this.parseValue());
        if (this.consumeChar(',')) continue;
        break;
      }
      this.expectChar(')');
      if (values.length !== columns.length) {
        this.fail(`列数（${columns.length}）与值的个数（${values.length}）不匹配`);
      }
      const row: Record<string, SqlValue> = {};
      columns.forEach((column, index) => {
        row[column] = values[index] ?? null;
      });
      bucket.push(row);
      if (this.consumeChar(',')) continue;
      break;
    }
    this.skipTrivia();
    if (this.consumeChar(';')) return;
    if (this.eof()) return;
    this.fail('仅支持 INSERT ... VALUES 语句，语句之间需用分号分隔');
  }
}

// ---------- JSON / 格式识别 ----------

function parseImportJson(content: string): RawImportData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch (err) {
    const detail = err instanceof Error ? err.message : '格式错误';
    throw badRequest(`JSON 解析失败：${detail}`);
  }
  if (Array.isArray(parsed)) {
    return { questions: parsed, methods: [], knowledgePoints: [] };
  }
  if (!isRecord(parsed)) {
    throw badRequest('JSON 顶层需为题目数组，或包含 questions / methods / knowledgePoints 的对象');
  }
  const knownKeys = ['questions', 'methods', 'knowledgePoints'] as const;
  if (!knownKeys.some((key) => parsed[key] !== undefined)) {
    throw badRequest('JSON 对象中未找到 questions / methods / knowledgePoints 字段');
  }
  const readList = (key: string): unknown[] => {
    const value = parsed[key];
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value)) throw badRequest(`字段 ${key} 必须是数组`);
    return value;
  };
  return {
    questions: readList('questions'),
    methods: readList('methods'),
    knowledgePoints: readList('knowledgePoints'),
  };
}

function detectFormat(content: string, requested: 'auto' | 'json' | 'sql'): 'json' | 'sql' {
  if (requested === 'json' || requested === 'sql') return requested;
  return content.trimStart().startsWith('[') || content.trimStart().startsWith('{')
    ? 'json'
    : 'sql';
}

// ---------- 条目归一化（兼容 camelCase 与 D1 snake_case） ----------

function normalizeQuestionRaw(raw: unknown): unknown {
  if (!isRecord(raw)) throw new Error('题目条目必须是 JSON 对象');
  const idRaw = pickField(raw, ['id']);
  if (idRaw !== undefined && idRaw !== null && typeof idRaw !== 'string') {
    throw new Error('题目 ID 必须是字符串');
  }
  const type = pickField(raw, ['type']);
  if (type !== 'choice' && type !== 'blank' && type !== 'solution') {
    throw new Error('题型 type 只能是 choice、blank 或 solution');
  }
  const difficulty = pickField(raw, ['difficulty']);
  if (difficulty !== 'basic' && difficulty !== 'intermediate' && difficulty !== 'challenge') {
    throw new Error('难度 difficulty 只能是 basic、intermediate 或 challenge');
  }
  const answerRaw = pickField(raw, ['answer']);
  return {
    id: typeof idRaw === 'string' && idRaw.trim() ? idRaw : undefined,
    kpId: pickField(raw, ['kpId', 'kp_id']) ?? '',
    type,
    difficulty,
    stemMd: pickField(raw, ['stemMd', 'stem_md']) ?? '',
    optionsJson: parseArrayLike(
      pickField(raw, ['optionsJson', 'options_json', 'options']),
      'optionsJson',
    ),
    answer: typeof answerRaw === 'number' ? String(answerRaw) : (answerRaw ?? ''),
    solutionMd: pickField(raw, ['solutionMd', 'solution_md']) ?? '',
    source: pickField(raw, ['source']) ?? '',
    tags: parseArrayLike(pickField(raw, ['tags', 'tagsJson', 'tags_json']), 'tags'),
    // 无论输入是否声明 published，批量导入一律生成草稿
    status: 'draft',
  };
}

function normalizeMethodRaw(raw: unknown): unknown {
  if (!isRecord(raw)) throw new Error('方法卡片条目必须是 JSON 对象');
  const idRaw = pickField(raw, ['id']);
  if (idRaw !== undefined && idRaw !== null && typeof idRaw !== 'string') {
    throw new Error('方法卡片 ID 必须是字符串');
  }
  const sortRaw = pickField(raw, ['sortOrder', 'sort_order']);
  return {
    id: typeof idRaw === 'string' && idRaw.trim() ? idRaw : undefined,
    title: pickField(raw, ['title']) ?? '',
    tagline: pickField(raw, ['tagline']) ?? '',
    summary: pickField(raw, ['summary']) ?? '',
    steps: parseArrayLike(pickField(raw, ['steps', 'stepsJson', 'steps_json']), 'steps'),
    formulas: parseArrayLike(
      pickField(raw, ['formulas', 'formulasJson', 'formulas_json']),
      'formulas',
    ),
    exampleMd: pickField(raw, ['exampleMd', 'example_md']) ?? '',
    pitfallMd: pickField(raw, ['pitfallMd', 'pitfall_md']) ?? '',
    questionIds: parseArrayLike(
      pickField(raw, ['questionIds', 'questionIdsJson', 'question_ids_json', 'question_ids']),
      'questionIds',
    ),
    sortOrder: sortRaw ?? 0,
    status: 'draft',
  };
}

const knowledgePointImportSchema = z.object({
  id: z
    .string()
    .trim()
    .regex(/^[a-z0-9][a-z0-9-]{1,47}$/, '知识点 ID 仅支持小写字母、数字和连字符，长度 2-48'),
  name: z.string().trim().min(1, '知识点名称不能为空').max(100, '知识点名称最多 100 字符'),
  subject: z.string().trim().min(1, '学科不能为空').max(30, '学科最多 30 字符'),
  stage: z.string().trim().min(1, '学段不能为空').max(30, '学段最多 30 字符'),
  parentId: z.string().trim().min(1, '父级知识点 ID 格式无效').max(64).nullable(),
  sortOrder: z.coerce
    .number()
    .int('排序必须是整数')
    .min(0, '排序不能为负')
    .max(9999, '排序最大 9999'),
});

type KnowledgePointImport = z.output<typeof knowledgePointImportSchema>;

function normalizeKnowledgePointRaw(raw: unknown): unknown {
  if (!isRecord(raw)) throw new Error('知识点条目必须是 JSON 对象');
  const idRaw = pickField(raw, ['id']);
  if (idRaw === undefined || idRaw === null || idRaw === '') throw new Error('知识点 ID 不能为空');
  const nameRaw = pickField(raw, ['name']);
  if (nameRaw === undefined || nameRaw === null || nameRaw === '') {
    throw new Error('知识点名称不能为空');
  }
  const parentRaw = pickField(raw, ['parentId', 'parent_id']);
  const sortRaw = pickField(raw, ['sortOrder', 'sort_order']);
  return {
    id: idRaw,
    name: nameRaw,
    subject: pickField(raw, ['subject']) ?? '数学',
    stage: pickField(raw, ['stage']) ?? '高中',
    parentId: parentRaw === undefined || parentRaw === null || parentRaw === '' ? null : parentRaw,
    sortOrder: sortRaw === undefined || sortRaw === null || sortRaw === '' ? 0 : sortRaw,
  };
}

// ---------- 导入主流程 ----------

interface QuestionCandidate {
  index: number;
  id: string;
  kpId: string;
  data: ReturnType<typeof normalizeQuestionInput>;
}

interface MethodCandidate {
  index: number;
  id: string;
  questionIds: string[];
  data: ReturnType<typeof normalizeMethodInput>;
}

interface KnowledgePointCandidate {
  index: number;
  id: string;
  parentId: string | null;
  data: KnowledgePointImport;
}

interface InsertEntry {
  kind: ImportKind;
  index: number;
  id: string;
  statement: D1PreparedStatement;
}

async function loadExistingIds(
  db: D1Database,
  table: 'questions' | 'methods',
  ids: string[],
): Promise<Set<string>> {
  const found = new Set<string>();
  const unique = [...new Set(ids)];
  for (let start = 0; start < unique.length; start += ID_BATCH_SIZE) {
    const chunk = unique.slice(start, start + ID_BATCH_SIZE);
    if (chunk.length === 0) continue;
    const placeholders = chunk.map(() => '?').join(', ');
    const result = await db
      .prepare(`SELECT id FROM ${table} WHERE id IN (${placeholders})`)
      .bind(...chunk)
      .all<{ id: string }>();
    for (const row of result.results ?? []) found.add(row.id);
  }
  return found;
}

async function executeInserts(
  db: D1Database,
  entries: InsertEntry[],
): Promise<{ createdIds: ImportResult['createdIds']; ignored: InsertEntry[] }> {
  const createdIds: ImportResult['createdIds'] = {
    questions: [],
    methods: [],
    knowledgePoints: [],
  };
  const ignored: InsertEntry[] = [];
  for (let start = 0; start < entries.length; start += WRITE_BATCH_SIZE) {
    const slice = entries.slice(start, start + WRITE_BATCH_SIZE);
    const results = await db.batch(slice.map((entry) => entry.statement));
    slice.forEach((entry, offset) => {
      const result = results[offset] as { meta?: { changes?: number } } | undefined;
      const changes = result?.meta?.changes;
      if (changes === 0) {
        ignored.push(entry);
        return;
      }
      if (entry.kind === 'question') createdIds.questions.push(entry.id);
      else if (entry.kind === 'method') createdIds.methods.push(entry.id);
      else createdIds.knowledgePoints.push(entry.id);
    });
  }
  return { createdIds, ignored };
}

function makeSummary(
  kind: ImportKind,
  total: number,
  willImport: number,
  imported: number,
  errors: ImportIssue[],
  skipped: ImportIssue[],
): ImportSummary {
  return {
    total,
    willImport,
    imported,
    skipped: skipped.filter((item) => item.kind === kind).length,
    failed: errors.filter((item) => item.kind === kind).length,
  };
}

export async function importAdminDrafts(env: Bindings, rawInput: unknown): Promise<ImportResult> {
  const request = (() => {
    const parsed = importRequestSchema.safeParse(rawInput);
    if (!parsed.success) throw badRequest(formatZodError(parsed.error));
    return parsed.data;
  })();
  const content = request.content.replace(/^\uFEFF/, '');
  if (!content.trim()) throw badRequest('请粘贴或上传要导入的内容');
  if (new TextEncoder().encode(content).length > IMPORT_LIMITS.contentBytes) {
    throw badRequest('导入内容过大（上限 2 MB）');
  }

  const format = detectFormat(content, request.format);
  const raw = format === 'json' ? parseImportJson(content) : new SqlInsertParser(content).parse();

  if (raw.questions.length > IMPORT_LIMITS.questions) {
    throw badRequest(`单次最多导入 ${IMPORT_LIMITS.questions} 道题目，请分批导入`);
  }
  if (raw.methods.length > IMPORT_LIMITS.methods) {
    throw badRequest(`单次最多导入 ${IMPORT_LIMITS.methods} 张方法卡片，请分批导入`);
  }
  if (raw.knowledgePoints.length > IMPORT_LIMITS.knowledgePoints) {
    throw badRequest(`单次最多导入 ${IMPORT_LIMITS.knowledgePoints} 个知识点，请分批导入`);
  }

  const db = env.DB;
  const errors: ImportIssue[] = [];
  const skipped: ImportIssue[] = [];

  // ---- 1. 逐条字段校验（不访问数据库） ----
  const kpCandidates: KnowledgePointCandidate[] = [];
  const seenKpIds = new Set<string>();
  raw.knowledgePoints.forEach((item, index) => {
    const id = rawItemId(item);
    try {
      const normalized = normalizeKnowledgePointRaw(item);
      const parsed = knowledgePointImportSchema.safeParse(normalized);
      if (!parsed.success) throw new Error(formatZodError(parsed.error));
      if (seenKpIds.has(parsed.data.id)) {
        throw new Error(`知识点 ID 在本次导入中重复：${parsed.data.id}`);
      }
      seenKpIds.add(parsed.data.id);
      kpCandidates.push({
        index,
        id: parsed.data.id,
        parentId: parsed.data.parentId,
        data: parsed.data,
      });
    } catch (err) {
      errors.push({
        kind: 'knowledgePoint',
        index,
        id,
        message: err instanceof Error ? err.message : '知识点校验失败',
      });
    }
  });

  const questionCandidates: QuestionCandidate[] = [];
  const seenQuestionIds = new Set<string>();
  raw.questions.forEach((item, index) => {
    const explicitId = rawItemId(item);
    try {
      const normalized = normalizeQuestionRaw(item);
      const parsed = questionInputSchema.safeParse(normalized);
      if (!parsed.success) throw new Error(formatZodError(parsed.error));
      const id = parsed.data.id || generateId('q', seenQuestionIds);
      if (seenQuestionIds.has(id)) throw new Error(`题目 ID 在本次导入中重复：${id}`);
      seenQuestionIds.add(id);
      const data = normalizeQuestionInput({ ...parsed.data, status: 'draft' });
      questionCandidates.push({ index, id, kpId: parsed.data.kpId, data });
    } catch (err) {
      errors.push({
        kind: 'question',
        index,
        id: explicitId,
        message: err instanceof Error ? err.message : '题目校验失败',
      });
    }
  });

  const methodCandidates: MethodCandidate[] = [];
  const seenMethodIds = new Set<string>();
  raw.methods.forEach((item, index) => {
    const explicitId = rawItemId(item);
    try {
      const normalized = normalizeMethodRaw(item);
      const parsed = methodInputSchema.safeParse(normalized);
      if (!parsed.success) throw new Error(formatZodError(parsed.error));
      const id = parsed.data.id || generateId('method', seenMethodIds);
      if (seenMethodIds.has(id)) throw new Error(`方法卡片 ID 在本次导入中重复：${id}`);
      seenMethodIds.add(id);
      const data = normalizeMethodInput({ ...parsed.data, status: 'draft' });
      methodCandidates.push({
        index,
        id,
        questionIds: data.questionIds,
        data,
      });
    } catch (err) {
      errors.push({
        kind: 'method',
        index,
        id: explicitId,
        message: err instanceof Error ? err.message : '方法卡片校验失败',
      });
    }
  });

  // ---- 2. 跨条目 / 数据库引用校验 ----
  const existingKpResult = await db.prepare('SELECT id FROM knowledge_points').all<{ id: string }>();
  const existingKpIds = new Set((existingKpResult.results ?? []).map((row) => row.id));

  const availableKpIds = new Set(existingKpIds);
  const newKps: KnowledgePointCandidate[] = [];
  for (const kp of kpCandidates) {
    if (existingKpIds.has(kp.id)) {
      skipped.push({
        kind: 'knowledgePoint',
        index: kp.index,
        id: kp.id,
        message: '知识点 ID 已存在，已跳过',
      });
    } else {
      newKps.push(kp);
    }
  }
  // 按父级依赖逐层接纳；无进展说明父级缺失或存在循环引用
  let pendingKps = newKps;
  const acceptedKps: KnowledgePointCandidate[] = [];
  while (pendingKps.length > 0) {
    const next: KnowledgePointCandidate[] = [];
    let progressed = false;
    for (const kp of pendingKps) {
      if (kp.parentId === null || availableKpIds.has(kp.parentId)) {
        acceptedKps.push(kp);
        availableKpIds.add(kp.id);
        progressed = true;
      } else {
        next.push(kp);
      }
    }
    pendingKps = next;
    if (!progressed) {
      for (const kp of pendingKps) {
        errors.push({
          kind: 'knowledgePoint',
          index: kp.index,
          id: kp.id,
          message: `父级知识点不存在或存在循环引用：${kp.parentId ?? '未知'}`,
        });
      }
      break;
    }
  }

  const lookupQuestionIds = [
    ...new Set([
      ...questionCandidates.map((item) => item.id),
      ...methodCandidates.flatMap((item) => item.questionIds),
    ]),
  ];
  const existingQuestionIds = await loadExistingIds(db, 'questions', lookupQuestionIds);

  const acceptedQuestions: QuestionCandidate[] = [];
  for (const question of questionCandidates) {
    if (existingQuestionIds.has(question.id)) {
      skipped.push({
        kind: 'question',
        index: question.index,
        id: question.id,
        message: '题目 ID 已存在，已跳过',
      });
      continue;
    }
    if (!availableKpIds.has(question.kpId)) {
      errors.push({
        kind: 'question',
        index: question.index,
        id: question.id,
        message: `知识点不存在：${question.kpId}`,
      });
      continue;
    }
    acceptedQuestions.push(question);
  }
  for (const question of acceptedQuestions) existingQuestionIds.add(question.id);

  const existingMethodIds = await loadExistingIds(
    db,
    'methods',
    methodCandidates.map((item) => item.id),
  );
  const acceptedMethods: MethodCandidate[] = [];
  for (const method of methodCandidates) {
    if (existingMethodIds.has(method.id)) {
      skipped.push({
        kind: 'method',
        index: method.index,
        id: method.id,
        message: '方法卡片 ID 已存在，已跳过',
      });
      continue;
    }
    const missing = [
      ...new Set(method.questionIds.filter((questionId) => !existingQuestionIds.has(questionId))),
    ];
    if (missing.length > 0) {
      errors.push({
        kind: 'method',
        index: method.index,
        id: method.id,
        message: `关联题目不存在：${missing.join('、')}`,
      });
      continue;
    }
    acceptedMethods.push(method);
  }

  // ---- 3. 写入草稿（dryRun 仅返回预览统计） ----
  let createdIds: ImportResult['createdIds'] = {
    questions: [],
    methods: [],
    knowledgePoints: [],
  };
  if (!request.dryRun) {
    const now = new Date().toISOString();
    const entries: InsertEntry[] = [];
    for (const kp of acceptedKps) {
      entries.push({
        kind: 'knowledgePoint',
        index: kp.index,
        id: kp.id,
        statement: db
          .prepare(
            `INSERT OR IGNORE INTO knowledge_points (id, subject, stage, name, parent_id, sort_order)
             VALUES (?, ?, ?, ?, ?, ?)`,
          )
          .bind(kp.data.id, kp.data.subject, kp.data.stage, kp.data.name, kp.data.parentId, kp.data.sortOrder),
      });
    }
    for (const question of acceptedQuestions) {
      entries.push({
        kind: 'question',
        index: question.index,
        id: question.id,
        statement: db
          .prepare(
            `INSERT OR IGNORE INTO questions
              (id, kp_id, type, difficulty, stem_md, options_json, answer, solution_md, source, tags_json, status, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?)`,
          )
          .bind(
            question.id,
            question.data.kpId,
            question.data.type,
            question.data.difficulty,
            question.data.stemMd,
            question.data.optionsJson,
            question.data.answer,
            question.data.solutionMd,
            question.data.source,
            question.data.tagsJson,
            now,
          ),
      });
    }
    for (const method of acceptedMethods) {
      entries.push({
        kind: 'method',
        index: method.index,
        id: method.id,
        statement: db
          .prepare(
            `INSERT OR IGNORE INTO methods
              (id, title, tagline, summary, steps_json, formulas_json, example_md, pitfall_md,
               question_ids_json, sort_order, status, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?)`,
          )
          .bind(
            method.id,
            method.data.title,
            method.data.tagline,
            method.data.summary,
            method.data.stepsJson,
            method.data.formulasJson,
            method.data.exampleMd,
            method.data.pitfallMd,
            method.data.questionIdsJson,
            method.data.sortOrder,
            now,
          ),
      });
    }
    if (entries.length > 0) {
      const result = await executeInserts(db, entries);
      createdIds = result.createdIds;
      for (const entry of result.ignored) {
        const label =
          entry.kind === 'question' ? '题目' : entry.kind === 'method' ? '方法卡片' : '知识点';
        skipped.push({
          kind: entry.kind,
          index: entry.index,
          id: entry.id,
          message: `${label} ID 已存在，已跳过`,
        });
      }
    }
    log('info', 'Admin batch imported draft content', undefined, {
      format,
      knowledgePoints: createdIds.knowledgePoints.length,
      questions: createdIds.questions.length,
      methods: createdIds.methods.length,
      skipped: skipped.length,
      failed: errors.length,
    });
  }

  return {
    dryRun: request.dryRun,
    format,
    questions: makeSummary(
      'question',
      raw.questions.length,
      acceptedQuestions.length,
      createdIds.questions.length,
      errors,
      skipped,
    ),
    methods: makeSummary(
      'method',
      raw.methods.length,
      acceptedMethods.length,
      createdIds.methods.length,
      errors,
      skipped,
    ),
    knowledgePoints: makeSummary(
      'knowledgePoint',
      raw.knowledgePoints.length,
      acceptedKps.length,
      createdIds.knowledgePoints.length,
      errors,
      skipped,
    ),
    skipped,
    errors,
    createdIds,
  };
}
