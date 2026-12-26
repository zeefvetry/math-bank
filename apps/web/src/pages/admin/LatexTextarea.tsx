import {
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type DragEvent,
  type TextareaHTMLAttributes,
} from 'react';
import { Camera, ImagePlus, Loader2, Sigma } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { formatFormulaForInsertion } from '../../lib/formula';
import { FormulaPanel } from './FormulaPanel';
import { textareaClass } from './shared';

interface Snippet {
  label: string;
  title: string;
  insert: string;
  /** 插入后光标从末尾回退的字符数（默认停在末尾） */
  cursorBack?: number;
  /** 插入后光标相对插入起点前移的字符数（优先级高于 cursorBack） */
  cursorOffset?: number;
}

const SNIPPETS: Snippet[] = [
  { label: 'a/b', title: '分式 \\frac{}{}', insert: '\\frac{}{}', cursorOffset: 6 },
  { label: '√', title: '根号 \\sqrt{}', insert: '\\sqrt{}', cursorOffset: 6 },
  { label: 'ⁿ√', title: 'n 次根 \\sqrt[n]{}', insert: '\\sqrt[n]{}', cursorOffset: 6 },
  { label: 'x²', title: '上标 ^{}', insert: '^{}', cursorBack: 1 },
  { label: 'xₙ', title: '下标 _{}', insert: '_{}', cursorBack: 1 },
  { label: '$$', title: '独立成行的块级公式 $$...$$', insert: '$$\n\n$$', cursorOffset: 3 },
  { label: '≤', title: '\\le', insert: '\\le ' },
  { label: '≥', title: '\\ge', insert: '\\ge ' },
  { label: '≠', title: '\\ne', insert: '\\ne ' },
  { label: '±', title: '\\pm', insert: '\\pm ' },
  { label: '×', title: '\\times', insert: '\\times ' },
  { label: '÷', title: '\\div', insert: '\\div ' },
  { label: '·', title: '\\cdot', insert: '\\cdot ' },
  { label: 'π', title: '\\pi', insert: '\\pi ' },
  { label: 'α', title: '\\alpha', insert: '\\alpha ' },
  { label: 'β', title: '\\beta', insert: '\\beta ' },
  { label: 'θ', title: '\\theta', insert: '\\theta ' },
  { label: 'Δ', title: '\\Delta', insert: '\\Delta ' },
  { label: '∈', title: '\\in', insert: '\\in ' },
  { label: '⊆', title: '\\subseteq', insert: '\\subseteq ' },
  { label: 'sin', title: '\\sin', insert: '\\sin ' },
  { label: 'cos', title: '\\cos', insert: '\\cos ' },
  { label: 'tan', title: '\\tan', insert: '\\tan ' },
  { label: 'ln', title: '\\ln', insert: '\\ln ' },
  { label: 'log', title: '\\log_{2}', insert: '\\log_{2} ' },
  { label: 'lim', title: '\\lim', insert: '\\lim_{x \\to 0} ' },
  { label: 'vec', title: '向量 \\vec{}', insert: '\\vec{}', cursorBack: 1 },
  { label: '∞', title: '\\infty', insert: '\\infty ' },
];

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_UPLOAD_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

interface SelectionRange {
  start: number;
  end: number;
}

interface LatexTextareaProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange' | 'className'> {
  value: string;
  onChange: (value: string) => void;
}

/**
 * 带 LaTeX 快捷符号栏的文本域：
 * - 点击符号在当前光标位置插入
 * - 「公式面板」打开 MathLive 可视化编辑器（含虚拟公式键盘）与拍照/图片识别转 LaTeX
 * - 「上传图片」/ 粘贴 / 拖拽图片上传到 R2 并插入 Markdown 图片语法
 */
