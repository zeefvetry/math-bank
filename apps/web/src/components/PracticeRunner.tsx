import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  Eye,
  ListChecks,
  Loader2,
  XCircle,
} from 'lucide-react';
import {
  DIFFICULTY_LABELS,
  gradeAnswer,
  QUESTION_TYPE_LABELS,
  type Question,
} from '@math-quest/shared';
import { useAuth } from '../auth/AuthProvider';
import { api } from '../lib/api';
import { addGuestWrong, removeGuestWrong } from '../lib/guest';
import type { AttemptFeedback, PracticeSession } from '../lib/practice-storage';
import { RichText } from './RichText';

interface Props {
  session: PracticeSession;
  onUpdate: (next: PracticeSession) => void;
  onExit: () => void;
  onRestart: () => void;
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function PracticeRunner({ session, onUpdate, onExit, onRestart }: Props) {
  const { user, isFavorite, toggleFavorite, openAuth } = useAuth();
  const question = session.questions[session.currentIndex];
  const feedback = session.results[question.id];
  const [draft, setDraft] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    setDraft(session.answers[question.id] ?? '');
    setRevealed(false);
    setSubmitError('');
  }, [question.id, session.answers]);

  const gradedCount = Object.keys(session.results).length;
  const correctCount = Object.values(session.results).filter((r) => r.isCorrect).length;

  const submitAnswer = async (
    target: Question,
    learnerAnswer: string,
    selfGrade?: 'correct' | 'incorrect',
  ) => {
    if (session.results[target.id] || submitting) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      let result: AttemptFeedback;
      if (user) {
        const res = await api.submitAttempt({
          questionId: target.id,
          learnerAnswer,
          mode: session.mode,
          selfGrade,
        });
        result = {
          isCorrect: res.isCorrect,
          answer: res.answer,
          solutionMd: res.solutionMd,
          inWrongBook: res.inWrongBook,
        };
      } else {
        const isCorrect =
          target.type === 'solution' && selfGrade
            ? selfGrade === 'correct'
            : gradeAnswer(target, learnerAnswer);
        if (isCorrect) removeGuestWrong(target.id);
        else addGuestWrong(target.id);
        result = {
          isCorrect,
          answer: target.answer,
          solutionMd: target.solutionMd,
          inWrongBook: !isCorrect,
        };
      }
      onUpdate({
        ...session,
        answers: { ...session.answers, [target.id]: learnerAnswer },
        results: { ...session.results, [target.id]: result },
      });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : '提交失败，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  const goTo = (index: number) => {
    if (index < 0 || index >= session.questions.length) return;
    onUpdate({ ...session, currentIndex: index });
  };

  const isLast = session.currentIndex === session.questions.length - 1;
  const saved = isFavorite(question.id);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          退出练习（进度已保存）
        </button>
        <div className="flex items-center gap-2 text-xs text-muted">
          <span className="rounded-full bg-surface-soft px-3 py-1 font-medium text-ink">
            {session.mode === 'random' ? '随机练习' : '顺序练习'}
          </span>
          <span>{session.title}</span>
          <button
            type="button"
            onClick={onRestart}
            className="rounded-full border border-line px-3 py-1 hover:text-ink"
          >
            重新出题
          </button>
        </div>
      </div>

      <div className="mt-6 flex items-center gap-4">
        <div className="flex-1">
          <div className="mb-1.5 flex justify-between text-xs text-muted">
            <span>
              第 {session.currentIndex + 1} / {session.questions.length} 题
            </span>
            <span>
              已答 {gradedCount} · 正确 {correctCount}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface-soft">
            <div
              className="accent-gradient h-full rounded-full transition-all duration-300"
              style={{ width: `${(gradedCount / session.questions.length) * 100}%` }}
            />
          </div>
        </div>
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_250px]">
        <article className="card-surface rounded-2xl p-6 sm:p-8">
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
              className={`ml-auto rounded-lg p-1.5 ${saved ? 'text-vermilion' : 'text-muted hover:text-ink'}`}
            >
              <Bookmark className="h-4 w-4" fill={saved ? 'currentColor' : 'none'} />
            </button>
          </div>

          <div className="mt-6 text-base leading-9 text-ink sm:text-lg">
            <RichText text={question.stemMd} />
          </div>

          {question.optionsJson && (
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {question.optionsJson.map((option, index) => {
                const letter = LETTERS[index] ?? String(index + 1);
                const chosen = session.answers[question.id]?.toUpperCase() === letter;
                const isAnswer = question.answer.trim().toUpperCase() === letter;
                let state = 'border-line bg-surface-soft/60 hover:border-accent/40';
                if (feedback) {
                  if (isAnswer) state = 'border-accent bg-accent/10 text-accent';
                  else if (chosen && !feedback.isCorrect) state = 'border-vermilion bg-vermilion/10 text-vermilion';
                  else state = 'border-line opacity-70';
                }
                return (
                  <button
                    key={index}
                    type="button"
                    disabled={Boolean(feedback) || submitting}
                    onClick={() => void submitAnswer(question, letter)}
                    className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm text-ink transition-colors disabled:cursor-default ${state}`}
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-xs font-semibold">
                      {letter}
                    </span>
                    <RichText text={option} />
                    {feedback && isAnswer && <Check className="ml-auto h-4 w-4 shrink-0 text-accent" />}
                  </button>
                );
              })}
            </div>
          )}

          {question.type === 'blank' && (
            <div className="mt-6">
              <label className="mb-2 block text-xs font-medium text-muted">输入你的答案</label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={draft}
                  disabled={Boolean(feedback) || submitting}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !feedback && draft.trim()) {
                      void submitAnswer(question, draft.trim());
                    }
                  }}
                  placeholder="支持数字、表达式或简短文字"
                  className="min-w-0 flex-1 rounded-xl border border-line bg-surface-soft/60 px-4 py-2.5 text-sm text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none disabled:opacity-70"
                />
                {!feedback && (
                  <button
                    type="button"
                    disabled={!draft.trim() || submitting}
                    onClick={() => void submitAnswer(question, draft.trim())}
                    className="accent-gradient rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : '提交答案'}
                  </button>
                )}
              </div>
            </div>
          )}

          {question.type === 'solution' && !feedback && (
            <div className="mt-6 space-y-3">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={3}
                placeholder="先在草稿纸上写出思路，再对照解析自评…"
                className="w-full rounded-xl border border-line bg-surface-soft/60 px-4 py-3 text-sm text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setRevealed(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-accent/30 bg-accent/[0.04] px-4 py-2 text-sm font-medium text-accent hover:bg-accent/[0.08]"
              >
                <Eye className="h-4 w-4" />
                查看答案与解析
              </button>
              {revealed && (
                <div className="rounded-2xl border border-line bg-surface-soft/60 px-4 py-4 text-sm leading-8 text-ink">
                  <div className="mb-2 font-semibold text-accent">
                    参考答案：<RichText text={question.answer} />
                  </div>
                  <RichText text={question.solutionMd} />
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void submitAnswer(question, '对照解析自评', 'correct')}
                      className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-semibold text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      我掌握了
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void submitAnswer(question, '对照解析自评', 'incorrect')}
                      className="inline-flex items-center gap-1.5 rounded-full border border-vermilion/40 bg-vermilion/10 px-4 py-2 text-xs font-semibold text-vermilion"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      需要巩固
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="mt-4 flex items-center gap-2 rounded-xl border border-vermilion/30 bg-vermilion/10 px-3 py-2 text-xs text-vermilion"
            >
              <AlertCircle className="h-3.5 w-3.5" />
              {submitError}
            </div>
          )}

          {feedback && (
            <div className="mt-6 space-y-4">
              <div
                className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold ${
                  feedback.isCorrect
                    ? 'border border-accent/25 bg-accent/[0.07] text-accent'
                    : 'border border-vermilion/25 bg-vermilion/[0.07] text-vermilion'
                }`}
              >
                {feedback.isCorrect ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <XCircle className="h-4 w-4" />
                )}
                {feedback.isCorrect
                  ? '回答正确'
                  : `回答有误 · 已加入${user ? '云端' : '本地'}错题本`}
              </div>
              <div className="rounded-2xl border border-line bg-surface-soft/50 px-5 py-4 text-sm leading-8 text-ink">
                <div className="mb-2 font-semibold text-accent">
                  正确答案：<RichText text={feedback.answer} />
                </div>
                <RichText text={feedback.solutionMd} />
              </div>
            </div>
          )}

          {!user && (
            <p className="mt-5 text-[11px] leading-5 text-muted">
              游客模式：作答记录仅保存在本机，登录后错题与收藏自动合并到云端。
              <button
                type="button"
                onClick={() => openAuth('register')}
                className="ml-1 font-semibold text-accent hover:underline"
              >
                立即登录
              </button>
            </p>
          )}

          <div className="mt-7 flex items-center justify-between border-t border-line pt-5">
            <button
              type="button"
              disabled={session.currentIndex === 0}
              onClick={() => goTo(session.currentIndex - 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-2 text-xs font-medium text-ink disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              上一题
            </button>
            {isLast ? (
              <button
                type="button"
                onClick={() => onUpdate({ ...session, finished: true })}
                className="accent-gradient inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white"
              >
                <ListChecks className="h-3.5 w-3.5" />
                查看本次成绩
              </button>
            ) : (
              <button
                type="button"
                onClick={() => goTo(session.currentIndex + 1)}
                className="accent-gradient inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white"
              >
                下一题
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </article>

        <aside className="card-surface rounded-2xl p-5 lg:sticky lg:top-24">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ink">答题卡</h3>
            <span className="text-[11px] text-muted">
              {gradedCount}/{session.questions.length}
            </span>
          </div>
          <div className="mt-4 grid grid-cols-5 gap-2 lg:grid-cols-5">
            {session.questions.map((item, index) => {
              const res = session.results[item.id];
              const status = res
                ? res.isCorrect
                  ? 'border-accent bg-accent text-white'
                  : 'border-vermilion bg-vermilion text-white'
                : 'border-line bg-surface-soft text-muted hover:border-accent/40';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goTo(index)}
                  title={`第 ${index + 1} 题${res ? (res.isCorrect ? ' · 正确' : ' · 错误') : ' · 未作答'}`}
                  className={`flex h-9 items-center justify-center rounded-lg border text-xs font-semibold transition-all ${status} ${
                    index === session.currentIndex ? 'ring-2 ring-accent/60 ring-offset-2 ring-offset-[var(--surface)]' : ''
                  }`}
                >
                  {index + 1}
                </button>
              );
            })}
          </div>
          <div className="mt-5 space-y-2 border-t border-line pt-4 text-[11px] text-muted">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded border border-accent bg-accent" />
              回答正确
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded border border-vermilion bg-vermilion" />
              回答有误
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded border border-line bg-surface-soft" />
              未作答
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
