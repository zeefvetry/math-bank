import { useState } from 'react';
import { ArrowRight, KeyRound, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { navigate, useHashRoute } from '../lib/router';
import { BrandMark } from './BrandMark';
import { ChangePasswordModal } from './ChangePasswordModal';
import { ThemeToggle } from './ThemeToggle';

const APP_LINKS = [
  { href: '#/bank', label: '题库' },
  { href: '#/methods', label: '方法卡片' },
  { href: '#/practice', label: '刷题' },
  { href: '#/library?tab=wrong', label: '错题本' },
  { href: '#/stats', label: '统计' },
];

const LANDING_LINKS = [
  { href: '#features', label: '核心能力' },
  { href: '#preview', label: '题目预览' },
  { href: '#topics', label: '知识板块' },
];

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const { user, openAuth, logout } = useAuth();
  const route = useHashRoute();
  const isHome = route === '/';
  const appLinks =
    user?.role === 'admin'
      ? [...APP_LINKS, { href: '#/admin', label: '管理' }]
      : APP_LINKS;

  const goAnchor = (href: string) => {
    setMenuOpen(false);
    const id = href.slice(1);
    if (isHome) {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate('/');
      window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 80);
    }
  };

  const linkClass = (href: string) => {
    const active = route.startsWith(href.split('?')[0].slice(1)) && href !== '#/bank';
    return `text-sm font-medium transition-colors hover:text-ink ${
      active ? 'text-accent' : 'text-muted'
    }`;
  };

  return (
    <>
    <header className="sticky top-0 z-40 border-b border-line/70 bg-paper/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <a
          href="#/"
          onClick={(e) => {
            e.preventDefault();
            navigate('/');
          }}
          className="flex items-center gap-2.5"
        >
          <BrandMark className="h-9 w-9" />
          <span className="font-serif text-lg font-semibold tracking-tight text-ink">
            Math<span className="accent-text">Quest</span>
          </span>
        </a>

        <nav className="hidden items-center gap-6 md:flex" aria-label="主导航">
          {user &&
            appLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={linkClass(item.href)}
              >
                {item.label}
              </a>
            ))}
          {isHome &&
            LANDING_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  goAnchor(item.href);
                }}
                className="text-sm font-medium text-muted transition-colors hover:text-ink"
              >
                {item.label}
              </a>
            ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <ThemeToggle />
          {user ? (
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent/15 text-[11px] font-semibold text-accent">
                  {user.displayName.slice(0, 1).toUpperCase()}
                </span>
                <span className="max-w-28 truncate">{user.displayName}</span>
              </span>
              <button
                type="button"
                onClick={() => setPasswordOpen(true)}
                title="修改密码"
                aria-label="修改密码"
                className="rounded-lg p-2 text-muted transition-colors hover:bg-surface-soft hover:text-ink"
              >
                <KeyRound className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  void logout();
                  navigate('/');
                }}
                title="退出登录"
                aria-label="退出登录"
                className="rounded-lg p-2 text-muted transition-colors hover:bg-surface-soft hover:text-ink"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openAuth('login')}
              className="rounded-full px-3.5 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-surface-soft"
            >
              登录 / 注册
            </button>
          )}
          {user ? (
            <a
              href="#/practice"
              className="accent-gradient inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium text-white shadow-[var(--shadow-sm)] transition-transform hover:-translate-y-0.5"
            >
              开始刷题
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          ) : (
            <button
              type="button"
              onClick={() => openAuth('register')}
              className="accent-gradient inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium text-white shadow-[var(--shadow-sm)] transition-transform hover:-translate-y-0.5"
            >
              开始刷题
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? '关闭菜单' : '打开菜单'}
            className="rounded-lg border border-line bg-surface p-2 text-ink"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t border-line bg-surface px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            {[...(user ? appLinks : []), ...(isHome ? LANDING_LINKS : [])].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => {
                  setMenuOpen(false);
                  if (!item.href.startsWith('#/')) {
                    e.preventDefault();
                    goAnchor(item.href);
                  }
                }}
                className="text-sm font-medium text-ink"
              >
                {item.label}
              </a>
            ))}
            <div className="flex flex-col gap-2 pt-2">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setPasswordOpen(true);
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-full border border-line px-4 py-2 text-sm font-medium text-ink"
                >
                  <KeyRound className="h-4 w-4" />
                  修改密码（{user.displayName}）
                </button>
              ) : null}
              <div className="flex gap-2">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    void logout();
                    navigate('/');
                  }}
                  className="flex-1 rounded-full border border-line px-4 py-2 text-sm font-medium text-ink"
                >
                  退出登录
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    openAuth('login');
                  }}
                  className="flex-1 rounded-full border border-line px-4 py-2 text-sm font-medium text-ink"
                >
                  登录 / 注册
                </button>
              )}
              {user ? (
                <a
                  href="#/practice"
                  onClick={() => {
                    setMenuOpen(false);
                    setPasswordOpen(false);
                  }}
                  className="accent-gradient flex-1 rounded-full px-4 py-2 text-center text-sm font-medium text-white"
                >
                  开始刷题
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    openAuth('register');
                  }}
                  className="accent-gradient flex-1 rounded-full px-4 py-2 text-center text-sm font-medium text-white"
                >
                  开始刷题
                </button>
              )}
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
    <ChangePasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />
  </>
  );
}
