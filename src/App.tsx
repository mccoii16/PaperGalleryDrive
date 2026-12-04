import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AdminLayout } from './components/AdminLayout';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';
import { MyGalleriesPage } from './pages/MyGalleriesPage';
import { AccountSettingsPage } from './pages/AccountSettingsPage';
import { InviteRedeemPage } from './pages/InviteRedeemPage';
import { OverviewPage } from './pages/OverviewPage';
import { GalleriesPage } from './pages/GalleriesPage';
import { AdminClientsPage } from './pages/AdminClientsPage';
import { CollectionsPage } from './pages/CollectionsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';
import { CreateGalleryWizardPage } from './pages/CreateGalleryWizardPage';
import { GalleryEditorPage } from './pages/GalleryEditorPage';
import { PublicGalleryPage } from './pages/PublicGalleryPage';

function LegacyEditorRedirect() {
  const { galleryId } = useParams<{ galleryId: string }>();
  return <Navigate to={galleryId ? `/admin/editor/${encodeURIComponent(galleryId)}` : '/admin/galleries'} replace />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Editorial Website */}
            <Route path="/" element={<HomePage />} />

            {/* Authentication Flows */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />

            {/* Private Client Workspace */}
            <Route path="/my-galleries" element={<MyGalleriesPage />} />
            <Route path="/account" element={<AccountSettingsPage />} />

            {/* Gallery Invitations (Link & Code Entry) */}
            <Route path="/invite" element={<InviteRedeemPage />} />
            <Route path="/invite/:token" element={<InviteRedeemPage />} />

            {/* Private Authenticated Client Gallery Experience (Existing URLs preserved) */}
            <Route path="/g/:gallerySlug" element={<PublicGalleryPage />} />

            {/* Protected Administrator Studio Workspace */}
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<OverviewPage />} />
              <Route path="galleries" element={<GalleriesPage />} />
              <Route path="galleries/new" element={<CreateGalleryWizardPage />} />
              <Route path="clients" element={<AdminClientsPage />} />
              <Route path="editor/:galleryId" element={<GalleryEditorPage />} />
              <Route path="collections" element={<CollectionsPage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            {/* Backwards-compatible redirects for previous admin bookmarks */}
            <Route path="/galleries" element={<Navigate to="/admin/galleries" replace />} />
            <Route path="/galleries/new" element={<Navigate to="/admin/galleries/new" replace />} />
            <Route path="/editor/:galleryId" element={<LegacyEditorRedirect />} />
            <Route path="/collections" element={<Navigate to="/admin/collections" replace />} />
            <Route path="/analytics" element={<Navigate to="/admin/analytics" replace />} />
            <Route path="/settings" element={<Navigate to="/admin/settings" replace />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AppProvider>
    </ErrorBoundary>
  );
}
