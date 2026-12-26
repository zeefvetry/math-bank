import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Dices,
  ListOrdered,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { Difficulty, KnowledgePoint, Question, QuestionType } from '@math-quest/shared';
import { useAuth } from '../auth/AuthProvider';
import { PracticeRunner } from '../components/PracticeRunner';
import { api, ApiError } from '../lib/api';
import {
  loadPracticeSession,
  savePracticeSession,
  shuffleQuestions,
  type PracticeSession,
} from '../lib/practice-storage';
import { navigate } from '../lib/router';

interface Config {
  kpId: string;
  type: QuestionType | '';
  difficulty: Difficulty | '';
  count: number;
  mode: 'sequence' | 'random';
}

const DEFAULT_CONFIG: Config = {
  kpId: '',
  type: '',
  difficulty: '',
  count: 10,
  mode: 'sequence',
};

export function PracticePage() {
  const { user } = useAuth();
  const [session, setSession] = useState<PracticeSession | null>(() => loadPracticeSession());
  const [savedSession] = useState<PracticeSession | null>(() => loadPracticeSession());
  const [config, setConfig] = useState<Config>(DEFAULT_CONFIG);
  const [knowledgePoints, setKnowledgePoints] = useState<KnowledgePoint[]>([]);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState('');

  useEffect(() => {
    api
      .knowledgePoints()
      .then(setKnowledgePoints)
      .catch(() => setKnowledgePoints([]));
  }, []);

  useEffect(() => {
    savePracticeSession(session);
  }, [session]);

  const start = async (override?: { questions: Question[]; title: string; mode: 'sequence' | 'random' }) => {
    setStartError('');
    setStarting(true);
    try {
      let questions: Question[];
      let title: string;
      let mode: 'sequence' | 'random';
      let filters: PracticeSession['filters'] = {};
      if (override) {
        questions = override.questions;
        title = override.title;
        mode = override.mode;
      } else {
        const payload = await api.questions({
          kpId: config.kpId || undefined,
          type: config.type || undefined,
          difficulty: config.difficulty || undefined,
          page: 1,
          pageSize: 50,
        });
        questions = payload.items.slice(0, config.count);
        if (!questions.length) {
          setStartError('当前筛选条件下没有题目，请调整范围后重试');
          return;
        }
        mode = config.mode;
        filters = {
          kpId: config.kpId || undefined,
          type: config.type || undefined,
          difficulty: config.difficulty || undefined,
        };
        const kpName = knowledgePoints.find((kp) => kp.id === config.kpId)?.name;
        title = kpName ? `${kpName} · 专项练习` : '综合练习';
      }
      const ordered = mode === 'random' ? shuffleQuestions(questions) : questions;
      const next: PracticeSession = {
        id: crypto.randomUUID(),
        mode,
        questions: ordered,
        answers: {},
        results: {},
        currentIndex: 0,
        finished: false,
        startedAt: new Date().toISOString(),
        title,
        filters,
      };
      setSession(next);
    } catch (err) {
      setStartError(err instanceof ApiError ? err.message : '题库加载失败，请稍后重试');
    } finally {
      setStarting(false);
    }
  };

  if (session && !session.finished) {
    return (
      <div className="grid-paper min-h-[calc(100vh-4rem)]">
        <PracticeRunner
          session={session}
          onUpdate={setSession}
          onExit={() => navigate('/')}
          onRestart={() => setSession(null)}
        />
      </div>
    );
  }

  if (session && session.finished) {
    const results = Object.values(session.results);
    const correct = results.filter((r) => r.isCorrect).length;
    const total = results.length;
    const accuracy = total ? Math.round((correct / total) * 100) : 0;
    return (
      <div className="grid-paper min-h-[calc(100vh-4rem)]">
        <div className="mx-auto max-w-xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="card-surface rounded-3xl p-8 text-center sm:p-10">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-accent/10 text-accent">
              <Sparkles className="h-8 w-8" />
            </div>
            <p className="mt-5 text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              Practice Complete
            </p>
            <h1 className="mt-2 font-serif text-3xl font-semibold text-ink">本次练习完成</h1>
            <p className="mt-2 text-sm text-muted">{session.title} · {session.mode === 'random' ? '随机' : '顺序'}模式</p>

            <div className="mt-8 grid grid-cols-3 gap-3">
              <div className="rounded-2xl bg-surface-soft px-3 py-4">
                <p className="font-serif text-2xl font-semibold text-accent">{accuracy}%</p>
                <p className="mt-1 text-[11px] text-muted">正确率</p>
              </div>
              <div className="rounded-2xl bg-surface-soft px-3 py-4">
                <p className="flex items-center justify-center gap-1 font-serif text-2xl font-semibold text-accent">
                  <CheckCircle2 className="h-5 w-5" />
                  {correct}
                </p>
                <p className="mt-1 text-[11px] text-muted">答对题数</p>
              </div>
              <div className="rounded-2xl bg-surface-soft px-3 py-4">
                <p className="flex items-center justify-center gap-1 font-serif text-2xl font-semibold text-vermilion">
                  <XCircle className="h-5 w-5" />
                  {total - correct}
                </p>
                <p className="mt-1 text-[11px] text-muted">待巩固</p>
              </div>
            </div>

            {total - correct > 0 && (
              <p className="mt-5 text-xs leading-6 text-muted">
                错题已自动归集到{user ? '云端' : '本地'}错题本，建议在「错题本」中复盘重练。
              </p>
            )}

            <div className="mt-8 flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setSession(null)}
                className="accent-gradient inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-semibold text-white"
              >
                <RotateCcw className="h-4 w-4" />
                再练一组
              </button>
              <button
                type="button"
                onClick={() => navigate('/library?tab=wrong')}
                className="rounded-full border border-line bg-surface px-5 py-2.5 text-sm font-medium text-ink hover:border-accent/40"
              >
                查看错题本
              </button>
              <button
                type="button"
                onClick={() => navigate('/stats')}
                className="rounded-full border border-line bg-surface px-5 py-2.5 text-sm font-medium text-ink hover:border-accent/40"
              >
                学习统计
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid-paper min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Practice Mode</p>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          开始刷题
        </h1>
        <p className="mt-2 text-sm text-muted">
          选择练习范围与顺序，即时判分、自动归集错题，进度实时保存。
        </p>

        {savedSession && !savedSession.finished && (
          <div className="card-surface mt-7 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-accent/30 p-5">
            <div>
              <p className="text-sm font-semibold text-ink">
                发现未完成的练习：{savedSession.title}
              </p>
              <p className="mt-1 text-xs text-muted">
                已完成 {Object.keys(savedSession.results).length} / {savedSession.questions.length} 题
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSession(savedSession)}
              className="accent-gradient inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white"
            >
              <Play className="h-3.5 w-3.5" />
              继续练习
            </button>
          </div>
        )}

        <div className="card-surface mt-7 space-y-6 rounded-3xl p-6 sm:p-8">
          <div>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
              <BookOpen className="h-4 w-4 text-accent" />
              练习范围
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block">
                <span className="mb-1.5 block text-xs text-muted">知识板块</span>
                <select
                  value={config.kpId}
                  onChange={(e) => setConfig((c) => ({ ...c, kpId: e.target.value }))}
                  className="w-full rounded-xl border border-line bg-surface-soft/60 px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  <option value="">全部板块</option>
                  {knowledgePoints.map((kp) => (
                    <option key={kp.id} value={kp.id}>
                      {kp.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs text-muted">题型</span>
                <select
                  value={config.type}
                  onChange={(e) => setConfig((c) => ({ ...c, type: e.target.value as Config['type'] }))}
                  className="w-full rounded-xl border border-line bg-surface-soft/60 px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  <option value="">全部题型</option>
                  <option value="choice">选择题</option>
                  <option value="blank">填空题</option>
                  <option value="solution">解答题</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs text-muted">难度</span>
                <select
                  value={config.difficulty}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, difficulty: e.target.value as Config['difficulty'] }))
                  }
                  className="w-full rounded-xl border border-line bg-surface-soft/60 px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  <option value="">全部难度</option>
                  <option value="basic">基础</option>
                  <option value="intermediate">进阶</option>
                  <option value="challenge">压轴</option>
                </select>
              </label>
            </div>
          </div>

          <div>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
              <Dices className="h-4 w-4 text-accent" />
              出题方式
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  { value: 'sequence', label: '顺序练习', icon: ListOrdered, desc: '由浅入深，按章节顺序推进' },
                  { value: 'random', label: '随机练习', icon: Dices, desc: '打乱题序，检验真实掌握度' },
                ] as const
              ).map(({ value, label, icon: Icon, desc }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setConfig((c) => ({ ...c, mode: value }))}
                  className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                    config.mode === value
                      ? 'border-accent bg-accent/[0.06]'
                      : 'border-line bg-surface-soft/40 hover:border-accent/40'
                  }`}
                >
                  <Icon className={`mt-0.5 h-5 w-5 ${config.mode === value ? 'text-accent' : 'text-muted'}`} />
                  <div>
                    <p className="text-sm font-semibold text-ink">{label}</p>
                    <p className="mt-0.5 text-xs text-muted">{desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <h2 className="mb-3 text-sm font-semibold text-ink">题量</h2>
            <div className="flex flex-wrap gap-2">
              {[5, 10, 15, 20].map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => setConfig((c) => ({ ...c, count }))}
                  className={`rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
                    config.count === count
                      ? 'border-accent bg-accent text-white'
                      : 'border-line bg-surface text-muted hover:text-ink'
                  }`}
                >
                  {count} 题
                </button>
              ))}
            </div>
          </div>

          {startError && (
            <p role="alert" className="text-xs text-vermilion">
              {startError}
            </p>
          )}

          <button
            type="button"
            disabled={starting}
            onClick={() => void start()}
            className="accent-gradient inline-flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 disabled:opacity-60"
          >
            {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            开始练习
            {!starting && <ArrowRight className="h-4 w-4" />}
          </button>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => navigate('/library?tab=wrong')}
            className="card-surface flex items-center justify-between rounded-2xl p-4 text-left transition-colors hover:border-accent/40"
          >
            <div>
              <p className="text-sm font-semibold text-ink">错题本</p>
              <p className="mt-0.5 text-xs text-muted">复盘自动归集的薄弱题</p>
            </div>
            <ArrowRight className="h-4 w-4 text-accent" />
          </button>
          <button
            type="button"
            onClick={() => navigate('/stats')}
            className="card-surface flex items-center justify-between rounded-2xl p-4 text-left transition-colors hover:border-accent/40"
          >
            <div>
              <p className="text-sm font-semibold text-ink">学习统计</p>
              <p className="mt-0.5 text-xs text-muted">正确率、趋势与知识点掌握度</p>
            </div>
            <BarChart3 className="h-4 w-4 text-accent" />
          </button>
        </div>
      </div>
    </div>
  );
}
