import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowRight, Loader2, Lock, Mail, User, X } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { acceptLegal, hasAcceptedLegal } from '../lib/legal';
import { getTurnstileToken } from '../lib/turnstile';
import { BrandMark } from './BrandMark';
import { LegalConsent } from './LegalConsent';

export function AuthModal() {
  const { authOpen, authMode, closeAuth, login, register, openAuth } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>(authMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [agreed, setAgreed] = useState(hasAcceptedLegal);
  const [consentError, setConsentError] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (authOpen) {
      setMode(authMode);
      setError('');
      setAgreed(hasAcceptedLegal());
      setConsentError(false);
    }
  }, [authOpen, authMode]);

  useEffect(() => {
    if (!authOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuth();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [authOpen, closeAuth]);

  if (!authOpen) return null;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!agreed) {
      setConsentError(true);
      return;
    }
    setSubmitting(true);
    try {
      const turnstileToken = await getTurnstileToken();
      if (mode === 'login') {
        await login(email.trim(), password, turnstileToken);
      } else {
        await register(email.trim(), password, displayName.trim() || undefined, turnstileToken);
      }
      acceptLegal();
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setError('');
    openAuth(next);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
      onClick={closeAuth}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="card-surface relative w-full max-w-md rounded-2xl p-6 sm:p-8"
      >
        <button
          type="button"
          onClick={closeAuth}
          aria-label="关闭"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-muted hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3">
          <BrandMark className="h-11 w-11" />
          <div>
            <h3 id="auth-modal-title" className="font-serif text-xl font-semibold text-ink">
              {mode === 'login' ? '欢迎回来' : '创建学习账号'}
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              {mode === 'login' ? '登录后同步错题本与收藏' : '注册后解锁题库、方法卡片与刷题'}
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-1 rounded-xl bg-surface-soft p-1">
          {(['login', 'register'] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => switchMode(item)}
              className={`rounded-lg py-2 text-sm font-medium transition-colors ${
                mode === item ? 'bg-surface text-ink shadow-[var(--shadow-sm)]' : 'text-muted hover:text-ink'
              }`}
            >
              {item === 'login' ? '登录' : '注册'}
            </button>
          ))}
        </div>

        <form onSubmit={onSubmit} className="mt-5 space-y-3.5">
          {mode === 'register' && (
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-muted">昵称（可选）</span>
              <span className="relative block">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={40}
                  placeholder="怎么称呼你？"
                  autoComplete="nickname"
                  className="w-full rounded-xl border border-line bg-surface-soft/60 py-2.5 pl-9 pr-3 text-sm text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none"
                />
              </span>
            </label>
          )}

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-muted">邮箱</span>
            <span className="relative block">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                maxLength={254}
                placeholder="you@example.com"
                autoComplete="email"
                className="w-full rounded-xl border border-line bg-surface-soft/60 py-2.5 pl-9 pr-3 text-sm text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none"
              />
            </span>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-muted">
              密码{mode === 'register' ? '（至少 8 位，含字母与数字）' : ''}
            </span>
            <span className="relative block">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="password"
                required
                minLength={mode === 'register' ? 8 : 1}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? '设置密码' : '输入密码'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                className="w-full rounded-xl border border-line bg-surface-soft/60 py-2.5 pl-9 pr-3 text-sm text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none"
              />
            </span>
          </label>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-vermilion/30 bg-vermilion/10 px-3 py-2.5 text-xs leading-5 text-vermilion"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <LegalConsent
            checked={agreed}
            onChange={(checked) => {
              setAgreed(checked);
              if (checked) setConsentError(false);
            }}
            error={consentError}
          />

          <button
            type="submit"
            disabled={submitting}
            className="accent-gradient mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {mode === 'login' ? '登录' : '注册并登录'}
            {!submitting && <ArrowRight className="h-3.5 w-3.5" />}
          </button>
        </form>

        <p className="mt-4 text-center text-[11px] leading-5 text-muted">
          题库、方法卡片与刷题功能需登录后使用 · 会话采用 HttpOnly Cookie 保护
        </p>
      </div>
    </div>
  );
}
