import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { GrowBizSalesAgentWidget } from './components/GrowBizSalesAgentWidget';
import { ScrollProgressBar } from './components/MotionGraphics';
import { Navbar } from './components/Navbar';
import { ProductTrialAccessGuard } from './components/ProductTrialAccessGuard';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { HomePage } from './pages/HomePage';

const AboutPage = lazy(() => import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));
const AiAssistantPage = lazy(() => import('./pages/AiAssistantPage').then((m) => ({ default: m.AiAssistantPage })));
const BillFlowPage = lazy(() => import('./pages/BillFlowPage').then((m) => ({ default: m.BillFlowPage })));
const ClipForgePage = lazy(() => import('./pages/ClipForgePage').then((m) => ({ default: m.ClipForgePage })));
const CoachPulsePage = lazy(() => import('./pages/CoachPulsePage').then((m) => ({ default: m.CoachPulsePage })));
const ContactPage = lazy(() => import('./pages/ContactPage').then((m) => ({ default: m.ContactPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const EduFlowPage = lazy(() => import('./pages/EduFlowPage').then((m) => ({ default: m.EduFlowPage })));
const GrowBizErpPage = lazy(() => import('./pages/GrowBizErpPage').then((m) => ({ default: m.GrowBizErpPage })));
const IntroVideoPage = lazy(() => import('./pages/IntroVideoPage').then((m) => ({ default: m.IntroVideoPage })));
const KeywordProPage = lazy(() => import('./pages/KeywordProPage').then((m) => ({ default: m.KeywordProPage })));
const LeadFlowPage = lazy(() => import('./pages/LeadFlowPage').then((m) => ({ default: m.LeadFlowPage })));
const LexVaultDemoPage = lazy(() => import('./pages/LexVaultDemoPage').then((m) => ({ default: m.LexVaultDemoPage })));
const LiveTranslatePage = lazy(() => import('./pages/LiveTranslatePage').then((m) => ({ default: m.LiveTranslatePage })));
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const PricingPage = lazy(() => import('./pages/PricingPage').then((m) => ({ default: m.PricingPage })));
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage })));
const ProductsPage = lazy(() => import('./pages/ProductsPage').then((m) => ({ default: m.ProductsPage })));
const ServicePage = lazy(() => import('./pages/ServicePage').then((m) => ({ default: m.ServicePage })));
const TermsPage = lazy(() => import('./pages/TermsPage').then((m) => ({ default: m.TermsPage })));
const VoxFlowPage = lazy(() => import('./pages/VoxFlowPage').then((m) => ({ default: m.VoxFlowPage })));

function RouteLoadingFallback() {
  return (
    <div className="min-h-[60vh] w-full flex items-center justify-center bg-[#060B19]">
      <div className="flex flex-col items-center gap-3 text-slate-400 text-sm">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-emerald-500/30 border-t-emerald-400" />
        <span>Loading workspace…</span>
      </div>
    </div>
  );
}

function AppShell() {
  const location = useLocation();
  const isStandaloneWorkspace =
    location.pathname.startsWith('/leadflow') ||
    location.pathname.startsWith('/billflow') ||
    location.pathname.startsWith('/clipforge') ||
    location.pathname.startsWith('/voxflow') ||
    location.pathname.startsWith('/eduflow') ||
    location.pathname.startsWith('/coachpulse') ||
    location.pathname.startsWith('/growbiz-erp') ||
    location.pathname.startsWith('/keyword-pro');

  useEffect(() => {
    if (!isStandaloneWorkspace) {
      document.documentElement.classList.add('dark');
    }
  }, [isStandaloneWorkspace]);

  useEffect(() => {
    if (!location.hash) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [location.pathname, location.hash]);

  if (isStandaloneWorkspace) {
    return (
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          <Route
            path="/leadflow/*"
            element={
              <ProductTrialAccessGuard productId="leadflow-ai" productName="LeadFlow AI">
                <LeadFlowPage />
              </ProductTrialAccessGuard>
            }
          />
          <Route
            path="/billflow/*"
            element={
              <ProductTrialAccessGuard productId="billflow-ai" productName="BillFlow AI">
                <BillFlowPage />
              </ProductTrialAccessGuard>
            }
          />
          <Route
            path="/clipforge/*"
            element={
              <ProductTrialAccessGuard productId="clipforge-ai" productName="ClipForge AI">
                <ClipForgePage />
              </ProductTrialAccessGuard>
            }
          />
          <Route
            path="/voxflow/*"
            element={
              <ProductTrialAccessGuard productId="voxflow-ai" productName="VoxFlow AI">
                <VoxFlowPage />
              </ProductTrialAccessGuard>
            }
          />
          <Route
            path="/eduflow/*"
            element={
              <ProductTrialAccessGuard productId="eduflow-ai" productName="EduFlow SaaS">
                <EduFlowPage />
              </ProductTrialAccessGuard>
            }
          />
          <Route
            path="/coachpulse/*"
            element={
              <ProductTrialAccessGuard productId="coachpulse-ai" productName="CoachPulse">
                <CoachPulsePage />
              </ProductTrialAccessGuard>
            }
          />
          <Route
            path="/growbiz-erp/*"
            element={
              <ProductTrialAccessGuard productId="growbiz-erp" productName="GrowBiz ERP">
                <GrowBizErpPage />
              </ProductTrialAccessGuard>
            }
          />
          <Route
            path="/keyword-pro/*"
            element={
              <ProductTrialAccessGuard
                productId="growbiz-keyword-pro"
                productName="GrowBiz Keyword Pro"
              >
                <KeywordProPage />
              </ProductTrialAccessGuard>
            }
          />
        </Routes>
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#060B19] text-[#94A3B8]">
      <Navbar />
      <ScrollProgressBar />
      <main className="flex-1">
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/intro-video" element={<IntroVideoPage />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route
              path="/lexvault-demo"
              element={
                <ProductTrialAccessGuard productId="lexvault-ai" productName="LexVault AI">
                  <LexVaultDemoPage />
                </ProductTrialAccessGuard>
              }
            />
            <Route path="/service" element={<ServicePage />} />
            <Route path="/services" element={<Navigate to="/service" replace />} />
            <Route path="/live-translate" element={<LiveTranslatePage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
            <Route path="/terms-and-conditions" element={<TermsPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/ai-assistant"
              element={
                <ProtectedRoute>
                  <ProductTrialAccessGuard
                    productId="personal-ai-assistant"
                    productName="Personal AI Assistant"
                  >
                    <AiAssistantPage />
                  </ProductTrialAccessGuard>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/webhooks"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminPage forcedTab="webhooks" />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
      <GrowBizSalesAgentWidget />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <AuthProvider>
          <BrowserRouter>
            <AppShell />
          </BrowserRouter>
        </AuthProvider>
      </ErrorBoundary>
    </MotionConfig>
  );
}
