export type QuestionType = 'choice' | 'blank' | 'solution';
export type Difficulty = 'basic' | 'intermediate' | 'challenge';
export type UserRole = 'user' | 'admin';
export type ContentStatus = 'draft' | 'published';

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
  /** 内容状态：草稿仅管理员可见，发布后进入公开题库 */
  status: ContentStatus;
  updatedAt: string | null;
}

export interface MethodFormula {
  /** LaTeX 源码（不含 $ 定界符），前端以展示模式渲染 */
  latex: string;
  /** 公式说明，可含行内 $...$ 公式 */
  caption?: string;
}

/** 方法卡片：一条解题方法/放缩技巧的结构化笔记 */
export interface MethodCard {
  id: string;
  title: string;
  tagline: string;
  summary: string;
  steps: string[];
  formulas: MethodFormula[];
  exampleMd: string;
  pitfallMd: string;
  questionIds: string[];
  sortOrder: number;
  status: ContentStatus;
  updatedAt: string | null;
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
  role: UserRole;
  createdAt: string;
}

/** 管理后台：注册用户列表项（不含任何密码字段） */
export interface AdminUserSummary {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt: string;
  lastActiveAt: string | null;
  totalAttempts: number;
  correctAttempts: number;
  wrongCount: number;
  favoriteCount: number;
}

export interface AdminOverview {
  users: number;
  admins: number;
  questions: { total: number; published: number; draft: number };
  methods: { total: number; published: number; draft: number };
  attempts: number;
  wrongBook: number;
  favorites: number;
}

/** 管理后台：新建 / 编辑题目请求体 */
export interface QuestionInput {
  id?: string;
  kpId: string;
  type: QuestionType;
  difficulty: Difficulty;
  stemMd: string;
  optionsJson: string[] | null;
  answer: string;
  solutionMd: string;
  source: string;
  tags: string[];
  status: ContentStatus;
}

/** 管理后台：新建 / 编辑方法卡片请求体 */
export interface MethodInput {
  id?: string;
  title: string;
  tagline: string;
  summary: string;
  steps: string[];
  formulas: MethodFormula[];
  exampleMd: string;
  pitfallMd: string;
  questionIds: string[];
  sortOrder: number;
  status: ContentStatus;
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

export const CONTENT_STATUS_LABELS: Record<ContentStatus, string> = {
  draft: '草稿',
  published: '已发布',
};

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  user: '普通用户',
  admin: '管理员',
};

/** 管理后台：上传到 R2 的题目/方法配图 */
export interface UploadedImage {
  /** R2 对象键，如 questions/<uuid>.png */
  key: string;
  /** 同源读取路径 /api/media/<key>（公开可读） */
  url: string;
  size: number;
  contentType: string;
}

/** 管理后台：批量导入来源格式；auto 按内容自动识别 */
export type ImportFormat = 'auto' | 'json' | 'sql';

export type ImportKind = 'question' | 'method' | 'knowledgePoint';

/** 管理后台：批量导入中单条错误或跳过记录（index 为该类条目中的 0 基序号） */
export interface ImportIssue {
  kind: ImportKind;
  index: number;
  id: string | null;
  message: string;
}

/** 管理后台：批量导入某一类内容的统计 */
export interface ImportSummary {
  total: number;
  /** 校验通过且不存在、可被导入的条数 */
  willImport: number;
  /** 实际写入条数（dryRun 时为 0） */
  imported: number;
  /** 已存在或写入时被忽略而跳过的条数 */
  skipped: number;
  /** 校验失败条数 */
  failed: number;
}

export interface ImportResult {
  dryRun: boolean;
  format: 'json' | 'sql';
  questions: ImportSummary;
  methods: ImportSummary;
  knowledgePoints: ImportSummary;
  skipped: ImportIssue[];
  errors: ImportIssue[];
  createdIds: {
    questions: string[];
    methods: string[];
    knowledgePoints: string[];
  };
}

export interface ImportRequest {
  content: string;
  format?: ImportFormat;
  dryRun?: boolean;
}

/** 管理后台：图片识别转 LaTeX 结果 */
export interface OcrResult {
  latex: string;
  model: string;
}
