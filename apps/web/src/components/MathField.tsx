import { useEffect, useRef, useState } from 'react';
import { Keyboard } from 'lucide-react';
import type { MathfieldElement } from 'mathlive';
import { getVirtualKeyboard, hideVirtualKeyboard, loadMathLive } from '../lib/mathlive';

type MathFieldValue = { value: string };

function readLatex(field: MathfieldElement): string {
  return (field as unknown as MathFieldValue).value ?? '';
}

function writeLatex(field: MathfieldElement, latex: string): void {
  const target = field as unknown as MathFieldValue;
  if (target.value !== latex) target.value = latex;
}

interface MathFieldProps {
  value: string;
  onChange: (latex: string) => void;
}

/** MathLive 可视化公式编辑框（懒加载；手动开关虚拟公式键盘） */
export function MathField({ value, onChange }: MathFieldProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<MathfieldElement | null>(null);
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  valueRef.current = value;
  onChangeRef.current = onChange;

  useEffect(() => {
    let disposed = false;
    let field: MathfieldElement | null = null;

    loadMathLive()
      .then(() => {
        if (disposed || !hostRef.current) return;
        const el = document.createElement('math-field') as unknown as MathfieldElement;
        el.setAttribute('math-virtual-keyboard-policy', 'manual');
        el.setAttribute('placeholder', '\\text{在此输入公式，如 }\\frac{1}{2}');
        el.style.width = '100%';
        el.style.minHeight = '5.5rem';
        el.style.padding = '0.65rem 0.9rem';
        el.style.fontSize = '1.3rem';
        el.style.lineHeight = '1.6';
        el.style.borderRadius = '0.75rem';
        el.style.border = '1px solid var(--line)';
        el.style.backgroundColor = 'var(--surface-soft)';
        el.style.color = 'var(--ink)';
        writeLatex(el, valueRef.current);
        el.addEventListener('input', () => {
          onChangeRef.current(readLatex(el));
        });
        hostRef.current.appendChild(el);
        field = el;
        fieldRef.current = el;
        setStatus('ready');
      })
      .catch(() => {
        if (!disposed) setStatus('error');
      });

    return () => {
      disposed = true;
      fieldRef.current = null;
      if (field) field.remove();
      hideVirtualKeyboard();
    };
  }, []);

  // 外部值变化（例如 OCR 识别结果、清空）同步到编辑器
  useEffect(() => {
    const field = fieldRef.current;
    if (field) writeLatex(field, value);
  }, [value]);

  useEffect(() => {
    if (status !== 'ready') return;
    const keyboard = getVirtualKeyboard();
    if (!keyboard) return;
    const sync = () => setKeyboardVisible(Boolean(keyboard.visible));
    sync();
    keyboard.addEventListener('virtual-keyboard-toggle', sync);
    return () => {
      keyboard.removeEventListener('virtual-keyboard-toggle', sync);
      hideVirtualKeyboard();
    };
  }, [status]);

  const toggleKeyboard = () => {
    const keyboard = getVirtualKeyboard();
    if (!keyboard) return;
    if (keyboard.visible) keyboard.hide({ animate: true });
    else keyboard.show({ animate: true });
    setKeyboardVisible(Boolean(keyboard.visible));
  };

  return (
    <div>
      {status === 'error' ? (
        <div className="rounded-xl border border-vermilion/30 bg-vermilion/10 px-3 py-2.5 text-xs leading-5 text-vermilion">
          公式编辑器加载失败，请刷新页面重试；仍可使用下方的 LaTeX 源码输入框。
        </div>
      ) : (
        <div ref={hostRef} aria-label="公式可视化编辑器" className="min-h-[5.5rem]" />
      )}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={toggleKeyboard}
          disabled={status !== 'ready'}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
            keyboardVisible
              ? 'border-accent bg-accent/10 text-accent'
              : 'border-line bg-surface text-ink hover:bg-surface-soft'
          }`}
        >
          <Keyboard className="h-3.5 w-3.5" />
          {keyboardVisible ? '隐藏公式键盘' : '显示公式键盘'}
        </button>
        <span className="text-[11px] leading-5 text-muted">
          {status === 'loading'
            ? '正在加载公式编辑器…'
            : '可直接键入 LaTeX，或打开符号键盘点选分式、根号、上下标、希腊字母等'}
        </span>
      </div>
    </div>
  );
}
