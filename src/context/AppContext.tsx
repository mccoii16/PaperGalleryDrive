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
  PublicSiteInfo,
  UserProfile,
} from '../types/gallery';
import {
  auth,
  getCurrentUserIdToken,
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

  // Firebase Auth & Server-Verified Role state
  currentUser: User | null;
  /** Backwards-compatible alias for existing admin components */
  adminUser: User | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  authReady: boolean;
  sessionError: string | null;
  getAuthHeaders: (forceRefresh?: boolean) => Promise<Record<string, string>>;
  syncUserSession: (fullNameOverride?: string, forceRefresh?: boolean) => Promise<UserProfile | null>;
  signInAdmin: () => Promise<void>;
  signOutCurrentAdmin: () => Promise<void>;
  signOutAccount: () => Promise<void>;

  // Safe Public Site Info (homepage, auth pages, footer)
  publicSiteInfo: PublicSiteInfo;

  // Core studio data (loaded strictly for verified administrators)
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

const DEFAULT_PUBLIC_SITE: PublicSiteInfo = {
  businessName: 'Paper Dreams Cebu',
  logoText: 'PaperGallery',
  contactEmail: 'hello@paperdreamscebu.com',
  websiteUrl: 'https://paperdreamscebu.com',
  facebookUrl: 'https://facebook.com/paperdreamscebu',
  messengerUrl: 'https://m.me/paperdreamscebu',
  footerMessage: 'Beautiful moments, captured by Paper Dreams Cebu.',
};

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
  const [loading, setLoading] = useState(false);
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

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const [publicSiteInfo, setPublicSiteInfo] = useState<PublicSiteInfo>(DEFAULT_PUBLIC_SITE);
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

  const isAdmin = Boolean(userProfile && userProfile.role === 'admin' && userProfile.status === 'active');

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

  // Load safe public site metadata for homepage & footer (zero private data)
  useEffect(() => {
    let active = true;
    fetch('/api/public/site-info')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.site) {
          setPublicSiteInfo({ ...DEFAULT_PUBLIC_SITE, ...data.site });
        }
      })
      .catch(() => {
        // Keep safe defaults
      });
    return () => {
      active = false;
    };
  }, []);

  const getAuthHeaders = useCallback(async (forceRefresh: boolean = false): Promise<Record<string, string>> => {
    const token = await getCurrentUserIdToken(forceRefresh);
    if (!token) return {};
    return { Authorization: `Bearer ${token}` };
  }, []);

  const clearAdminWorkspaceData = useCallback(() => {
    setGalleries([]);
    setCollections([]);
    setMedia([]);
    setFavorites([]);
    setAnalytics([]);
    setDriveStatus(DEFAULT_DRIVE_STATUS);
    setError(null);
    setLoading(false);
  }, []);

  const refreshAll = useCallback(async () => {
    const token = await getCurrentUserIdToken(false);
    if (!token) {
      clearAdminWorkspaceData();
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/admin/bootstrap', {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401 || res.status === 403) {
        clearAdminWorkspaceData();
        return;
      }
      if (!res.ok) {
        throw new Error(`Failed to load studio workspace (${res.status})`);
      }
      const data = await res.json();
      setSettings(data.settings || DEFAULT_SETTINGS);
      if (data.settings) {
        setPublicSiteInfo({
          businessName: data.settings.businessName || DEFAULT_PUBLIC_SITE.businessName,
          logoText: data.settings.logoText || DEFAULT_PUBLIC_SITE.logoText,
          contactEmail: data.settings.contactEmail || DEFAULT_PUBLIC_SITE.contactEmail,
          websiteUrl: data.settings.websiteUrl || '',
          facebookUrl: data.settings.facebookUrl || '',
          messengerUrl: data.settings.messengerUrl || '',
          footerMessage: data.settings.footerMessage || DEFAULT_PUBLIC_SITE.footerMessage,
        });
      }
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
  }, [clearAdminWorkspaceData]);

  const syncUserSession = useCallback(
    async (fullNameOverride?: string, forceRefresh: boolean = false): Promise<UserProfile | null> => {
      const token = await getCurrentUserIdToken(forceRefresh);
      if (!token) {
        setUserProfile(null);
        setSessionError(null);
        return null;
      }
      try {
        setSessionError(null);
        const res = await fetch('/api/auth/session', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(fullNameOverride ? { fullName: fullNameOverride } : {}),
        });
        const data = await res.json();
        if (res.status === 403 && data?.profile) {
          setUserProfile(data.profile);
          setSessionError(data.error || 'This account is currently disabled.');
          return data.profile;
        }
        if (!res.ok) {
          setSessionError(data?.error || 'Unable to verify account session.');
          return null;
        }
        const profile = data.profile as UserProfile;
        setUserProfile(profile);
        if (data.claimedCount > 0) {
          pushToast(
            `${data.claimedCount} private ${data.claimedCount === 1 ? 'gallery has' : 'galleries have'} been added to your account.`,
            'success',
          );
        }
        return profile;
      } catch {
        setSessionError('Unable to reach authentication service.');
        return null;
      }
    },
    [pushToast],
  );

  useEffect(() => {
    let cancelled = false;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (cancelled) return;
      setCurrentUser(user);
      if (!user) {
        setUserProfile(null);
        setSessionError(null);
        clearAdminWorkspaceData();
        setAuthReady(true);
        return;
      }

      const profile = await syncUserSession(undefined, false);
      if (cancelled) return;
      if (profile && profile.role === 'admin' && profile.status === 'active') {
        await refreshAll();
      } else {
        clearAdminWorkspaceData();
      }
      if (!cancelled) {
        setAuthReady(true);
      }
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [clearAdminWorkspaceData, refreshAll, syncUserSession]);

  const signInAdmin = useCallback(async () => {
    try {
      const user = await signInAdminWithGoogle();
      const profile = await syncUserSession(undefined, true);
      if (profile?.role === 'admin') {
        await refreshAll();
        pushToast(`Signed in as ${user.email || user.displayName || 'Administrator'}.`, 'success');
      } else {
        pushToast(`Signed in as ${user.email || 'Client'}.`, 'info');
      }
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Unable to complete Google sign-in.',
        'error',
      );
    }
  }, [pushToast, refreshAll, syncUserSession]);

  const signOutAccount = useCallback(async () => {
    await signOutAdmin();
    setUserProfile(null);
    setSessionError(null);
    clearAdminWorkspaceData();
    pushToast('Signed out of PaperGallery.', 'info');
  }, [clearAdminWorkspaceData, pushToast]);

  const createGallery: AppContextValue['createGallery'] = useCallback(
    async (payload) => {
      const authHeaders = await getAuthHeaders();
      const res = await fetch('/api/admin/galleries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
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
    [getAuthHeaders, pushToast],
  );

  const updateGallery: AppContextValue['updateGallery'] = useCallback(
    async (id, patch) => {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`/api/admin/galleries/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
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
    [getAuthHeaders],
  );

  const publishGallery = useCallback(
    async (id: string) => {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`/api/admin/galleries/${encodeURIComponent(id)}/publish`, {
        method: 'POST',
        headers: authHeaders,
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
    [getAuthHeaders, pushToast],
  );

  const duplicateGallery = useCallback(
    async (id: string) => {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`/api/admin/galleries/${encodeURIComponent(id)}/duplicate`, {
        method: 'POST',
        headers: authHeaders,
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
    [getAuthHeaders, pushToast],
  );

  const deleteGallery = useCallback(
    async (id: string) => {
      const authHeaders = await getAuthHeaders();
      const target = galleries.find((g) => g.id === id);
      const res = await fetch(`/api/admin/galleries/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: authHeaders,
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
    [galleries, getAuthHeaders, pushToast],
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
      const authHeaders = await getAuthHeaders();
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save studio settings.');
      }
      setSettings(data.settings);
      setPublicSiteInfo({
        businessName: data.settings.businessName || DEFAULT_PUBLIC_SITE.businessName,
        logoText: data.settings.logoText || DEFAULT_PUBLIC_SITE.logoText,
        contactEmail: data.settings.contactEmail || DEFAULT_PUBLIC_SITE.contactEmail,
        websiteUrl: data.settings.websiteUrl || '',
        facebookUrl: data.settings.facebookUrl || '',
        messengerUrl: data.settings.messengerUrl || '',
        footerMessage: data.settings.footerMessage || DEFAULT_PUBLIC_SITE.footerMessage,
      });
      if (auth.currentUser?.emailVerified) {
        void persistSettingsToFirestore(data.settings).catch(() => {});
      }
      pushToast('Studio settings saved.', 'success');
      return data.settings;
    },
    [getAuthHeaders, pushToast],
  );

  const syncDriveFolder = useCallback(
    async (folderUrl: string, options?: { useDemoSample?: boolean; galleryId?: string }) => {
      const authHeaders = await getAuthHeaders();
      const res = await fetch('/api/drive/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          folderUrl,
          useDemoSample: Boolean(options?.useDemoSample),
          galleryId: options?.galleryId,
        }),
      });
      const data = (await res.json()) as DriveSyncResponse;
      return data;
    },
    [getAuthHeaders],
  );

  return (
    <AppContext.Provider
      value={{
        loading,
        error,
        uiTheme,
        toggleUiTheme,
        setUiTheme,
        currentUser,
        adminUser: currentUser,
        userProfile,
        isAdmin,
        authReady,
        sessionError,
        getAuthHeaders,
        syncUserSession,
        signInAdmin,
        signOutCurrentAdmin: signOutAccount,
        signOutAccount,
        publicSiteInfo,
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
