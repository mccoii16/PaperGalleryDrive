import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AdminLayout } from './components/AdminLayout';
import { OverviewPage } from './pages/OverviewPage';
import { GalleriesPage } from './pages/GalleriesPage';
import { CollectionsPage } from './pages/CollectionsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';
import { CreateGalleryWizardPage } from './pages/CreateGalleryWizardPage';
import { GalleryEditorPage } from './pages/GalleryEditorPage';
import { PublicGalleryPage } from './pages/PublicGalleryPage';

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <BrowserRouter>
          <Routes>
            {/* Completely separate Public Client Gallery Experience */}
            <Route path="/g/:gallerySlug" element={<PublicGalleryPage />} />

            {/* Protected Administrator Studio Workspace */}
            <Route element={<AdminLayout />}>
              <Route path="/" element={<OverviewPage />} />
              <Route path="/galleries" element={<GalleriesPage />} />
              <Route path="/galleries/new" element={<CreateGalleryWizardPage />} />
              <Route path="/editor/:galleryId" element={<GalleryEditorPage />} />
              <Route path="/collections" element={<CollectionsPage />} />
              <Route path="/analytics" element={<AnalyticsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AppProvider>
    </ErrorBoundary>
  );
}
