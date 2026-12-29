import { useEffect, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  User,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { acceptLegal, hasAcceptedLegal } from '../lib/legal';
import { navigate } from '../lib/router';
import { getTurnstileToken } from '../lib/turnstile';
import { LegalConsent } from './LegalConsent';

const TOPIC_TAGS = ['函数', '数列', '立体几何', '解析几何'];

/** 设计稿中的蓝底 Σ 标识，与落地页折线 BrandMark 区分 */
function SigmaMark() {
  return (
    <span
      aria-hidden="true"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] text-[22px] font-semibold text-white shadow-[0_6px_16px_-6px_rgba(59,91,219,0.65)]"
      style={{ backgroundImage: 'linear-gradient(135deg, #3b5bdb, #06b6d4)' }}
    >
      Σ
    </span>
  );
}

export function LandingAuthHero() {
  const { user, login, register, logout, loading: authLoading } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [agreed, setAgreed] = useState(hasAcceptedLegal);
  const [consentError, setConsentError] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const focusEmail = () => {
      document.getElementById('landing-auth-email')?.focus();
    };
    window.addEventListener('mq:focus-landing-auth', focusEmail);
    return () => window.removeEventListener('mq:focus-landing-auth', focusEmail);
  }, []);

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setError('');
  };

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
      navigate('/bank');
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="top"
      aria-label="MathQuest 登录"
      className="relative isolate overflow-hidden border-b border-line/70 bg-[#f8fafd]"
    >
      {/* 济南城市沙盘定镜视频：桌面端铺满首屏，移动端作为顶部动态横幅 */}
      <div className="relative h-[230px] overflow-hidden sm:h-[300px] lg:absolute lg:inset-0 lg:h-full">
        <video
          className="h-full w-full origin-left scale-[1.45] object-cover object-left lg:origin-center lg:scale-100 lg:object-center"
          src="/jinan-login.mp4"
          poster="/jinan-login-poster.webp"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-hidden="true"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#f8fafd] lg:bg-gradient-to-r lg:from-transparent lg:via-transparent lg:to-[#f8fafd]/80"
        />
      </div>

      {/* 右侧浅色坐标网格背景，与视频中的网格纸衔接 */}
      <div
        aria-hidden="true"
        className="grid-paper pointer-events-none absolute inset-x-0 bottom-0 top-[210px] opacity-70 sm:top-[280px] lg:inset-y-0 lg:left-[58%] lg:opacity-45"
      />

      <div className="relative mx-auto flex max-w-[1440px] items-center justify-center px-4 py-6 sm:px-6 lg:min-h-[calc(100vh-4rem)] lg:justify-end lg:py-10 lg:pr-[6.5%]">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="relative w-full max-w-[400px] rounded-[20px] border border-white/90 bg-white/95 px-7 py-8 text-[#1e293b] shadow-[0_24px_64px_-24px_rgba(30,41,59,0.28)] backdrop-blur-sm sm:px-9 sm:py-9"
        >
          {/* 卡片顶部渐变细线 */}
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 mx-auto h-[3px] w-[62%] rounded-b-full"
            style={{ backgroundImage: 'linear-gradient(90deg, #3b5bdb, #06b6d4)' }}
          />

          <div className="flex items-center gap-2.5">
            <SigmaMark />
            <div className="min-w-0">
              <p className="text-[19px] font-bold leading-tight tracking-tight text-[#1e293b]">
                MathQuest
                <span className="ml-2 text-[11px] font-medium text-[#64748b]">
                  高中数学题库 · 智能刷题
                </span>
              </p>
            </div>
          </div>

          {user ? (
            <div className="mt-7 text-center">
              <h1 className="font-serif text-[30px] font-semibold tracking-tight text-[#1e293b]">
                欢迎回来
              </h1>
              <p className="mt-2 text-[13px] text-[#64748b]">
                {user.displayName}，你的错题本与收藏已同步
              </p>
              <div className="mt-6 flex flex-col gap-3">
                <a
                  href="#/bank"
                  className="accent-gradient inline-flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold tracking-[0.15em] text-white shadow-[0_10px_24px_-10px_rgba(59,91,219,0.7)] transition-transform hover:-translate-y-0.5"
                >
                  <LogIn className="h-4 w-4" />
                  进入题库
                </a>
                <div className="flex gap-2.5">
                  <a
                    href="#/practice"
                    className="flex-1 rounded-xl border border-[#e2e8f0] bg-[#f6f9ff] py-2.5 text-center text-sm font-medium text-[#3b5bdb] transition-colors hover:border-[#3b5bdb]/40"
                  >
                    开始刷题
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      void logout();
                      navigate('/');
                    }}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white py-2.5 text-sm font-medium text-[#64748b] transition-colors hover:text-[#1e293b]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    退出登录
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <h1 className="mt-6 text-center font-serif text-[32px] font-semibold leading-tight tracking-tight text-[#1e293b]">
                {mode === 'login' ? '欢迎登录' : '欢迎注册'}
              </h1>
              <p className="mt-2 text-center text-[13px] text-[#64748b]">
                原创高中数学题库 · 智能刷题与错题本
              </p>

              <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                {TOPIC_TAGS.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md border border-[#dbeafe] bg-[#f0f6ff] px-2.5 py-1 text-[11px] font-medium text-[#3b5bdb]"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <form onSubmit={onSubmit} className="mt-6 space-y-3.5" noValidate={false}>
                {mode === 'register' && (
                  <label className="block">
                    <span className="sr-only">昵称（可选）</span>
                    <span className="relative block">
                      <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        maxLength={40}
                        placeholder="请输入昵称（可选）"
                        autoComplete="nickname"
                        className="w-full rounded-xl border border-[#e2e8f0] bg-[#f6f9ff] py-3 pl-10 pr-3.5 text-sm text-[#1e293b] placeholder:text-[#94a3b8] focus:border-[#3b5bdb] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3b5bdb]/15"
                      />
                    </span>
                  </label>
                )}

                <label className="block">
                  <span className="sr-only">邮箱</span>
                  <span className="relative block">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                    <input
                      id="landing-auth-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      maxLength={254}
                      placeholder="请输入邮箱"
                      autoComplete="email"
                      className="w-full rounded-xl border border-[#e2e8f0] bg-[#f6f9ff] py-3 pl-10 pr-3.5 text-sm text-[#1e293b] placeholder:text-[#94a3b8] focus:border-[#3b5bdb] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3b5bdb]/15"
                    />
                  </span>
                </label>

                <label className="block">
                  <span className="sr-only">
                    密码{mode === 'register' ? '（至少 8 位，含字母与数字）' : ''}
                  </span>
                  <span className="relative block">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                    <input
                      id="landing-auth-password"
                      type="password"
                      required
                      minLength={mode === 'register' ? 8 : 1}
                      maxLength={128}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'register' ? '请设置密码（至少 8 位）' : '请输入密码'}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      className="w-full rounded-xl border border-[#e2e8f0] bg-[#f6f9ff] py-3 pl-10 pr-3.5 text-sm text-[#1e293b] placeholder:text-[#94a3b8] focus:border-[#3b5bdb] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3b5bdb]/15"
                    />
                  </span>
                </label>

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-[#e05a47]/30 bg-[#e05a47]/10 px-3 py-2.5 text-xs leading-5 text-[#c2412e]"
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
                  variant="light"
                />

                <button
                  type="submit"
                  disabled={submitting || authLoading}
                  className="accent-gradient mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold tracking-[0.2em] text-white shadow-[0_12px_26px_-12px_rgba(59,91,219,0.8)] transition-transform hover:-translate-y-0.5 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {mode === 'login' ? '登 录' : '注册并登录'}
                  {!submitting && <ArrowRight className="h-3.5 w-3.5" />}
                </button>
              </form>

              <p className="mt-4 text-center text-xs text-[#64748b]">
                {mode === 'login' ? '还没有账号？' : '已有账号？'}
                <button
                  type="button"
                  onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
                  className="ml-1 inline-flex items-center gap-0.5 font-semibold text-[#3b5bdb] hover:underline"
                >
                  {mode === 'login' ? (
                    <>
                      立即注册 <UserPlus className="h-3 w-3" />
                    </>
                  ) : (
                    <>
                      立即登录 <LogIn className="h-3 w-3" />
                    </>
                  )}
                </button>
              </p>
            </>
          )}
        </motion.div>
      </div>
    </section>
  );
}
