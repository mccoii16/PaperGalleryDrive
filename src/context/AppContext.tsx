import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import type {
  AppSettings,
  BillingOrder,
  CheckoutBillingPeriod,
  DailyAnalyticsPoint,
  DriveFolderAuthorization,
  DriveProviderStatus,
  FavoriteSubmission,
  FeedbackCategory,
  GalleryCollection,
  GalleryMediaItem,
  GalleryRecord,
  PaidPackageId,
  PayMongoMode,
  PersistenceStatus,
  PlanDefinition,
  PlanEntitlements,
  PlatformSettings,
  PublicSiteInfo,
  UserProfile,
  WorkspaceBillingSummary,
  WorkspaceBootstrapPayload,
} from '../types/gallery';
import {
  auth,
  getCurrentUserIdToken,
  signInWithGoogleAccount,
  signOutAdmin,
} from '../lib/firebase';
import { addDaysIso } from '../utils/galleryUtils';
import {
  DEFAULT_PUBLIC_BETA_BANNER_TEXT,
  resolvePublicBetaMode,
} from '../config/publicSiteFlags';

export interface ToastMessage {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'error';
}

export class WorkspaceApiError extends Error {
  status: number;
  code?: 'ACTIVE_GALLERY_LIMIT_REACHED' | 'FREELANCER_FEATURE_REQUIRED' | string;
  activeCount?: number;
  limit?: number;
  planId?: string;
  galleryId?: string;
  feature?: string;

  constructor(
    message: string,
    options: {
      status: number;
      code?: string;
      activeCount?: number;
      limit?: number;
      planId?: string;
      galleryId?: string;
      feature?: string;
    },
  ) {
    super(message);
    this.name = 'WorkspaceApiError';
    this.status = options.status;
    this.code = options.code;
    this.activeCount = options.activeCount;
    this.limit = options.limit;
    this.planId = options.planId;
    this.galleryId = options.galleryId;
    this.feature = options.feature;
  }
}

export interface StartCheckoutPayload {
  packageId: PaidPackageId;
  billingPeriod: CheckoutBillingPeriod;
  galleryId?: string;
  returnPath?: string;
}

export interface StartCheckoutResult {
  ok: true;
  orderId: string;
  checkoutUrl: string;
  mode: PayMongoMode;
  amountPhp: number;
  durationLabel: string;
  accessEndDatePreview: string;
  order: BillingOrder;
}

export interface ReconcileOrderResult {
  ok: boolean;
  reconciled: boolean;
  order: BillingOrder;
  billing: WorkspaceBillingSummary;
  message?: string;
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
  billing: WorkspaceBillingSummary | null;
  platformSettings: PlatformSettings | null;
  isSuperAdmin: boolean;
  isPublicBetaMode: boolean;
  publicSiteInfo: PublicSiteInfo;
  feedbackModalOpen: boolean;
  feedbackModalCategory: FeedbackCategory;
  openFeedbackModal: (defaultCategory?: FeedbackCategory) => void;
  closeFeedbackModal: () => void;
  submitFeedback: (payload: {
    category: FeedbackCategory;
    subject: string;
    description: string;
    pagePath: string;
  }) => Promise<{ ok: true; message: string }>;
  galleries: GalleryRecord[];
  collections: GalleryCollection[];
  media: GalleryMediaItem[];
  favorites: FavoriteSubmission[];
  analytics: DailyAnalyticsPoint[];
  analyticsByGallery: Record<string, DailyAnalyticsPoint[]>;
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
  refreshPublicSiteInfo: () => Promise<void>;
  refreshBootstrap: () => Promise<void>;
  refreshBilling: () => Promise<WorkspaceBillingSummary | null>;
  startBillingCheckout: (payload: StartCheckoutPayload) => Promise<StartCheckoutResult>;
  fetchBillingOrder: (orderId: string) => Promise<{ order: BillingOrder; billing: WorkspaceBillingSummary }>;
  reconcileBillingOrder: (orderId: string) => Promise<ReconcileOrderResult>;
  cancelBillingOrder: (orderId: string) => Promise<{ order: BillingOrder; billing: WorkspaceBillingSummary }>;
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
  syncDriveFolder: (
    folderUrl: string,
    options?: { useDemoSample?: boolean; signal?: AbortSignal },
  ) => Promise<DriveSyncResult>;
  syncGalleryNow: (id: string) => Promise<{ ok: boolean; addedCount: number; removedCount: number }>;
}

