import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Camera, ImagePlus, Loader2, Sparkles, Trash2, Upload } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { compressImageForOcr } from '../../lib/image';
import { suggestBlockFormula } from '../../lib/formula';
import { Formula } from '../../components/Formula';
import { MathField } from '../../components/MathField';
import { ErrorNotice, Field, Modal, SuccessNotice, inputClass } from './shared';

type PanelTab = 'editor' | 'photo';

const MAX_SOURCE_BYTES = 20 * 1024 * 1024;
const MAX_OCR_UPLOAD_BYTES = 5 * 1024 * 1024;

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

interface FormulaPanelProps {
  initialTab?: PanelTab;
  /** 插入原始 LaTeX（不含 $ 定界符），由调用方决定行内/块级格式或直接写入公式字段 */
  onInsert: (latex: string, block: boolean) => void;
  onClose: () => void;
}

/** 公式面板：MathLive 可视化编辑 + 拍照/上传图片转 LaTeX（OCR） */
export function FormulaPanel({ initialTab = 'editor', onInsert, onClose }: FormulaPanelProps) {
  const [tab, setTab] = useState<PanelTab>(initialTab);
  const [latex, setLatex] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!imageFile) {
      setPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const pickFile = (file: File | null | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('请选择图片文件（JPG、PNG、WebP）');
      return;
    }
    if (file.size > MAX_SOURCE_BYTES) {
      setImageFile(null);
      setError('图片不能超过 20MB，请压缩或裁剪后重试');
      return;
    }
    setError('');
    setImageFile(file);
  };

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    pickFile(file);
  };

  // 拍照识别页支持直接粘贴剪贴板图片
  useEffect(() => {
    if (tab !== 'photo' || busy) return;
    const onPaste = (e: ClipboardEvent) => {
      const file = Array.from(e.clipboardData?.files ?? []).find((item) =>
        item.type.startsWith('image/'),
      );
      if (file) {
        e.preventDefault();
        pickFile(file);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [tab, busy]);

  const submitOcr = async () => {
    if (!imageFile || busy) return;
    setBusy(true);
    setError('');
    try {
      const prepared = await compressImageForOcr(imageFile);
      if (prepared.size > MAX_OCR_UPLOAD_BYTES) {
        throw new Error('图片压缩后仍超过 5MB，请裁剪到公式区域后重试');
      }
      const result = await api.admin.ocr(prepared);
      setLatex(result.latex);
      setNotice('识别完成，已填入公式编辑器，请核对公式后插入');
      setTab('editor');
    } catch (err) {
      if (err instanceof ApiError) setError(err.message);
      else setError(err instanceof Error ? err.message : '识别失败，请稍后重试');
    } finally {
      setBusy(false);
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (busy) return;
    const file = Array.from(e.dataTransfer.files ?? []).find((item) =>
      item.type.startsWith('image/'),
    );
    if (file) pickFile(file);
    else setError('请拖入图片文件（JPG、PNG、WebP）');
  };

  const trimmed = latex.trim();
  const blockSuggested = suggestBlockFormula(trimmed);
  const tabClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
      active ? 'bg-surface text-ink shadow-[var(--shadow-sm)]' : 'text-muted hover:text-ink'
    }`;

  return (
    <Modal
      title="公式面板"
      subtitle="用 MathLive 符号键盘可视化编辑公式，或拍照/上传图片自动识别为 LaTeX；识别与编辑结果都可继续校对后插入光标位置。"
      onClose={onClose}
      widthClass="max-w-3xl"
    >
      <div className="space-y-4">
        <div
          role="tablist"
          aria-label="公式面板模式"
          className="inline-flex rounded-xl border border-line bg-surface-soft/60 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'editor'}
            onClick={() => setTab('editor')}
            className={tabClass(tab === 'editor')}
          >
            <Sparkles className="h-3.5 w-3.5" />
            可视化编辑
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'photo'}
            onClick={() => {
              setTab('photo');
              setNotice('');
            }}
            className={tabClass(tab === 'photo')}
          >
            <Camera className="h-3.5 w-3.5" />
            拍照 / 图片识别
          </button>
        </div>

        {tab === 'editor' ? (
          <>
            {notice ? <SuccessNotice message={notice} /> : null}
            <MathField value={latex} onChange={setLatex} />

            <div className="rounded-xl border border-line bg-surface-soft/50 px-4 py-3">
              <p className="mb-1 text-[11px] font-medium text-muted">实时预览</p>
              {trimmed ? (
                <div className="overflow-x-auto py-1 text-center text-ink">
                  <Formula latex={trimmed} display className="text-lg" />
                </div>
              ) : (
                <p className="py-2 text-center text-xs text-muted">
                  在上方编辑公式，或切换到「拍照 / 图片识别」自动生成 LaTeX
                </p>
              )}
            </div>

            <Field as="div" label="LaTeX 源码" hint="不含 $ 定界符，可手动微调">
              <input
                type="text"
                value={latex}
                onChange={(e) => setLatex(e.target.value)}
                placeholder="如 \frac{\sqrt{3}}{2}"
                className={`${inputClass} font-mono text-[12px]`}
              />
            </Field>

            {blockSuggested ? (
              <p className="text-[11px] leading-5 text-muted">
                检测到多行或数学环境，建议点击「插入独立公式」，避免行内公式被压缩成一行。
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
              <button
                type="button"
                onClick={() => {
                  setLatex('');
                  setNotice('');
                }}
                disabled={!latex && !notice}
                className="mr-auto inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-muted transition-colors hover:text-vermilion disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                清空
              </button>
              <button
                type="button"
                disabled={!trimmed}
                onClick={() => onInsert(trimmed, false)}
                className="rounded-xl border border-line bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-soft disabled:opacity-50"
              >
                插入行内公式 $...$
              </button>
              <button
                type="button"
                disabled={!trimmed}
                onClick={() => onInsert(trimmed, true)}
                className="accent-gradient rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-[var(--shadow-sm)] transition-transform hover:-translate-y-0.5 disabled:opacity-50"
              >
                插入独立公式 $$...$$
              </button>
            </div>
          </>
        ) : (
          <div className="space-y-3">
            {error ? <ErrorNotice message={error} /> : null}
            <div
              onDragOver={(e) => {
                if (e.dataTransfer.types.includes('Files')) e.preventDefault();
              }}
              onDrop={onDrop}
              className="rounded-2xl border border-dashed border-line bg-surface-soft/40 p-5 text-center"
            >
              {previewUrl && imageFile ? (
                <div className="flex flex-col items-center gap-3">
                  <img
                    src={previewUrl}
                    alt="待识别的题目图片"
                    className="max-h-64 max-w-full rounded-xl border border-line bg-white object-contain p-1"
                  />
                  <p className="text-[11px] text-muted">
                    {imageFile.name} · {formatSize(imageFile.size)}
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => void submitOcr()}
                      disabled={busy}
                      className="accent-gradient inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white shadow-[var(--shadow-sm)] transition-transform hover:-translate-y-0.5 disabled:opacity-60"
                    >
                      {busy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      {busy ? '正在识别…' : '识别为 LaTeX'}
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-xs font-medium text-ink transition-colors hover:bg-surface-soft disabled:opacity-50"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      换一张图片
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/10 text-accent">
                    <ImagePlus className="h-5 w-5" />
                  </div>
                  <p className="text-xs leading-5 text-muted">
                    拍照或上传包含公式的图片，AI 会自动转成 LaTeX 并填入公式编辑器。
                    <br />
                    支持 JPG / PNG / WebP，也可直接拖拽或粘贴剪贴板图片。
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-xs font-medium text-ink transition-colors hover:bg-surface-soft"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      选择图片
                    </button>
                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      className="accent-gradient inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white shadow-[var(--shadow-sm)] transition-transform hover:-translate-y-0.5"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      拍照
                    </button>
                  </div>
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={onPick}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={onPick}
              />
            </div>
            <p className="text-[11px] leading-5 text-muted">
              识别前会自动压缩图片（最长边 1600px）再上传；AI 识别可能存在误差，请务必在公式编辑器中核对后再插入。
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
}
