import { ArrowRight } from 'lucide-react';

export function CtaSection({ onAuthClick }: { onAuthClick: () => void }) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
      <div className="relative overflow-hidden rounded-3xl border border-line bg-surface px-6 py-14 text-center shadow-[var(--shadow)] sm:px-12">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,var(--glow),transparent_65%)]" />
        <div className="relative">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Start Today</p>
          <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            从今天起，把错题变成提分点
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-[15px] leading-7 text-muted">
            注册账号即可同步收藏、刷题记录与错题本，随时接着上次进度继续练习。
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a
              href="#/bank"
              className="accent-gradient inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5"
            >
              免费体验题库
              <ArrowRight className="h-4 w-4" />
            </a>
            <button
              type="button"
              onClick={onAuthClick}
              className="rounded-full border border-line bg-surface-soft px-6 py-3 text-sm font-semibold text-ink transition-colors hover:border-accent/40"
            >
              创建账号
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
