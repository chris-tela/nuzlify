/**
 * Main App Component with Routing
 */
import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { useAuth } from '@nuzlify/shared/hooks/useAuth';
import { usePrefetchRunData } from '@nuzlify/shared/hooks/usePrefetchRunData';
import { NavBar } from './components/NavBar';
import { ThemeToggle } from './components/ThemeToggle';
import { OfflineBanner } from './components/OfflineBanner';
import { LandingPage } from './pages/LandingPage';
import { AuthCallbackPage } from './pages/AuthCallbackPage';
import { ChangelogModal } from './components/ChangelogModal';
import { AppFooter } from './components/AppFooter';
import './App.css';

const named = <T extends Record<string, React.ComponentType>>(
  loader: () => Promise<T>,
  name: keyof T,
) => lazy(() => loader().then(m => ({ default: m[name] })));

// Public pages
const LoginPage = named(() => import('./pages/LoginPage'), 'LoginPage');
const FaqPage = named(() => import('./pages/FaqPage'), 'FaqPage');
const DamageCalculatorPage = named(() => import('./pages/DamageCalculatorPage'), 'DamageCalculatorPage');
const PrivacyPage = named(() => import('./pages/LegalPage'), 'PrivacyPage');
const SupportPage = named(() => import('./pages/LegalPage'), 'SupportPage');
const DeleteAccountPage = named(() => import('./pages/DeleteAccountPage'), 'DeleteAccountPage');
const NotFoundPage = named(() => import('./pages/NotFoundPage'), 'NotFoundPage');

// Authenticated app pages
const GameFilesPage = named(() => import('./pages/GameFilesPage'), 'GameFilesPage');
const StarterSelectionPage = named(() => import('./pages/StarterSelectionPage'), 'StarterSelectionPage');
const DashboardPage = named(() => import('./pages/DashboardPage'), 'DashboardPage');
const TeamPage = named(() => import('./pages/TeamPage'), 'TeamPage');
const RoutesPage = named(() => import('./pages/RoutesPage'), 'RoutesPage');
const GymsPage = named(() => import('./pages/GymsPage'), 'GymsPage');
const TrainersPage = named(() => import('./pages/TrainersPage'), 'TrainersPage');
const IconLegendPage = named(() => import('./pages/IconLegendPage'), 'IconLegendPage');
const InfoPage = named(() => import('./pages/InfoPage'), 'InfoPage');

