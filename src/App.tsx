import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AdminLayout } from './components/AdminLayout';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';
import { AccountSettingsPage } from './pages/AccountSettingsPage';
import { OverviewPage } from './pages/OverviewPage';
import { GalleriesPage } from './pages/GalleriesPage';
import { CollectionsPage } from './pages/CollectionsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';
import { CreateGalleryWizardPage } from './pages/CreateGalleryWizardPage';
import { GalleryEditorPage } from './pages/GalleryEditorPage';
import { PublicGalleryPage } from './pages/PublicGalleryPage';
import { SuperAdminPage } from './pages/SuperAdminPage';
import { BillingPage } from './pages/BillingPage';

function LegacyAdminEditorRedirect() {
  const { galleryId } = useParams<{ galleryId: string }>();
  return (
    <Navigate
      to={galleryId ? `/editor/${encodeURIComponent(galleryId)}` : '/galleries'}
      replace
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <BrowserRouter>
          <Routes>
            {/* Public SaaS Homepage */}
            <Route path="/" element={<HomePage />} />
            <Route path="/privacy" element={<HomePage legalModal="privacy" />} />
            <Route path="/terms" element={<HomePage legalModal="terms" />} />

            {/* Self-Service Authentication Flows */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />

            {/* Public Client Gallery Experience (No visitor account required for unlisted/password galleries) */}
            <Route path="/g/:gallerySlug" element={<PublicGalleryPage />} />

            {/* Protected Creator Workspace (Any active registered user) */}
            <Route element={<AdminLayout />}>
              <Route path="/dashboard" element={<OverviewPage />} />
              <Route path="/galleries" element={<GalleriesPage />} />
              <Route path="/galleries/new" element={<CreateGalleryWizardPage />} />
              <Route path="/editor/:galleryId" element={<GalleryEditorPage />} />
              <Route path="/collections" element={<CollectionsPage />} />
              <Route path="/analytics" element={<AnalyticsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/billing" element={<BillingPage />} />
              <Route path="/account" element={<AccountSettingsPage />} />
            </Route>

            {/* Protected Super Administrator Platform Console */}
            <Route path="/super-admin" element={<SuperAdminPage />} />

            {/* Backwards-compatible redirects from previous routes */}
            <Route path="/my-galleries" element={<Navigate to="/dashboard" replace />} />
            <Route path="/admin" element={<Navigate to="/dashboard" replace />} />
            <Route path="/admin/galleries" element={<Navigate to="/galleries" replace />} />
            <Route path="/admin/galleries/new" element={<Navigate to="/galleries/new" replace />} />
            <Route path="/admin/editor/:galleryId" element={<LegacyAdminEditorRedirect />} />
            <Route path="/admin/collections" element={<Navigate to="/collections" replace />} />
            <Route path="/admin/analytics" element={<Navigate to="/analytics" replace />} />
            <Route path="/admin/settings" element={<Navigate to="/settings" replace />} />
            <Route path="/admin/clients" element={<Navigate to="/dashboard" replace />} />
            <Route path="/invite" element={<Navigate to="/" replace />} />
            <Route path="/invite/:token" element={<Navigate to="/" replace />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AppProvider>
    </ErrorBoundary>
  );
}
