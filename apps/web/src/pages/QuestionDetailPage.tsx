import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  ChevronDown,
  FileText,
  Loader2,
  Sparkles,
  Tag,
} from 'lucide-react';
import {
  DIFFICULTY_LABELS,
  QUESTION_TYPE_LABELS,
  type Question,
} from '@math-quest/shared';
import { useAuth } from '../auth/AuthProvider';
import { api, ApiError } from '../lib/api';
import { navigate } from '../lib/router';
import { RichText } from '../components/RichText';

/** 题目题干转纯文本，用于浏览器标签页标题 */
function plainStem(input: string): string {
  return input
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, ' $1 ')
    .replace(/\$\$([\s\S]*?)\$\$/g, ' $1 ')
    .replace(/\$([^$\n]*?)\$/g, ' $1 ')
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/[{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function QuestionDetailPage({ id }: { id: string }) {
  const [question, setQuestion] = useState<Question | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showSolution, setShowSolution] = useState(false);
  const [favError, setFavError] = useState('');
  const { user, loading: authLoading, openAuth, isFavorite, toggleFavorite } = useAuth();

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setShowSolution(false);
    api
      .question(id)
      .then((data) => {
        if (active) setQuestion(data);
      })
      .catch((err) => {
        if (active) {
          setQuestion(null);
          setError(err instanceof ApiError ? err.message : '加载题目失败');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const onFavorite = async () => {
    if (!question) return;
    setFavError('');
    try {
      await toggleFavorite(question.id);
    } catch (err) {
      setFavError(err instanceof Error ? err.message : '收藏操作失败');
    }
  };

  useEffect(() => {
    if (!question) return;
    const stem = plainStem(question.stemMd);
    const shortStem = stem.length > 38 ? `${stem.slice(0, 38)}…` : stem;
    document.title = `${shortStem} - ${question.kpName} - MathQuest 高中数学题库`;
  }, [question]);

  return (
    <div className="grid-paper min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
        <button
          type="button"
          onClick={() => navigate('/bank')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          返回题库
        </button>

        {loading && (
          <div className="mt-10 flex items-center justify-center gap-2 py-20 text-sm text-muted">
            <Loader2 className="h-4 w-4 animate-spin text-accent" />
            正在加载题目…
          </div>
        )}

        {error && (
          <div className="card-surface mt-8 flex items-center justify-between gap-3 rounded-2xl p-6 text-sm text-vermilion">
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="h-4 w-4" />
              {error}
            </span>
            <button
              type="button"
              onClick={() => navigate('/bank')}
              className="rounded-lg border border-line px-3 py-1.5 text-xs text-ink"
            >
              回到题库
            </button>
          </div>
        )}

        {!loading && !error && question && (
          <article className="card-surface mt-6 rounded-3xl p-6 sm:p-9">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-accent/10 px-2.5 py-1 text-xs font-medium text-accent">
                {question.kpName}
              </span>
              <span className="rounded-md bg-surface-soft px-2.5 py-1 text-xs font-medium text-muted">
                {QUESTION_TYPE_LABELS[question.type]}
              </span>
              <span
                className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                  question.difficulty === 'challenge'
                    ? 'bg-vermilion/10 text-vermilion'
                    : question.difficulty === 'intermediate'
                      ? 'bg-accent/10 text-accent'
                      : 'bg-accent-2/10 text-accent-2'
                }`}
              >
                {DIFFICULTY_LABELS[question.difficulty]}
              </span>
              <button
                type="button"
                onClick={() =>
                  user ? void onFavorite() : openAuth('login')
                }
                aria-label={user ? undefined : '登录后可收藏本题'}
                className={`ml-auto inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  user && isFavorite(question.id)
                    ? 'border-vermilion/30 bg-vermilion/10 text-vermilion'
                    : 'border-line bg-surface text-muted hover:text-ink'
                }`}
              >
                <Bookmark
                  className="h-3.5 w-3.5"
                  fill={user && isFavorite(question.id) ? 'currentColor' : 'none'}
                />
                {!user ? '登录后收藏' : isFavorite(question.id) ? '已收藏' : '收藏本题'}
              </button>
            </div>

            {favError && <p className="mt-3 text-xs text-vermilion">{favError}</p>}

            <div className="mt-7 text-base leading-9 text-ink sm:text-lg">
              <RichText text={question.stemMd} />
            </div>

            {question.optionsJson && (
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {question.optionsJson.map((option, index) => (
                  <div
                    key={index}
                    className="flex items-center gap-3 rounded-xl border border-line/80 bg-surface-soft/60 px-4 py-3 text-sm text-ink"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-xs font-semibold text-muted">
                      {String.fromCharCode(65 + index)}
                    </span>
                    <RichText text={option} />
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowSolution((v) => !v)}
              aria-expanded={showSolution}
              className="mt-8 flex w-full items-center justify-between rounded-xl border border-accent/30 bg-accent/[0.04] px-5 py-3 text-sm font-semibold text-accent transition-colors hover:bg-accent/[0.08]"
            >
              <span className="inline-flex items-center gap-2">
                <Sparkles className="h-4 w-4" />
                {showSolution ? '收起答案与解析' : '查看答案与解析'}
              </span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${showSolution ? 'rotate-180' : ''}`}
              />
            </button>

            {showSolution && (
              <div className="mt-4 rounded-2xl border border-line bg-surface-soft/50 px-5 py-5 text-sm leading-8 text-ink">
                <div className="mb-3 border-b border-line pb-3 font-semibold text-accent">
                  答案：<RichText text={question.answer} />
                </div>
                <RichText text={question.solutionMd} />
              </div>
            )}

            <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-line pt-5 text-xs text-muted">
              <Tag className="h-3.5 w-3.5" />
              {question.tags.map((tag) => (
                <span key={tag} className="rounded bg-surface-soft px-2 py-0.5">
                  #{tag}
                </span>
              ))}
              {question.source && (
                <span className="ml-auto inline-flex items-center gap-1">
                  <FileText className="h-3.5 w-3.5" />
                  来源：{question.source}
                </span>
              )}
            </div>

            {!authLoading && !user && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent/20 bg-accent/[0.04] px-5 py-4 text-sm text-ink">
                <span>登录后可收藏本题、加入错题本并记录学习统计</span>
                <button
                  type="button"
                  onClick={() => openAuth('register')}
                  className="accent-gradient rounded-full px-4 py-2 text-sm font-semibold text-white"
                >
                  免费注册
                </button>
              </div>
            )}
          </article>
        )}
      </div>
    </div>
  );
}
