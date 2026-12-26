import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Check,
  Loader2,
  Play,
  Trash2,
} from 'lucide-react';
import type { Question } from '@math-quest/shared';
import { useAuth } from '../auth/AuthProvider';
import { RichText } from '../components/RichText';
import { api, ApiError } from '../lib/api';
import { savePracticeSession } from '../lib/practice-storage';
import { navigate } from '../lib/router';

type Tab = 'wrong' | 'favorites';
type LibraryItem = Question & { addedAt: string; reviewCount?: number };

export function LibraryPage({ initialTab = 'wrong' }: { initialTab?: Tab }) {
  const { user, openAuth, toggleFavorite } = useAuth();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  useEffect(() => setTab(initialTab), [initialTab]);

  const load = useCallback(async () => {
    if (!user) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = tab === 'wrong' ? await api.wrongBook() : await api.favorites();
      setItems(data as LibraryItem[]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '加载失败');
    } finally {
      setLoading(false);
    }
  }, [tab, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const remove = async (item: LibraryItem) => {
    setBusyId(item.id);
    try {
      if (tab === 'wrong') {
        await api.removeWrongBook(item.id);
      } else {
        await toggleFavorite(item.id);
      }
      setItems((prev) => prev.filter((q) => q.id !== item.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败');
    } finally {
      setBusyId('');
    }
  };

  const review = async (item: LibraryItem) => {
    setBusyId(item.id);
    try {
      await api.reviewWrongBook(item.id);
      setItems((prev) =>
        prev.map((q) =>
          q.id === item.id ? { ...q, reviewCount: (q.reviewCount ?? 0) + 1 } : q,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败');
    } finally {
      setBusyId('');
    }
  };

  const practiceWrong = () => {
    if (!items.length) return;
    savePracticeSession({
      id: crypto.randomUUID(),
      mode: 'random',
      questions: items,
      answers: {},
      results: {},
      currentIndex: 0,
      finished: false,
      startedAt: new Date().toISOString(),
      title: '错题重练',
      filters: {},
    });
    navigate('/practice');
  };

  return (
    <div className="grid-paper min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">My Library</p>
            <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              我的题库
            </h1>
            <p className="mt-2 text-sm text-muted">错题复盘与收藏管理，按账号独立保存。</p>
          </div>
          {user && tab === 'wrong' && items.length > 0 && (
            <button
              type="button"
              onClick={practiceWrong}
              className="accent-gradient inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-semibold text-white"
            >
              <Play className="h-4 w-4" />
              重练全部错题
            </button>
          )}
        </div>

        <div className="mt-7 inline-flex gap-1 rounded-xl bg-surface-soft p-1">
          {(
            [
              { value: 'wrong', label: '错题本', icon: BookOpen },
              { value: 'favorites', label: '收藏夹', icon: Bookmark },
            ] as const
          ).map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setTab(value);
                navigate(`/library?tab=${value}`);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                tab === value ? 'bg-surface text-ink shadow-[var(--shadow-sm)]' : 'text-muted hover:text-ink'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>

        {!user ? (
          <div className="card-surface mt-7 rounded-3xl p-10 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 text-accent">
              <BookOpen className="h-7 w-7" />
            </div>
            <h2 className="mt-5 font-serif text-xl font-semibold text-ink">登录后查看{ tab === 'wrong' ? '错题本' : '收藏夹' }</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-muted">
              游客期间收藏与错题会保存在本机，注册或登录后自动合并到云端，并跨设备同步。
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
            正在加载…
          </div>
        ) : error ? (
          <div className="card-surface mt-7 flex items-center justify-between gap-3 rounded-2xl p-5 text-sm text-vermilion">
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="h-4 w-4" />
              {error}
            </span>
            <button
              type="button"
              onClick={() => void load()}
              className="rounded-lg border border-line px-3 py-1.5 text-xs text-ink"
            >
              重试
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="card-surface mt-7 rounded-3xl py-16 text-center">
            <p className="font-serif text-lg font-semibold text-ink">
              {tab === 'wrong' ? '错题本还是空的' : '还没有收藏题目'}
            </p>
            <p className="mt-2 text-sm text-muted">
              {tab === 'wrong'
                ? '刷题答错后会自动收进这里，方便集中复盘。'
                : '在题库或题目详情中点击收藏即可加入。'}
            </p>
            <button
              type="button"
              onClick={() => navigate('/bank')}
              className="mt-5 rounded-full border border-line px-5 py-2 text-sm font-medium text-ink hover:border-accent/40"
            >
              前往题库
            </button>
          </div>
        ) : (
          <div className="mt-7 space-y-4">
            {items.map((item) => (
              <article key={item.id} className="card-surface rounded-2xl p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-accent/10 px-2 py-0.5 text-[11px] font-medium text-accent">
                    {item.kpName}
                  </span>
                  <span className="text-[11px] text-muted">
                    {tab === 'wrong'
                      ? `收录于 ${item.addedAt.slice(0, 10)} · 复习 ${item.reviewCount ?? 0} 次`
                      : `收藏于 ${item.addedAt.slice(0, 10)}`}
                  </span>
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void remove(item)}
                    title={tab === 'wrong' ? '移出错题本' : '取消收藏'}
                    className="ml-auto rounded-lg p-1.5 text-muted transition-colors hover:bg-vermilion/10 hover:text-vermilion disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-3 text-[15px] leading-8 text-ink">
                  <RichText text={item.stemMd} />
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line/70 pt-3.5">
                  {tab === 'wrong' && (
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void review(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface-soft px-3 py-1.5 text-xs font-medium text-ink hover:border-accent/40 disabled:opacity-40"
                    >
                      <Check className="h-3.5 w-3.5" />
                      已复习一次
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => navigate(`/questions/${item.id}`)}
                    className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-accent"
                  >
                    查看详情与解析
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
