import { useState, type FormEvent } from 'react';
import {
  FileText,
  KeyRound,
  LayoutDashboard,
  Lightbulb,
  Loader2,
  ShieldCheck,
  Upload,
  Users,
} from 'lucide-react';
import { USER_ROLE_LABELS } from '@math-quest/shared';
import { useAuth } from '../auth/AuthProvider';
import { ChangePasswordForm } from '../components/ChangePasswordForm';
import { api, ApiError } from '../lib/api';
import { AdminImport } from './admin/AdminImport';
import { AdminMethods } from './admin/AdminMethods';
import { AdminOverview } from './admin/AdminOverview';
import { AdminQuestions } from './admin/AdminQuestions';
import { AdminUsers } from './admin/AdminUsers';
import { ErrorNotice, LoadingBlock, inputClass, type AdminTab } from './admin/shared';

const TABS: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: '概览', icon: LayoutDashboard },
  { id: 'questions', label: '题目管理', icon: FileText },
  { id: 'import', label: '批量导入', icon: Upload },
  { id: 'methods', label: '方法卡片', icon: Lightbulb },
  { id: 'users', label: '注册用户', icon: Users },
  { id: 'password', label: '修改密码', icon: KeyRound },
];

function tabFromHash(): AdminTab {
  const hash = window.location.hash;
  const index = hash.indexOf('?');
  if (index === -1) return 'overview';
  const requested = new URLSearchParams(hash.slice(index + 1)).get('tab');
  return TABS.some((item) => item.id === requested) ? (requested as AdminTab) : 'overview';
}

export function AdminPage() {
  const { user, loading, openAuth, refreshUser } = useAuth();
  const [tab, setTabState] = useState<AdminTab>(tabFromHash);

  const setTab = (next: AdminTab) => {
    setTabState(next);
    const nextHash = next === 'overview' ? '#/admin' : `#/admin?tab=${next}`;
    window.history.replaceState(null, '', nextHash);
  };
  const [overviewKey, setOverviewKey] = useState(0);
  const [setupKey, setSetupKey] = useState('');
  const [activating, setActivating] = useState(false);
  const [activateError, setActivateError] = useState('');

  const activate = async (e: FormEvent) => {
    e.preventDefault();
    setActivateError('');
    if (!setupKey.trim()) {
      setActivateError('请输入管理员激活码');
      return;
    }
    setActivating(true);
    try {
      await api.admin.setup(setupKey.trim());
      setSetupKey('');
      await refreshUser();
    } catch (err) {
      setActivateError(err instanceof ApiError ? err.message : '激活失败，请稍后重试');
    } finally {
      setActivating(false);
    }
  };

  return (
    <div className="grid-paper min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Admin Console</p>
            <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              管理后台
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
              编辑与发布题库内容、维护方法卡片、查看注册用户信息与管理密码。
            </p>
          </div>
          {user?.role === 'admin' ? (
            <div className="flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs text-muted">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent/10 text-accent">
                <ShieldCheck className="h-3 w-3" />
              </span>
              <span className="max-w-[190px] truncate">{user.email}</span>
              <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-medium text-accent">
                {USER_ROLE_LABELS[user.role]}
              </span>
            </div>
          ) : null}
        </div>

        {loading ? (
          <LoadingBlock label="正在检查登录状态…" />
        ) : !user ? (
          <div className="card-surface mx-auto mt-8 max-w-lg rounded-3xl p-8 text-center sm:p-10">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 text-accent">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <h2 className="mt-5 font-serif text-xl font-semibold text-ink">请先登录管理员账号</h2>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-7 text-muted">
              管理后台只对管理员开放。请先登录或注册账号，再使用管理员激活码开通权限。
            </p>
            <button
              type="button"
              onClick={() => openAuth('login')}
              className="accent-gradient mt-6 rounded-full px-6 py-2.5 text-sm font-semibold text-white"
            >
              登录 / 注册
            </button>
          </div>
        ) : user.role !== 'admin' ? (
          <div className="card-surface mx-auto mt-8 max-w-lg rounded-3xl p-8 sm:p-10">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent/10 text-accent">
                <KeyRound className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-serif text-xl font-semibold text-ink">激活管理员权限</h2>
                <p className="mt-0.5 text-xs text-muted">
                  当前账号：{user.email}（{USER_ROLE_LABELS[user.role]}）
                </p>
              </div>
            </div>

            <p className="mt-4 text-sm leading-7 text-muted">
              请输入部署时生成的管理员激活码。它可以在 Cloudflare 的 Workers 构建 / 部署日志中搜索
              <code className="mx-1 rounded bg-surface-soft px-1.5 py-0.5 text-[12px] text-accent">
                管理员激活码
              </code>
              找到；激活一次后，该账号将长期拥有管理后台权限。
            </p>

            <form onSubmit={activate} className="mt-5 space-y-3">
              <input
                type="text"
                value={setupKey}
                onChange={(e) => setSetupKey(e.target.value)}
                placeholder="输入管理员激活码"
                autoComplete="off"
                aria-label="管理员激活码"
                className={`${inputClass} font-mono`}
              />
              {activateError ? <ErrorNotice message={activateError} /> : null}
              <button
                type="submit"
                disabled={activating}
                className="accent-gradient inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {activating ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                激活管理员
              </button>
            </form>

            <p className="mt-4 text-[11px] leading-5 text-muted">
              本地预览默认激活码为
              <code className="mx-1 rounded bg-surface-soft px-1.5 py-0.5 text-ink">mathquest-dev-admin</code>
              ；线上激活码每次部署自动生成并写入 Worker Secret。
            </p>
          </div>
        ) : (
          <>
            <nav
              className="mt-6 flex gap-1 overflow-x-auto rounded-2xl border border-line bg-surface p-1.5"
              aria-label="管理后台导航"
            >
              {TABS.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-accent/10 text-accent'
                        : 'text-muted hover:bg-surface-soft hover:text-ink'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>

            <div className="mt-6">
              {tab === 'overview' ? (
                <AdminOverview refreshKey={overviewKey} onNavigate={setTab} />
              ) : null}
              {tab === 'questions' ? (
                <AdminQuestions onChanged={() => setOverviewKey((key) => key + 1)} />
              ) : null}
              {tab === 'import' ? (
                <AdminImport
                  onChanged={() => setOverviewKey((key) => key + 1)}
                  onNavigate={setTab}
                />
              ) : null}
              {tab === 'methods' ? (
                <AdminMethods onChanged={() => setOverviewKey((key) => key + 1)} />
              ) : null}
              {tab === 'users' ? <AdminUsers /> : null}
              {tab === 'password' ? (
                <div className="card-surface max-w-lg rounded-2xl p-5 sm:p-6">
                  <h2 className="font-serif text-lg font-semibold text-ink">修改我的登录密码</h2>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    修改后，其他设备上的登录会话会自动失效，当前设备保持登录。
                  </p>
                  <div className="mt-4">
                    <ChangePasswordForm />
                  </div>
                </div>
              ) : null}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
