import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import type {
  AppSettings,
  DailyAnalyticsPoint,
  DriveFolderAuthorization,
  DriveProviderStatus,
  FavoriteSubmission,
  GalleryCollection,
  GalleryMediaItem,
  GalleryRecord,
  PersistenceStatus,
  PlanDefinition,
  PlanEntitlements,
  PlatformSettings,
  PublicSiteInfo,
  UserProfile,
  WorkspaceBootstrapPayload,
} from '../types/gallery';
import {
  auth,
  getCurrentUserIdToken,
  signInWithGoogleAccount,
  signOutAdmin,
} from '../lib/firebase';
import { addDaysIso } from '../utils/galleryUtils';

export interface ToastMessage {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'error';
}

export interface DriveSyncResult {
  ok: boolean;
  mode?: 'live_drive' | 'demo_sample';
  code?: 'FOLDER_OWNED_BY_OTHER' | 'FOLDER_VERIFICATION_REQUIRED';
  folderId: string;
  folderName: string;
  verificationToken?: string;
  media: GalleryMediaItem[];
  unsupportedFiles: string[];
  message: string;
}

export interface DriveVerifyResult {
  ok: boolean;
  verified: boolean;
  authorization?: DriveFolderAuthorization;
  reason?: string;
  error?: string;
}

