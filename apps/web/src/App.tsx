import type { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './auth/AuthProvider';
import { ThemeProvider } from './theme/ThemeProvider';
import { Navbar } from './components/Navbar';
import { LandingAuthHero } from './components/LandingAuthHero';
import { Hero } from './components/Hero';
import { FeatureGrid } from './components/FeatureGrid';
import { TopicsBand } from './components/TopicsBand';
import { CtaSection } from './components/CtaSection';
import { Footer } from './components/Footer';
import { AuthModal } from './components/AuthModal';
import { AuthGate } from './components/AuthGate';
import { AdminPage } from './pages/AdminPage';
import { QuestionBankPage } from './pages/QuestionBankPage';
import { MethodsPage } from './pages/MethodsPage';
import { QuestionDetailPage } from './pages/QuestionDetailPage';
import { PracticePage } from './pages/PracticePage';
import { LibraryPage } from './pages/LibraryPage';
import { StatsPage } from './pages/StatsPage';
import { LegalPage } from './pages/LegalPage';
import { navigate, parseRoute, useHashRoute } from './lib/router';

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center gap-2 text-sm text-muted">
        <Loader2 className="h-4 w-4 animate-spin text-accent" />
        正在确认登录状态…
      </div>
    );
  }
  if (!user) return <AuthGate />;
  return <>{children}</>;
}

function Shell() {
  const routePath = useHashRoute();
  const route = parseRoute(routePath);
  const { openAuth } = useAuth();
  const openLogin = () => openAuth('login');

  return (
    <div className="min-h-screen bg-paper text-ink">
      <Navbar />
      <main>
        {route.name === 'home' && (
          <>
            <LandingAuthHero />
            <Hero />
            <FeatureGrid />
            <TopicsBand />
            <CtaSection onAuthClick={openLogin} />
          </>
        )}
        {route.name === 'bank' && (
          <RequireAuth>
            <QuestionBankPage />
          </RequireAuth>
        )}
        {route.name === 'methods' && (
          <RequireAuth>
            <MethodsPage focusId={route.id} />
          </RequireAuth>
        )}
        {route.name === 'question' && (
          <RequireAuth>
            <QuestionDetailPage id={route.id} />
          </RequireAuth>
        )}
        {route.name === 'practice' && (
          <RequireAuth>
            <PracticePage />
          </RequireAuth>
        )}
        {route.name === 'library' && (
          <RequireAuth>
            <LibraryPage initialTab={route.tab} />
          </RequireAuth>
        )}
        {route.name === 'stats' && (
          <RequireAuth>
            <StatsPage />
          </RequireAuth>
        )}
        {route.name === 'admin' && <AdminPage />}
        {route.name === 'legal' && <LegalPage kind={route.kind} />}
        {route.name === 'not-found' && (
          <div className="mx-auto max-w-xl px-4 py-28 text-center">
            <p className="font-serif text-5xl font-semibold text-accent">404</p>
            <h1 className="mt-4 text-xl font-semibold text-ink">页面不存在</h1>
            <p className="mt-2 text-sm text-muted">你访问的页面可能已移动或不存在。</p>
            <button
              type="button"
              onClick={() => navigate('/bank')}
              className="accent-gradient mt-6 rounded-full px-6 py-2.5 text-sm font-semibold text-white"
            >
              前往题库
            </button>
          </div>
        )}
      </main>
      <Footer />
      <AuthModal />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Shell />
      </AuthProvider>
    </ThemeProvider>
  );
}
