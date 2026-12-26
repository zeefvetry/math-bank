import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { UserProfile } from '@math-quest/shared';
import { api, ApiError } from '../lib/api';
import { clearGuestData, getGuestFavorites, getGuestWrong, toggleGuestFavorite } from '../lib/guest';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  authOpen: boolean;
  favoriteIds: Set<string>;
  openAuth: (mode?: 'login' | 'register') => void;
  closeAuth: () => void;
  authMode: 'login' | 'register';
  login: (email: string, password: string, turnstileToken?: string) => Promise<void>;
  register: (email: string, password: string, displayName?: string, turnstileToken?: string) => Promise<void>;
  logout: () => Promise<void>;
  /** 重新拉取当前登录用户（角色变更 / 管理员激活后刷新） */
  refreshUser: () => Promise<void>;
  isFavorite: (questionId: string) => boolean;
  toggleFavorite: (questionId: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => new Set(getGuestFavorites()));

  const hydrateFavorites = useCallback(async (currentUser: UserProfile | null) => {
    if (currentUser) {
      try {
        const items = await api.favorites();
        setFavoriteIds(new Set(items.map((item) => item.id)));
      } catch {
        setFavoriteIds(new Set());
      }
    } else {
      setFavoriteIds(new Set(getGuestFavorites()));
    }
  }, []);

  useEffect(() => {
    let active = true;
    api
      .me()
      .then(async ({ user: profile }) => {
        if (!active) return;
        setUser(profile);
        await hydrateFavorites(profile);
      })
      .catch(() => {
        // 认证服务不可用时以未登录态展示登录引导
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [hydrateFavorites]);

  // 会话过期（任意受保护接口返回 401）时立刻切回未登录态
  useEffect(() => {
    const onUnauthorized = () => {
      setUser(null);
      setFavoriteIds(new Set());
    };
    window.addEventListener('mq:unauthorized', onUnauthorized);
    return () => window.removeEventListener('mq:unauthorized', onUnauthorized);
  }, []);

  const openAuth = useCallback((mode: 'login' | 'register' = 'login') => {
    setAuthMode(mode);
    setAuthOpen(true);
  }, []);
  const closeAuth = useCallback(() => setAuthOpen(false), []);

  const afterAuth = useCallback(
    async (profile: UserProfile) => {
      const guestWrong = getGuestWrong();
      const guestFavorites = getGuestFavorites();
      if (guestWrong.length || guestFavorites.length) {
        try {
          await api.mergeGuest({ wrongBook: guestWrong, favorites: guestFavorites });
        } catch {
          // 合并失败不阻塞登录
        }
        clearGuestData();
      }
      setUser(profile);
      await hydrateFavorites(profile);
      setAuthOpen(false);
    },
    [hydrateFavorites],
  );

  const login = useCallback(
    async (email: string, password: string, turnstileToken?: string) => {
      const { user: profile } = await api.login({ email, password, turnstileToken });
      await afterAuth(profile);
    },
    [afterAuth],
  );

  const register = useCallback(
    async (email: string, password: string, displayName?: string, turnstileToken?: string) => {
      const { user: profile } = await api.register({ email, password, displayName, turnstileToken });
      await afterAuth(profile);
    },
    [afterAuth],
  );

  const refreshUser = useCallback(async () => {
    try {
      const { user: profile } = await api.me();
      setUser(profile);
      await hydrateFavorites(profile);
    } catch {
      // 网络异常时保持现有状态
    }
  }, [hydrateFavorites]);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // 即使服务端失效也清理本地状态
    }
    setUser(null);
    setFavoriteIds(new Set(getGuestFavorites()));
  }, []);

  const isFavorite = useCallback(
    (questionId: string) => favoriteIds.has(questionId),
    [favoriteIds],
  );

  const toggleFavorite = useCallback(
    async (questionId: string) => {
      if (user) {
        const exists = favoriteIds.has(questionId);
        if (exists) {
          await api.removeFavorite(questionId);
          setFavoriteIds((prev) => {
            const next = new Set(prev);
            next.delete(questionId);
            return next;
          });
        } else {
          await api.addFavorite(questionId);
          setFavoriteIds((prev) => new Set(prev).add(questionId));
        }
        return;
      }
      const saved = toggleGuestFavorite(questionId);
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (saved) next.add(questionId);
        else next.delete(questionId);
        return next;
      });
    },
    [favoriteIds, user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      authOpen,
      authMode,
      favoriteIds,
      openAuth,
      closeAuth,
      login,
      register,
      logout,
      refreshUser,
      isFavorite,
      toggleFavorite,
    }),
    [
      user,
      loading,
      authOpen,
      authMode,
      favoriteIds,
      openAuth,
      closeAuth,
      login,
      register,
      logout,
      refreshUser,
      isFavorite,
      toggleFavorite,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth 必须在 AuthProvider 内使用');
  return ctx;
}

export { ApiError };
