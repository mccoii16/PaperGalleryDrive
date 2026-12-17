import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';

const AdminLayout = lazy(() =>
  import('./components/AdminLayout').then((m) => ({ default: m.AdminLayout })),
);
const HomePage = lazy(() =>
  import('./pages/HomePage').then((m) => ({ default: m.HomePage })),
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const RegisterPage = lazy(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage })),
);
const ForgotPasswordPage = lazy(() =>
  import('./pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })),
);
const ResetPasswordPage = lazy(() =>
  import('./pages/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })),
);
const VerifyEmailPage = lazy(() =>
  import('./pages/VerifyEmailPage').then((m) => ({ default: m.VerifyEmailPage })),
);
const AccountSettingsPage = lazy(() =>
  import('./pages/AccountSettingsPage').then((m) => ({ default: m.AccountSettingsPage })),
);
const OverviewPage = lazy(() =>
  import('./pages/OverviewPage').then((m) => ({ default: m.OverviewPage })),
);
const GalleriesPage = lazy(() =>
  import('./pages/GalleriesPage').then((m) => ({ default: m.GalleriesPage })),
);
const CollectionsPage = lazy(() =>
  import('./pages/CollectionsPage').then((m) => ({ default: m.CollectionsPage })),
);
const AnalyticsPage = lazy(() =>
  import('./pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const CreateGalleryWizardPage = lazy(() =>
  import('./pages/CreateGalleryWizardPage').then((m) => ({ default: m.CreateGalleryWizardPage })),
);
const GalleryEditorPage = lazy(() =>
  import('./pages/GalleryEditorPage').then((m) => ({ default: m.GalleryEditorPage })),
);
const PublicGalleryPage = lazy(() =>
  import('./pages/PublicGalleryPage').then((m) => ({ default: m.PublicGalleryPage })),
);
const SuperAdminPage = lazy(() =>
  import('./pages/SuperAdminPage').then((m) => ({ default: m.SuperAdminPage })),
);
const BillingPage = lazy(() =>
  import('./pages/BillingPage').then((m) => ({ default: m.BillingPage })),
);

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-[100dvh] flex items-center justify-center bg-[#FAF9FF] dark:bg-[#101014]"
    >
      <div className="flex flex-col items-center gap-3">
        <div
          className="w-7 h-7 rounded-full border-2 border-[#7020F8]/25 border-t-[#7020F8] animate-spin"
          aria-hidden="true"
        />
        <span className="sr-only">Loading…</span>
      </div>
    </div>
  );
}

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
          <Suspense fallback={<RouteLoadingFallback />}>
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
          </Suspense>
        </BrowserRouter>
      </AppProvider>
    </ErrorBoundary>
  );
}
