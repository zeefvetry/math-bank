import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  Lightbulb,
  Loader2,
  Search,
  Sigma,
  TriangleAlert,
  X,
} from 'lucide-react';
import type { MethodCard } from '@math-quest/shared';
import { ApiError, api } from '../lib/api';
import { Formula } from '../components/Formula';
import { RichText } from '../components/RichText';

const pad = (index: number) => String(index + 1).padStart(2, '0');

const CARD_DESC =
  '覆盖函数与导数、数列、立体几何、解析几何、概率统计、三角函数与向量等板块的核心解题方法：核心思路、关键公式、小例子与易错提醒，一卡一法，随时可查。';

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
  const [openId, setOpenId] = useState(focusId ?? '');
  const [query, setQuery] = useState('');
  const asideListRef = useRef<HTMLDivElement>(null);
  const mobileDirRef = useRef<HTMLDetailsElement>(null);
  const didInitOpen = useRef(false);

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

  // 卡片数量较多，默认只展开第一张；带 #/methods/:id 深链时展开并定位对应卡片
  useEffect(() => {
    if (methods.length === 0) return;
    if (focusId && methods.some((method) => method.id === focusId)) {
      setActiveId(focusId);
      setOpenId(focusId);
      const timer = window.setTimeout(() => {
        document.getElementById(focusId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
      return () => window.clearTimeout(timer);
    }
    if (!didInitOpen.current) {
      didInitOpen.current = true;
      setOpenId(methods[0]?.id ?? '');
    }
    return undefined;
  }, [methods, focusId]);

  const orderOf = useMemo(() => {
    const map = new Map<string, number>();
    methods.forEach((method, index) => map.set(method.id, index));
    return map;
  }, [methods]);

  const filtered = useMemo(() => {
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return methods;
    return methods.filter((method) => {
      const haystack = [
        method.title,
        method.tagline,
        method.summary,
        ...method.steps,
        ...method.formulas.map((formula) => `${formula.latex} ${formula.caption ?? ''}`),
        method.exampleMd,
        method.pitfallMd,
        ...method.questionIds,
      ]
        .join('\n')
        .toLowerCase();
      return tokens.every((token) => haystack.includes(token));
    });
  }, [methods, query]);

  useEffect(() => {
    if (filtered.length === 0) return undefined;
    const cards = filtered
      .map((method) => document.getElementById(method.id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (cards.length === 0 || typeof IntersectionObserver === 'undefined') return undefined;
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
  }, [filtered, openId]);

  // 左侧索引较长，让当前卡片始终滚动到可见区域
  useEffect(() => {
    const list = asideListRef.current;
    if (!list || !activeId) return;
    const item = list.querySelector<HTMLElement>(`[data-nav-id="${activeId}"]`);
    if (!item) return;
    const top = item.offsetTop;
    if (top < list.scrollTop || top + item.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTo({
        top: Math.max(0, top - list.clientHeight / 2 + item.offsetHeight / 2),
        behavior: 'smooth',
      });
    }
  }, [activeId, filtered]);

  const toggle = (id: string) => {
    const next = openId === id ? '' : id;
    setOpenId(next);
    setActiveId(id);
    window.history.replaceState(null, '', next ? `#/methods/${next}` : '#/methods');
  };

  const jump = (id: string) => {
    setActiveId(id);
    setOpenId(id);
    if (mobileDirRef.current) mobileDirRef.current.open = false;
    window.history.replaceState(null, '', `#/methods/${id}`);
    window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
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
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{CARD_DESC}</p>
          </div>
          <div className="text-sm text-muted">
            共 <span className="font-semibold text-accent">{methods.length || '—'}</span> 张卡片
          </div>
        </div>

        {methods.length > 0 && (
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索卡片：标题、方法关键词、公式或题目（如 均值不等式、解三角形、定点）"
                aria-label="搜索方法卡片"
                className="w-full rounded-xl border border-line bg-surface py-2.5 pl-10 pr-10 text-sm text-ink outline-none transition-colors placeholder:text-muted/70 focus:border-accent/60"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="清空搜索"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-muted transition-colors hover:bg-surface-soft hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            <p className="text-xs text-muted sm:shrink-0">
              {query.trim()
                ? `找到 ${filtered.length} / ${methods.length} 张卡片`
                : '点击卡片标题展开全文，再点一次收起'}
            </p>
          </div>
        )}

        {methods.length > 0 && (
          <details
            ref={mobileDirRef}
            className="mt-4 rounded-2xl border border-line bg-surface lg:hidden"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-ink [&::-webkit-details-marker]:hidden">
              <span>方法目录 · {filtered.length} 张</span>
              <span className="text-xs font-normal text-muted">点击展开 / 收起</span>
            </summary>
            <div className="max-h-72 space-y-1 overflow-y-auto border-t border-line/70 p-2">
              {filtered.map((method) => {
                const no = orderOf.get(method.id) ?? 0;
                const active = activeId === method.id;
                return (
                  <button
                    key={method.id}
                    type="button"
                    onClick={() => jump(method.id)}
                    className={`flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left transition-colors ${
                      active ? 'bg-accent/[0.08] text-accent' : 'text-ink hover:bg-surface-soft'
                    }`}
                  >
                    <span className="mt-0.5 font-mono text-[11px] font-semibold">{pad(no)}</span>
                    <span className="min-w-0 flex-1 truncate text-sm">{method.title}</span>
                  </button>
                );
              })}
              {filtered.length === 0 && (
                <p className="px-3 py-6 text-center text-xs text-muted">没有匹配的卡片</p>
              )}
            </div>
          </details>
        )}

        <div className="mt-6 grid gap-7 lg:mt-8 lg:grid-cols-[250px_1fr]">
          {methods.length > 0 && (
            <aside className="hidden lg:block">
              <nav
                className="card-surface sticky top-24 flex max-h-[calc(100vh-7.5rem)] flex-col rounded-2xl p-3"
                aria-label="方法索引"
              >
                <p className="px-3 pb-2 pt-1 text-xs font-semibold uppercase tracking-wider text-muted">
                  方法索引{query.trim() ? ` · ${filtered.length} 张` : ''}
                </p>
                <div
                  ref={asideListRef}
                  className="relative min-h-0 flex-1 space-y-1 overflow-y-auto pr-1"
                >
                  {filtered.map((method) => {
                    const no = orderOf.get(method.id) ?? 0;
                    const active = activeId === method.id;
                    return (
                      <button
                        key={method.id}
                        type="button"
                        data-nav-id={method.id}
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
                          {pad(no)}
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
                  {filtered.length === 0 && (
                    <p className="px-3 py-6 text-center text-xs text-muted">没有匹配的卡片</p>
                  )}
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

            {!loading && !error && methods.length > 0 && filtered.length === 0 && (
              <div className="card-surface rounded-2xl py-16 text-center">
                <p className="font-serif text-lg font-semibold text-ink">
                  没有找到匹配「{query.trim()}」的卡片
                </p>
                <p className="mt-2 text-sm text-muted">试试更短的关键词，或按板块名称搜索。</p>
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="mt-4 rounded-full border border-line px-4 py-1.5 text-xs font-medium text-accent transition-colors hover:border-accent/50 hover:bg-accent/[0.06]"
                >
                  清空搜索
                </button>
              </div>
            )}

            {!loading && !error && filtered.length > 0 && (
              <div className="space-y-6">
                {filtered.map((method) => (
                  <MethodCardView
                    key={method.id}
                    method={method}
                    index={orderOf.get(method.id) ?? 0}
                    open={openId === method.id}
                    onToggle={() => toggle(method.id)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface MethodCardViewProps {
  method: MethodCard;
  index: number;
  open: boolean;
  onToggle: () => void;
}

const MethodCardView = memo(function MethodCardView({
  method,
  index,
  open,
  onToggle,
}: MethodCardViewProps) {
  return (
    <article id={method.id} className="card-surface scroll-mt-24 overflow-hidden rounded-2xl">
      <header
        className={`relative flex w-full items-start justify-between gap-3 bg-surface-soft/50 px-5 py-5 transition-colors hover:bg-surface-soft sm:px-6 ${
          open ? 'border-b border-line/70' : ''
        }`}
      >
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
        <span className="flex shrink-0 items-center gap-2">
          <Lightbulb className="h-5 w-5 text-accent/70" aria-hidden="true" />
          <ChevronDown
            className={`h-5 w-5 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </span>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={`${method.id}-body`}
          aria-label={open ? `收起卡片：${method.title}` : `展开卡片：${method.title}`}
          className="absolute inset-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
        />
      </header>

      {open && (
        <div id={`${method.id}-body`} className="space-y-5 px-5 py-5 sm:px-6">
          <p className="text-sm leading-relaxed text-ink/90">
            <RichText text={method.summary} />
          </p>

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
              {method.questionIds.map((id, questionIndex) => (
                <a
                  key={id}
                  href={`#/questions/${encodeURIComponent(id)}`}
                  title={id}
                  className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-accent transition-colors hover:border-accent/50 hover:bg-accent/[0.06]"
                >
                  练习 {questionIndex + 1}
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                </a>
              ))}
            </section>
          )}
        </div>
      )}
    </article>
  );
});
