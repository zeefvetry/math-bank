import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  KeyRound,
  Loader2,
  Search,
  ShieldCheck,
  ShieldOff,
  UserRound,
} from 'lucide-react';
import { USER_ROLE_LABELS, type AdminUserSummary, type UserRole } from '@math-quest/shared';
import { useAuth } from '../../auth/AuthProvider';
import { api, ApiError, type AdminUserFilters, type AdminUserListResult } from '../../lib/api';
import {
  EmptyBlock,
  ErrorNotice,
  Field,
  LoadingBlock,
  Modal,
  Pagination,
  SuccessNotice,
  compactSelectClass,
  inputClass,
} from './shared';

const PAGE_SIZE = 10;

type FiltersState = AdminUserFilters & { page: number; pageSize: number };

function formatTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value.includes('T') ? value : `${value.replace(' ', 'T')}Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function AdminUsers() {
  const { user: currentUser } = useAuth();
  const [filters, setFilters] = useState<FiltersState>({ page: 1, pageSize: PAGE_SIZE });
  const [searchInput, setSearchInput] = useState('');
  const [data, setData] = useState<AdminUserListResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [resetTarget, setResetTarget] = useState<AdminUserSummary | null>(null);
  const [roleBusy, setRoleBusy] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.admin
      .users(filters)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : '用户列表加载失败');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filters, reloadKey]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const patchFilters = (patch: Partial<FiltersState>) => {
    setFilters((prev) => ({ ...prev, ...patch, page: patch.page ?? 1 }));
  };

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    patchFilters({ q: searchInput.trim() || undefined });
  };

  const toggleRole = async (target: AdminUserSummary) => {
    const nextRole: UserRole = target.role === 'admin' ? 'user' : 'admin';
    setRoleBusy(target.id);
    setError('');
    try {
      await api.admin.setUserRole(target.id, nextRole);
      setNotice(
        nextRole === 'admin'
          ? `已将 ${target.displayName}（${target.email}）设为管理员。`
          : `已取消 ${target.displayName}（${target.email}）的管理员身份。`,
      );
      reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '角色更新失败');
    } finally {
      setRoleBusy('');
    }
  };

  return (
    <div className="space-y-4">
      {notice ? <SuccessNotice message={notice} /> : null}
      {error ? <ErrorNotice message={error} /> : null}

      <div className="card-surface overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-line p-4 sm:p-5">
          <form onSubmit={onSearch} className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="搜索邮箱、昵称或用户 ID…"
              aria-label="搜索用户"
              className={`${inputClass} pl-9`}
            />
          </form>
          <select
            value={filters.role ?? ''}
            onChange={(e) =>
              patchFilters({ role: (e.target.value || undefined) as UserRole | undefined })
            }
            aria-label="按角色筛选"
            className={`${compactSelectClass} min-w-[120px]`}
          >
            <option value="">全部角色</option>
            <option value="user">普通用户</option>
            <option value="admin">管理员</option>
          </select>
        </div>

        {loading && !data ? (
          <LoadingBlock label="正在加载注册用户…" />
        ) : data && data.items.length === 0 ? (
          <div className="px-4 py-6">
            <EmptyBlock title="没有符合条件的用户" detail="调整搜索关键词或角色筛选再试。" />
          </div>
        ) : data ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-surface-soft/60 text-xs text-muted">
                    <th className="px-5 py-2.5 font-medium">用户</th>
                    <th className="px-3 py-2.5 font-medium">角色</th>
                    <th className="px-3 py-2.5 font-medium">注册时间</th>
                    <th className="px-3 py-2.5 font-medium">最近活跃</th>
                    <th className="px-3 py-2.5 font-medium">学习情况</th>
                    <th className="px-5 py-2.5 text-right font-medium">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item) => {
                    const isSelf = item.id === currentUser?.id;
                    const accuracy =
                      item.totalAttempts > 0
                        ? `${Math.round((item.correctAttempts / item.totalAttempts) * 100)}%`
                        : '—';
                    return (
                      <tr
                        key={item.id}
                        className="border-b border-line/60 align-top transition-colors last:border-0 hover:bg-surface-soft/40"
                      >
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/10 text-xs font-semibold text-accent">
                              {(item.displayName || item.email).slice(0, 1).toUpperCase()}
                            </span>
                            <div className="min-w-0">
                              <p className="flex items-center gap-1.5 text-sm font-medium text-ink">
                                <span className="max-w-[160px] truncate">{item.displayName}</span>
                                {isSelf ? (
                                  <span className="rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-medium text-accent">
                                    当前账号
                                  </span>
                                ) : null}
                              </p>
                              <p className="max-w-[220px] truncate font-mono text-[11px] text-muted">
                                {item.email}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              item.role === 'admin'
                                ? 'bg-accent/10 text-accent'
                                : 'bg-surface-soft text-muted'
                            }`}
                          >
                            {item.role === 'admin' ? (
                              <ShieldCheck className="h-3 w-3" />
                            ) : (
                              <UserRound className="h-3 w-3" />
                            )}
                            {USER_ROLE_LABELS[item.role]}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-xs text-muted">
                          {formatTime(item.createdAt)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-xs text-muted">
                          {formatTime(item.lastActiveAt)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-xs leading-5 text-muted">
                          <p>
                            作答 <span className="font-semibold text-ink">{item.totalAttempts}</span>{' '}
                            次 · 正确率 <span className="font-semibold text-ink">{accuracy}</span>
                          </p>
                          <p>
                            错题 {item.wrongCount} · 收藏 {item.favoriteCount}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setResetTarget(item)}
                              disabled={isSelf}
                              title={isSelf ? '当前登录账号请在「修改密码」中修改' : `重置 ${item.displayName} 的密码`}
                              className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-medium text-ink transition-colors hover:border-accent/50 hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <KeyRound className="h-3 w-3" />
                              重置密码
                            </button>
                            <button
                              type="button"
                              onClick={() => void toggleRole(item)}
                              disabled={isSelf || roleBusy === item.id}
                              title={isSelf ? '不能修改自己的管理员身份' : undefined}
                              className={`inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                                item.role === 'admin'
                                  ? 'text-vermilion hover:border-vermilion/50 hover:bg-vermilion/5'
                                  : 'text-ink hover:border-accent/50 hover:text-accent'
                              }`}
                            >
                              {roleBusy === item.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : item.role === 'admin' ? (
                                <ShieldOff className="h-3 w-3" />
                              ) : (
                                <ShieldCheck className="h-3 w-3" />
                              )}
                              {item.role === 'admin' ? '取消管理员' : '设为管理员'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination
              page={data.page}
              pageSize={data.pageSize}
              total={data.total}
              onChange={(page) => patchFilters({ page })}
            />
          </>
        ) : null}
      </div>

      {resetTarget ? (
        <ResetPasswordModal
          user={resetTarget}
          onClose={() => setResetTarget(null)}
          onDone={() => {
            const target = resetTarget;
            setResetTarget(null);
            setNotice(
              `已重置 ${target.displayName}（${target.email}）的密码，原有登录会话已失效，请将新密码告知该用户。`,
            );
            reload();
          }}
        />
      ) : null}
    </div>
  );
}

