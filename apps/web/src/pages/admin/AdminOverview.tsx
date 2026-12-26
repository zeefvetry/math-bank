import { useEffect, useState } from 'react';
import {
  Bookmark,
  FileText,
  Lightbulb,
  NotebookPen,
  Target,
  TriangleAlert,
  Users,
} from 'lucide-react';
import type { AdminOverview as OverviewData } from '@math-quest/shared';
import { api } from '../../lib/api';
import { ErrorNotice, LoadingBlock, type AdminTab } from './shared';

function MetricCard({
  label,
  value,
  sub,
  icon,
  onClick,
}: {
  label: string;
  value: number | string;
  sub?: string;
  icon: React.ReactNode;
  onClick?: () => void;
}) {
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`card-surface rounded-2xl p-5 text-left transition-colors ${
        onClick ? 'hover:border-accent/50 hover:bg-accent/[0.03]' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-muted">{label}</span>
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent/10 text-accent">
          {icon}
        </span>
      </div>
      <p className="mt-3 font-serif text-3xl font-semibold tracking-tight text-ink">{value}</p>
      {sub ? <p className="mt-1 text-xs text-muted">{sub}</p> : null}
    </Comp>
  );
}

export function AdminOverview({
  refreshKey,
  onNavigate,
}: {
  refreshKey: number;
  onNavigate: (tab: AdminTab) => void;
}) {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.admin
      .overview()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : '概览加载失败');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  if (loading && !data) return <LoadingBlock label="正在统计站点数据…" />;
  if (error && !data) return <ErrorNotice message={error} />;
  if (!data) return null;

  return (
    <div className="space-y-5">
      {data.questions.draft + data.methods.draft > 0 ? (
        <div className="card-surface flex flex-wrap items-center gap-2.5 rounded-2xl border-amber-500/30 bg-amber-500/[0.05] px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
          <TriangleAlert className="h-4 w-4 shrink-0" />
          <span>
            当前有 <strong>{data.questions.draft}</strong> 道题目草稿、
            <strong>{data.methods.draft}</strong> 张方法卡片草稿尚未发布，用户端不可见。
          </span>
          <button
            type="button"
            onClick={() => onNavigate(data.questions.draft > 0 ? 'questions' : 'methods')}
            className="ml-auto rounded-lg border border-amber-500/40 px-2.5 py-1 text-xs font-medium text-amber-800 transition-colors hover:bg-amber-500/10 dark:text-amber-200"
          >
            去处理
          </button>
        </div>
      ) : null}

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        <MetricCard
          label="注册用户"
          value={data.users}
          sub={`其中管理员 ${data.admins} 人`}
          icon={<Users className="h-4 w-4" />}
          onClick={() => onNavigate('users')}
        />
        <MetricCard
          label="题目总数"
          value={data.questions.total}
          sub={`已发布 ${data.questions.published} · 草稿 ${data.questions.draft}`}
          icon={<FileText className="h-4 w-4" />}
          onClick={() => onNavigate('questions')}
        />
        <MetricCard
          label="方法卡片"
          value={data.methods.total}
          sub={`已发布 ${data.methods.published} · 草稿 ${data.methods.draft}`}
          icon={<Lightbulb className="h-4 w-4" />}
          onClick={() => onNavigate('methods')}
        />
        <MetricCard
          label="累计作答"
          value={data.attempts}
          sub="全部用户提交的作答次数"
          icon={<Target className="h-4 w-4" />}
        />
        <MetricCard
          label="错题本条目"
          value={data.wrongBook}
          sub="所有用户的错题记录总数"
          icon={<NotebookPen className="h-4 w-4" />}
        />
        <MetricCard
          label="收藏记录"
          value={data.favorites}
          sub="所有用户的题目收藏总数"
          icon={<Bookmark className="h-4 w-4" />}
        />
      </div>

      <div className="card-surface rounded-2xl px-5 py-4 text-xs leading-6 text-muted">
        <p className="font-medium text-ink">内容发布规则</p>
        <p className="mt-1">
          新建的题目与方法卡片默认保存为<strong className="text-ink">草稿</strong>，仅管理员可见；点击「发布」后才会出现在公开题库 / 方法卡片页。
          下架（转为草稿）不会删除已有用户的学习记录，但用户端不再展示该内容。
        </p>
      </div>
    </div>
  );
}
