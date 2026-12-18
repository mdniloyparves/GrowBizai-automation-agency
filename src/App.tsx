import { useEffect } from 'react';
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
import { AboutPage } from './pages/AboutPage';
import { AdminPage } from './pages/AdminPage';
import { AiAssistantPage } from './pages/AiAssistantPage';
import { BillFlowPage } from './pages/BillFlowPage';
import { ClipForgePage } from './pages/ClipForgePage';
import { CoachPulsePage } from './pages/CoachPulsePage';
import { ContactPage } from './pages/ContactPage';
import { DashboardPage } from './pages/DashboardPage';
import { EduFlowPage } from './pages/EduFlowPage';
import { GrowBizErpPage } from './pages/GrowBizErpPage';
import { HomePage } from './pages/HomePage';
import { IntroVideoPage } from './pages/IntroVideoPage';
import { KeywordProPage } from './pages/KeywordProPage';
import { LeadFlowPage } from './pages/LeadFlowPage';
import { LexVaultDemoPage } from './pages/LexVaultDemoPage';
import { LiveTranslatePage } from './pages/LiveTranslatePage';
import { LoginPage } from './pages/LoginPage';
import { PricingPage } from './pages/PricingPage';
import { PrivacyPolicyPage } from './pages/PrivacyPolicyPage';
import { ProductsPage } from './pages/ProductsPage';
import { ServicePage } from './pages/ServicePage';
import { TermsPage } from './pages/TermsPage';
import { VoxFlowPage } from './pages/VoxFlowPage';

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
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#060B19] text-[#94A3B8]">
      <Navbar />
      <ScrollProgressBar />
      <main className="flex-1">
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