interface AppContextValue {
  loading: boolean;
  error: string | null;
  authReady: boolean;
  currentUser: User | null;
  userProfile: UserProfile | null;
  plan: PlanDefinition | null;
  entitlements: PlanEntitlements | null;
  platformSettings: PlatformSettings | null;
  isSuperAdmin: boolean;
  publicSiteInfo: PublicSiteInfo;
  galleries: GalleryRecord[];
  collections: GalleryCollection[];
  media: GalleryMediaItem[];
  favorites: FavoriteSubmission[];
  analytics: DailyAnalyticsPoint[];
  driveAuthorizations: DriveFolderAuthorization[];
  settings: AppSettings;
  driveStatus: DriveProviderStatus;
  persistence: PersistenceStatus;
  uiTheme: 'light' | 'dark';
  toggleUiTheme: () => void;
  toasts: ToastMessage[];
  pushToast: (message: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  getAuthHeaders: (forceRefresh?: boolean) => Promise<Record<string, string>>;
  syncUserSession: (fullNameOverride?: string) => Promise<UserProfile | null>;
  signInWithGoogle: () => Promise<UserProfile | null>;
  signOutAccount: () => Promise<void>;
  refreshBootstrap: () => Promise<void>;
  createGallery: (payload: {
    gallery: Omit<
      GalleryRecord,
      'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'visitsCount' | 'downloadsCount' | 'favoritesCount'
    >;
    password?: string;
    collections: GalleryCollection[];
    media: GalleryMediaItem[];
  }) => Promise<GalleryRecord>;
  updateGallery: (
    id: string,
    patch: Partial<GalleryRecord> & {
      newPassword?: string;
      collections?: GalleryCollection[];
      media?: GalleryMediaItem[];
    },
  ) => Promise<GalleryRecord>;
  publishGallery: (id: string) => Promise<GalleryRecord>;
  duplicateGallery: (id: string) => Promise<GalleryRecord>;
  archiveGallery: (id: string) => Promise<void>;
  deleteGallery: (id: string) => Promise<void>;
  extendGalleryExpiration: (id: string, extraDays: number) => Promise<void>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<AppSettings>;
  verifyDriveFolder: (folderUrl: string) => Promise<DriveVerifyResult>;
  syncDriveFolder: (folderUrl: string, options?: { useDemoSample?: boolean }) => Promise<DriveSyncResult>;
  syncGalleryNow: (id: string) => Promise<{ ok: boolean; addedCount: number; removedCount: number }>;
}

const DEFAULT_PUBLIC_SITE: PublicSiteInfo = {
  appName: 'PaperGallery',
  brandingTagline: 'Editorial photography galleries powered directly by your Google Drive.',
  earlyAccessEnabled: true,
  earlyAccessBannerText: 'Free access to all features during early access.',
  registrationOpen: true,
  supportEmail: 'hello@papergallery.app',
  businessName: 'PaperGallery',
  logoText: 'PaperGallery',
  contactEmail: 'hello@papergallery.app',
  websiteUrl: '',
  facebookUrl: '',
  messengerUrl: '',
  footerMessage: 'PaperGallery — Editorial photography galleries powered by Google Drive.',
};

const DEFAULT_SETTINGS: AppSettings = {
  businessName: 'Photography Studio',
  logoText: 'PaperGallery',
  logoUrl: '',
  contactEmail: '',
  websiteUrl: '',
  facebookUrl: '',
  messengerUrl: '',
  footerMessage: 'Photographs delivered with PaperGallery.',
  publicBaseUrl: '',
  defaultExpirationDays: 90,
  defaultAllowIndividualDownload: true,
  defaultAllowBulkDownload: true,
  defaultTheme: 'light',
  defaultBackgroundColor: '#F9F8F5',
  defaultAccentColor: '#B98094',
  defaultHeadingFont: 'Cormorant Garamond',
  defaultBodyFont: 'Manrope',
  hidePlatformAttribution: false,
  maxZipFiles: 50,
  maxZipMb: 250,
};

const DEFAULT_DRIVE_STATUS: DriveProviderStatus = {
  configured: false,
  mode: 'unconfigured',
  serviceAccountEmailMasked: null,
  serviceAccountShareEmail: null,
  lastError: null,
  setupSteps: [],
};

const DEFAULT_PERSISTENCE: PersistenceStatus = {
  mode: 'local_file',
  persistent: true,
  provider: 'Local storage',
  lastError: null,
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [plan, setPlan] = useState<PlanDefinition | null>(null);
  const [entitlements, setEntitlements] = useState<PlanEntitlements | null>(null);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings | null>(null);
  const [publicSiteInfo, setPublicSiteInfo] = useState<PublicSiteInfo>(DEFAULT_PUBLIC_SITE);
  const [galleries, setGalleries] = useState<GalleryRecord[]>([]);
  const [collections, setCollections] = useState<GalleryCollection[]>([]);
  const [media, setMedia] = useState<GalleryMediaItem[]>([]);
  const [favorites, setFavorites] = useState<FavoriteSubmission[]>([]);
  const [analytics, setAnalytics] = useState<DailyAnalyticsPoint[]>([]);
  const [driveAuthorizations, setDriveAuthorizations] = useState<DriveFolderAuthorization[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [driveStatus, setDriveStatus] = useState<DriveProviderStatus>(DEFAULT_DRIVE_STATUS);
  const [persistence, setPersistence] = useState<PersistenceStatus>(DEFAULT_PERSISTENCE);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [uiTheme, setUiTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('pg_ui_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const isSuperAdmin = Boolean(userProfile?.role === 'super_admin' && userProfile?.status === 'active');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', uiTheme === 'dark');
    try {
      localStorage.setItem('pg_ui_theme', uiTheme);
    } catch {
      // Ignore storage failures
    }
  }, [uiTheme]);

  const toggleUiTheme = useCallback(() => {
    setUiTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const pushToast = useCallback((message: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const getAuthHeaders = useCallback(async (forceRefresh: boolean = false): Promise<Record<string, string>> => {
    const token = await getCurrentUserIdToken(forceRefresh);
    if (!token) return {};
    return { Authorization: `Bearer ${token}` };
  }, []);

  // Load public site info on mount (safe, zero private user data)
  useEffect(() => {
    fetch('/api/public/site-info')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: PublicSiteInfo | null) => {
        if (data && data.appName) setPublicSiteInfo(data);
      })
      .catch(() => {});
  }, []);

  const clearWorkspaceData = useCallback(() => {
    setGalleries([]);
    setCollections([]);
    setMedia([]);
    setFavorites([]);
    setAnalytics([]);
    setDriveAuthorizations([]);
    setSettings(DEFAULT_SETTINGS);
    setPlan(null);
    setEntitlements(null);
    setError(null);
  }, []);

  const refreshBootstrap = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const headers = await getAuthHeaders();
      if (!headers.Authorization) {
        clearWorkspaceData();
        return;
      }
      const res = await fetch('/api/workspace/bootstrap', {
        headers,
        cache: 'no-store',
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `Failed to load workspace (${res.status})`);
      }
      const data = (await res.json()) as WorkspaceBootstrapPayload;
      setUserProfile(data.userProfile);
      setPlan(data.plan);
      setEntitlements(data.entitlements);
      setPlatformSettings(data.platformSettings);
      setGalleries(data.galleries);
      setCollections(data.collections);
      setMedia(data.media);
      setFavorites(data.favorites);
      setAnalytics(data.analytics);
      setDriveAuthorizations(data.driveAuthorizations || []);
      setSettings(data.settings);
      setDriveStatus(data.driveStatus);
      if (data.persistence) {
        setPersistence(data.persistence);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach workspace server.');
    } finally {
      setLoading(false);
    }
  }, [clearWorkspaceData, getAuthHeaders]);

  const syncUserSession = useCallback(
    async (fullNameOverride?: string): Promise<UserProfile | null> => {
      const headers = await getAuthHeaders(true);
      if (!headers.Authorization) {
        setUserProfile(null);
        clearWorkspaceData();
        return null;
      }

      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(fullNameOverride ? { fullName: fullNameOverride } : {}),
      });
      const data = (await res.json().catch(() => ({}))) as {
        profile?: UserProfile;
        plan?: PlanDefinition;
        entitlements?: PlanEntitlements;
        error?: string;
      };

      if (!res.ok || !data.profile) {
        if (data.error) pushToast(data.error, 'error');
        setUserProfile(null);
        clearWorkspaceData();
        return null;
      }

      setUserProfile(data.profile);
      if (data.plan) setPlan(data.plan);
      if (data.entitlements) setEntitlements(data.entitlements);

      if (data.profile.status === 'active') {
        await refreshBootstrap();
      } else {
        clearWorkspaceData();
      }
      return data.profile;
    },
    [clearWorkspaceData, getAuthHeaders, pushToast, refreshBootstrap],
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (!user) {
        setUserProfile(null);
        clearWorkspaceData();
        setAuthReady(true);
        return;
      }
      try {
        await syncUserSession();
      } catch {
        setUserProfile(null);
        clearWorkspaceData();
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [clearWorkspaceData, syncUserSession]);

