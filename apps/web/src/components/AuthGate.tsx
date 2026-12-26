import { BookOpenCheck, Lock, LogIn, UserPlus } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';

export function AuthGate() {
  const { openAuth } = useAuth();

  return (
    <div className="grid-paper min-h-[calc(100vh-4rem)]">
      <div className="mx-auto flex max-w-2xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="card-surface relative w-full overflow-hidden rounded-3xl p-8 text-center sm:p-12">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,var(--glow),transparent_65%)]" />
          <div className="relative">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-accent/10 text-accent">
              <Lock className="h-8 w-8" />
            </div>
            <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              Members Only
            </p>
            <h1 className="mt-2 font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              登录后解锁题库与刷题
            </h1>
            <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-muted">
              题库、方法卡片、刷题模式、错题本与学习统计仅对注册用户开放。登录后，你的收藏、作答记录与错题会自动同步到账号。
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => openAuth('login')}
                className="accent-gradient inline-flex w-full items-center justify-center gap-2 rounded-full px-7 py-3 text-sm font-semibold text-white shadow-[var(--shadow-sm)] transition-transform hover:-translate-y-0.5 sm:w-auto"
              >
                <LogIn className="h-4 w-4" />
                登录
              </button>
              <button
                type="button"
                onClick={() => openAuth('register')}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-line bg-surface px-7 py-3 text-sm font-semibold text-ink transition-colors hover:border-accent/40 sm:w-auto"
              >
                <UserPlus className="h-4 w-4" />
                注册账号
              </button>
            </div>
            <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-muted">
              <BookOpenCheck className="h-3.5 w-3.5 text-accent" />
              注册只需邮箱与密码
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
