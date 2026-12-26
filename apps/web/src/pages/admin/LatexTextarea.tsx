import { useRef, type TextareaHTMLAttributes } from 'react';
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

interface LatexTextareaProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange' | 'className'> {
  value: string;
  onChange: (value: string) => void;
}

/** 带 LaTeX 快捷符号栏的文本域：点击符号在当前光标位置插入 */
export function LatexTextarea({ value, onChange, ...rest }: LatexTextareaProps) {
  const ref = useRef<HTMLTextAreaElement>(null);

  const apply = (snippet: Snippet) => {
    const el = ref.current;
    if (!el) return;
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? start;
    const next = value.slice(0, start) + snippet.insert + value.slice(end);
    onChange(next);
    const cursor =
      snippet.cursorOffset !== undefined
        ? start + snippet.cursorOffset
        : start + snippet.insert.length - (snippet.cursorBack ?? 0);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(cursor, cursor);
    });
  };

  return (
    <div>
      <div
        className="mb-1.5 flex flex-wrap gap-1"
        role="toolbar"
        aria-label="LaTeX 快捷输入"
      >
        {SNIPPETS.map((snippet) => (
          <button
            key={snippet.label}
            type="button"
            title={snippet.title}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => apply(snippet)}
            className="rounded-md border border-line bg-surface px-1.5 py-0.5 font-mono text-[10px] leading-4 text-muted transition-colors hover:border-accent/50 hover:text-accent"
          >
            {snippet.label}
          </button>
        ))}
      </div>
      <textarea
        {...rest}
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={textareaClass}
      />
    </div>
  );
}
