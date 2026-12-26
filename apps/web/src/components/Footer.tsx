import { BrandMark } from './BrandMark';

export function Footer() {
  return (
    <footer className="border-t border-line/70 bg-surface/60">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row sm:px-6">
        <div className="flex items-center gap-2.5">
          <BrandMark className="h-7 w-7" />
          <span className="font-serif text-sm font-semibold text-ink">MathQuest</span>
          <span className="text-xs text-muted">· 高中数学题库</span>
        </div>
        <p className="text-center text-xs text-muted">
          题目均为原创或公有领域内容 · 基于 Cloudflare Pages + Workers 构建
        </p>
      </div>
    </footer>
  );
}
