import { useEffect, useRef, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react';
import { CONTENT_STATUS_LABELS, type ContentStatus } from '@math-quest/shared';

export type AdminTab = 'overview' | 'questions' | 'import' | 'methods' | 'users' | 'password';

export const inputClass =
  'w-full rounded-xl border border-line bg-surface-soft/60 px-3 py-2 text-sm text-ink placeholder:text-muted/60 transition-colors focus:border-accent focus:outline-none';

export const textareaClass = `${inputClass} min-h-24 resize-y leading-6 font-mono text-[13px]`;

export const selectClass = `${inputClass} appearance-none pr-8`;

/** 筛选栏用的紧凑下拉框（不占满整行） */
export const compactSelectClass =
  'rounded-xl border border-line bg-surface-soft/60 px-3 py-2 pr-8 text-sm text-ink transition-colors focus:border-accent focus:outline-none';

export function Field({
  label,
  hint,
  children,
  className = '',
  as: Wrapper = 'label',
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
  /** 内含多个可交互控件（如工具栏按钮）时改用 div，避免 label 劫持点击焦点 */
  as?: 'label' | 'div';
}) {
  return (
    <Wrapper className={`block ${className}`}>
      <span className="mb-1.5 flex items-center justify-between gap-2 text-xs font-medium text-muted">
        <span>{label}</span>
        {hint ? <span className="font-normal text-muted/80">{hint}</span> : null}
      </span>
      {children}
    </Wrapper>
  );
}

// 弹窗打开顺序栈：嵌套弹窗（如编辑题目时打开公式面板）只有最上层响应 ESC 并恢复页面滚动
const modalStack: symbol[] = [];
let savedBodyOverflow: string | null = null;

export function Modal({
  title,
  subtitle,
  onClose,
  children,
  widthClass = 'max-w-2xl',
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  widthClass?: string;
}) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const id = Symbol('modal');
    if (modalStack.length === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    modalStack.push(id);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (modalStack[modalStack.length - 1] !== id) return;
      e.preventDefault();
      onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      const index = modalStack.indexOf(id);
      if (index !== -1) modalStack.splice(index, 1);
      if (modalStack.length === 0 && savedBodyOverflow !== null) {
        document.body.style.overflow = savedBodyOverflow;
        savedBodyOverflow = null;
      }
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm sm:items-center sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`card-surface relative my-auto w-full ${widthClass} rounded-2xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="font-serif text-lg font-semibold text-ink">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-xs leading-5 text-muted">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="rounded-lg p-1.5 text-muted transition-colors hover:bg-surface-soft hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5 py-5 sm:px-6">{children}</div>
      </div>
    </div>
  );
}

export function ErrorNotice({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-vermilion/30 bg-vermilion/10 px-3 py-2.5 text-xs leading-5 text-vermilion"
    >
      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export function SuccessNotice({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-xs leading-5 text-emerald-700 dark:text-emerald-300">
      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export function StatusBadge({ status }: { status: ContentStatus }) {
  const published = status === 'published';
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
        published
          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
          : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${published ? 'bg-emerald-500' : 'bg-amber-500'}`}
        aria-hidden="true"
      />
      {CONTENT_STATUS_LABELS[status]}
    </span>
  );
}

export function LoadingBlock({ label = '正在加载…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted">
      <Loader2 className="h-4 w-4 animate-spin text-accent" />
      {label}
    </div>
  );
}

export function EmptyBlock({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="card-surface rounded-2xl py-14 text-center">
      <p className="font-serif text-base font-semibold text-ink">{title}</p>
      {detail ? <p className="mt-1.5 text-sm text-muted">{detail}</p> : null}
    </div>
  );
}

export function Pagination({
  page,
  pageSize,
  total,
  onChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-xs text-muted sm:px-5">
      <span>
        共 <span className="font-semibold text-ink">{total}</span> 条 · 第 {page}/{pages} 页
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 font-medium text-ink transition-colors hover:border-accent/40 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          上一页
        </button>
        <button
          type="button"
          disabled={page >= pages}
          onClick={() => onChange(page + 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 font-medium text-ink transition-colors hover:border-accent/40 disabled:cursor-not-allowed disabled:opacity-40"
        >
          下一页
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  title,
  message,
  confirmText = '确认',
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: ReactNode;
  confirmText?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal title={title} onClose={onCancel} widthClass="max-w-md">
      <div className="text-sm leading-6 text-muted">{message}</div>
      <div className="mt-5 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="rounded-xl border border-line bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-soft disabled:opacity-50"
        >
          取消
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white transition-opacity disabled:opacity-50 ${
            danger ? 'bg-vermilion hover:opacity-90' : 'accent-gradient'
          }`}
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          {confirmText}
        </button>
      </div>
    </Modal>
  );
}