  const signInWithGoogle = useCallback(async (): Promise<UserProfile | null> => {
    const user = await signInWithGoogleAccount();
    setCurrentUser(user);
    return syncUserSession(user.displayName || undefined);
  }, [syncUserSession]);

  const signOutAccount = useCallback(async () => {
    await signOutAdmin();
    setCurrentUser(null);
    setUserProfile(null);
    clearWorkspaceData();
    pushToast('Signed out.', 'info');
  }, [clearWorkspaceData, pushToast]);

  const createGallery: AppContextValue['createGallery'] = useCallback(
    async (payload) => {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/workspace/galleries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create gallery.');
      await refreshBootstrap();
      pushToast(`Gallery "${data.gallery.eventName}" created.`, 'success');
      return data.gallery as GalleryRecord;
    },
    [getAuthHeaders, pushToast, refreshBootstrap],
  );

  const updateGallery: AppContextValue['updateGallery'] = useCallback(
    async (id, patch) => {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/workspace/galleries/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save gallery updates.');
      setGalleries((prev) => prev.map((g) => (g.id === id ? data.gallery : g)));
      if (patch.collections || patch.media) {
        await refreshBootstrap();
      }
      return data.gallery as GalleryRecord;
    },
    [getAuthHeaders, refreshBootstrap],
  );

  const publishGallery = useCallback(
    async (id: string) => {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/workspace/galleries/${encodeURIComponent(id)}/publish`, {
        method: 'POST',
        headers,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to publish gallery.');
      setGalleries((prev) => prev.map((g) => (g.id === id ? data.gallery : g)));
      pushToast('Gallery published live.', 'success');
      return data.gallery as GalleryRecord;
    },
    [getAuthHeaders, pushToast],
  );

  const duplicateGallery = useCallback(
    async (id: string) => {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/workspace/galleries/${encodeURIComponent(id)}/duplicate`, {
        method: 'POST',
        headers,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to duplicate gallery.');
      await refreshBootstrap();
      pushToast(`Duplicated "${data.gallery.eventName}".`, 'success');
      return data.gallery as GalleryRecord;
    },
    [getAuthHeaders, pushToast, refreshBootstrap],
  );

  const archiveGallery = useCallback(
    async (id: string) => {
      const target = galleries.find((g) => g.id === id);
      const nextStatus = target?.status === 'archived' ? 'draft' : 'archived';
      await updateGallery(id, { status: nextStatus });
      pushToast(nextStatus === 'archived' ? 'Gallery archived.' : 'Gallery restored to draft.', 'info');
    },
    [galleries, pushToast, updateGallery],
  );

  const deleteGallery = useCallback(
    async (id: string) => {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/workspace/galleries/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to delete gallery.');
      }
      await refreshBootstrap();
      pushToast('Gallery deleted. Original Google Drive files were not modified.', 'info');
    },
    [getAuthHeaders, pushToast, refreshBootstrap],
  );