const DEFAULT_PUBLIC_SITE: PublicSiteInfo = {
  appName: 'Piclaya',
  brandingTagline: 'Turn Google Drive folders into professional photo galleries.',
  earlyAccessEnabled: true,
  earlyAccessBannerText: DEFAULT_PUBLIC_BETA_BANNER_TEXT,
  registrationOpen: true,
  supportEmail: 'hello@piclaya.app',
  businessName: 'Piclaya',
  logoText: 'Piclaya',
  contactEmail: 'hello@piclaya.app',
  websiteUrl: '',
  facebookUrl: '',
  messengerUrl: '',
  footerMessage: 'Piclaya — Turn Google Drive folders into professional photo galleries.',
};

const DEFAULT_SETTINGS: AppSettings = {
  businessName: 'Photography Studio',
  logoText: 'Piclaya',
  logoUrl: '',
  contactEmail: '',
  websiteUrl: '',
  facebookUrl: '',
  messengerUrl: '',
  footerMessage: 'Photographs delivered with Piclaya.',
  publicBaseUrl: 'https://piclaya.com',
  defaultExpirationDays: 90,
  defaultAllowIndividualDownload: true,
  defaultAllowBulkDownload: true,
  defaultAccessMode: '',
  defaultAutoSync: true,
  defaultTheme: 'light',
  defaultBackgroundColor: '#FFFFFF',
  defaultAccentColor: '#7020F8',
  defaultHeadingFont: 'Manrope',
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

function toWorkspaceApiError(status: number, data: Record<string, unknown>, fallback: string): WorkspaceApiError {
  return new WorkspaceApiError(
    typeof data.error === 'string' && data.error ? data.error : fallback,
    {
      status,
      code: typeof data.code === 'string' ? data.code : undefined,
      activeCount: typeof data.activeCount === 'number' ? data.activeCount : undefined,
      limit: typeof data.limit === 'number' ? data.limit : undefined,
      planId: typeof data.planId === 'string' ? data.planId : undefined,
      galleryId: typeof data.galleryId === 'string' ? data.galleryId : undefined,
      feature: typeof data.feature === 'string' ? data.feature : undefined,
    },
  );
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [plan, setPlan] = useState<PlanDefinition | null>(null);
  const [entitlements, setEntitlements] = useState<PlanEntitlements | null>(null);
  const [billing, setBilling] = useState<WorkspaceBillingSummary | null>(null);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings | null>(null);
  const [publicSiteInfo, setPublicSiteInfo] = useState<PublicSiteInfo>(DEFAULT_PUBLIC_SITE);
  const [galleries, setGalleries] = useState<GalleryRecord[]>([]);
  const [collections, setCollections] = useState<GalleryCollection[]>([]);
  const [media, setMedia] = useState<GalleryMediaItem[]>([]);
  const [favorites, setFavorites] = useState<FavoriteSubmission[]>([]);
  const [analytics, setAnalytics] = useState<DailyAnalyticsPoint[]>([]);
  const [analyticsByGallery, setAnalyticsByGallery] = useState<Record<string, DailyAnalyticsPoint[]>>({});
  const [driveAuthorizations, setDriveAuthorizations] = useState<DriveFolderAuthorization[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [driveStatus, setDriveStatus] = useState<DriveProviderStatus>(DEFAULT_DRIVE_STATUS);
  const [persistence, setPersistence] = useState<PersistenceStatus>(DEFAULT_PERSISTENCE);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [feedbackModalCategory, setFeedbackModalCategory] = useState<FeedbackCategory>('feedback');
  const [uiTheme, setUiTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('pg_ui_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const isSuperAdmin = Boolean(userProfile?.role === 'super_admin' && userProfile?.status === 'active');
  const isPublicBetaMode = resolvePublicBetaMode(
    platformSettings ? platformSettings.earlyAccessEnabled : publicSiteInfo.earlyAccessEnabled,
  );

  const openFeedbackModal = useCallback((defaultCategory: FeedbackCategory = 'feedback') => {
    setFeedbackModalCategory(defaultCategory);
    setFeedbackModalOpen(true);
  }, []);

  const closeFeedbackModal = useCallback(() => {
    setFeedbackModalOpen(false);
  }, []);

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
  const refreshPublicSiteInfo = useCallback(async () => {
    try {
      const res = await fetch('/api/public/site-info', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as PublicSiteInfo | null;
      if (data && data.appName) setPublicSiteInfo(data);
    } catch {
      // keep existing fallback public site info
    }
  }, []);

  useEffect(() => {
    void refreshPublicSiteInfo();
  }, [refreshPublicSiteInfo]);

  const authEpochRef = useRef(0);
  const lastAuthUidRef = useRef<string | null>(null);

  const clearWorkspaceData = useCallback(() => {
    setGalleries([]);
    setCollections([]);
    setMedia([]);
    setFavorites([]);
    setAnalytics([]);
    setAnalyticsByGallery({});
    setDriveAuthorizations([]);
    setSettings(DEFAULT_SETTINGS);
    setPlan(null);
    setEntitlements(null);
    setBilling(null);
    setError(null);
  }, []);

  const refreshBootstrap = useCallback(async (expectedEpoch?: number) => {
    const epoch = expectedEpoch ?? authEpochRef.current;
    setLoading(true);
    setError(null);
    try {
      const headers = await getAuthHeaders();
      if (epoch !== authEpochRef.current) return;
      if (!headers.Authorization) {
        clearWorkspaceData();
        return;
      }
      const res = await fetch('/api/workspace/bootstrap', {
        headers,
        cache: 'no-store',
      });
      if (epoch !== authEpochRef.current) return;
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `Failed to load workspace (${res.status})`);
      }
      const data = (await res.json()) as WorkspaceBootstrapPayload;
      if (epoch !== authEpochRef.current) return;
      setUserProfile(data.userProfile);
      setPlan(data.plan);
      setEntitlements(data.entitlements);
      setBilling(data.billing || null);
      setPlatformSettings(data.platformSettings);
      setGalleries(data.galleries);
      setCollections(data.collections);
      setMedia(data.media);
      setFavorites(data.favorites);
      setAnalytics(data.analytics);
      setAnalyticsByGallery(data.analyticsByGallery || {});
      setDriveAuthorizations(data.driveAuthorizations || []);
      setSettings(data.settings);
      setDriveStatus(data.driveStatus);
      if (data.persistence) {
        setPersistence(data.persistence);
      }
    } catch (err) {
      if (epoch !== authEpochRef.current) return;
      setError(err instanceof Error ? err.message : 'Unable to reach workspace server.');
    } finally {
      if (epoch === authEpochRef.current) {
        setLoading(false);
      }
    }
  }, [clearWorkspaceData, getAuthHeaders]);

  const refreshBilling = useCallback(async (): Promise<WorkspaceBillingSummary | null> => {
    const headers = await getAuthHeaders();
    if (!headers.Authorization) return null;
    const res = await fetch('/api/billing/summary', { headers, cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as { billing?: WorkspaceBillingSummary };
    if (data.billing) {
      setBilling(data.billing);
      return data.billing;
    }
    return null;
  }, [getAuthHeaders]);

  const startBillingCheckout = useCallback(
    async (payload: StartCheckoutPayload): Promise<StartCheckoutResult> => {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        throw toWorkspaceApiError(res.status, data, 'Unable to start PayMongo checkout.');
      }
      return data as unknown as StartCheckoutResult;
    },
    [getAuthHeaders],
  );

  const fetchBillingOrder = useCallback(
    async (orderId: string): Promise<{ order: BillingOrder; billing: WorkspaceBillingSummary }> => {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/billing/orders/${encodeURIComponent(orderId)}`, {
        headers,
        cache: 'no-store',
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        throw toWorkspaceApiError(res.status, data, 'Unable to load payment order.');
      }
      const typed = data as unknown as { order: BillingOrder; billing: WorkspaceBillingSummary };
      if (typed.billing) setBilling(typed.billing);
      return typed;
    },
    [getAuthHeaders],
  );

  const reconcileBillingOrder = useCallback(
    async (orderId: string): Promise<ReconcileOrderResult> => {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/billing/orders/${encodeURIComponent(orderId)}/reconcile`, {
        method: 'POST',
        headers,
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        throw toWorkspaceApiError(res.status, data, 'Unable to confirm payment status.');
      }
      const typed = data as unknown as ReconcileOrderResult;
      if (typed.billing) setBilling(typed.billing);
      if (typed.order?.status === 'paid') {
        await refreshBootstrap();
      }
      return typed;
    },
    [getAuthHeaders, refreshBootstrap],
  );

  const cancelBillingOrder = useCallback(
    async (orderId: string): Promise<{ order: BillingOrder; billing: WorkspaceBillingSummary }> => {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/billing/orders/${encodeURIComponent(orderId)}/cancel`, {
        method: 'POST',
        headers,
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        throw toWorkspaceApiError(res.status, data, 'Unable to cancel checkout order.');
      }
      const typed = data as unknown as { order: BillingOrder; billing: WorkspaceBillingSummary };
      if (typed.billing) setBilling(typed.billing);
      return typed;
    },
    [getAuthHeaders],
  );

  const syncUserSession = useCallback(
    async (fullNameOverride?: string, expectedEpoch?: number): Promise<UserProfile | null> => {
      const epoch = expectedEpoch ?? authEpochRef.current;
      if (auth.currentUser && !auth.currentUser.emailVerified) {
        if (epoch === authEpochRef.current) {
          setUserProfile(null);
          clearWorkspaceData();
        }
        return null;
      }

      const headers = await getAuthHeaders(true);
      if (epoch !== authEpochRef.current) return null;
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
      if (epoch !== authEpochRef.current) return null;
      const data = (await res.json().catch(() => ({}))) as {
        profile?: UserProfile;
        plan?: PlanDefinition;
        entitlements?: PlanEntitlements;
        billing?: WorkspaceBillingSummary;
        code?: string;
        error?: string;
      };
      if (epoch !== authEpochRef.current) return null;

      if (!res.ok || !data.profile) {
        if (data.code !== 'EMAIL_NOT_VERIFIED' && data.error) {
          pushToast(data.error, 'error');
        }
        setUserProfile(null);
        clearWorkspaceData();
        return null;
      }

      if (auth.currentUser) {
        setCurrentUser(auth.currentUser);
      }
      setUserProfile(data.profile);
      if (data.plan) setPlan(data.plan);
      if (data.entitlements) setEntitlements(data.entitlements);
      if (data.billing) setBilling(data.billing);

      if (data.profile.status === 'active') {
        await refreshBootstrap(epoch);
      } else {
        clearWorkspaceData();
      }
      return data.profile;
    },
    [clearWorkspaceData, getAuthHeaders, pushToast, refreshBootstrap],
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      const nextUid = user?.uid ?? null;
      const uidChanged = nextUid !== lastAuthUidRef.current;
      lastAuthUidRef.current = nextUid;
      const epoch = ++authEpochRef.current;

      setCurrentUser(user);
      if (uidChanged) {
        setUserProfile(null);
        clearWorkspaceData();
      }

      if (!user || !user.emailVerified) {
        setUserProfile(null);
        clearWorkspaceData();
        setLoading(false);
        setAuthReady(true);
        return;
      }
      try {
        await syncUserSession(undefined, epoch);
      } catch {
        if (epoch === authEpochRef.current) {
          setUserProfile(null);
          clearWorkspaceData();
        }
      } finally {
        if (epoch === authEpochRef.current) {
          setAuthReady(true);
        }
      }
    });
    return unsubscribe;
  }, [clearWorkspaceData, syncUserSession]);

  const signInWithGoogle = useCallback(async (): Promise<UserProfile | null> => {
    const user = await signInWithGoogleAccount();
    setCurrentUser(user);
    if (!user.emailVerified) {
      return null;
    }
    return syncUserSession(user.displayName || undefined);
  }, [syncUserSession]);

  const signOutAccount = useCallback(async () => {
    authEpochRef.current += 1;
    lastAuthUidRef.current = null;
    setUserProfile(null);
    clearWorkspaceData();
    setLoading(false);
    await signOutAdmin();
    setCurrentUser(null);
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
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        throw toWorkspaceApiError(res.status, data, 'Failed to create gallery.');
      }
      await refreshBootstrap();
      const created = data.gallery as GalleryRecord;
      pushToast(`Gallery "${created.eventName}" created.`, 'success');
      return created;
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
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        throw toWorkspaceApiError(res.status, data, 'Failed to save gallery updates.');
      }
      const updated = data.gallery as GalleryRecord;
      setGalleries((prev) => prev.map((g) => (g.id === id ? updated : g)));
      if (patch.collections || patch.media) {
        await refreshBootstrap();
      } else if (patch.status !== undefined || patch.expiresAt !== undefined) {
        void refreshBilling();
      }
      return updated;
    },
    [getAuthHeaders, refreshBilling, refreshBootstrap],
  );

  const publishGallery = useCallback(
    async (id: string) => {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/workspace/galleries/${encodeURIComponent(id)}/publish`, {
        method: 'POST',
        headers,
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        throw toWorkspaceApiError(res.status, data, 'Failed to publish gallery.');
      }
      const published = data.gallery as GalleryRecord;
      setGalleries((prev) => prev.map((g) => (g.id === id ? published : g)));
      void refreshBilling();
      pushToast('Gallery published live.', 'success');
      return published;
    },
    [getAuthHeaders, pushToast, refreshBilling],
  );

  const duplicateGallery = useCallback(
    async (id: string) => {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/workspace/galleries/${encodeURIComponent(id)}/duplicate`, {
        method: 'POST',
        headers,
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        throw toWorkspaceApiError(res.status, data, 'Failed to duplicate gallery.');
      }
      await refreshBootstrap();
      const duplicated = data.gallery as GalleryRecord;
      pushToast(`Duplicated "${duplicated.eventName}".`, 'success');
      return duplicated;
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
        const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        throw toWorkspaceApiError(res.status, data, 'Failed to delete gallery.');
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
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        throw toWorkspaceApiError(res.status, data, 'Failed to update settings.');
      }
      const nextSettings = data.settings as AppSettings;
      setSettings(nextSettings);
      pushToast('Workspace settings saved.', 'success');
      return nextSettings;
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
    async (
      folderUrl: string,
      options?: { useDemoSample?: boolean; signal?: AbortSignal },
    ): Promise<DriveSyncResult> => {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/drive/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ folderUrl, useDemoSample: Boolean(options?.useDemoSample) }),
        signal: options?.signal,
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

  const submitFeedback = useCallback(
    async (payload: {
      category: FeedbackCategory;
      subject: string;
      description: string;
      pagePath: string;
    }): Promise<{ ok: true; message: string }> => {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        throw toWorkspaceApiError(res.status, data, 'Unable to submit feedback right now.');
      }
      const message =
        typeof data.message === 'string' && data.message
          ? data.message
          : 'Thank you for helping us improve Piclaya!';
      pushToast(message, 'success');
      return { ok: true, message };
    },
    [getAuthHeaders, pushToast],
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
        billing,
        platformSettings,
        isSuperAdmin,
        isPublicBetaMode,
        publicSiteInfo,
        feedbackModalOpen,
        feedbackModalCategory,
        openFeedbackModal,
        closeFeedbackModal,
        submitFeedback,
        galleries,
        collections,
        media,
        favorites,
        analytics,
        analyticsByGallery,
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
        refreshPublicSiteInfo,
        refreshBootstrap,
        refreshBilling,
        startBillingCheckout,
        fetchBillingOrder,
        reconcileBillingOrder,
        cancelBillingOrder,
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
