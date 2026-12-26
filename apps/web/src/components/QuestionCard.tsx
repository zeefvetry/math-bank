import { ArrowUpRight, Bookmark, FileText } from 'lucide-react';
import { DIFFICULTY_LABELS, QUESTION_TYPE_LABELS, type Question } from '@math-quest/shared';
import { useAuth } from '../auth/AuthProvider';
import { navigate } from '../lib/router';
import { RichText } from './RichText';

export function QuestionCard({ question }: { question: Question }) {
  const { user, isFavorite, toggleFavorite, openAuth } = useAuth();
  const saved = isFavorite(question.id);

  return (
    <article className="card-surface group rounded-2xl p-5 transition-all hover:border-accent/35 hover:shadow-[var(--shadow)] sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-md bg-accent/10 px-2 py-0.5 text-[11px] font-medium text-accent">
          {question.kpName}
        </span>
        <span className="rounded-md bg-surface-soft px-2 py-0.5 text-[11px] font-medium text-muted">
          {QUESTION_TYPE_LABELS[question.type]}
        </span>
        <span
          className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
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
          onClick={() => void toggleFavorite(question.id)}
          aria-label={saved ? '取消收藏' : '收藏本题'}
          title={saved ? '取消收藏' : '收藏本题'}
          className={`ml-auto rounded-lg p-1.5 transition-colors ${
            saved ? 'text-vermilion' : 'text-muted hover:text-ink'
          }`}
        >
          <Bookmark className="h-4 w-4" fill={saved ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="mt-4 text-[15px] leading-8 text-ink">
        <RichText text={question.stemMd} />
      </div>

      {question.optionsJson && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {question.optionsJson.map((option, index) => (
            <div
              key={index}
              className="flex items-center gap-2.5 rounded-lg border border-line/70 bg-surface-soft/60 px-3 py-1.5 text-sm text-ink"
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-[11px] font-semibold text-muted">
                {String.fromCharCode(65 + index)}
              </span>
              <RichText text={option} />
            </div>
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line/70 pt-3.5">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
          {question.tags.slice(0, 4).map((tag) => (
            <span key={tag} className="rounded bg-surface-soft px-1.5 py-0.5">
              #{tag}
            </span>
          ))}
          {question.source && (
            <span className="inline-flex items-center gap-1 text-muted/80">
              <FileText className="h-3 w-3" />
              {question.source}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {!user && (
            <button
              type="button"
              onClick={() => openAuth('register')}
              className="text-xs text-muted transition-colors hover:text-ink"
            >
              登录刷题
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate(`/questions/${question.id}`)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-accent transition-transform group-hover:translate-x-0.5"
          >
            查看详情与解析
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
