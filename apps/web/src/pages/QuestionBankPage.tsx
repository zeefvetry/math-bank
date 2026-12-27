import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import {
  DIFFICULTY_LABELS,
  QUESTION_TYPE_LABELS,
  type Difficulty,
  type KnowledgePoint,
  type QuestionType,
} from '@math-quest/shared';
import { api, ApiError, type QuestionListResult } from '../lib/api';
import { QuestionCard } from '../components/QuestionCard';

interface Filters {
  kpId: string;
  source: string;
  type: QuestionType | '';
  difficulty: Difficulty | '';
  q: string;
  page: number;
}

const PAGE_SIZE = 8;

function readInitialFilters(): Filters {
  const params = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
  const type = params.get('type');
  const difficulty = params.get('difficulty');
  const page = Number(params.get('page'));
  return {
    kpId: params.get('kp') ?? '',
    source: params.get('source') ?? '',
    type: type === 'choice' || type === 'blank' || type === 'solution' ? type : '',
    difficulty:
      difficulty === 'basic' || difficulty === 'intermediate' || difficulty === 'challenge'
        ? difficulty
        : '',
    q: params.get('q') ?? '',
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

function syncUrl(filters: Filters): void {
  const params = new URLSearchParams();
  if (filters.kpId) params.set('kp', filters.kpId);
  if (filters.source) params.set('source', filters.source);
  if (filters.type) params.set('type', filters.type);
  if (filters.difficulty) params.set('difficulty', filters.difficulty);
  if (filters.q.trim()) params.set('q', filters.q.trim());
  if (filters.page > 1) params.set('page', String(filters.page));
  const suffix = params.toString();
  const target = `#/bank${suffix ? `?${suffix}` : ''}`;
  if (window.location.hash !== target) {
    window.history.replaceState(null, '', target);
  }
}

export function QuestionBankPage() {
  const [filters, setFilters] = useState<Filters>(readInitialFilters);
  const [keyword, setKeyword] = useState(filters.q);
  const [knowledgePoints, setKnowledgePoints] = useState<KnowledgePoint[]>([]);
  const [sources, setSources] = useState<string[]>([]);
  const [result, setResult] = useState<QuestionListResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    api
      .knowledgePoints()
      .then(setKnowledgePoints)
      .catch(() => setKnowledgePoints([]));
    api
      .questionSources()
      .then(setSources)
      .catch(() => setSources([]));
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFilters((prev) => (prev.q === keyword.trim() ? prev : { ...prev, q: keyword.trim(), page: 1 }));
    }, 280);
    return () => window.clearTimeout(timer);
  }, [keyword]);

  useEffect(() => {
    syncUrl(filters);
    let active = true;
    setLoading(true);
    setError('');
    api
      .questions({
        kpId: filters.kpId || undefined,
        source: filters.source || undefined,
        type: filters.type || undefined,
        difficulty: filters.difficulty || undefined,
        q: filters.q || undefined,
        page: filters.page,
        pageSize: PAGE_SIZE,
      })
      .then((data) => {
        if (active) setResult(data);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : '题库加载失败');
          setResult(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filters, reloadKey]);

  const update = useCallback((patch: Partial<Filters>) => {
    setFilters((prev) => ({ ...prev, ...patch, page: patch.page ?? 1 }));
  }, []);

  const reset = () => {
    setKeyword('');
    setFilters({ kpId: '', source: '', type: '', difficulty: '', q: '', page: 1 });
  };

  const totalPages = result ? Math.max(1, Math.ceil(result.total / PAGE_SIZE)) : 1;
  const activeFilterCount = Number(Boolean(filters.kpId)) + Number(Boolean(filters.source)) +
    Number(Boolean(filters.type)) + Number(Boolean(filters.difficulty)) + Number(Boolean(filters.q));

  const filterPanel = (
    <div className="space-y-6">
      <div>
        <div className="mb-2.5 flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">知识板块</h3>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-1 text-[11px] text-accent hover:underline"
            >
              <RotateCcw className="h-3 w-3" />
              重置筛选
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5 lg:flex-col">
          <button
            type="button"
            onClick={() => update({ kpId: '' })}
            className={`rounded-lg px-3 py-2 text-left text-sm transition-colors ${
              filters.kpId === ''
                ? 'bg-accent text-white'
                : 'bg-surface-soft text-ink hover:bg-surface'
            }`}
          >
            全部板块
          </button>
          {knowledgePoints.map((kp) => (
            <button
              key={kp.id}
              type="button"
              onClick={() => update({ kpId: kp.id })}
              className={`rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                filters.kpId === kp.id
                  ? 'bg-accent text-white'
                  : 'bg-surface-soft text-ink hover:bg-surface'
              }`}
            >
              {kp.name}
            </button>
          ))}
        </div>
      </div>

      {sources.length > 0 && (
        <div>
          <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted">来源</h3>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => update({ source: '' })}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                filters.source === ''
                  ? 'border-accent bg-accent/10 text-accent'
                  : 'border-line bg-surface text-muted hover:text-ink'
              }`}
            >
              全部来源
            </button>
            {sources.map((source) => (
              <button
                key={source}
                type="button"
                onClick={() => update({ source })}
                title={source}
                className={`max-w-full break-words rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                  filters.source === source
                    ? 'border-accent bg-accent/10 text-accent'
                    : 'border-line bg-surface text-muted hover:text-ink'
                }`}
              >
                {source}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted">题型</h3>
        <div className="flex flex-wrap gap-1.5">
          {(['', 'choice', 'blank', 'solution'] as const).map((type) => (
            <button
              key={type || 'all'}
              type="button"
              onClick={() => update({ type })}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                filters.type === type
                  ? 'border-accent bg-accent/10 text-accent'
                  : 'border-line bg-surface text-muted hover:text-ink'
              }`}
            >
              {type ? QUESTION_TYPE_LABELS[type] : '全部'}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted">难度</h3>
        <div className="flex flex-wrap gap-1.5">
          {(['', 'basic', 'intermediate', 'challenge'] as const).map((difficulty) => (
            <button
              key={difficulty || 'all'}
              type="button"
              onClick={() => update({ difficulty })}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                filters.difficulty === difficulty
                  ? 'border-accent bg-accent/10 text-accent'
                  : 'border-line bg-surface text-muted hover:text-ink'
              }`}
            >
              {difficulty ? DIFFICULTY_LABELS[difficulty] : '全部'}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="grid-paper min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Question Bank</p>
            <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              精选题库
            </h1>
            <p className="mt-2 text-sm text-muted">
              按知识板块、来源、题型与难度精准定位，公式与解析逐题可查。
            </p>
          </div>
          <div className="text-sm text-muted">
            共 <span className="font-semibold text-accent">{result?.total ?? '—'}</span> 道题
          </div>
        </div>

        <div className="mt-7 flex gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="搜索题干、答案、知识点、标签或来源…"
              aria-label="搜索题目"
              className="w-full rounded-xl border border-line bg-surface py-3 pl-10 pr-4 text-sm text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-sm font-medium text-ink lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" />
            筛选
          </button>
        </div>

        {mobileFiltersOpen && (
          <div className="card-surface mt-3 rounded-2xl p-5 lg:hidden">{filterPanel}</div>
        )}

        <div className="mt-7 grid gap-7 lg:grid-cols-[230px_1fr]">
          <aside className="hidden lg:block">
            <div className="card-surface sticky top-24 rounded-2xl p-5">{filterPanel}</div>
          </aside>

          <div>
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
                正在加载题目…
              </div>
            )}

            {!loading && !error && result && result.items.length === 0 && (
              <div className="card-surface rounded-2xl py-16 text-center">
                <p className="font-serif text-lg font-semibold text-ink">没有符合条件的题目</p>
                <p className="mt-2 text-sm text-muted">试试放宽筛选条件或换个关键词</p>
                <button
                  type="button"
                  onClick={reset}
                  className="mt-5 rounded-full border border-line px-5 py-2 text-sm font-medium text-ink hover:border-accent/40"
                >
                  清除全部筛选
                </button>
              </div>
            )}

            {!loading && !error && result && result.items.length > 0 && (
              <>
                <div className="space-y-4">
                  {result.items.map((question) => (
                    <QuestionCard key={question.id} question={question} />
                  ))}
                </div>

                <div className="mt-7 flex items-center justify-between">
                  <span className="text-xs text-muted">
                    第 {result.page} / {totalPages} 页 · 共 {result.total} 题
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={result.page <= 1}
                      onClick={() => update({ page: result.page - 1 })}
                      className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      上一页
                    </button>
                    <button
                      type="button"
                      disabled={result.page >= totalPages}
                      onClick={() => update({ page: result.page + 1 })}
                      className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      下一页
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
