import { AuthProvider, useAuth } from './auth/AuthProvider';
import { ThemeProvider } from './theme/ThemeProvider';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { FeatureGrid } from './components/FeatureGrid';
import { TopicsBand } from './components/TopicsBand';
import { CtaSection } from './components/CtaSection';
import { Footer } from './components/Footer';
import { AuthModal } from './components/AuthModal';
import { AdminPage } from './pages/AdminPage';
import { QuestionBankPage } from './pages/QuestionBankPage';
import { MethodsPage } from './pages/MethodsPage';
import { QuestionDetailPage } from './pages/QuestionDetailPage';
import { PracticePage } from './pages/PracticePage';
import { LibraryPage } from './pages/LibraryPage';
import { StatsPage } from './pages/StatsPage';
import { navigate, parseRoute, useHashRoute } from './lib/router';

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
            <Hero onAuthClick={openLogin} />
            <FeatureGrid />
            <TopicsBand />
            <CtaSection onAuthClick={openLogin} />
          </>
        )}
        {route.name === 'bank' && <QuestionBankPage />}
        {route.name === 'methods' && <MethodsPage focusId={route.id} />}
        {route.name === 'question' && <QuestionDetailPage id={route.id} />}
        {route.name === 'practice' && <PracticePage />}
        {route.name === 'library' && <LibraryPage initialTab={route.tab} />}
        {route.name === 'stats' && <StatsPage />}
        {route.name === 'admin' && <AdminPage />}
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