// Guide pages
const GuidesIndexPage = named(() => import('./pages/guides/GuidesIndexPage'), 'GuidesIndexPage');
const B2W2GuidePage = named(() => import('./pages/guides/B2W2GuidePage'), 'B2W2GuidePage');
const RBGuidePage = named(() => import('./pages/guides/RBGuidePage'), 'RBGuidePage');
const YellowGuidePage = named(() => import('./pages/guides/YellowGuidePage'), 'YellowGuidePage');
const CrystalGuidePage = named(() => import('./pages/guides/CrystalGuidePage'), 'CrystalGuidePage');
const GSGuidePage = named(() => import('./pages/guides/GSGuidePage'), 'GSGuidePage');
const FRLGGuidePage = named(() => import('./pages/guides/FRLGGuidePage'), 'FRLGGuidePage');
const EmeraldGuidePage = named(() => import('./pages/guides/EmeraldGuidePage'), 'EmeraldGuidePage');
const RSGuidePage = named(() => import('./pages/guides/RSGuidePage'), 'RSGuidePage');
const DPGuidePage = named(() => import('./pages/guides/DPGuidePage'), 'DPGuidePage');
const PlatinumGuidePage = named(() => import('./pages/guides/PlatinumGuidePage'), 'PlatinumGuidePage');
const HGSSGuidePage = named(() => import('./pages/guides/HGSSGuidePage'), 'HGSSGuidePage');
const BWGuidePage = named(() => import('./pages/guides/BWGuidePage'), 'BWGuidePage');
const XYGuidePage = named(() => import('./pages/guides/XYGuidePage'), 'XYGuidePage');
const ORASGuidePage = named(() => import('./pages/guides/ORASGuidePage'), 'ORASGuidePage');
const SMGuidePage = named(() => import('./pages/guides/SMGuidePage'), 'SMGuidePage');
const USUMGuidePage = named(() => import('./pages/guides/USUMGuidePage'), 'USUMGuidePage');
const UnboundGuidePage = named(() => import('./pages/guides/UnboundGuidePage'), 'UnboundGuidePage');
const BDSPGuidePage = named(() => import('./pages/guides/BDSPGuidePage'), 'BDSPGuidePage');
const RenegadePlatinumGuidePage = named(() => import('./pages/guides/RenegadePlatinumGuidePage'), 'RenegadePlatinumGuidePage');
const HeartAndSoulGuidePage = named(() => import('./pages/guides/HeartAndSoulGuidePage'), 'HeartAndSoulGuidePage');
const EmeraldKaizoGuidePage = named(() => import('./pages/guides/EmeraldKaizoGuidePage'), 'EmeraldKaizoGuidePage');
const RunAndBunGuidePage = named(() => import('./pages/guides/RunAndBunGuidePage'), 'RunAndBunGuidePage');
const BB2VW2ReduxGuidePage = named(() => import('./pages/guides/BB2VW2ReduxGuidePage'), 'BB2VW2ReduxGuidePage');
const MapsIndexPage = named(() => import('./pages/maps/MapsIndexPage'), 'MapsIndexPage');
const MapPage = named(() => import('./pages/maps/MapPage'), 'MapPage');
const PlacePage = named(() => import('./pages/maps/PlacePage'), 'PlacePage');

const PageSpinner = () => (
  <div style={{
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: '60vh',
  }}>
    <div style={{ color: 'var(--color-text-secondary)' }}>Loading…</div>
  </div>
);

// Protected Route Component
const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  useEffect(() => {
    let meta = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    const prev = meta?.getAttribute('content') ?? 'index, follow';
    if (meta) {
      meta.setAttribute('content', 'noindex');
    } else {
      meta = document.createElement('meta');
      meta.name = 'robots';
      meta.content = 'noindex';
      document.head.appendChild(meta);
    }
    return () => {
      const el = document.querySelector('meta[name="robots"]');
      if (el) el.setAttribute('content', prev);
    };
  }, []);

  if (isLoading) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        backgroundColor: 'var(--color-bg-light)',
      }}>
        <div style={{ color: 'var(--color-text-secondary)' }}>Loading...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    sessionStorage.setItem('returnTo', location.pathname + location.search);
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