export function LatexTextarea({ value, onChange, onPaste, onDrop, ...rest }: LatexTextareaProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const valueRef = useRef(value);
  const selectionRef = useRef<SelectionRange>({ start: value.length, end: value.length });
  const panelSelectionRef = useRef<SelectionRange>({ start: 0, end: 0 });
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<'editor' | 'photo'>('editor');
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState<{ kind: 'error' | 'success'; message: string } | null>(null);

  valueRef.current = value;

  const clampIndex = (index: number) => Math.max(0, Math.min(index, valueRef.current.length));

  const rememberSelection = () => {
    const el = ref.current;
    if (!el) return;
    selectionRef.current = { start: el.selectionStart, end: el.selectionEnd };
  };

  const commitInsert = (text: string, start: number, end: number, cursor: number) => {
    const current = valueRef.current;
    const from = clampIndex(start);
    const to = clampIndex(end);
    const next = current.slice(0, from) + text + current.slice(to);
    const nextCursor = Math.max(0, Math.min(cursor, next.length));
    valueRef.current = next;
    onChange(next);
    selectionRef.current = { start: nextCursor, end: nextCursor };
    requestAnimationFrame(() => {
      const el = ref.current;
      el?.focus();
      el?.setSelectionRange(nextCursor, nextCursor);
    });
  };

  const applySnippet = (snippet: Snippet) => {
    const el = ref.current;
    const base = el
      ? { start: el.selectionStart, end: el.selectionEnd }
      : selectionRef.current;
    const start = clampIndex(base.start);
    const end = clampIndex(base.end);
    const cursor =
      snippet.cursorOffset !== undefined
        ? start + snippet.cursorOffset
        : start + snippet.insert.length - (snippet.cursorBack ?? 0);
    commitInsert(snippet.insert, start, end, cursor);
  };

  const insertTextAt = (text: string, selection?: SelectionRange) => {
    const el = ref.current;
    const base =
      selection ??
      (el ? { start: el.selectionStart, end: el.selectionEnd } : selectionRef.current);
    const start = clampIndex(base.start);
    const end = clampIndex(base.end);
    commitInsert(text, start, end, start + text.length);
  };

  const uploadImage = async (file: File) => {
    if (!ALLOWED_UPLOAD_TYPES.has(file.type)) {
      setStatus({ kind: 'error', message: '仅支持 PNG、JPG、WebP、GIF 格式的图片' });
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setStatus({ kind: 'error', message: '图片不能超过 5MB，请压缩后重试' });
      return;
    }
    setUploading(true);
    setStatus(null);
    try {
      const uploaded = await api.admin.uploadImage(file);
      insertTextAt(`![图片说明](${uploaded.url})`);
      setStatus({ kind: 'success', message: '图片已上传并插入，可在右侧预览中确认效果' });
    } catch (err) {
      setStatus({
        kind: 'error',
        message: err instanceof ApiError ? err.message : '图片上传失败，请稍后重试',
      });
    } finally {
      setUploading(false);
    }
  };

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void uploadImage(file);
  };

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const image = Array.from(e.clipboardData?.files ?? []).find((file) =>
      file.type.startsWith('image/'),
    );
    if (image) {
      e.preventDefault();
      void uploadImage(image);
      return;
    }
    onPaste?.(e);
  };

  const handleDrop = (e: DragEvent<HTMLTextAreaElement>) => {
    const image = Array.from(e.dataTransfer?.files ?? []).find((file) =>
      file.type.startsWith('image/'),
    );
    if (image) {
      e.preventDefault();
      void uploadImage(image);
      return;
    }
    onDrop?.(e);
  };

  const openPanel = (tab: 'editor' | 'photo') => {
    const el = ref.current;
    if (el && document.activeElement === el) {
      panelSelectionRef.current = { start: el.selectionStart, end: el.selectionEnd };
    } else {
      panelSelectionRef.current = { ...selectionRef.current };
    }
    setPanelTab(tab);
    setPanelOpen(true);
  };

  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-start gap-x-2 gap-y-1.5">
        <div className="flex flex-wrap gap-1" role="toolbar" aria-label="LaTeX 快捷输入">
          {SNIPPETS.map((snippet) => (
            <button
              key={snippet.label}
              type="button"
              title={snippet.title}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applySnippet(snippet)}
              className="rounded-md border border-line bg-surface px-1.5 py-0.5 font-mono text-[10px] leading-4 text-muted transition-colors hover:border-accent/50 hover:text-accent"
            >
              {snippet.label}
            </button>
          ))}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => openPanel('editor')}
            title="打开公式面板：可视化编辑公式（MathLive 符号键盘）"
            className="inline-flex items-center gap-1 rounded-md border border-accent/30 bg-accent/5 px-1.5 py-0.5 text-[10px] font-medium leading-4 text-accent transition-colors hover:bg-accent/10"
          >
            <Sigma className="h-3 w-3" />
            公式面板
          </button>
          <button
            type="button"
            onClick={() => openPanel('photo')}
            title="拍照或上传图片，自动识别为 LaTeX 公式"
            className="inline-flex items-center gap-1 rounded-md border border-accent/30 bg-accent/5 px-1.5 py-0.5 text-[10px] font-medium leading-4 text-accent transition-colors hover:bg-accent/10"
          >
            <Camera className="h-3 w-3" />
            图片识别
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            title="上传题目配图（PNG / JPG / WebP / GIF，最大 5MB）"
            className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-1.5 py-0.5 text-[10px] font-medium leading-4 text-muted transition-colors hover:border-accent/50 hover:text-accent disabled:opacity-50"
          >
            {uploading ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <ImagePlus className="h-3 w-3" />
            )}
            {uploading ? '上传中…' : '上传图片'}
          </button>
        </div>
      </div>
      <textarea
        {...rest}
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onSelect={rememberSelection}
        onKeyUp={rememberSelection}
        onClick={rememberSelection}
        onPaste={handlePaste}
        onDrop={handleDrop}
        onDragOver={(e) => {
          if (e.dataTransfer?.types?.includes('Files')) e.preventDefault();
        }}
        className={textareaClass}
      />
      {status ? (
        <p
          role={status.kind === 'error' ? 'alert' : 'status'}
          className={`mt-1 text-[11px] leading-5 ${
            status.kind === 'error' ? 'text-vermilion' : 'text-emerald-600 dark:text-emerald-400'
          }`}
        >
          {status.message}
        </p>
      ) : null}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={onFileChange}
      />
      {panelOpen ? (
        <FormulaPanel
          initialTab={panelTab}
          onClose={() => setPanelOpen(false)}
          onInsert={(latex, block) => {
            insertTextAt(formatFormulaForInsertion(latex, block), panelSelectionRef.current);
            setPanelOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}