function ResetPasswordModal({
  user,
  onClose,
  onDone,
}: {
  user: AdminUserSummary;
  onClose: () => void;
  onDone: () => void;
}) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setError('新密码至少 8 位，且需同时包含字母和数字');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('两次输入的密码不一致');
      return;
    }
    setSubmitting(true);
    try {
      await api.admin.resetUserPassword(user.id, newPassword);
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '重置失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title="重置用户密码"
      subtitle={`目标用户：${user.displayName}（${user.email}）`}
      onClose={onClose}
      widthClass="max-w-md"
    >
      <form onSubmit={submit} className="space-y-3.5">
        <Field label="新密码" hint="至少 8 位，含字母与数字">
          <input
            type="text"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            maxLength={128}
            autoComplete="off"
            placeholder="设置新密码"
            className={inputClass}
          />
        </Field>
        <Field label="确认新密码">
          <input
            type="text"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            maxLength={128}
            autoComplete="off"
            placeholder="再输入一次新密码"
            className={inputClass}
          />
        </Field>
        <p className="text-[11px] leading-5 text-muted">
          重置后该用户在所有设备上的登录会话会立即失效，需要使用新密码重新登录；请通过可靠方式把新密码告知用户。
        </p>
        {error ? <ErrorNotice message={error} /> : null}
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-xl border border-line bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-soft disabled:opacity-50"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="accent-gradient inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
            确认重置
          </button>
        </div>
      </form>
    </Modal>
  );
}
