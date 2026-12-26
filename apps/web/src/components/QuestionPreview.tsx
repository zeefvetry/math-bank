import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bookmark, ChevronDown, RefreshCw, Sparkles } from 'lucide-react';
import { DIFFICULTY_LABELS, QUESTION_TYPE_LABELS } from '@math-quest/shared';
import { SAMPLE_QUESTIONS } from '../data/sampleQuestions';
import { RichText } from './RichText';

export function QuestionPreview() {
  const [index, setIndex] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const [saved, setSaved] = useState<Record<string, boolean>>({});

  const question = SAMPLE_QUESTIONS[index];
  const isSaved = Boolean(saved[question.id]);

  const next = () => {
    setIndex((current) => (current + 1) % SAMPLE_QUESTIONS.length);
    setShowSolution(false);
  };

  return (
    <div className="card-surface relative overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between border-b border-line px-5 py-3.5 sm:px-6">
        <div className="flex items-center gap-2 text-xs font-medium text-muted">
          <Sparkles className="h-3.5 w-3.5 text-accent" />
          <span>实时题目预览</span>
          <span className="text-line">/</span>
          <span className="text-accent">{question.kpName}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSaved((prev) => ({ ...prev, [question.id]: !prev[question.id] }))}
            aria-label={isSaved ? '取消收藏' : '收藏本题'}
            title={isSaved ? '取消收藏' : '收藏本题'}
            className={`rounded-lg p-1.5 transition-colors ${
              isSaved ? 'text-vermilion' : 'text-muted hover:text-ink'
            }`}
          >
            <Bookmark className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            onClick={next}
            className="flex items-center gap-1.5 rounded-lg border border-line bg-surface-soft px-2.5 py-1 text-xs font-medium text-muted transition-colors hover:text-ink"
          >
            <RefreshCw className="h-3 w-3" />
            换一题
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={question.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22 }}
          className="px-5 py-5 sm:px-6 sm:py-6"
        >
          <div className="mb-4 flex flex-wrap items-center gap-2">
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
          </div>

          <RichText text={question.stem} className="block text-[15px] leading-8 text-ink" />

          {question.options && (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {question.options.map((option, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2.5 rounded-lg border border-line/70 bg-surface-soft/60 px-3 py-2 text-sm text-ink"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-[11px] font-semibold text-muted">
                    {String.fromCharCode(65 + i)}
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
            className="mt-5 flex w-full items-center justify-between rounded-xl border border-line bg-surface-soft px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:border-accent/40"
          >
            <span>{showSolution ? '收起答案与解析' : '查看答案与解析'}</span>
            <ChevronDown
              className={`h-4 w-4 text-muted transition-transform ${showSolution ? 'rotate-180' : ''}`}
            />
          </button>

          <AnimatePresence>
            {showSolution && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-3 rounded-xl border border-accent/20 bg-accent/[0.04] px-4 py-3.5 text-sm leading-7 text-ink">
                  <div className="mb-1.5 font-semibold text-accent">
                    答案：<RichText text={question.answer} />
                  </div>
                  <RichText text={question.solution} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
