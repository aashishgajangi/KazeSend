import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import AppLayout from './components/layout/AppLayout';
import { usePWA } from './hooks/usePWA';
import { InstallBanner, IOSInstallBanner } from './components/pwa/InstallBanner';
import { OfflineBar } from './components/pwa/OfflineBar';
import { UpdateToast } from './components/pwa/UpdateToast';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';
import DashboardPage from './pages/dashboard/DashboardPage';
import ConversationsPage from './pages/conversations/ConversationsPage';
import ContactsPage from './pages/contacts/ContactsPage';
import CampaignsPage from './pages/campaigns/CampaignsPage';
import SettingsPage from './pages/settings/SettingsPage';
import TemplatesPage from './pages/templates/TemplatesPage';
import TeamPage from './pages/team/TeamPage';
import QuickRepliesPage from './pages/quickreplies/QuickRepliesPage';
import LabelsPage from './pages/labels/LabelsPage';
import ApiKeysPage from './pages/settings/ApiKeysPage';
import PrivacyPage from './pages/PrivacyPage';
import LandingPage from './pages/LandingPage';
import { useAuthStore } from './store/auth.store';

// Redirects authenticated users away from guest-only pages (login, register, etc.)
function GuestRoute({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore(s => s.isAuthenticated);
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

const queryClient = new QueryClient();

const DISMISSED_KEY = 'pwa-install-dismissed';

function isIOS() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function isInStandaloneMode() {
  return window.matchMedia('(display-mode: standalone)').matches ||
    ('standalone' in navigator && (navigator as { standalone?: boolean }).standalone === true);
}

function PWAManager() {
  const { canInstall, isOnline, needRefresh, triggerInstall, updateServiceWorker } = usePWA();
  const [showInstall, setShowInstall] = useState(false);
  const [showIOSHint, setShowIOSHint] = useState(false);

  useEffect(() => {
    const dismissed = localStorage.getItem(DISMISSED_KEY);
    if (dismissed) return;

    if (isIOS() && !isInStandaloneMode()) {
      // Show iOS hint after 5 seconds
      const t = setTimeout(() => setShowIOSHint(true), 5000);
      return () => clearTimeout(t);
    }
  }, []);

  useEffect(() => {
    if (canInstall) {
      const dismissed = localStorage.getItem(DISMISSED_KEY);
      if (!dismissed) setShowInstall(true);
    }
  }, [canInstall]);

  function dismiss() {
    localStorage.setItem(DISMISSED_KEY, '1');
    setShowInstall(false);
    setShowIOSHint(false);
  }

  return (
    <>
      <OfflineBar isOnline={isOnline} />
      {needRefresh && <UpdateToast onUpdate={() => updateServiceWorker(true)} />}
      {showInstall && <InstallBanner onInstall={async () => { const ok = await triggerInstall(); if (ok) setShowInstall(false); return ok; }} onDismiss={dismiss} />}
      {showIOSHint && !showInstall && <IOSInstallBanner onDismiss={dismiss} />}
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <PWAManager />
        <Routes>
          <Route path="/" element={<GuestRoute><LandingPage /></GuestRoute>} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
          <Route path="/register" element={<GuestRoute><RegisterPage /></GuestRoute>} />
          <Route path="/forgot-password" element={<GuestRoute><ForgotPasswordPage /></GuestRoute>} />
          <Route path="/reset-password" element={<GuestRoute><ResetPasswordPage /></GuestRoute>} />
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/conversations" element={<ConversationsPage />} />
            <Route path="/contacts" element={<ContactsPage />} />
            <Route path="/campaigns" element={<CampaignsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/templates" element={<TemplatesPage />} />
            <Route path="/team" element={<TeamPage />} />
            <Route path="/quick-replies" element={<QuickRepliesPage />} />
            <Route path="/labels" element={<LabelsPage />} />
            <Route path="/api-keys" element={<ApiKeysPage />} />
          </Route>
        </Routes>
        <Toaster position="top-right" />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
