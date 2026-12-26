import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Eye,
  EyeOff,
  Lightbulb,
  Loader2,
  Pencil,
  Plus,
  Sigma,
  Trash2,
  X,
} from 'lucide-react';
import type { ContentStatus, MethodCard, MethodInput } from '@math-quest/shared';
import { api, ApiError } from '../../lib/api';
import { Formula } from '../../components/Formula';
import { RichText } from '../../components/RichText';
import { FormulaField } from './FormulaField';
import { LatexTextarea } from './LatexTextarea';
import {
  ConfirmDialog,
  EmptyBlock,
  ErrorNotice,
  Field,
  LoadingBlock,
  Modal,
  StatusBadge,
  SuccessNotice,
  inputClass,
  selectClass,
} from './shared';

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

function splitIds(raw: string): string[] {
  return [
    ...new Set(
      raw
        .split(/[,，\s]+/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
}

export function AdminMethods({ onChanged }: { onChanged: () => void }) {
  const [methods, setMethods] = useState<MethodCard[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [editor, setEditor] = useState<{ method: MethodCard | null } | null>(null);
  const [deleting, setDeleting] = useState<MethodCard | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [actionBusy, setActionBusy] = useState('');

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.admin
      .methods()
      .then((items) => {
        if (active) setMethods(items);
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : '方法卡片加载失败');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const toggleStatus = async (method: MethodCard) => {
    const next: ContentStatus = method.status === 'published' ? 'draft' : 'published';
    setActionBusy(method.id);
    setError('');
    try {
      await api.admin.setMethodStatus(method.id, next);
      setNotice(
        next === 'published'
          ? `已发布方法卡片「${method.title}」。`
          : `已下架方法卡片「${method.title}」，用户端不再展示。`,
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
      await api.admin.deleteMethod(deleting.id);
      setNotice(`已删除方法卡片「${deleting.title}」。`);
      setDeleting(null);
      reload();
      onChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '删除失败');
      setDeleting(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {notice ? <SuccessNotice message={notice} /> : null}
      {error ? <ErrorNotice message={error} /> : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs leading-5 text-muted">
          方法卡片按「排序号」升序展示；草稿仅管理员可见，发布后出现在
          <code className="mx-1 rounded bg-surface-soft px-1 py-0.5 text-[11px] text-accent">#/methods</code>
          页面。
        </p>
        <button
          type="button"
          onClick={() => setEditor({ method: null })}
          className="accent-gradient inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-[var(--shadow-sm)] transition-transform hover:-translate-y-0.5"
        >
          <Plus className="h-4 w-4" />
          新建方法卡片
        </button>
      </div>

      {loading && !methods ? (
        <LoadingBlock label="正在加载方法卡片…" />
      ) : methods && methods.length === 0 ? (
        <EmptyBlock title="还没有方法卡片" detail="点击右上角「新建方法卡片」开始整理解题方法。" />
      ) : methods ? (
        <div className="space-y-3">
          {methods.map((method) => (
            <article key={method.id} className="card-surface rounded-2xl p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex min-w-0 items-start gap-3.5">
                  <span className="accent-gradient flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-serif text-xs font-semibold text-white shadow-[var(--shadow-sm)]">
                    {String(method.sortOrder).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-serif text-lg font-semibold text-ink">{method.title}</h3>
                      <StatusBadge status={method.status} />
                      <span className="font-mono text-[11px] text-muted">{method.id}</span>
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-muted">{method.tagline}</p>
                    <p className="mt-2 line-clamp-2 text-[13px] leading-6 text-ink/80">
                      <RichText text={method.summary} />
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Lightbulb className="h-3 w-3 text-accent" />
                        {method.steps.length} 步
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Sigma className="h-3 w-3 text-accent" />
                        {method.formulas.length} 个公式
                      </span>
                      <span>关联题目 {method.questionIds.length} 道</span>
                      <span>更新于 {formatTime(method.updatedAt)}</span>
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditor({ method })}
                    className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent/50 hover:text-accent"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    编辑
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy === method.id}
                    onClick={() => void toggleStatus(method)}
                    className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent/50 hover:text-accent disabled:opacity-50"
                  >
                    {actionBusy === method.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : method.status === 'published' ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                    {method.status === 'published' ? '下架' : '发布'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(method)}
                    aria-label={`删除方法卡片 ${method.title}`}
                    title="删除方法卡片"
                    className="rounded-lg p-2 text-muted transition-colors hover:bg-vermilion/10 hover:text-vermilion"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : null}

      {editor ? (
        <MethodEditor
          method={editor.method}
          onClose={() => setEditor(null)}
          onSaved={(saved, created) => {
            setEditor(null);
            setNotice(
              created
                ? `已新建方法卡片「${saved.title}」（${saved.status === 'published' ? '已发布' : '草稿'}）。`
                : `已保存方法卡片「${saved.title}」的修改。`,
            );
            reload();
            onChanged();
          }}
        />
      ) : null}

      {deleting ? (
        <ConfirmDialog
          title="删除方法卡片"
          message={
            <>
              确定删除方法卡片 <strong className="text-ink">「{deleting.title}」</strong>
              （{deleting.id}）吗？删除后无法恢复，关联题目不受影响。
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

interface FormulaFormRow {
  latex: string;
  caption: string;
}

interface MethodFormState {
  id: string;
  title: string;
  tagline: string;
  summary: string;
  stepsText: string;
  formulas: FormulaFormRow[];
  exampleMd: string;
  pitfallMd: string;
  questionIds: string;
  sortOrder: string;
  status: ContentStatus;
}

function MethodEditor({
  method,
  onClose,
  onSaved,
}: {
  method: MethodCard | null;
  onClose: () => void;
  onSaved: (saved: MethodCard, created: boolean) => void;
}) {
  const isCreate = !method;
  const [form, setForm] = useState<MethodFormState>(() => ({
    id: method?.id ?? '',
    title: method?.title ?? '',
    tagline: method?.tagline ?? '',
    summary: method?.summary ?? '',
    stepsText: method?.steps.join('\n') ?? '',
    formulas:
      method && method.formulas.length > 0
        ? method.formulas.map((formula) => ({
            latex: formula.latex,
            caption: formula.caption ?? '',
          }))
        : [{ latex: '', caption: '' }],
    exampleMd: method?.exampleMd ?? '',
    pitfallMd: method?.pitfallMd ?? '',
    questionIds: method?.questionIds.join('，') ?? '',
    sortOrder: String(method?.sortOrder ?? 0),
    status: method?.status ?? 'draft',
  }));
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const patch = (next: Partial<MethodFormState>) => setForm((prev) => ({ ...prev, ...next }));

  const patchFormula = (index: number, next: Partial<FormulaFormRow>) => {
    setForm((prev) => ({
      ...prev,
      formulas: prev.formulas.map((row, i) => (i === index ? { ...row, ...next } : row)),
    }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.title.trim()) {
      setError('请填写标题');
      return;
    }
    if (!form.summary.trim()) {
      setError('请填写导语');
      return;
    }
    if (form.formulas.some((row) => row.caption.trim() && !row.latex.trim())) {
      setError('公式说明对应的 LaTeX 源码不能为空');
      return;
    }
    const sortOrder = Number(form.sortOrder);
    if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) {
      setError('排序号需为 0-9999 的整数');
      return;
    }
    const payload: MethodInput = {
      ...(isCreate && form.id.trim() ? { id: form.id.trim().toLowerCase() } : {}),
      title: form.title.trim(),
      tagline: form.tagline.trim(),
      summary: form.summary.trim(),
      steps: form.stepsText
        .split('\n')
        .map((step) => step.trim())
        .filter(Boolean),
      formulas: form.formulas
        .filter((row) => row.latex.trim())
        .map((row) => ({
          latex: row.latex.trim(),
          ...(row.caption.trim() ? { caption: row.caption.trim() } : {}),
        })),
      exampleMd: form.exampleMd.trim(),
      pitfallMd: form.pitfallMd.trim(),
      questionIds: splitIds(form.questionIds),
      sortOrder,
      status: form.status,
    };
    setSubmitting(true);
    try {
      const saved = isCreate
        ? await api.admin.createMethod(payload)
        : await api.admin.updateMethod(method.id, payload);
      onSaved(saved, isCreate);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '保存失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={isCreate ? '新建方法卡片' : `编辑方法卡片 · ${method?.id}`}
      subtitle="导语/步骤/小例子/易错提醒支持 $...$、$$...$$，可用「公式面板」按键或图片识别录入；关键公式填 LaTeX 源码（不含 $），点击输入框右侧 ∑ 也可打开公式面板。"
      onClose={onClose}
      widthClass="max-w-5xl"
    >
      <form onSubmit={submit} className="grid gap-5 lg:grid-cols-[1.12fr_0.88fr]">
        <div className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <Field label="标题">
              <input
                type="text"
                value={form.title}
                onChange={(e) => patch({ title: e.target.value })}
                placeholder="如：中间量法"
                maxLength={80}
                className={inputClass}
                required
              />
            </Field>
            <Field label="排序号" hint="越小越靠前" className="sm:w-28">
              <input
                type="number"
                min={0}
                max={9999}
                value={form.sortOrder}
                onChange={(e) => patch({ sortOrder: e.target.value })}
                className={inputClass}
                required
              />
            </Field>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="一句话定位">
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => patch({ tagline: e.target.value })}
                placeholder="如：先和 0、1、1/2 比，再细分区间"
                maxLength={120}
                className={inputClass}
              />
            </Field>
            <Field label="发布状态">
              <select
                value={form.status}
                onChange={(e) => patch({ status: e.target.value as ContentStatus })}
                className={selectClass}
              >
                <option value="draft">草稿（仅管理员可见）</option>
                <option value="published">已发布（用户可见）</option>
              </select>
            </Field>
          </div>

          {isCreate ? (
            <Field label="卡片 ID" hint="可选，留空自动生成">
              <input
                type="text"
                value={form.id}
                onChange={(e) => patch({ id: e.target.value.toLowerCase() })}
                pattern="[a-z0-9][a-z0-9-]{1,47}"
                title="仅小写字母、数字和连字符，长度 2-48"
                placeholder="如 method-07（留空自动生成）"
                className={inputClass}
              />
            </Field>
          ) : null}

          <Field as="div" label="导语（摘要）" hint="支持 $...$ 行内公式与 $$...$$ 独立公式">
            <LatexTextarea
              value={form.summary}
              onChange={(summary) => patch({ summary })}
              rows={3}
              placeholder="用一两句话说明这个方法解决什么问题、核心思路是什么。"
              required
            />
          </Field>

          <Field as="div" label="核心步骤" hint="每行一条，最多 20 条">
            <LatexTextarea
              value={form.stepsText}
              onChange={(stepsText) => patch({ stepsText })}
              rows={5}
              placeholder={'第一条步骤\n第二条步骤\n第三条步骤'}
            />
          </Field>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted">
                关键公式（LaTeX 源码，不含 $）
              </span>
              {form.formulas.length < 20 ? (
                <button
                  type="button"
                  onClick={() => patch({ formulas: [...form.formulas, { latex: '', caption: '' }] })}
                  className="rounded-lg border border-line px-2 py-1 text-[11px] font-medium text-accent transition-colors hover:border-accent/50"
                >
                  + 添加公式
                </button>
              ) : null}
            </div>
            <div className="space-y-2">
              {form.formulas.map((row, index) => (
                <div
                  key={index}
                  className="grid gap-2 rounded-xl border border-line bg-surface-soft/40 p-2.5 sm:grid-cols-[1fr_1fr_auto]"
                >
                  <FormulaField
                    value={row.latex}
                    onChange={(latex) => patchFormula(index, { latex })}
                    placeholder="如 \ln x \le x-1"
                    ariaLabel={`公式 ${index + 1} 的 LaTeX`}
                  />
                  <input
                    type="text"
                    value={row.caption}
                    onChange={(e) => patchFormula(index, { caption: e.target.value })}
                    placeholder="公式说明（可选）"
                    aria-label={`公式 ${index + 1} 的说明`}
                    className={inputClass}
                  />
                  <button
                    type="button"
                    aria-label={`删除公式 ${index + 1}`}
                    onClick={() =>
                      patch({ formulas: form.formulas.filter((_, i) => i !== index) })
                    }
                    className="inline-flex items-center justify-center rounded-lg px-2 text-muted transition-colors hover:bg-vermilion/10 hover:text-vermilion"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field as="div" label="小例子" hint="可留空，支持 $...$ 与 $$...$$">
              <LatexTextarea
                value={form.exampleMd}
                onChange={(exampleMd) => patch({ exampleMd })}
                rows={3}
                placeholder="一个简短的具体例子…"
              />
            </Field>
            <Field as="div" label="易错提醒" hint="可留空，支持 $...$ 与 $$...$$">
              <LatexTextarea
                value={form.pitfallMd}
                onChange={(pitfallMd) => patch({ pitfallMd })}
                rows={3}
                placeholder="常见误区或使用条件…"
              />
            </Field>
          </div>

          <Field label="关联题目 ID" hint="用逗号分隔，如 log-01，log-02">
            <input
              type="text"
              value={form.questionIds}
              onChange={(e) => patch({ questionIds: e.target.value })}
              placeholder="log-01，log-02"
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
              {isCreate ? '保存卡片' : '保存修改'}
            </button>
          </div>
        </div>

        <aside className="min-w-0">
          <div className="rounded-2xl border border-line bg-surface-soft/40 p-4">
            <div className="mb-3 flex items-center gap-1.5 text-xs font-medium text-muted">
              <Eye className="h-3.5 w-3.5 text-accent" />
              实时预览
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={form.status} />
              <span className="text-[11px] text-muted">排序 {form.sortOrder || '0'}</span>
            </div>
            <h3 className="mt-2 font-serif text-lg font-semibold text-ink">
              {form.title.trim() || <span className="text-muted">卡片标题…</span>}
            </h3>
            {form.tagline.trim() ? (
              <p className="mt-0.5 text-xs text-muted">{form.tagline}</p>
            ) : null}
            <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-ink/90">
              {form.summary.trim() ? (
                <RichText text={form.summary} />
              ) : (
                <span className="text-muted">导语预览区…</span>
              )}
            </p>

            {form.formulas.some((row) => row.latex.trim()) ? (
              <div className="mt-3 space-y-2">
                {form.formulas
                  .filter((row) => row.latex.trim())
                  .map((row, index) => (
                    <div
                      key={index}
                      className="overflow-x-auto rounded-xl border border-line bg-surface px-3 py-2"
                    >
                      <div className="text-sm text-ink">
                        <Formula latex={row.latex} display />
                      </div>
                      {row.caption.trim() ? (
                        <p className="mt-1 text-center text-[11px] text-muted">
                          <RichText text={row.caption} />
                        </p>
                      ) : null}
                    </div>
                  ))}
              </div>
            ) : null}

            {form.stepsText.trim() ? (
              <ol className="mt-3 space-y-1.5 text-xs leading-6 text-ink/90">
                {form.stepsText
                  .split('\n')
                  .map((step) => step.trim())
                  .filter(Boolean)
                  .map((step, index) => (
                    <li key={index} className="flex gap-2">
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-accent/10 text-[10px] font-semibold text-accent">
                        {index + 1}
                      </span>
                      <span className="min-w-0">
                        <RichText text={step} />
                      </span>
                    </li>
                  ))}
              </ol>
            ) : null}

            {form.exampleMd.trim() ? (
              <div className="mt-3 rounded-xl border border-accent/20 bg-accent/[0.04] px-3 py-2 text-xs leading-6 text-ink/90">
                <span className="font-semibold text-accent">小例子：</span>
                <RichText text={form.exampleMd} />
              </div>
            ) : null}

            <p className="mt-3 text-[11px] leading-5 text-muted">
              关键公式源码不要带 $ 定界符（点输入框右侧 ∑ 可打开公式面板或拍照识别）；步骤、导语里的行内公式用 $...$ 包裹，独立成行用 $$...$$；LaTeX 命令使用单个反斜杠。
            </p>
          </div>
        </aside>
      </form>
    </Modal>
  );
}