function App() {
  const { isLoading } = useAuth();

  // Warm every run page's data (team/routes/gyms/trainers + move details)
  // as soon as a game file is selected, so the run works offline without
  // the user having to visit each page online first.
  usePrefetchRunData();

  if (isLoading) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        backgroundColor: 'var(--color-bg-light)',
      }}>
        <div style={{ color: 'var(--color-text-secondary)' }}>Loading...</div>
      </div>
    );
  }

  return (
    <>
    <ThemeToggle />
    <OfflineBanner />
    <Suspense fallback={<PageSpinner />}>
    <Routes>
      {/* Public routes - no navbar */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<><LoginPage /><AppFooter /></>} />
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      <Route path="/faq" element={<FaqPage />} />
      <Route path="/maps" element={<MapsIndexPage />} />
      <Route path="/maps/:mapId" element={<MapPage />} />
      <Route path="/maps/:mapId/:placeSlug" element={<PlacePage />} />
      <Route path="/guides" element={<GuidesIndexPage />} />
      <Route path="/guides/black-2-white-2" element={<B2W2GuidePage />} />
      <Route path="/guides/red-blue" element={<RBGuidePage />} />
      <Route path="/guides/yellow" element={<YellowGuidePage />} />
      <Route path="/guides/gold-silver" element={<GSGuidePage />} />
      <Route path="/guides/crystal" element={<CrystalGuidePage />} />
      <Route path="/guides/ruby-sapphire" element={<RSGuidePage />} />
      <Route path="/guides/emerald" element={<EmeraldGuidePage />} />
      <Route path="/guides/firered-leafgreen" element={<FRLGGuidePage />} />
      <Route path="/guides/diamond-pearl" element={<DPGuidePage />} />
      <Route path="/guides/platinum" element={<PlatinumGuidePage />} />
      <Route path="/guides/heartgold-soulsilver" element={<HGSSGuidePage />} />
      <Route path="/guides/black-white" element={<BWGuidePage />} />
      <Route path="/guides/x-y" element={<XYGuidePage />} />
      <Route path="/guides/omega-ruby-alpha-sapphire" element={<ORASGuidePage />} />
      <Route path="/guides/sun-moon" element={<SMGuidePage />} />
      <Route path="/guides/ultra-sun-ultra-moon" element={<USUMGuidePage />} />
      <Route path="/guides/brilliant-diamond-shining-pearl" element={<BDSPGuidePage />} />
      <Route path="/guides/unbound" element={<UnboundGuidePage />} />
      <Route path="/guides/heart-and-soul" element={<HeartAndSoulGuidePage />} />
      <Route path="/guides/renegade-platinum" element={<RenegadePlatinumGuidePage />} />
      <Route path="/guides/emerald-kaizo" element={<EmeraldKaizoGuidePage />} />
      <Route path="/guides/run-and-bun" element={<RunAndBunGuidePage />} />
      <Route path="/guides/blaze-black-2-volt-white-2-redux" element={<BB2VW2ReduxGuidePage />} />
      <Route path="/info" element={<><InfoPage /><AppFooter /></>} />

      <Route path="/privacy" element={<><PrivacyPage /><AppFooter /></>} />
      <Route path="/support" element={<><SupportPage /><AppFooter /></>} />
      <Route path="/delete-account" element={<><DeleteAccountPage /><AppFooter /></>} />

      {/* Public tool - always show navbar */}
      <Route path="/damage-calculator" element={<><NavBar /><DamageCalculatorPage /><AppFooter /></>} />

      {/* Authenticated routes - with navbar */}
      <Route path="/game-files" element={<ProtectedRoute><><NavBar /><GameFilesPage /><AppFooter /></></ProtectedRoute>} />
      <Route path="/dashboard" element={<ProtectedRoute><><NavBar /><DashboardPage /><AppFooter /></></ProtectedRoute>} />
      <Route path="/team" element={<ProtectedRoute><><NavBar /><TeamPage /><AppFooter /></></ProtectedRoute>} />
      <Route path="/routes" element={<ProtectedRoute><><NavBar /><RoutesPage /><AppFooter /></></ProtectedRoute>} />
      <Route path="/gyms" element={<ProtectedRoute><><NavBar /><GymsPage /><AppFooter /></></ProtectedRoute>} />
      <Route path="/trainer" element={<ProtectedRoute><><NavBar /><TrainersPage /><AppFooter /></></ProtectedRoute>} />
      <Route path="/trainers" element={<ProtectedRoute><><NavBar /><TrainersPage /><AppFooter /></></ProtectedRoute>} />
      <Route path="/starters" element={<ProtectedRoute><><NavBar /><StarterSelectionPage /><AppFooter /></></ProtectedRoute>} />
      <Route path="/icon-legend" element={<ProtectedRoute><><NavBar /><IconLegendPage /><AppFooter /></></ProtectedRoute>} />

      {/* Catch-all */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </Suspense>
    <ChangelogModal />
    <Analytics />
    <SpeedInsights />
    </>
  );
}

export default App;
