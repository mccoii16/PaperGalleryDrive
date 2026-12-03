import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import type {
  AppSettings,
  DailyAnalyticsPoint,
  DriveProviderStatus,
  DriveSyncResponse,
  FavoriteSubmission,
  GalleryCollection,
  GalleryMediaItem,
  GalleryRecord,
} from '../types/gallery';
import {
  auth,
  persistGalleryToFirestore,
  persistSettingsToFirestore,
  signInAdminWithGoogle,
  signOutAdmin,
} from '../lib/firebase';
import { addDaysIso } from '../utils/galleryUtils';

export interface ToastItem {
  id: string;
  tone: 'success' | 'error' | 'info';
  message: string;
}

interface AppContextValue {
  loading: boolean;
  error: string | null;
  uiTheme: 'light' | 'dark';
  toggleUiTheme: () => void;
  setUiTheme: (theme: 'light' | 'dark') => void;

  // Firebase Auth state
  adminUser: User | null;
  authReady: boolean;
  signInAdmin: () => Promise<void>;
  signOutCurrentAdmin: () => Promise<void>;

  // Core studio data
  settings: AppSettings;
  galleries: GalleryRecord[];
  collections: GalleryCollection[];
  media: GalleryMediaItem[];
  favorites: FavoriteSubmission[];
  analytics: DailyAnalyticsPoint[];
  driveStatus: DriveProviderStatus;
  maxZipFiles: number;
  maxZipMb: number;

  // Actions
  refreshAll: () => Promise<void>;
  createGallery: (payload: {
    gallery: Omit<GalleryRecord, 'id' | 'createdAt' | 'updatedAt' | 'visitsCount' | 'downloadsCount' | 'favoritesCount'>;
    password?: string;
    collections: GalleryCollection[];
    media: GalleryMediaItem[];
  }) => Promise<GalleryRecord>;
  updateGallery: (
    id: string,
    patch: Partial<GalleryRecord> & {
      newPassword?: string;
      media?: GalleryMediaItem[];
      collections?: GalleryCollection[];
    },
  ) => Promise<GalleryRecord>;
  publishGallery: (id: string) => Promise<GalleryRecord>;
  duplicateGallery: (id: string) => Promise<GalleryRecord>;
  deleteGallery: (id: string) => Promise<void>;
  archiveGallery: (id: string) => Promise<void>;
  extendGalleryExpiration: (id: string, extraDays: number) => Promise<void>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<AppSettings>;
  syncDriveFolder: (folderUrl: string, options?: { useDemoSample?: boolean; galleryId?: string }) => Promise<DriveSyncResponse>;

