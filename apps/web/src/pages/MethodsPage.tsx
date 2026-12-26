import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  Lightbulb,
  Loader2,
  Sigma,
  TriangleAlert,
} from 'lucide-react';
import type { MethodCard } from '@math-quest/shared';
import { ApiError, api } from '../lib/api';
import { Formula } from '../components/Formula';
import { RichText } from '../components/RichText';

const pad = (index: number) => String(index + 1).padStart(2, '0');

interface MethodsPageProps {
  /** 深链 #/methods/:id 时定位到指定卡片 */
  focusId?: string;
}

export function MethodsPage({ focusId }: MethodsPageProps) {
  const [methods, setMethods] = useState<MethodCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [activeId, setActiveId] = useState(focusId ?? '');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .methods()
      .then((data) => {
        if (active) setMethods(data);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : '方法卡片加载失败');
          setMethods([]);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    if (methods.length === 0 || !focusId) return;
    setActiveId(focusId);
    const timer = window.setTimeout(() => {
      document.getElementById(focusId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [methods, focusId]);

  useEffect(() => {
    if (methods.length === 0) return;
    const cards = methods
      .map((method) => document.getElementById(method.id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (cards.length === 0 || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveId(visible[0].target.id);
      },
      { rootMargin: '-96px 0px -60% 0px' },
    );
    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [methods]);

  const jump = (id: string) => {
    setActiveId(id);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.history.replaceState(null, '', `#/methods/${id}`);
  };

  return (
    <div className="grid-paper min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Method Cards</p>
            <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              方法卡片
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted">
              指数与对数比较大小的 6 条常用放缩技巧：核心思路、关键公式、小例子与易错提醒，一卡一法，随时可查。
            </p>
          </div>
          <div className="text-sm text-muted">
            共 <span className="font-semibold text-accent">{methods.length || '—'}</span> 张卡片
          </div>
        </div>

        {methods.length > 0 && (
          <nav className="mt-6 flex gap-2 overflow-x-auto pb-1 lg:hidden" aria-label="方法索引">
            {methods.map((method, index) => (
              <button
                key={method.id}
                type="button"
                onClick={() => jump(method.id)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeId === method.id
                    ? 'border-accent bg-accent/10 text-accent'
                    : 'border-line bg-surface text-muted'
                }`}
              >
                {pad(index)} {method.title}
              </button>
            ))}
          </nav>
        )}

        <div className="mt-6 grid gap-7 lg:mt-8 lg:grid-cols-[250px_1fr]">
          {methods.length > 0 && (
            <aside className="hidden lg:block">
              <nav className="card-surface sticky top-24 rounded-2xl p-3" aria-label="方法索引">
                <p className="px-3 pb-2 pt-1 text-xs font-semibold uppercase tracking-wider text-muted">
                  方法索引
                </p>
                <div className="space-y-1">
                  {methods.map((method, index) => {
                    const active = activeId === method.id;
                    return (
                      <button
                        key={method.id}
                        type="button"
                        onClick={() => jump(method.id)}
                        aria-current={active ? 'true' : undefined}
                        className={`flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors ${
                          active ? 'bg-accent/[0.08] text-accent' : 'text-ink hover:bg-surface-soft'
                        }`}
                      >
                        <span
                          className={`mt-0.5 font-mono text-[11px] font-semibold ${
                            active ? 'text-accent' : 'text-muted'
                          }`}
                        >
                          {pad(index)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{method.title}</span>
                          <span className="mt-0.5 block truncate text-[11px] text-muted">
                            {method.tagline}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="mx-3 mt-3 border-t border-line/70 pt-3 text-[11px] leading-relaxed text-muted">
                  公式与解析均以 KaTeX 排版，卡片底部的“练一练”可直达对应题目。
                </p>
              </nav>
            </aside>
          )}

          <div className="min-w-0">
            {error && (
              <div className="card-surface flex items-center justify-between gap-3 rounded-2xl p-5 text-sm text-vermilion">
                <span className="inline-flex items-center gap-2">
                  <AlertCircle className="h-4 w-4" />
                  {error}
                </span>
                <button
                  type="button"
                  onClick={() => setReloadKey((k) => k + 1)}
                  className="rounded-lg border border-line px-3 py-1.5 text-xs text-ink"
                >
                  重试
                </button>
              </div>
            )}

            {loading && (
              <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted">
                <Loader2 className="h-4 w-4 animate-spin text-accent" />
                正在加载方法卡片…
              </div>
            )}

            {!loading && !error && methods.length === 0 && (
              <div className="card-surface rounded-2xl py-16 text-center">
                <p className="font-serif text-lg font-semibold text-ink">暂无方法卡片</p>
                <p className="mt-2 text-sm text-muted">方法卡片正在整理中，先去做题吧。</p>
              </div>
            )}

            {!loading && !error && methods.length > 0 && (
              <div className="space-y-6">
                {methods.map((method, index) => (
                  <MethodCardView key={method.id} method={method} index={index} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function MethodCardView({ method, index }: { method: MethodCard; index: number }) {
  return (
    <article id={method.id} className="card-surface scroll-mt-24 overflow-hidden rounded-2xl">
      <header className="border-b border-line/70 bg-surface-soft/50 px-5 py-5 sm:px-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3.5">
            <span className="accent-gradient flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-serif text-sm font-semibold text-white shadow-[var(--shadow-sm)]">
              {pad(index)}
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">
                Method {pad(index)}
              </p>
              <h2 className="mt-0.5 font-serif text-xl font-semibold leading-snug text-ink">
                {method.title}
              </h2>
              <p className="mt-1 text-xs font-medium text-muted">{method.tagline}</p>
            </div>
          </div>
          <Lightbulb className="h-5 w-5 shrink-0 text-accent/70" aria-hidden="true" />
        </div>
        <p className="mt-3.5 text-sm leading-relaxed text-ink/90">
          <RichText text={method.summary} />
        </p>
      </header>

      <div className="space-y-5 px-5 py-5 sm:px-6">
        {method.steps.length > 0 && (
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">核心步骤</h3>
            <ol className="mt-2.5 space-y-2">
              {method.steps.map((step, stepIndex) => (
                <li key={stepIndex} className="flex gap-2.5 text-sm leading-relaxed text-ink/90">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/10 text-[11px] font-semibold text-accent">
                    {stepIndex + 1}
                  </span>
                  <span className="min-w-0">
                    <RichText text={step} />
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {method.formulas.length > 0 && (
          <section>
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
              <Sigma className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              关键公式
            </h3>
            <div className="mt-2.5 space-y-2.5">
              {method.formulas.map((formula, formulaIndex) => (
                <div
                  key={formulaIndex}
                  className="overflow-x-auto rounded-xl border border-line bg-surface-soft/60 px-4 py-3"
                >
                  <div className="text-ink">
                    <Formula latex={formula.latex} display />
                  </div>
                  {formula.caption && (
                    <p className="mt-1 text-center text-[11px] text-muted">
                      <RichText text={formula.caption} />
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {method.exampleMd && (
          <section className="rounded-xl border border-accent/20 bg-accent/[0.04] px-4 py-3.5">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold text-accent">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              小例子
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-ink/90">
              <RichText text={method.exampleMd} />
            </p>
          </section>
        )}

        {method.pitfallMd && (
          <section className="rounded-xl border border-vermilion/25 bg-vermilion/[0.05] px-4 py-3.5">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold text-vermilion">
              <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
              易错提醒
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-ink/90">
              <RichText text={method.pitfallMd} />
            </p>
          </section>
        )}

        {method.questionIds.length > 0 && (
          <section className="flex flex-wrap items-center gap-2 pt-0.5">
            <span className="text-xs font-medium text-muted">练一练</span>
            {method.questionIds.map((id) => (
              <a
                key={id}
                href={`#/questions/${encodeURIComponent(id)}`}
                className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-accent transition-colors hover:border-accent/50 hover:bg-accent/[0.06]"
              >
                {id}
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </a>
            ))}
          </section>
        )}
      </div>
    </article>
  );
}
