import { useRef, useState } from 'react';
import { Camera, Sigma } from 'lucide-react';
import { FormulaPanel } from './FormulaPanel';
import { inputClass } from './shared';

interface FormulaFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel: string;
}

/** 单行 LaTeX 源码输入框 + 公式面板 / 图片识别入口（用于方法卡片的关键公式等） */
export function FormulaField({ value, onChange, placeholder, ariaLabel }: FormulaFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const valueRef = useRef(value);
  const selectionRef = useRef({ start: value.length, end: value.length });
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<'editor' | 'photo'>('editor');

  valueRef.current = value;

  const openPanel = (tab: 'editor' | 'photo') => {
    const el = inputRef.current;
    if (el && document.activeElement === el) {
      selectionRef.current = {
        start: el.selectionStart ?? value.length,
        end: el.selectionEnd ?? value.length,
      };
    }
    setPanelTab(tab);
    setPanelOpen(true);
  };

  const insertLatex = (latex: string) => {
    const current = valueRef.current;
    const start = Math.max(0, Math.min(selectionRef.current.start, current.length));
    const end = Math.max(start, Math.min(selectionRef.current.end, current.length));
    const next = current.slice(0, start) + latex + current.slice(end);
    const cursor = start + latex.length;
    valueRef.current = next;
    selectionRef.current = { start: cursor, end: cursor };
    onChange(next);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      el?.focus();
      el?.setSelectionRange(cursor, cursor);
    });
  };

  return (
    <div className="relative">
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onSelect={(e) => {
          const el = e.currentTarget;
          selectionRef.current = {
            start: el.selectionStart ?? 0,
            end: el.selectionEnd ?? 0,
          };
        }}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={`${inputClass} pr-16 font-mono text-[12px]`}
      />
      <div className="absolute right-1 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
        <button
          type="button"
          title="打开公式面板"
          aria-label={`${ariaLabel}：打开公式面板`}
          onClick={() => openPanel('editor')}
          className="rounded-md p-1 text-accent transition-colors hover:bg-accent/10"
        >
          <Sigma className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="拍照/图片识别公式"
          aria-label={`${ariaLabel}：图片识别`}
          onClick={() => openPanel('photo')}
          className="rounded-md p-1 text-accent transition-colors hover:bg-accent/10"
        >
          <Camera className="h-3.5 w-3.5" />
        </button>
      </div>
      {panelOpen ? (
        <FormulaPanel
          initialTab={panelTab}
          onClose={() => setPanelOpen(false)}
          onInsert={(latex) => {
            insertLatex(latex);
            setPanelOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}