  // Notifications
  toasts: ToastItem[];
  pushToast: (message: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;
}

const DEFAULT_SETTINGS: AppSettings = {
  businessName: 'Paper Dreams Cebu',
  logoText: 'PaperGallery',
  logoUrl: '',
  contactEmail: 'hello@paperdreamscebu.com',
  websiteUrl: 'https://paperdreamscebu.com',
  facebookUrl: 'https://facebook.com/paperdreamscebu',
  messengerUrl: 'https://m.me/paperdreamscebu',
  footerMessage: 'Beautiful moments, captured by Paper Dreams Cebu.',
  defaultTheme: 'light',
  defaultExpirationDays: 90,
  defaultAllowIndividualDownload: true,
  defaultAllowBulkDownload: true,
  publicBaseUrl: '',
  updatedAt: new Date().toISOString(),
};

const DEFAULT_DRIVE_STATUS: DriveProviderStatus = {
  configured: false,
  mode: 'unconfigured',
  serviceAccountEmailMasked: null,
  lastError: null,
  setupSteps: [],
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uiTheme, setUiThemeState] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('papergallery_ui_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore storage errors
    }
    return 'light';
  });

  const [adminUser, setAdminUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [galleries, setGalleries] = useState<GalleryRecord[]>([]);
  const [collections, setCollections] = useState<GalleryCollection[]>([]);
  const [media, setMedia] = useState<GalleryMediaItem[]>([]);
  const [favorites, setFavorites] = useState<FavoriteSubmission[]>([]);
  const [analytics, setAnalytics] = useState<DailyAnalyticsPoint[]>([]);
  const [driveStatus, setDriveStatus] = useState<DriveProviderStatus>(DEFAULT_DRIVE_STATUS);
  const [maxZipFiles, setMaxZipFiles] = useState(50);
  const [maxZipMb, setMaxZipMb] = useState(250);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', uiTheme === 'dark');
    try {
      localStorage.setItem('papergallery_ui_theme', uiTheme);
    } catch {
      // ignore
    }
  }, [uiTheme]);

  const setUiTheme = useCallback((theme: 'light' | 'dark') => {
    setUiThemeState(theme);
  }, []);

  const toggleUiTheme = useCallback(() => {
    setUiThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAdminUser(user);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      setError(null);
      const res = await fetch('/api/admin/bootstrap', { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(`Failed to load studio workspace (${res.status})`);
      }
      const data = await res.json();
      setSettings(data.settings || DEFAULT_SETTINGS);
      setGalleries(data.galleries || []);
      setCollections(data.collections || []);
      setMedia(data.media || []);
      setFavorites(data.favorites || []);
      setAnalytics(data.analytics || []);
      setDriveStatus(data.driveStatus || DEFAULT_DRIVE_STATUS);
      setMaxZipFiles(data.maxZipFiles || 50);
      setMaxZipMb(data.maxZipMb || 250);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect to PaperGallery backend.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const signInAdmin = useCallback(async () => {
    try {
      const user = await signInAdminWithGoogle();
      pushToast(`Signed in as ${user.email || user.displayName || 'Administrator'}.`, 'success');
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Unable to complete Google sign-in.',
        'error',
      );
    }
  }, [pushToast]);

  const signOutCurrentAdmin = useCallback(async () => {
    await signOutAdmin();
    pushToast('Signed out of administrator session.', 'info');
  }, [pushToast]);

  const createGallery: AppContextValue['createGallery'] = useCallback(
    async (payload) => {
      const res = await fetch('/api/admin/galleries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to create gallery.');
      }
      setGalleries((prev) => [data.gallery, ...prev]);
      setCollections((prev) => [...prev, ...(data.collections || [])]);
      setMedia((prev) => [...prev, ...(data.media || [])]);
      if (auth.currentUser?.emailVerified) {
        void persistGalleryToFirestore(data.gallery).catch(() => {});
      }
      pushToast(`Gallery "${data.gallery.eventName}" created.`, 'success');
      return data.gallery;
    },
    [pushToast],
  );

  const updateGallery: AppContextValue['updateGallery'] = useCallback(
    async (id, patch) => {
      const res = await fetch(`/api/admin/galleries/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update gallery.');
      }
      setGalleries((prev) => prev.map((g) => (g.id === id ? data.gallery : g)));
      if (patch.media) {
        setMedia((prev) => [
          ...prev.filter((m) => m.galleryId !== id),
          ...patch.media!.map((m, idx) => ({ ...m, galleryId: id, sortOrder: idx })),
        ]);
      }
      if (patch.collections) {
        setCollections((prev) => [
          ...prev.filter((c) => c.galleryId !== id),
          ...patch.collections!.map((c, idx) => ({ ...c, galleryId: id, sortOrder: idx })),
        ]);
      }
      if (auth.currentUser?.emailVerified) {
        void persistGalleryToFirestore(data.gallery).catch(() => {});
      }
      return data.gallery;
    },
    [],
  );

  const publishGallery = useCallback(
    async (id: string) => {
      const res = await fetch(`/api/admin/galleries/${encodeURIComponent(id)}/publish`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to publish gallery.');
      }
      setGalleries((prev) => prev.map((g) => (g.id === id ? data.gallery : g)));
      if (auth.currentUser?.emailVerified) {
        void persistGalleryToFirestore(data.gallery).catch(() => {});
      }
      pushToast(`Published "${data.gallery.eventName}" live.`, 'success');
      return data.gallery;
    },
    [pushToast],
  );

  const duplicateGallery = useCallback(
    async (id: string) => {
      const res = await fetch(`/api/admin/galleries/${encodeURIComponent(id)}/duplicate`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to duplicate gallery.');
      }
      setGalleries((prev) => [data.gallery, ...prev]);
      setCollections((prev) => [...prev, ...(data.collections || [])]);
      setMedia((prev) => [...prev, ...(data.media || [])]);
      pushToast(`Duplicated as "${data.gallery.eventName}".`, 'success');
      return data.gallery;
    },
    [pushToast],
  );

  const deleteGallery = useCallback(
    async (id: string) => {
      const target = galleries.find((g) => g.id === id);
      const res = await fetch(`/api/admin/galleries/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        throw new Error('Failed to delete gallery record.');
      }
      setGalleries((prev) => prev.filter((g) => g.id !== id));
      setCollections((prev) => prev.filter((c) => c.galleryId !== id));
      setMedia((prev) => prev.filter((m) => m.galleryId !== id));
      setFavorites((prev) => prev.filter((f) => f.galleryId !== id));
      pushToast(
        `Deleted "${target?.eventName || 'gallery'}" record. Original Google Drive files were preserved.`,
        'info',
      );
    },
    [galleries, pushToast],
  );

  const archiveGallery = useCallback(
    async (id: string) => {
      const target = galleries.find((g) => g.id === id);
      const nextStatus = target?.status === 'archived' ? 'draft' : 'archived';
      await updateGallery(id, { status: nextStatus });
      pushToast(
        nextStatus === 'archived'
          ? `Archived "${target?.eventName}".`
          : `Restored "${target?.eventName}" to drafts.`,
        'info',
      );
    },
    [galleries, updateGallery, pushToast],
  );

  const extendGalleryExpiration = useCallback(
    async (id: string, extraDays: number) => {
      const target = galleries.find((g) => g.id === id);
      if (!target) return;
      const baseDate = new Date(target.expiresAt);
      const startFrom = Number.isNaN(baseDate.getTime()) || baseDate < new Date() ? new Date() : baseDate;
      const nextExpiresAt = addDaysIso(extraDays, startFrom);
      await updateGallery(id, {
        expiresAt: nextExpiresAt,
        status: target.status === 'expired' ? 'published' : target.status,
      });
      pushToast(`Extended "${target.eventName}" availability by ${extraDays} days.`, 'success');
    },
    [galleries, updateGallery, pushToast],
  );

  const updateSettings = useCallback(
    async (patch: Partial<AppSettings>) => {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save studio settings.');
      }
      setSettings(data.settings);
      if (auth.currentUser?.emailVerified) {
        void persistSettingsToFirestore(data.settings).catch(() => {});
      }
      pushToast('Studio settings saved.', 'success');
      return data.settings;
    },
    [pushToast],
  );

  const syncDriveFolder = useCallback(
    async (folderUrl: string, options?: { useDemoSample?: boolean; galleryId?: string }) => {
      const res = await fetch('/api/drive/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          folderUrl,
          useDemoSample: Boolean(options?.useDemoSample),
          galleryId: options?.galleryId,
        }),
      });
      const data = (await res.json()) as DriveSyncResponse;
      return data;
    },
    [],
  );

  return (
    <AppContext.Provider
      value={{
        loading,
        error,
        uiTheme,
        toggleUiTheme,
        setUiTheme,
        adminUser,
        authReady,
        signInAdmin,
        signOutCurrentAdmin,
        settings,
        galleries,
        collections,
        media,
        favorites,
        analytics,
        driveStatus,
        maxZipFiles,
        maxZipMb,
        refreshAll,
        createGallery,
        updateGallery,
        publishGallery,
        duplicateGallery,
        deleteGallery,
        archiveGallery,
        extendGalleryExpiration,
        updateSettings,
        syncDriveFolder,
        toasts,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
