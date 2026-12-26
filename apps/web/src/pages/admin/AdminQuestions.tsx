import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  DIFFICULTY_LABELS,
  QUESTION_TYPE_LABELS,
  type Difficulty,
  type KnowledgePoint,
  type Question,
  type QuestionInput,
  type QuestionType,
} from '@math-quest/shared';
import {
  api,
  ApiError,
  type AdminQuestionFilters,
  type QuestionListResult,
} from '../../lib/api';
import { RichText } from '../../components/RichText';
import { LatexTextarea } from './LatexTextarea';
import {
  ConfirmDialog,
  EmptyBlock,
  ErrorNotice,
  Field,
  LoadingBlock,
  Modal,
  Pagination,
  StatusBadge,
  SuccessNotice,
  compactSelectClass,
  inputClass,
  selectClass,
} from './shared';

const PAGE_SIZE = 10;

const TYPE_OPTIONS: QuestionType[] = ['choice', 'blank', 'solution'];
const DIFFICULTY_OPTIONS: Difficulty[] = ['basic', 'intermediate', 'challenge'];

type FiltersState = AdminQuestionFilters & { page: number; pageSize: number };

function parseTags(raw: string): string[] {
  return [
    ...new Set(
      raw
        .split(/[,，\n]/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
}

function formatTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value.includes('T') ? value : `${value.replace(' ', 'T')}Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function AdminQuestions({ onChanged }: { onChanged: () => void }) {
  const [kps, setKps] = useState<KnowledgePoint[]>([]);
  const [filters, setFilters] = useState<FiltersState>({ page: 1, pageSize: PAGE_SIZE });
  const [searchInput, setSearchInput] = useState('');
  const [data, setData] = useState<QuestionListResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [editor, setEditor] = useState<{ question: Question | null } | null>(null);
  const [deleting, setDeleting] = useState<Question | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [actionBusy, setActionBusy] = useState('');

  useEffect(() => {
    let active = true;
    api
      .knowledgePoints()
      .then((list) => {
        if (active) setKps(list);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.admin
      .questions(filters)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : '题目列表加载失败');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filters, reloadKey]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const patchFilters = (patch: Partial<FiltersState>) => {
    setFilters((prev) => ({ ...prev, ...patch, page: patch.page ?? 1 }));
  };

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    patchFilters({ q: searchInput.trim() || undefined });
  };

  const toggleStatus = async (question: Question) => {
    const next = question.status === 'published' ? 'draft' : 'published';
    setActionBusy(question.id);
    setError('');
    try {
      await api.admin.setQuestionStatus(question.id, next);
      setNotice(
        next === 'published'
          ? `已发布「${question.id}」，用户现在可以在题库中看到该题。`
          : `已下架「${question.id}」，用户端不再展示（已有作答记录保留）。`,
      );
      reload();
      onChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '状态更新失败');
    } finally {
      setActionBusy('');
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    setError('');
    try {
      await api.admin.deleteQuestion(deleting.id);
      setNotice(`已删除题目「${deleting.id}」。`);
      setDeleting(null);
      if (data && data.items.length === 1 && filters.page > 1) {
        patchFilters({ page: filters.page - 1 });
      } else {
        reload();
      }
      onChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '删除失败');
      setDeleting(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  const kpName = (id: string) => kps.find((k) => k.id === id)?.name ?? id;

  return (
    <div className="space-y-4">
      {notice ? <SuccessNotice message={notice} /> : null}
      {error ? <ErrorNotice message={error} /> : null}

      <div className="card-surface overflow-hidden rounded-2xl">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <form onSubmit={onSearch} className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="搜索题目 ID、题干、答案、标签…"
                className={`${inputClass} pl-9`}
                aria-label="搜索题目"
              />
            </form>
            <button
              type="button"
              onClick={() => setEditor({ question: null })}
              className="accent-gradient inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-[var(--shadow-sm)] transition-transform hover:-translate-y-0.5"
            >
              <Plus className="h-4 w-4" />
              新建题目
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filters.status ?? ''}
              onChange={(e) => patchFilters({ status: (e.target.value || undefined) as Question['status'] | undefined })}
              className={`${compactSelectClass} min-w-[108px]`}
              aria-label="按状态筛选"
            >
              <option value="">全部状态</option>
              <option value="published">已发布</option>
              <option value="draft">草稿</option>
            </select>
            <select
              value={filters.kpId ?? ''}
              onChange={(e) => patchFilters({ kpId: e.target.value || undefined })}
              className={`${compactSelectClass} min-w-[132px]`}
              aria-label="按知识点筛选"
            >
              <option value="">全部知识点</option>
              {kps.map((kp) => (
                <option key={kp.id} value={kp.id}>
                  {kp.name}
                </option>
              ))}
            </select>
            <select
              value={filters.type ?? ''}
              onChange={(e) => patchFilters({ type: (e.target.value || undefined) as QuestionType | undefined })}
              className={`${compactSelectClass} min-w-[108px]`}
              aria-label="按题型筛选"
            >
              <option value="">全部题型</option>
              {TYPE_OPTIONS.map((type) => (
                <option key={type} value={type}>
                  {QUESTION_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
            <select
              value={filters.difficulty ?? ''}
              onChange={(e) =>
                patchFilters({ difficulty: (e.target.value || undefined) as Difficulty | undefined })
              }
              className={`${compactSelectClass} min-w-[108px]`}
              aria-label="按难度筛选"
            >
              <option value="">全部难度</option>
              {DIFFICULTY_OPTIONS.map((difficulty) => (
                <option key={difficulty} value={difficulty}>
                  {DIFFICULTY_LABELS[difficulty]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading && !data ? (
          <LoadingBlock label="正在加载题目…" />
        ) : data && data.items.length === 0 ? (
          <div className="px-4 py-6">
            <EmptyBlock
              title="没有符合条件的题目"
              detail="调整筛选条件，或点击「新建题目」添加一道新题。"
            />
          </div>
        ) : data ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-surface-soft/60 text-xs text-muted">
                    <th className="px-5 py-2.5 font-medium">题目</th>
                    <th className="px-3 py-2.5 font-medium">知识点</th>
                    <th className="px-3 py-2.5 font-medium">题型 / 难度</th>
                    <th className="px-3 py-2.5 font-medium">状态</th>
                    <th className="px-3 py-2.5 font-medium">更新时间</th>
                    <th className="px-5 py-2.5 text-right font-medium">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((question) => (
                    <tr
                      key={question.id}
                      className="border-b border-line/60 transition-colors last:border-0 hover:bg-surface-soft/40"
                    >
                      <td className="max-w-[320px] px-5 py-3">
                        <p className="font-mono text-[11px] font-semibold text-accent">{question.id}</p>
                        <p className="mt-0.5 truncate text-[13px] text-ink" title={question.stemMd}>
                          {question.stemMd.replace(/\s+/g, ' ')}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-muted">
                        {kpName(question.kpId)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-muted">
                        <span>{QUESTION_TYPE_LABELS[question.type]}</span>
                        <span className="mx-1 text-line">·</span>
                        <span>{DIFFICULTY_LABELS[question.difficulty]}</span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <StatusBadge status={question.status} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-muted">
                        {formatTime(question.updatedAt)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditor({ question })}
                            className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-medium text-ink transition-colors hover:border-accent/50 hover:text-accent"
                          >
                            <Pencil className="h-3 w-3" />
                            编辑
                          </button>
                          <button
                            type="button"
                            disabled={actionBusy === question.id}
                            onClick={() => void toggleStatus(question)}
                            className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-medium text-ink transition-colors hover:border-accent/50 hover:text-accent disabled:opacity-50"
                          >
                            {actionBusy === question.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : question.status === 'published' ? (
                              <EyeOff className="h-3 w-3" />
                            ) : (
                              <Eye className="h-3 w-3" />
                            )}
                            {question.status === 'published' ? '下架' : '发布'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(question)}
                            aria-label={`删除题目 ${question.id}`}
                            title="删除题目"
                            className="rounded-lg p-1.5 text-muted transition-colors hover:bg-vermilion/10 hover:text-vermilion"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={data.page}
              pageSize={data.pageSize}
              total={data.total}
              onChange={(page) => patchFilters({ page })}
            />
          </>
        ) : null}
      </div>

      {editor ? (
        <QuestionEditor
          question={editor.question}
          kps={kps}
          onClose={() => setEditor(null)}
          onSaved={(saved, created) => {
            setEditor(null);
            setNotice(created ? `已新建题目「${saved.id}」（${saved.status === 'published' ? '已发布' : '草稿'}）。` : `已保存题目「${saved.id}」的修改。`);
            reload();
            onChanged();
          }}
        />
      ) : null}

      {deleting ? (
        <ConfirmDialog
          title="删除题目"
          message={
            <>
              确定删除题目 <strong className="font-mono text-ink">{deleting.id}</strong> 吗？删除后无法恢复；
              若该题已有用户作答记录将无法删除，可改为下架（转为草稿）。
            </>
          }
          confirmText="确认删除"
          danger
          busy={deleteBusy}
          onConfirm={() => void confirmDelete()}
          onCancel={() => setDeleting(null)}
        />
      ) : null}
    </div>
  );
}

interface QuestionFormState {
  id: string;
  kpId: string;
  type: QuestionType;
  difficulty: Difficulty;
  status: Question['status'];
  stemMd: string;
  options: string[];
  answer: string;
  solutionMd: string;
  source: string;
  tags: string;
}

function QuestionEditor({
  question,
  kps,
  onClose,
  onSaved,
}: {
  question: Question | null;
  kps: KnowledgePoint[];
  onClose: () => void;
  onSaved: (saved: Question, created: boolean) => void;
}) {
  const isCreate = !question;
  const [form, setForm] = useState<QuestionFormState>(() => ({
    id: question?.id ?? '',
    kpId: question?.kpId ?? kps[0]?.id ?? '',
    type: question?.type ?? 'choice',
    difficulty: question?.difficulty ?? 'basic',
    status: question?.status ?? 'draft',
    stemMd: question?.stemMd ?? '',
    options: question?.optionsJson?.length ? [...question.optionsJson] : ['', '', '', ''],
    answer: question?.answer ?? '',
    solutionMd: question?.solutionMd ?? '',
    source: question?.source ?? '',
    tags: question?.tags.join('，') ?? '',
  }));
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const patch = (next: Partial<QuestionFormState>) => setForm((prev) => ({ ...prev, ...next }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.kpId) {
      setError('请选择知识点');
      return;
    }
    if (!form.stemMd.trim()) {
      setError('请填写题干');
      return;
    }
    if (form.type === 'choice' && form.options.some((option) => !option.trim())) {
      setError('选择题的每个选项都需要填写（可删除多余选项）');
      return;
    }
    if (!form.answer.trim()) {
      setError('请填写答案');
      return;
    }
    if (!form.solutionMd.trim()) {
      setError('请填写解析');
      return;
    }
    const payload: QuestionInput = {
      ...(isCreate && form.id.trim() ? { id: form.id.trim().toLowerCase() } : {}),
      kpId: form.kpId,
      type: form.type,
      difficulty: form.difficulty,
      stemMd: form.stemMd.trim(),
      optionsJson: form.type === 'choice' ? form.options.map((option) => option.trim()) : null,
      answer: form.answer.trim(),
      solutionMd: form.solutionMd.trim(),
      source: form.source.trim(),
      tags: parseTags(form.tags),
      status: form.status,
    };
    setSubmitting(true);
    try {
      const saved = isCreate
        ? await api.admin.createQuestion(payload)
        : await api.admin.updateQuestion(question.id, payload);
      onSaved(saved, isCreate);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '保存失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  const kpName = kps.find((k) => k.id === form.kpId)?.name ?? '未选择知识点';

  return (
    <Modal
      title={isCreate ? '新建题目' : `编辑题目 · ${question?.id}`}
      subtitle="题干与解析支持 $...$、$$...$$ 与换行；可用工具栏「公式面板」可视化输入或拍照识别公式，「上传图片」插入配图；新建内容默认为草稿。"
      onClose={onClose}
      widthClass="max-w-5xl"
    >
      <form onSubmit={submit} className="grid gap-5 lg:grid-cols-[1.12fr_0.88fr]">
        <div className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            {isCreate ? (
              <Field label="题目 ID" hint="可选，留空自动生成">
                <input
                  type="text"
                  value={form.id}
                  onChange={(e) => patch({ id: e.target.value.toLowerCase() })}
                  pattern="[a-z0-9][a-z0-9-]{1,47}"
                  title="仅小写字母、数字和连字符，长度 2-48"
                  placeholder="如 func-06（留空自动生成）"
                  className={inputClass}
                />
              </Field>
            ) : (
              <Field label="题目 ID" hint="创建后不可修改">
                <input type="text" value={form.id} disabled className={`${inputClass} opacity-70`} />
              </Field>
            )}
            <Field label="所属知识点">
              <select
                value={form.kpId}
                onChange={(e) => patch({ kpId: e.target.value })}
                className={selectClass}
                required
              >
                {kps.length === 0 ? <option value="">加载中…</option> : null}
                {kps.map((kp) => (
                  <option key={kp.id} value={kp.id}>
                    {kp.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="题型">
              <select
                value={form.type}
                onChange={(e) => patch({ type: e.target.value as QuestionType })}
                className={selectClass}
              >
                {TYPE_OPTIONS.map((type) => (
                  <option key={type} value={type}>
                    {QUESTION_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="难度">
              <select
                value={form.difficulty}
                onChange={(e) => patch({ difficulty: e.target.value as Difficulty })}
                className={selectClass}
              >
                {DIFFICULTY_OPTIONS.map((difficulty) => (
                  <option key={difficulty} value={difficulty}>
                    {DIFFICULTY_LABELS[difficulty]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="发布状态">
              <select
                value={form.status}
                onChange={(e) => patch({ status: e.target.value as Question['status'] })}
                className={selectClass}
              >
                <option value="draft">草稿（仅管理员可见）</option>
                <option value="published">已发布（用户可见）</option>
              </select>
            </Field>
          </div>

          <Field
            as="div"
            label="题干"
            hint="支持 $...$ 行内公式、$$...$$ 独立公式与换行"
          >
            <LatexTextarea
              value={form.stemMd}
              onChange={(stemMd) => patch({ stemMd })}
              rows={4}
              placeholder="输入题干，公式用 $...$ 包裹，例如：若 $f(x)=\log_2 x$，则 $f(4)=$ ________。"
              required
            />
          </Field>

          {form.type === 'choice' ? (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted">
                  选项（至少 2 个，自动按 A/B/C… 编号）
                </span>
                {form.options.length < 8 ? (
                  <button
                    type="button"
                    onClick={() => patch({ options: [...form.options, ''] })}
                    className="rounded-lg border border-line px-2 py-1 text-[11px] font-medium text-accent transition-colors hover:border-accent/50"
                  >
                    + 添加选项
                  </button>
                ) : null}
              </div>
              <div className="space-y-2">
                {form.options.map((option, index) => {
                  const letter = String.fromCharCode(65 + index);
                  return (
                    <div key={index} className="flex items-center gap-2">
                      <span className="flex h-8 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-soft text-xs font-semibold text-muted">
                        {letter}
                      </span>
                      <input
                        type="text"
                        value={option}
                        onChange={(e) => {
                          const next = [...form.options];
                          next[index] = e.target.value;
                          patch({ options: next });
                        }}
                        placeholder={`选项 ${letter}，支持 $...$ 公式`}
                        className={inputClass}
                        required
                      />
                      {form.options.length > 2 ? (
                        <button
                          type="button"
                          aria-label={`删除选项 ${letter}`}
                          onClick={() =>
                            patch({ options: form.options.filter((_, i) => i !== index) })
                          }
                          className="rounded-lg p-1.5 text-muted transition-colors hover:bg-vermilion/10 hover:text-vermilion"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="答案" hint={form.type === 'choice' ? '填选项字母，如 A' : '可含公式'}>
              <input
                type="text"
                value={form.answer}
                onChange={(e) => patch({ answer: e.target.value })}
                placeholder={form.type === 'choice' ? '如 A' : form.type === 'blank' ? '如 7 或 $a>2>b$' : '参考答案'}
                className={inputClass}
                required
              />
            </Field>
            <Field label="来源" hint="留空默认「原创」">
              <input
                type="text"
                value={form.source}
                onChange={(e) => patch({ source: e.target.value })}
                placeholder="原创"
                maxLength={80}
                className={inputClass}
              />
            </Field>
          </div>

          <Field
            as="div"
            label="解析"
            hint="写出关键推导过程，支持 $...$ / $$...$$ 公式"
          >
            <LatexTextarea
              value={form.solutionMd}
              onChange={(solutionMd) => patch({ solutionMd })}
              rows={6}
              placeholder="输入规范解析，例如：由 $3^2=9>8=2^3$ 得 $\log_2 3>\frac{3}{2}$……"
              required
            />
          </Field>

          <Field label="标签" hint="用逗号分隔，最多 20 个">
            <input
              type="text"
              value={form.tags}
              onChange={(e) => patch({ tags: e.target.value })}
              placeholder="如：定义域，根式，函数"
              className={inputClass}
            />
          </Field>

          {error ? <ErrorNotice message={error} /> : null}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-line bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-soft disabled:opacity-50"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="accent-gradient inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-sm font-semibold text-white shadow-[var(--shadow-sm)] transition-transform hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {isCreate ? '保存题目' : '保存修改'}
            </button>
          </div>
        </div>

        <aside className="min-w-0">
          <div className="rounded-2xl border border-line bg-surface-soft/40 p-4">
            <div className="mb-3 flex items-center gap-1.5 text-xs font-medium text-muted">
              <Eye className="h-3.5 w-3.5 text-accent" />
              实时预览
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-md bg-surface px-2 py-0.5 text-[11px] font-medium text-muted">
                {kpName}
              </span>
              <span className="rounded-md bg-accent/10 px-2 py-0.5 text-[11px] font-medium text-accent">
                {QUESTION_TYPE_LABELS[form.type]}
              </span>
              <span className="rounded-md bg-surface px-2 py-0.5 text-[11px] font-medium text-muted">
                {DIFFICULTY_LABELS[form.difficulty]}
              </span>
              <StatusBadge status={form.status} />
            </div>

            <div className="mt-3 whitespace-pre-wrap text-sm leading-7 text-ink">
              {form.stemMd.trim() ? (
                <RichText text={form.stemMd} />
              ) : (
                <span className="text-muted">题干预览区…</span>
              )}
            </div>

            {form.type === 'choice' && form.options.some((option) => option.trim()) ? (
              <div className="mt-3 grid gap-1.5">
                {form.options.map((option, index) =>
                  option.trim() ? (
                    <div
                      key={index}
                      className="flex items-center gap-2 rounded-lg border border-line/70 bg-surface px-2.5 py-1.5 text-xs text-ink"
                    >
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-surface-soft text-[10px] font-semibold text-muted">
                        {String.fromCharCode(65 + index)}
                      </span>
                      <RichText text={option} />
                    </div>
                  ) : null,
                )}
              </div>
            ) : null}

            {form.answer.trim() || form.solutionMd.trim() ? (
              <div className="mt-4 rounded-xl border border-accent/20 bg-accent/[0.04] px-3.5 py-3 text-xs leading-6 text-ink">
                {form.answer.trim() ? (
                  <div className="font-semibold text-accent">
                    答案：<RichText text={form.answer} />
                  </div>
                ) : null}
                {form.solutionMd.trim() ? (
                  <div className="mt-1.5 whitespace-pre-wrap">
                    <RichText text={form.solutionMd} />
                  </div>
                ) : null}
              </div>
            ) : null}

            <p className="mt-3 text-[11px] leading-5 text-muted">
              行内公式用 $...$ 包裹，独立成行公式用 $$...$$；LaTeX 命令使用单个反斜杠（如 \frac）。点击「公式面板」可用 MathLive 符号键盘或拍照识别，题干预览会实时渲染；图片上传后插入为 ![说明](/api/media/...)，仅登录用户可见。
            </p>
          </div>
        </aside>
      </form>
    </Modal>
  );
}
