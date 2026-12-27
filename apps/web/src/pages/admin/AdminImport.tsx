import { useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowRight,
  FileCode,
  FileJson,
  FileUp,
  ListChecks,
  Loader2,
  Upload,
} from 'lucide-react';
import type {
  ImportFormat,
  ImportIssue,
  ImportKind,
  ImportResult,
  ImportSummary,
} from '@math-quest/shared';
import { api, ApiError } from '../../lib/api';
import {
  ConfirmDialog,
  ErrorNotice,
  SuccessNotice,
  textareaClass,
  type AdminTab,
} from './shared';

const MAX_FILE_BYTES = 2 * 1024 * 1024;

const KIND_LABELS: Record<ImportKind, string> = {
  question: '题目',
  method: '方法卡片',
  knowledgePoint: '知识点',
};

const FORMAT_OPTIONS: Array<{ value: ImportFormat; label: string }> = [
  { value: 'auto', label: '自动识别' },
  { value: 'json', label: 'JSON' },
  { value: 'sql', label: 'SQL' },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** 生成一份可直接通过校验的 JSON 示例（ID 带时间后缀，避免与已导入数据冲突） */
function buildJsonSample(): string {
  const suffix = String(Date.now()).slice(-6);
  const questionId = `demo-q-${suffix}`;
  return JSON.stringify(
    {
      questions: [
        {
          id: questionId,
          kpId: 'kp-func',
          type: 'choice',
          difficulty: 'basic',
          stemMd: '函数 $f(x)=\\sqrt{x-2}$ 的定义域为（  ）',
          optionsJson: ['$[2,+\\infty)$', '$(2,+\\infty)$', '$[0,+\\infty)$', '$\\mathbb{R}$'],
          answer: 'A',
          solutionMd: '根号内非负：$x-2\\geq 0$，解得 $x\\geq 2$，故定义域为 $[2,+\\infty)$。',
          source: '批量导入示例',
          tags: ['定义域'],
        },
      ],
      methods: [
        {
          id: `demo-m-${suffix}`,
          title: '示例方法卡片',
          tagline: '仅作批量导入格式示范',
          summary: '结合被开方数非负求函数定义域。',
          steps: ['列出被开方数非负', '解不等式'],
          formulas: [{ latex: 'x-2 \\geq 0', caption: '被开方数非负' }],
          exampleMd: '',
          pitfallMd: '',
          questionIds: [questionId],
          sortOrder: 0,
        },
      ],
    },
    null,
    2,
  );
}

/** 生成一份可直接导入的 SQL 示例（字符串内 LaTeX 使用单反斜杠） */
function buildSqlSample(): string {
  const suffix = String(Date.now()).slice(-6);
  return String.raw`-- 仅支持 INSERT INTO questions / methods / knowledge_points ... VALUES
-- 导入后一律保存为草稿，已存在的 ID 会自动跳过
INSERT INTO questions (id, kp_id, type, difficulty, stem_md, options_json, answer, solution_md, source, tags_json)
VALUES ('demo-sql-q-${suffix}', 'kp-func', 'choice', 'basic',
  '函数 $f(x)=\sqrt{x-2}$ 的定义域为（  ）',
  '["$[2,+\\infty)$","$(2,+\\infty)$","$[0,+\\infty)$","$\\mathbb{R}$"]',
  'A', '根号内非负：$x-2\geq 0$，解得 $x\geq 2$。', 'SQL 导入示例', '["定义域"]');
`;
}

function SummaryCard({
  label,
  summary,
  dryRun,
}: {
  label: string;
  summary: ImportSummary;
  dryRun: boolean;
}) {
  return (
    <div className="rounded-xl border border-line bg-surface-soft/50 px-3.5 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted">{label}</span>
        <span className="text-[11px] text-muted">识别 {summary.total} 条</span>
      </div>
      <p className="mt-1.5 font-serif text-2xl font-semibold text-ink">
        {dryRun ? summary.willImport : summary.imported}
        <span className="ml-1 font-sans text-xs font-normal text-muted">
          {dryRun ? '条可导入' : '条已导入'}
        </span>
      </p>
      <p className="mt-1 text-[11px] leading-5 text-muted">
        跳过 {summary.skipped} · 失败 {summary.failed}
        {dryRun ? '' : ` · 可导入 ${summary.willImport}`}
      </p>
    </div>
  );
}

function IssueList({
  title,
  issues,
  tone,
}: {
  title: string;
  issues: ImportIssue[];
  tone: 'error' | 'muted';
}) {
  if (issues.length === 0) return null;
  return (
    <div>
      <h3
        className={`text-xs font-semibold ${
          tone === 'error' ? 'text-vermilion' : 'text-muted'
        }`}
      >
        {title}
      </h3>
      <ul className="mt-2 max-h-56 space-y-1.5 overflow-y-auto rounded-xl border border-line bg-surface-soft/40 p-2.5 text-xs">
        {issues.map((issue, offset) => (
          <li
            key={`${issue.kind}-${issue.index}-${offset}`}
            className="flex flex-wrap items-start gap-x-2 gap-y-1 leading-5"
          >
            <span
              className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                tone === 'error' ? 'bg-vermilion/10 text-vermilion' : 'bg-surface text-muted'
              }`}
            >
              {KIND_LABELS[issue.kind]} · 第 {issue.index + 1} 条
            </span>
            {issue.id ? (
              <code className="rounded bg-surface px-1 py-0.5 text-[11px] text-ink">{issue.id}</code>
            ) : null}
            <span className={tone === 'error' ? 'text-vermilion' : 'text-muted'}>
              {issue.message}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AdminImport({
  onChanged,
  onNavigate,
}: {
  onChanged: () => void;
  onNavigate: (tab: AdminTab) => void;
}) {
  const [content, setContent] = useState('');
  const [format, setFormat] = useState<ImportFormat>('auto');
  const [fileInfo, setFileInfo] = useState<{ name: string; size: number } | null>(null);
  const [busy, setBusy] = useState<'preview' | 'import' | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirming, setConfirming] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const clearFeedback = () => {
    setResult(null);
    setError('');
    setNotice('');
  };

  const changeContent = (value: string) => {
    setContent(value);
    setFileInfo(null);
    clearFeedback();
  };

  const changeFormat = (value: ImportFormat) => {
    setFormat(value);
    clearFeedback();
  };

  const resetAll = () => {
    setContent('');
    setFormat('auto');
    setFileInfo(null);
    clearFeedback();
  };

  const onFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    clearFeedback();
    if (file.size > MAX_FILE_BYTES) {
      setError(`文件过大（${formatBytes(file.size)}），上限 2 MB，请拆分后分批导入。`);
      return;
    }
    try {
      const text = await file.text();
      if (!text.trim()) {
        setError('文件内容为空');
        return;
      }
      setContent(text);
      setFileInfo({ name: file.name, size: file.size });
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.json')) setFormat('json');
      else if (lower.endsWith('.sql')) setFormat('sql');
      else setFormat('auto');
    } catch {
      setError('读取文件失败，请重新选择文件');
    }
  };

  const applySample = (kind: 'json' | 'sql') => {
    setContent(kind === 'json' ? buildJsonSample() : buildSqlSample());
    setFormat(kind);
    setFileInfo(null);
    clearFeedback();
  };

  const runImport = async (dryRun: boolean) => {
    const text = content;
    if (!text.trim()) {
      setError('请粘贴或上传要导入的内容');
      return;
    }
    setError('');
    setNotice('');
    setConfirming(false);
    setBusy(dryRun ? 'preview' : 'import');
    if (dryRun) setResult(null);
    try {
      const res = await api.admin.importDrafts({ content: text, format, dryRun });
      setResult(res);
      if (!dryRun) {
        const parts = [`${res.questions.imported} 道题目`, `${res.methods.imported} 张方法卡片`];
        if (res.knowledgePoints.imported > 0) {
          parts.push(`${res.knowledgePoints.imported} 个知识点`);
        }
        setNotice(`已导入 ${parts.join('、')}，全部为草稿。核对内容后可在对应管理中发布。`);
        onChanged();
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : dryRun
            ? '校验失败，请稍后重试'
            : '导入失败，请稍后重试',
      );
      if (!dryRun) setResult(null);
    } finally {
      setBusy(null);
    }
  };

  const totalWillImport = result
    ? result.questions.willImport + result.methods.willImport + result.knowledgePoints.willImport
    : 0;
  const canImport = Boolean(result?.dryRun && totalWillImport > 0 && !busy);
  const canPreview = Boolean(content.trim() && !busy);
  const disabled = busy !== null;

  const totalSkipped = result
    ? result.questions.skipped + result.methods.skipped + result.knowledgePoints.skipped
    : 0;
  const totalFailed = result
    ? result.questions.failed + result.methods.failed + result.knowledgePoints.failed
    : 0;

  return (
    <div className="space-y-4">
      {notice ? <SuccessNotice message={notice} /> : null}
      {error ? <ErrorNotice message={error} /> : null}

      <div className="card-surface rounded-2xl px-5 py-4 text-xs leading-6 text-muted">
        <p className="font-medium text-ink">支持格式与导入规则</p>
        <ul className="mt-1.5 space-y-1">
          <li>
            <strong className="text-ink">JSON：</strong>题目数组，或包含{' '}
            <code className="rounded bg-surface-soft px-1 py-0.5 text-ink">questions</code>、
            <code className="rounded bg-surface-soft px-1 py-0.5 text-ink">methods</code>、
            <code className="rounded bg-surface-soft px-1 py-0.5 text-ink">knowledgePoints</code>{' '}
            的对象；字段与后台题目 / 方法接口一致，同时兼容 D1 导出的 snake_case 字段名。
          </li>
          <li>
            <strong className="text-ink">SQL：</strong>仅解析{' '}
            <code className="rounded bg-surface-soft px-1 py-0.5 text-ink">
              INSERT INTO questions / methods / knowledge_points (列…) VALUES (…);
            </code>
            ，不会执行 UPDATE / DELETE / DROP 等其他语句。
          </li>
          <li>
            <strong className="text-ink">规则：</strong>所有导入内容强制保存为
            <strong className="text-ink">草稿</strong>
            ，发布前用户端不可见；已存在的 ID 自动跳过、不覆盖已有内容；单次最多 200 道题、50 张方法卡片、50 个知识点与 2 MB
            内容；配图请先用编辑器上传到 R2 再引用。
          </li>
        </ul>
      </div>

      <div className="card-surface overflow-hidden rounded-2xl">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div>
              <h2 className="font-serif text-lg font-semibold text-ink">批量导入生成草稿</h2>
              <p className="mt-0.5 text-xs text-muted">
                先校验预览，确认无误后再写入；无效条目不会影响其他有效条目导入。
              </p>
            </div>
            <div
              className="inline-flex rounded-xl border border-line bg-surface p-1"
              role="group"
              aria-label="内容格式"
            >
              {FORMAT_OPTIONS.map((option) => {
                const active = format === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    disabled={disabled}
                    aria-pressed={active}
                    onClick={() => changeFormat(option.value)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                      active
                        ? 'bg-accent/10 text-accent'
                        : 'text-muted hover:bg-surface-soft hover:text-ink'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.sql,.txt,application/json,text/plain"
              onChange={onFileChange}
              className="hidden"
              aria-label="选择要导入的 JSON 或 SQL 文件"
            />
            <button
              type="button"
              disabled={disabled}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium text-ink transition-colors hover:border-accent/40 hover:bg-surface-soft disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileUp className="h-3.5 w-3.5" />
              上传 .json / .sql 文件
            </button>
            {fileInfo ? (
              <span className="inline-flex max-w-full items-center gap-1.5 truncate text-xs text-muted">
                <span className="truncate font-medium text-ink">{fileInfo.name}</span>
                <span className="shrink-0">({formatBytes(fileInfo.size)})</span>
              </span>
            ) : (
              <span className="text-xs text-muted">也可以直接粘贴到下方文本框（上限 2 MB）</span>
            )}
            {content ? (
              <button
                type="button"
                disabled={disabled}
                onClick={resetAll}
                className="ml-auto rounded-lg px-2 py-1 text-xs font-medium text-muted transition-colors hover:text-ink disabled:opacity-50"
              >
                清空
              </button>
            ) : null}
          </div>
        </div>

        <div className="space-y-3 p-4 sm:p-5">
          <textarea
            value={content}
            onChange={(e) => changeContent(e.target.value)}
            disabled={disabled}
            spellCheck={false}
            placeholder="把 JSON 或 SQL 内容粘贴到这里，或点击上方按钮上传文件…"
            aria-label="批量导入内容"
            className={`${textareaClass} min-h-[260px] disabled:opacity-60`}
          />

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={disabled}
                onClick={() => applySample('json')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-muted transition-colors hover:border-accent/40 hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FileJson className="h-3.5 w-3.5" />
                填入 JSON 示例
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={() => applySample('sql')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-muted transition-colors hover:border-accent/40 hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FileCode className="h-3.5 w-3.5" />
                填入 SQL 示例
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => runImport(true)}
                disabled={!canPreview}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent/40 hover:bg-surface-soft disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy === 'preview' ? (
                  <Loader2 className="h-4 w-4 animate-spin text-accent" />
                ) : (
                  <ListChecks className="h-4 w-4" />
                )}
                校验预览
              </button>
              <button
                type="button"
                onClick={() => setConfirming(true)}
                disabled={!canImport}
                className="accent-gradient inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-[var(--shadow-sm)] transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
              >
                {busy === 'import' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                {busy === 'import' ? '导入中…' : '导入为草稿'}
              </button>
            </div>
          </div>
          {result?.dryRun ? (
            <p className="text-[11px] leading-5 text-muted">
              校验预览不会写入数据库；确认后点击「导入为草稿」才会保存。
            </p>
          ) : null}
        </div>
      </div>

      {result ? (
        <div className="card-surface space-y-4 rounded-2xl p-4 sm:p-5" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-lg font-semibold text-ink">
              {result.dryRun ? '校验结果' : '导入结果'}
            </h2>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                result.dryRun
                  ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                  : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {result.format.toUpperCase()} · {result.dryRun ? '仅预览，尚未写入' : '已写入草稿'}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <SummaryCard label="题目" summary={result.questions} dryRun={result.dryRun} />
            <SummaryCard label="方法卡片" summary={result.methods} dryRun={result.dryRun} />
            <SummaryCard label="知识点" summary={result.knowledgePoints} dryRun={result.dryRun} />
          </div>

          {result.dryRun && totalWillImport === 0 ? (
            <p className="text-xs leading-5 text-muted">
              没有可导入的新条目：请检查下方校验错误，或已存在 ID 的跳过记录。
            </p>
          ) : null}

          {result.dryRun && totalWillImport > 0 ? (
            <p className="text-xs leading-5 text-muted">
              共 {result.questions.willImport} 道题目、{result.methods.willImport} 张方法卡片
              {result.knowledgePoints.willImport > 0
                ? `、${result.knowledgePoints.willImport} 个知识点`
                : ''}{' '}
              可导入。点击「导入为草稿」后写入数据库，全部为草稿。
            </p>
          ) : null}

          <IssueList title={`校验失败的条目（${result.errors.length}）`} issues={result.errors} tone="error" />
          <IssueList title={`已跳过（${result.skipped.length}）`} issues={result.skipped} tone="muted" />

          {!result.dryRun ? (
            <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
              {result.createdIds.questions.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onNavigate('questions')}
                  className="accent-gradient inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white"
                >
                  去题目管理核对草稿
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : null}
              {result.createdIds.methods.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onNavigate('methods')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent/40 hover:bg-surface-soft"
                >
                  去方法卡片核对草稿
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : null}
              <button
                type="button"
                onClick={resetAll}
                className="rounded-xl px-3 py-2 text-sm font-medium text-muted transition-colors hover:text-ink"
              >
                继续导入下一批
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {confirming && result ? (
        <ConfirmDialog
          title="确认导入为草稿"
          confirmText="确认导入"
          busy={busy === 'import'}
          message={
            <div className="space-y-2">
              <p>将写入以下草稿，用户端暂不可见，发布前可在对应管理中继续核对修改：</p>
              <ul className="space-y-1 text-ink">
                <li>题目：{result.questions.willImport} 道</li>
                <li>方法卡片：{result.methods.willImport} 张</li>
                {result.knowledgePoints.willImport > 0 ? (
                  <li>知识点：{result.knowledgePoints.willImport} 个</li>
                ) : null}
              </ul>
              {totalSkipped + totalFailed > 0 ? (
                <p className="text-xs text-muted">
                  另有 {totalSkipped} 条已存在将跳过、{totalFailed} 条校验失败不会导入。
                </p>
              ) : null}
            </div>
          }
          onConfirm={() => runImport(false)}
          onCancel={() => {
            if (busy !== 'import') setConfirming(false);
          }}
        />
      ) : null}
    </div>
  );
}
