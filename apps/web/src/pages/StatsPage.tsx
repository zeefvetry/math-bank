import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Bookmark,
  CheckCircle2,
  Loader2,
  Target,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { api, ApiError, type UserStats } from '../lib/api';
import { navigate } from '../lib/router';

function lastSevenDays(): string[] {
  const days: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

export function StatsPage() {
  const { user, openAuth } = useAuth();
  const [stats, setStats] = useState<UserStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError('');
    api
      .stats()
      .then((data) => {
        if (active) setStats(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : '统计加载失败');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  return (
    <div className="grid-paper min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Learning Analytics</p>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          学习统计
        </h1>
        <p className="mt-2 text-sm text-muted">用数据看清进步轨迹与知识薄弱点。</p>

        {!user ? (
          <div className="card-surface mt-7 rounded-3xl p-10 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 text-accent">
              <BarChart3 className="h-7 w-7" />
            </div>
            <h2 className="mt-5 font-serif text-xl font-semibold text-ink">登录后查看学习报告</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-muted">
              正确率、7 日趋势与知识点掌握度会随每次作答实时更新。
            </p>
            <button
              type="button"
              onClick={() => openAuth('login')}
              className="accent-gradient mt-6 rounded-full px-6 py-2.5 text-sm font-semibold text-white"
            >
              登录 / 注册
            </button>
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted">
            <Loader2 className="h-4 w-4 animate-spin text-accent" />
            正在生成统计…
          </div>
        ) : error ? (
          <div className="card-surface mt-7 flex items-center gap-2 rounded-2xl p-5 text-sm text-vermilion">
            <AlertCircle className="h-4 w-4" />
            {error}
          </div>
        ) : !stats || stats.totalAttempts === 0 ? (
          <div className="card-surface mt-7 rounded-3xl py-16 text-center">
            <p className="font-serif text-lg font-semibold text-ink">还没有作答记录</p>
            <p className="mt-2 text-sm text-muted">完成第一组练习后，这里会展示你的学习画像。</p>
            <button
              type="button"
              onClick={() => navigate('/practice')}
              className="accent-gradient mt-6 inline-flex items-center gap-1.5 rounded-full px-6 py-2.5 text-sm font-semibold text-white"
            >
              开始刷题
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="mt-8 space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {(
                [
                  { label: '累计作答', value: `${stats.totalAttempts} 题`, icon: Target, color: 'text-accent' },
                  { label: '总正确率', value: `${Math.round(stats.accuracy * 100)}%`, icon: CheckCircle2, color: 'text-accent' },
                  { label: '待巩固错题', value: `${stats.wrongCount} 题`, icon: XCircle, color: 'text-vermilion' },
                  { label: '收藏题目', value: `${stats.favoriteCount} 题`, icon: Bookmark, color: 'text-accent-2' },
                ] as const
              ).map(({ label, value, icon: Icon, color }) => (
                <div key={label} className="card-surface rounded-2xl p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted">{label}</span>
                    <Icon className={`h-4 w-4 ${color}`} />
                  </div>
                  <p className="mt-3 font-serif text-2xl font-semibold text-ink">{value}</p>
                </div>
              ))}
            </div>

            <section className="card-surface rounded-2xl p-6 sm:p-7">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-accent" />
                <h2 className="text-sm font-semibold text-ink">近 7 日作答趋势</h2>
              </div>
              <div className="mt-6 flex h-40 items-end justify-between gap-2 sm:gap-4">
                {lastSevenDays().map((day) => {
                  const row = stats.daily.find((d) => d.day === day);
                  const total = row?.total ?? 0;
                  const correct = row?.correct ?? 0;
                  const max = Math.max(1, ...stats.daily.map((d) => d.total));
                  return (
                    <div key={day} className="flex flex-1 flex-col items-center gap-2">
                      <div className="flex h-32 w-full items-end justify-center">
                        <div
                          className="relative flex w-full max-w-10 flex-col justify-end overflow-hidden rounded-t-lg bg-surface-soft"
                          style={{ height: `${total ? Math.max(12, (total / max) * 100) : 4}%` }}
                          title={`${day}：作答 ${total} 题，正确 ${correct} 题`}
                        >
                          {total > 0 && (
                            <div
                              className="accent-gradient w-full"
                              style={{ height: `${(correct / total) * 100}%` }}
                            />
                          )}
                        </div>
                      </div>
                      <span className="text-[10px] text-muted">{day.slice(5)}</span>
                    </div>
                  );
                })}
              </div>
              <p className="mt-3 text-[11px] text-muted">
                柱高表示当日作答量，蓝色部分表示答对题数。
              </p>
            </section>

            <section className="card-surface rounded-2xl p-6 sm:p-7">
              <h2 className="text-sm font-semibold text-ink">知识点掌握度</h2>
              <div className="mt-5 space-y-4">
                {stats.byTopic.map((topic) => {
                  const pct = topic.total ? Math.round((topic.correct / topic.total) * 100) : 0;
                  return (
                    <div key={topic.id}>
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="font-medium text-ink">{topic.name}</span>
                        <span className="text-muted">
                          {topic.correct}/{topic.total} · {pct}%
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-surface-soft">
                        <div
                          className={`h-full rounded-full transition-all ${
                            pct >= 80 ? 'bg-accent' : pct >= 50 ? 'bg-accent-2' : 'bg-vermilion'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate('/practice')}
                className="accent-gradient rounded-full px-5 py-2.5 text-sm font-semibold text-white"
              >
                继续刷题
              </button>
              <button
                type="button"
                onClick={() => navigate('/library?tab=wrong')}
                className="rounded-full border border-line bg-surface px-5 py-2.5 text-sm font-medium text-ink hover:border-accent/40"
              >
                复盘错题
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