  const extendGalleryExpiration = useCallback(
    async (id: string, extraDays: number) => {
      const target = galleries.find((g) => g.id === id);
      const baseDate = target ? new Date(Math.max(Date.now(), Date.parse(target.expiresAt) || Date.now())) : new Date();
      await updateGallery(id, {
        expiresAt: addDaysIso(extraDays, baseDate),
        status: target?.status === 'expired' ? 'published' : target?.status,
      });
      pushToast(`Extended gallery availability by ${extraDays} days.`, 'success');
    },
    [galleries, pushToast, updateGallery],
  );

  const updateSettings = useCallback(
    async (patch: Partial<AppSettings>) => {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/workspace/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update settings.');
      setSettings(data.settings);
      pushToast('Workspace settings saved.', 'success');
      return data.settings as AppSettings;
    },
    [getAuthHeaders, pushToast],
  );

  const verifyDriveFolder = useCallback(
    async (folderUrl: string): Promise<DriveVerifyResult> => {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/drive/verify-folder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ folderUrl }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, verified: false, error: data.error || 'Unable to verify Drive folder.' };
      }
      return {
        ok: true,
        verified: Boolean(data.verified),
        authorization: data.authorization,
        reason: data.reason,
      };
    },
    [getAuthHeaders],
  );

  const syncDriveFolder = useCallback(
    async (folderUrl: string, options?: { useDemoSample?: boolean }): Promise<DriveSyncResult> => {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/drive/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ folderUrl, useDemoSample: Boolean(options?.useDemoSample) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          code: data.code,
          folderId: data.folderId || '',
          folderName: data.folderName || '',
          verificationToken: data.verificationToken,
          media: [],
          unsupportedFiles: [],
          message: data.error || 'Unable to sync Google Drive folder.',
        };
      }
      return {
        ok: true,
        mode: data.mode,
        folderId: data.folderId || '',
        folderName: data.folderName || '',
        media: data.media || [],
        unsupportedFiles: data.unsupportedFiles || [],
        message: data.message || 'Synchronized photographs.',
      };
    },
    [getAuthHeaders],
  );

  const syncGalleryNow = useCallback(
    async (id: string): Promise<{ ok: boolean; addedCount: number; removedCount: number }> => {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/workspace/galleries/${encodeURIComponent(id)}/sync`, {
        method: 'POST',
        headers,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        pushToast(data.error || 'Unable to sync gallery with Google Drive.', 'error');
        return { ok: false, addedCount: 0, removedCount: 0 };
      }
      await refreshBootstrap();
      const added = Number(data.addedCount || 0);
      const removed = Number(data.removedCount || 0);
      if (added > 0 || removed > 0) {
        const parts: string[] = [];
        if (added > 0) parts.push(`${added} new photo${added === 1 ? '' : 's'} added`);
        if (removed > 0) parts.push(`${removed} removed`);
        pushToast(`Drive synced: ${parts.join(', ')}.`, 'success');
      } else {
        pushToast('Gallery is already up to date with Google Drive.', 'info');
      }
      return { ok: true, addedCount: added, removedCount: removed };
    },
    [getAuthHeaders, pushToast, refreshBootstrap],
  );

  return (
    <AppContext.Provider
      value={{
        loading,
        error,
        authReady,
        currentUser,
        userProfile,
        plan,
        entitlements,
        platformSettings,
        isSuperAdmin,
        publicSiteInfo,
        galleries,
        collections,
        media,
        favorites,
        analytics,
        driveAuthorizations,
        settings,
        driveStatus,
        persistence,
        uiTheme,
        toggleUiTheme,
        toasts,
        pushToast,
        dismissToast,
        getAuthHeaders,
        syncUserSession,
        signInWithGoogle,
        signOutAccount,
        refreshBootstrap,
        createGallery,
        updateGallery,
        publishGallery,
        duplicateGallery,
        archiveGallery,
        deleteGallery,
        extendGalleryExpiration,
        updateSettings,
        verifyDriveFolder,
        syncDriveFolder,
        syncGalleryNow,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
