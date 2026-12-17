import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AccountStatus,
  AppSettings,
  BillingInterval,
  BillingOrder,
  BillingPayment,
  BrandAssetRecord,
  CheckoutBillingPeriod,
  DailyAnalyticsPoint,
  DriveFolderAuthorization,
  EventPassGrant,
  FavoriteSubmission,
  FeedbackCategory,
  FeedbackStatus,
  FeedbackSubmission,
  GalleryCollection,
  GalleryDesignConfig,
  GalleryMediaItem,
  GalleryMembership,
  GalleryRecord,
  PaidPackageId,
  PayMongoMode,
  PendingEmailAssignment,
  PlanDefinition,
  PlanEntitlements,
  PlatformSettings,
  PublicGalleryResponse,
  PublicSampleGallerySummary,
  PublicSiteInfo,
  SubscriptionStatus,
  SuperAdminOverview,
  SuperAdminSampleCandidate,
  SuperAdminUserSummary,
  UserProfile,
  UserRole,
  WorkspaceBillingSummary,
} from '../src/types/gallery.js';
import {
  addDaysIso,
  createDefaultDesignConfig,
  DEFAULT_PUBLIC_GALLERY_BASE_URL,
  isGalleryExpired,
  isLegacyPublicGalleryHost,
  normalizePublicBaseUrl,
} from '../src/utils/galleryUtils.js';
import {
  isFeedbackCategory,
  isFeedbackStatus,
  sanitizeFeedbackPagePath,
} from '../src/utils/feedbackUtils.js';
import {
  ALLOWED_BRAND_LOGO_MIME_TYPES,
  buildGalleryBrandingPatchFromBrandKit,
  extractBrandAssetIdsFromBranding,
  isAccountBrandKitConfigured,
  MAX_BRAND_LOGO_BYTES,
  normalizeAccountBrandKit,
  normalizeBrandingConfig,
  validateSafeBrandWebsiteUrl,
} from '../src/utils/brandingEngine.js';
import {
  buildGalleryFooterPatchFromBrandKit,
  isAccountFooterDefaultsConfigured,
  sanitizeFooterConfigForPersistence,
} from '../src/utils/footerEngine.js';
import {
  calculatePrepaidAccessEndDate,
  resolvePrepaidOffer,
  ROLLOUT_POLICY,
  SERVER_PLAN_CATALOG,
} from '../shared/planCatalog.js';
import {
  hashGalleryPassword,
  normalizeEmail,
  verifyGalleryPassword,
} from './security.js';
import type { VerifiedFirebaseToken } from './firebaseAuth.js';
import type { DriveFolderOwnershipInfo } from './driveProvider.js';

// Generated bespoke editorial photography assets (relative to project root / Vite public resolution)
export const DEMO_PHOTO_ASSETS = {
  weddingHero: '/src/assets/images/wedding_cebu_hero_1796299494343.jpg',
  weddingFloral: '/src/assets/images/wedding_floral_detail_1796299494768.jpg',
  debutTablescape: '/src/assets/images/debut_celebration_portrait_1796299495853.jpg',
  corporateGala: '/src/assets/images/corporate_gala_editorial_1796299497060.jpg',
  studioCouple: '/src/assets/images/studio_portrait_minimal_1796299497377.jpg',
  photoboothToast: '/src/assets/images/photobooth_strip_moment_1796299499061.jpg',
} as const;

export const BOOTSTRAPPED_ADMIN_EMAIL = 'martiligando@gmail.com';
export const LEGACY_SUPER_ADMIN_OWNER_ID = 'super-admin-owner';
export const EARLY_ACCESS_PLAN_ID = 'early_access';
export const FREE_PLAN_ID = 'free';
export const FREELANCER_PLAN_ID = 'freelancer';
export const STUDIO_PLAN_ID = 'studio';

export function isAdminEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  if (normalized === BOOTSTRAPPED_ADMIN_EMAIL) return true;
  const envAdmins = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((entry) => normalizeEmail(entry))
    .filter(Boolean);
  return envAdmins.includes(normalized);
}

interface InternalGallery extends GalleryRecord {
  passwordHash?: string;
}

/**
 * Legacy invitation record shape retained read-only in persistence so historical
 * production records are preserved non-destructively during SaaS migration.
 */
export interface LegacyGalleryInvitationRecord {
  id: string;
  galleryId: string;
  [key: string]: unknown;
}

export interface ServerStoreState {
  // Legacy global settings kept for backwards compatibility & Super Admin migration
  settings: AppSettings;
  platformSettings: PlatformSettings;
  plans: PlanDefinition[];
  workspaceSettingsByUser: Record<string, AppSettings>;
  driveAuthorizations: DriveFolderAuthorization[];
  galleries: InternalGallery[];
  collections: GalleryCollection[];
  media: GalleryMediaItem[];
  favorites: FavoriteSubmission[];
  analytics: DailyAnalyticsPoint[];
  analyticsByGallery: Record<string, DailyAnalyticsPoint[]>;
  users: UserProfile[];
  // Prepaid PayMongo billing orders, confirmed payments, and gallery-bound Event Passes
  billingOrders: BillingOrder[];
  billingPayments: BillingPayment[];
  eventPasses: EventPassGrant[];
  // Authenticated user feedback & bug reports
  feedback: FeedbackSubmission[];
  // Authorized photographer brand logo assets (owner-scoped metadata; binaries stored on disk)
  brandAssets: BrandAssetRecord[];
  // Preserved non-destructively for migration auditing; no longer used for onboarding
  memberships: GalleryMembership[];
  invitations: LegacyGalleryInvitationRecord[];
  pendingEmailAssignments: PendingEmailAssignment[];
}

function isDefaultableVercelHost(rawUrl: string): boolean {
  const normalized = normalizePublicBaseUrl(rawUrl || '');
  if (!normalized) return false;
  try {
    return new URL(normalized).hostname.toLowerCase().endsWith('.vercel.app');
  } catch {
    return false;
  }
}

function sanitizeStoredPublicBaseUrl(rawUrl: string | undefined | null, fallback: string): string {
  const normalized = normalizePublicBaseUrl(rawUrl || '');
  if (!normalized || isLegacyPublicGalleryHost(normalized)) {
    return fallback;
  }
  return normalized;
}

function resolveDefaultPublicBaseUrl(): string {
  const envPublic = normalizePublicBaseUrl(process.env.PUBLIC_BASE_URL || '');
  if (envPublic && !isLegacyPublicGalleryHost(envPublic)) {
    return envPublic;
  }
  const vercelProd = normalizePublicBaseUrl(
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : '',
  );
  if (vercelProd && !isLegacyPublicGalleryHost(vercelProd) && !isDefaultableVercelHost(vercelProd)) {
    return vercelProd;
  }
  return DEFAULT_PUBLIC_GALLERY_BASE_URL;
}

const DEFAULT_PUBLIC_BETA_BANNER_TEXT =
  'Piclaya is in Public Beta! Enjoy free access while we improve the platform. Your feedback helps us make Piclaya better.';

export function makeDefaultPlatformSettings(): PlatformSettings {
  return {
    appName: 'Piclaya',
    brandingTagline: 'Turn Google Drive folders into professional photo galleries.',
    earlyAccessEnabled: true,
    earlyAccessBannerText: DEFAULT_PUBLIC_BETA_BANNER_TEXT,
    registrationOpen: true,
    defaultExpirationDays: 90,
    maxZipFiles: 50,
    maxZipMb: 250,
    supportEmail: 'hello@piclaya.app',
    publicBaseUrl: resolveDefaultPublicBaseUrl(),
    featuredSampleGalleryId: null,
    sampleGalleryIds: [],
  };
}

export function makeDefaultPlans(): PlanDefinition[] {
  const now = new Date().toISOString();
  const allLayouts: PlanEntitlements['allowedLayouts'] = ['masonry', 'editorial', 'mosaic', 'classic', 'photostrip'];
  return [
    {
      id: FREE_PLAN_ID,
      name: SERVER_PLAN_CATALOG.free.name,
      description: SERVER_PLAN_CATALOG.free.shortTagline,
      active: true,
      isDefault: true,
      priceMonthlyUsd: 0,
      priceAnnualUsd: 0,
      entitlementVersion: 2,
      entitlements: {
        maxGalleries: SERVER_PLAN_CATALOG.free.activeGalleryLimit,
        maxPhotosPerGallery: null,
        allowedLayouts: [...allLayouts],
        customBranding: false,
        removePlatformAttribution: false,
        advancedAnalytics: true,
        customDomain: false,
        videoSupport: true,
        galleryExpirationControl: true,
        bulkDownloads: true,
      },
      updatedAt: now,
    },
    {
      id: FREELANCER_PLAN_ID,
      name: SERVER_PLAN_CATALOG.freelancer.name,
      description: SERVER_PLAN_CATALOG.freelancer.shortTagline,
      active: true,
      isDefault: false,
      priceMonthlyUsd: SERVER_PLAN_CATALOG.freelancer.monthlyPricePhp || 299,
      priceAnnualUsd: SERVER_PLAN_CATALOG.freelancer.annualPricePhp || 2990,
      entitlementVersion: 2,
      entitlements: {
        maxGalleries: SERVER_PLAN_CATALOG.freelancer.activeGalleryLimit,
        maxPhotosPerGallery: null,
        allowedLayouts: [...allLayouts],
        customBranding: true,
        removePlatformAttribution: true,
        advancedAnalytics: true,
        customDomain: false,
        videoSupport: true,
        galleryExpirationControl: true,
        bulkDownloads: true,
      },
      updatedAt: now,
    },
    {
      id: STUDIO_PLAN_ID,
      name: SERVER_PLAN_CATALOG.studio.name,
      description: SERVER_PLAN_CATALOG.studio.shortTagline,
      active: false, // Planned team features not yet open for self-serve checkout
      isDefault: false,
      priceMonthlyUsd: SERVER_PLAN_CATALOG.studio.monthlyPricePhp || 699,
      priceAnnualUsd: SERVER_PLAN_CATALOG.studio.annualPricePhp || 6990,
      entitlementVersion: 2,
      entitlements: {
        maxGalleries: SERVER_PLAN_CATALOG.studio.activeGalleryLimit,
        maxPhotosPerGallery: null,
        allowedLayouts: [...allLayouts],
        customBranding: true,
        removePlatformAttribution: true,
        advancedAnalytics: true,
        customDomain: true,
        videoSupport: true,
        galleryExpirationControl: true,
        bulkDownloads: true,
      },
      updatedAt: now,
    },
    {
      id: EARLY_ACCESS_PLAN_ID,
      name: 'Early Access',
      description:
        'Grandfathered plan preserving existing early-access workspaces and published client links.',
      active: true,
      isDefault: false,
      priceMonthlyUsd: 0,
      priceAnnualUsd: 0,
      entitlementVersion: 1,
      entitlements: {
        maxGalleries: null,
        maxPhotosPerGallery: null,
        allowedLayouts: [...allLayouts],
        customBranding: true,
        removePlatformAttribution: true,
        advancedAnalytics: true,
        customDomain: false,
        videoSupport: true,
        galleryExpirationControl: true,
        bulkDownloads: true,
      },
      updatedAt: now,
    },
  ];
}

function makeLegacyOwnerSettings(): AppSettings {
  return {
    businessName: 'Piclaya',
    logoText: 'Piclaya',
    logoUrl: '',
    contactEmail: 'hello@piclaya.app',
    websiteUrl: '',
    facebookUrl: '',
    messengerUrl: '',
    footerMessage: 'Delivered with Piclaya.',
    publicBaseUrl: resolveDefaultPublicBaseUrl(),
    defaultExpirationDays: 90,
    defaultAllowIndividualDownload: true,
    defaultAllowBulkDownload: true,
    defaultTheme: 'light',
    defaultBackgroundColor: '#FFFFFF',
    defaultAccentColor: '#7020F8',
    defaultHeadingFont: 'Manrope',
    defaultBodyFont: 'Manrope',
    hidePlatformAttribution: false,
    maxZipFiles: 50,
    maxZipMb: 250,
  };
}

export function makeDefaultUserWorkspaceSettings(
  user: Pick<UserProfile, 'fullName' | 'email'>,
  platform: PlatformSettings,
): AppSettings {
  const studioLabel = user.fullName?.trim() || 'Photography Studio';
  return {
    businessName: studioLabel,
    logoText: studioLabel,
    logoUrl: '',
    contactEmail: user.email || '',
    websiteUrl: '',
    facebookUrl: '',
    messengerUrl: '',
    footerMessage: `Photographs curated by ${studioLabel}.`,
    publicBaseUrl: platform.publicBaseUrl || resolveDefaultPublicBaseUrl(),
    defaultExpirationDays: platform.defaultExpirationDays || 90,
    defaultAllowIndividualDownload: true,
    defaultAllowBulkDownload: true,
    defaultTheme: 'light',
    defaultBackgroundColor: '#F3ECDF',
    defaultAccentColor: '#B84634',
    defaultHeadingFont: 'Cormorant Garamond',
    defaultBodyFont: 'Manrope',
    hidePlatformAttribution: false,
    maxZipFiles: platform.maxZipFiles || 50,
    maxZipMb: platform.maxZipMb || 250,
  };
}

function buildDemoAnalytics(): DailyAnalyticsPoint[] {
  const days: DailyAnalyticsPoint[] = [];
  const today = new Date();
  const basePattern = [
    [42, 28, 19, 3, 14],
    [58, 36, 27, 5, 22],
    [35, 22, 16, 2, 11],
    [74, 49, 44, 7, 31],
    [91, 63, 52, 9, 38],
    [66, 44, 38, 6, 25],
    [83, 55, 49, 8, 34],
    [108, 72, 61, 11, 46],
    [95, 64, 54, 8, 40],
    [79, 51, 41, 6, 29],
    [116, 78, 68, 12, 51],
    [129, 85, 74, 14, 58],
    [104, 69, 63, 10, 44],
    [138, 92, 81, 15, 62],
  ];

  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(today.getTime() - i * 86400000);
    const key = d.toISOString().slice(0, 10);
    const [visits, uniqueSessions, photoDownloads, bulkDownloads, favoritesCount] =
      basePattern[13 - i] || [40, 26, 20, 3, 12];
    days.push({
      dateKey: key,
      visits,
      uniqueSessions,
      photoDownloads,
      bulkDownloads,
      favoritesCount,
    });
  }
  return days;
}

function createInitialStore(): ServerStoreState {
  const settings = makeLegacyOwnerSettings();
  const platformSettings = makeDefaultPlatformSettings();
  const plans = makeDefaultPlans();
  const nowIso = new Date().toISOString();

  // Gallery 1: Wedding (Editorial)
  const g1Base = createDefaultDesignConfig(settings, 'm-wed-1');
  const g1Config: GalleryDesignConfig = {
    ...g1Base,
    layout: 'editorial',
    coverStyle: 'split',
    coverFocalX: 52,
    coverFocalY: 38,
    overlayOpacity: 32,
    titleAlignment: 'left',
    welcomeMessage:
      'Captured beneath golden string lights in Mactan. Browse each chapter of Isabella & Mateo’s wedding day, favorite prints for the album, or download full-resolution keepsakes.',
  };

  // Gallery 2: 18th Debut (Mosaic)
  const g2Base = createDefaultDesignConfig(settings, 'm-deb-1');
  const g2Config: GalleryDesignConfig = {
    ...g2Base,
    layout: 'mosaic',
    coverStyle: 'split',
    overlayOpacity: 22,
    titleAlignment: 'left',
    accentColor: '#B98094',
    welcomeMessage:
      'Warm candlelight, garden blooms, and every joyful toast from Chloe’s 18th celebration at Montebello Pavilion.',
  };

  // Gallery 3: Corporate Gala (Classic, Dark, Password-Protected: "cebu2026")
  const g3Base = createDefaultDesignConfig(settings, 'm-corp-1');
  const g3Config: GalleryDesignConfig = {
    ...g3Base,
    theme: 'dark',
    backgroundColor: '#141413',
    headingColor: '#F9F8F5',
    bodyColor: '#B5B0AC',
    accentColor: '#F3D5DE',
    layout: 'classic',
    coverStyle: 'minimal',
    coverHeight: 'standard',
    overlayOpacity: 40,
    welcomeMessage:
      'Private executive photography archive for the Ayala Land Cebu Annual Gala. Downloads are enabled for accredited guests.',
  };

  // Gallery 4: Photobooth 2x6 Strips (Photostrip layout)
  const g4Base = createDefaultDesignConfig(settings, 'm-pb-1');
  const g4Config: GalleryDesignConfig = {
    ...g4Base,
    layout: 'photostrip',
    coverStyle: 'split',
    coverHeight: 'compact',
    coverFocalX: 50,
    coverFocalY: 74,
    accentColor: '#B98094',
    welcomeMessage:
      'Every uncut 2×6 photobooth strip from Maya & Paolo’s reception. Tap any strip to view full height or save straight to your phone.',
  };

  // Gallery 5: Draft Studio Session (demonstrates Draft status)
  const g5Base = createDefaultDesignConfig(settings, 'm-stu-1');
  const g5Config: GalleryDesignConfig = {
    ...g5Base,
    layout: 'editorial',
    coverStyle: 'minimal',
    welcomeMessage: 'Intimate natural-light studio portrait session.',
  };

  const galleries: InternalGallery[] = [
    {
      id: 'gal-cebu-wedding',
      ownerId: LEGACY_SUPER_ADMIN_OWNER_ID,
      slug: 'cebu-garden-wedding',
      eventName: 'Isabella & Mateo — Garden Wedding',
      clientName: 'Isabella Reyes & Mateo Tan',
      eventDate: '2026-11-18',
      category: 'Wedding',
      description: 'Golden-hour garden ceremony and candlelit dinner at Shangri-La Mactan, Cebu.',
      status: 'published',
      accessMode: 'unlisted',
      hasPassword: false,
      allowIndividualDownload: true,
      allowBulkDownload: true,
      expiresAt: addDaysIso(74),
      photoCount: 8,
      driveFolderId: '',
      driveFolderName: 'Sample Demo — Isabella & Mateo Wedding',
      driveLastSyncedAt: nowIso,
      isSampleDemo: true,
      draftConfig: g1Config,
      publishedConfig: structuredClone(g1Config),
      hasUnpublishedChanges: false,
      visitsCount: 486,
      downloadsCount: 214,
      favoritesCount: 89,
      createdAt: addDaysIso(-16),
      updatedAt: addDaysIso(-2),
    },
    {
      id: 'gal-chloe-debut',
      ownerId: LEGACY_SUPER_ADMIN_OWNER_ID,
      slug: 'chloe-18th-debut',
      eventName: 'Chloe’s 18th at Montebello Pavilion',
      clientName: 'Chloe Lim & Family',
      eventDate: '2026-11-24',
      category: 'Birthday',
      description: 'Heritage pavilion debut dinner styled in warm off-white linens and muted blush roses.',
      status: 'published',
      accessMode: 'unlisted',
      hasPassword: false,
      allowIndividualDownload: true,
      allowBulkDownload: true,
      expiresAt: addDaysIso(12),
      photoCount: 6,
      driveFolderId: '',
      driveFolderName: 'Sample Demo — Chloe 18th Debut',
      driveLastSyncedAt: nowIso,
      isSampleDemo: true,
      draftConfig: g2Config,
      publishedConfig: structuredClone(g2Config),
      hasUnpublishedChanges: false,
      visitsCount: 312,
      downloadsCount: 148,
      favoritesCount: 64,
      createdAt: addDaysIso(-10),
      updatedAt: addDaysIso(-1),
    },
    {
      id: 'gal-ayala-gala',
      ownerId: LEGACY_SUPER_ADMIN_OWNER_ID,
      slug: 'ayala-corporate-gala',
      eventName: 'Ayala Land Cebu Annual Gala',
      clientName: 'Ayala Land VisMin Events',
      eventDate: '2026-11-28',
      category: 'Corporate event',
      description: 'Black-tie recognition banquet and executive portraits.',
      status: 'published',
      accessMode: 'password',
      hasPassword: true,
      passwordHash: hashGalleryPassword('cebu2026'),
      allowIndividualDownload: true,
      allowBulkDownload: true,
      expiresAt: addDaysIso(86),
      photoCount: 6,
      driveFolderId: '',
      driveFolderName: 'Sample Demo — Ayala Gala 2026',
      driveLastSyncedAt: nowIso,
      isSampleDemo: true,
      draftConfig: g3Config,
      publishedConfig: structuredClone(g3Config),
      hasUnpublishedChanges: false,
      visitsCount: 194,
      downloadsCount: 92,
      favoritesCount: 27,
      createdAt: addDaysIso(-6),
      updatedAt: addDaysIso(-1),
    },
    {
      id: 'gal-maya-photobooth',
      ownerId: LEGACY_SUPER_ADMIN_OWNER_ID,
      slug: 'maya-paolo-photobooth',
      eventName: 'Maya & Paolo — 2×6 Photobooth Strips',
      clientName: 'Maya Soriano & Paolo Villanueva',
      eventDate: '2026-12-01',
      category: 'Photobooth',
      description: 'Studio-flash vertical 2×6 photobooth keepsake strips captured live during the cocktail reception.',
      status: 'published',
      accessMode: 'unlisted',
      hasPassword: false,
      allowIndividualDownload: true,
      allowBulkDownload: true,
      expiresAt: addDaysIso(89),
      photoCount: 6,
      driveFolderId: '',
      driveFolderName: 'Sample Demo — Maya & Paolo Photobooth',
      driveLastSyncedAt: nowIso,
      isSampleDemo: true,
      draftConfig: g4Config,
      publishedConfig: structuredClone(g4Config),
      hasUnpublishedChanges: false,
      visitsCount: 268,
      downloadsCount: 189,
      favoritesCount: 53,
      createdAt: addDaysIso(-3),
      updatedAt: nowIso,
    },
    {
      id: 'gal-camille-studio',
      ownerId: LEGACY_SUPER_ADMIN_OWNER_ID,
      slug: 'camille-ken-studio',
      eventName: 'Camille & Ken — Pre-Nup Studio',
      clientName: 'Camille Go & Kenji Sato',
      eventDate: '2026-12-02',
      category: 'Studio session',
      description: 'Minimalist plaster-backdrop editorial portraits currently awaiting final color curation.',
      status: 'draft',
      accessMode: 'private',
      hasPassword: false,
      allowIndividualDownload: true,
      allowBulkDownload: false,
      expiresAt: addDaysIso(90),
      photoCount: 4,
      driveFolderId: '',
      driveFolderName: 'Sample Demo — Studio Session',
      driveLastSyncedAt: nowIso,
      isSampleDemo: true,
      draftConfig: g5Config,
      publishedConfig: null,
      hasUnpublishedChanges: true,
      visitsCount: 0,
      downloadsCount: 0,
      favoritesCount: 0,
      createdAt: addDaysIso(-2),
      updatedAt: nowIso,
    },
  ];

  const collections: GalleryCollection[] = [
    { id: 'col-wed-1', galleryId: 'gal-cebu-wedding', name: 'Ceremony & Vows', sortOrder: 0, createdAt: nowIso },
    { id: 'col-wed-2', galleryId: 'gal-cebu-wedding', name: 'Bridal Portraits', sortOrder: 1, createdAt: nowIso },
    { id: 'col-wed-3', galleryId: 'gal-cebu-wedding', name: 'Garden Reception', sortOrder: 2, createdAt: nowIso },
    { id: 'col-deb-1', galleryId: 'gal-chloe-debut', name: 'Tablescape & Styling', sortOrder: 0, createdAt: nowIso },
    { id: 'col-deb-2', galleryId: 'gal-chloe-debut', name: 'Portraits & Toasts', sortOrder: 1, createdAt: nowIso },
    { id: 'col-corp-1', galleryId: 'gal-ayala-gala', name: 'Ballroom & Ambience', sortOrder: 0, createdAt: nowIso },
    { id: 'col-corp-2', galleryId: 'gal-ayala-gala', name: 'Evening Highlights', sortOrder: 1, createdAt: nowIso },
    { id: 'col-pb-1', galleryId: 'gal-maya-photobooth', name: 'Cocktail Hour Strips', sortOrder: 0, createdAt: nowIso },
    { id: 'col-pb-2', galleryId: 'gal-maya-photobooth', name: 'Late Night Strips', sortOrder: 1, createdAt: nowIso },
    { id: 'col-stu-1', galleryId: 'gal-camille-studio', name: 'Selects', sortOrder: 0, createdAt: nowIso },
  ];

  const media: GalleryMediaItem[] = [
    {
      id: 'm-wed-1',
      galleryId: 'gal-cebu-wedding',
      filename: 'PDC_Wedding_001_GoldenWalk.jpg',
      mimeType: 'image/jpeg',
      width: 1920,
      height: 1080,
      sizeBytes: 3420000,
      collectionId: 'col-wed-1',
      sortOrder: 0,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-18T17:12:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
      previewUrl: DEMO_PHOTO_ASSETS.weddingHero,
    },
    {
      id: 'm-wed-2',
      galleryId: 'gal-cebu-wedding',
      filename: 'PDC_Wedding_014_LimestoneArch.jpg',
      mimeType: 'image/jpeg',
      width: 1200,
      height: 1600,
      sizeBytes: 2890000,
      collectionId: 'col-wed-2',
      sortOrder: 1,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-18T16:25:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.weddingFloral,
      previewUrl: DEMO_PHOTO_ASSETS.weddingFloral,
    },
    {
      id: 'm-wed-3',
      galleryId: 'gal-cebu-wedding',
      filename: 'PDC_Wedding_029_Tablescape.jpg',
      mimeType: 'image/jpeg',
      width: 1600,
      height: 1200,
      sizeBytes: 2650000,
      collectionId: 'col-wed-3',
      sortOrder: 2,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-18T18:05:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.debutTablescape,
      previewUrl: DEMO_PHOTO_ASSETS.debutTablescape,
    },
    {
      id: 'm-wed-4',
      galleryId: 'gal-cebu-wedding',
      filename: 'PDC_Wedding_042_StudioBench.jpg',
      mimeType: 'image/jpeg',
      width: 1200,
      height: 1600,
      sizeBytes: 2740000,
      collectionId: 'col-wed-2',
      sortOrder: 3,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-18T15:40:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.studioCouple,
      previewUrl: DEMO_PHOTO_ASSETS.studioCouple,
    },
    {
      id: 'm-wed-5',
      galleryId: 'gal-cebu-wedding',
      filename: 'PDC_Wedding_063_ChampagneToast.jpg',
      mimeType: 'image/jpeg',
      width: 1080,
      height: 1920,
      sizeBytes: 2410000,
      collectionId: 'col-wed-3',
      sortOrder: 4,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-18T19:15:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.photoboothToast,
      previewUrl: DEMO_PHOTO_ASSETS.photoboothToast,
    },
    {
      id: 'm-wed-6',
      galleryId: 'gal-cebu-wedding',
      filename: 'PDC_Wedding_078_EveningDinner.jpg',
      mimeType: 'image/jpeg',
      width: 1920,
      height: 1080,
      sizeBytes: 3180000,
      collectionId: 'col-wed-3',
      sortOrder: 5,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-18T19:45:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.corporateGala,
      previewUrl: DEMO_PHOTO_ASSETS.corporateGala,
    },
    {
      id: 'm-wed-7',
      galleryId: 'gal-cebu-wedding',
      filename: 'PDC_Wedding_091_VeilLight.jpg',
      mimeType: 'image/jpeg',
      width: 1200,
      height: 1600,
      sizeBytes: 2950000,
      collectionId: 'col-wed-1',
      sortOrder: 6,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-18T16:48:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.weddingFloral,
      previewUrl: DEMO_PHOTO_ASSETS.weddingFloral,
    },
    {
      id: 'm-wed-8',
      galleryId: 'gal-cebu-wedding',
      filename: 'PDC_Wedding_104_PalmCanopy.jpg',
      mimeType: 'image/jpeg',
      width: 1920,
      height: 1080,
      sizeBytes: 3390000,
      collectionId: 'col-wed-1',
      sortOrder: 7,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-18T17:32:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
      previewUrl: DEMO_PHOTO_ASSETS.weddingHero,
    },
    {
      id: 'm-deb-1',
      galleryId: 'gal-chloe-debut',
      filename: 'PDC_Debut_001_PavilionTable.jpg',
      mimeType: 'image/jpeg',
      width: 1600,
      height: 1200,
      sizeBytes: 2790000,
      collectionId: 'col-deb-1',
      sortOrder: 0,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-24T17:10:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.debutTablescape,
      previewUrl: DEMO_PHOTO_ASSETS.debutTablescape,
    },
    {
      id: 'm-deb-2',
      galleryId: 'gal-chloe-debut',
      filename: 'PDC_Debut_012_ArchPortrait.jpg',
      mimeType: 'image/jpeg',
      width: 1200,
      height: 1600,
      sizeBytes: 2640000,
      collectionId: 'col-deb-2',
      sortOrder: 1,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-24T17:45:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.weddingFloral,
      previewUrl: DEMO_PHOTO_ASSETS.weddingFloral,
    },
    {
      id: 'm-deb-3',
      galleryId: 'gal-chloe-debut',
      filename: 'PDC_Debut_024_ToastFriends.jpg',
      mimeType: 'image/jpeg',
      width: 1080,
      height: 1920,
      sizeBytes: 2350000,
      collectionId: 'col-deb-2',
      sortOrder: 2,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-24T18:30:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.photoboothToast,
      previewUrl: DEMO_PHOTO_ASSETS.photoboothToast,
    },
    {
      id: 'm-deb-4',
      galleryId: 'gal-chloe-debut',
      filename: 'PDC_Debut_031_GardenStroll.jpg',
      mimeType: 'image/jpeg',
      width: 1920,
      height: 1080,
      sizeBytes: 3120000,
      collectionId: 'col-deb-2',
      sortOrder: 3,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-24T18:55:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
      previewUrl: DEMO_PHOTO_ASSETS.weddingHero,
    },
    {
      id: 'm-deb-5',
      galleryId: 'gal-chloe-debut',
      filename: 'PDC_Debut_047_LinenStudio.jpg',
      mimeType: 'image/jpeg',
      width: 1200,
      height: 1600,
      sizeBytes: 2510000,
      collectionId: 'col-deb-1',
      sortOrder: 4,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-24T19:20:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.studioCouple,
      previewUrl: DEMO_PHOTO_ASSETS.studioCouple,
    },
    {
      id: 'm-deb-6',
      galleryId: 'gal-chloe-debut',
      filename: 'PDC_Debut_058_Candlelight.jpg',
      mimeType: 'image/jpeg',
      width: 1920,
      height: 1080,
      sizeBytes: 2980000,
      collectionId: 'col-deb-1',
      sortOrder: 5,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-24T20:10:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.corporateGala,
      previewUrl: DEMO_PHOTO_ASSETS.corporateGala,
    },
    {
      id: 'm-corp-1',
      galleryId: 'gal-ayala-gala',
      filename: 'PDC_Gala_001_GrandBallroom.jpg',
      mimeType: 'image/jpeg',
      width: 1920,
      height: 1080,
      sizeBytes: 3560000,
      collectionId: 'col-corp-1',
      sortOrder: 0,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-28T19:05:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.corporateGala,
      previewUrl: DEMO_PHOTO_ASSETS.corporateGala,
    },
    {
      id: 'm-corp-2',
      galleryId: 'gal-ayala-gala',
      filename: 'PDC_Gala_018_ExecutiveToast.jpg',
      mimeType: 'image/jpeg',
      width: 1080,
      height: 1920,
      sizeBytes: 2490000,
      collectionId: 'col-corp-2',
      sortOrder: 1,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-28T19:40:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.photoboothToast,
      previewUrl: DEMO_PHOTO_ASSETS.photoboothToast,
    },
    {
      id: 'm-corp-3',
      galleryId: 'gal-ayala-gala',
      filename: 'PDC_Gala_027_TableSetting.jpg',
      mimeType: 'image/jpeg',
      width: 1600,
      height: 1200,
      sizeBytes: 2810000,
      collectionId: 'col-corp-1',
      sortOrder: 2,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-28T18:50:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.debutTablescape,
      previewUrl: DEMO_PHOTO_ASSETS.debutTablescape,
    },
    {
      id: 'm-corp-4',
      galleryId: 'gal-ayala-gala',
      filename: 'PDC_Gala_039_LeadershipPortrait.jpg',
      mimeType: 'image/jpeg',
      width: 1200,
      height: 1600,
      sizeBytes: 2630000,
      collectionId: 'col-corp-2',
      sortOrder: 3,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-28T20:15:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.studioCouple,
      previewUrl: DEMO_PHOTO_ASSETS.studioCouple,
    },
    {
      id: 'm-corp-5',
      galleryId: 'gal-ayala-gala',
      filename: 'PDC_Gala_051_CourtyardWalk.jpg',
      mimeType: 'image/jpeg',
      width: 1920,
      height: 1080,
      sizeBytes: 3110000,
      collectionId: 'col-corp-2',
      sortOrder: 4,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-28T20:42:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
      previewUrl: DEMO_PHOTO_ASSETS.weddingHero,
    },
    {
      id: 'm-corp-6',
      galleryId: 'gal-ayala-gala',
      filename: 'PDC_Gala_064_BallroomLights.jpg',
      mimeType: 'image/jpeg',
      width: 1920,
      height: 1080,
      sizeBytes: 3290000,
      collectionId: 'col-corp-1',
      sortOrder: 5,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-28T21:10:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.corporateGala,
      previewUrl: DEMO_PHOTO_ASSETS.corporateGala,
    },
    {
      id: 'm-pb-1',
      galleryId: 'gal-maya-photobooth',
      filename: 'Strip_001_2x6_MayaPaolo.jpg',
      mimeType: 'image/jpeg',
      width: 600,
      height: 1800,
      sizeBytes: 1840000,
      collectionId: 'col-pb-1',
      sortOrder: 0,
      hidden: false,
      isPhotostrip: true,
      takenAt: '2026-12-01T18:15:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.photoboothToast,
      previewUrl: DEMO_PHOTO_ASSETS.photoboothToast,
      stripFrames: [DEMO_PHOTO_ASSETS.photoboothToast, DEMO_PHOTO_ASSETS.studioCouple, DEMO_PHOTO_ASSETS.weddingHero],
      stripCaption: 'Maya & Paolo · 12.01.26',
    },
    {
      id: 'm-pb-2',
      galleryId: 'gal-maya-photobooth',
      filename: 'Strip_002_2x6_MayaPaolo.jpg',
      mimeType: 'image/jpeg',
      width: 600,
      height: 1800,
      sizeBytes: 1790000,
      collectionId: 'col-pb-1',
      sortOrder: 1,
      hidden: false,
      isPhotostrip: true,
      takenAt: '2026-12-01T18:22:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.studioCouple,
      previewUrl: DEMO_PHOTO_ASSETS.studioCouple,
      stripFrames: [DEMO_PHOTO_ASSETS.studioCouple, DEMO_PHOTO_ASSETS.weddingFloral, DEMO_PHOTO_ASSETS.photoboothToast],
      stripCaption: 'Maya & Paolo · 12.01.26',
    },
    {
      id: 'm-pb-3',
      galleryId: 'gal-maya-photobooth',
      filename: 'Strip_003_2x6_MayaPaolo.jpg',
      mimeType: 'image/jpeg',
      width: 600,
      height: 1800,
      sizeBytes: 1820000,
      collectionId: 'col-pb-1',
      sortOrder: 2,
      hidden: false,
      isPhotostrip: true,
      takenAt: '2026-12-01T18:36:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.weddingFloral,
      previewUrl: DEMO_PHOTO_ASSETS.weddingFloral,
      stripFrames: [DEMO_PHOTO_ASSETS.weddingFloral, DEMO_PHOTO_ASSETS.debutTablescape, DEMO_PHOTO_ASSETS.photoboothToast],
      stripCaption: 'Maya & Paolo · 12.01.26',
    },
    {
      id: 'm-pb-4',
      galleryId: 'gal-maya-photobooth',
      filename: 'Strip_004_2x6_MayaPaolo.jpg',
      mimeType: 'image/jpeg',
      width: 600,
      height: 1800,
      sizeBytes: 1910000,
      collectionId: 'col-pb-2',
      sortOrder: 3,
      hidden: false,
      isPhotostrip: true,
      takenAt: '2026-12-01T19:44:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.corporateGala,
      previewUrl: DEMO_PHOTO_ASSETS.corporateGala,
      stripFrames: [DEMO_PHOTO_ASSETS.photoboothToast, DEMO_PHOTO_ASSETS.corporateGala, DEMO_PHOTO_ASSETS.studioCouple],
      stripCaption: 'Maya & Paolo · 12.01.26',
    },
    {
      id: 'm-pb-5',
      galleryId: 'gal-maya-photobooth',
      filename: 'Strip_005_2x6_MayaPaolo.jpg',
      mimeType: 'image/jpeg',
      width: 600,
      height: 1800,
      sizeBytes: 1870000,
      collectionId: 'col-pb-2',
      sortOrder: 4,
      hidden: false,
      isPhotostrip: true,
      takenAt: '2026-12-01T20:10:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.debutTablescape,
      previewUrl: DEMO_PHOTO_ASSETS.debutTablescape,
      stripFrames: [DEMO_PHOTO_ASSETS.debutTablescape, DEMO_PHOTO_ASSETS.photoboothToast, DEMO_PHOTO_ASSETS.weddingFloral],
      stripCaption: 'Maya & Paolo · 12.01.26',
    },
    {
      id: 'm-pb-6',
      galleryId: 'gal-maya-photobooth',
      filename: 'Strip_006_2x6_MayaPaolo.jpg',
      mimeType: 'image/jpeg',
      width: 600,
      height: 1800,
      sizeBytes: 1850000,
      collectionId: 'col-pb-2',
      sortOrder: 5,
      hidden: false,
      isPhotostrip: true,
      takenAt: '2026-12-01T20:38:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
      previewUrl: DEMO_PHOTO_ASSETS.weddingHero,
      stripFrames: [DEMO_PHOTO_ASSETS.weddingHero, DEMO_PHOTO_ASSETS.photoboothToast, DEMO_PHOTO_ASSETS.studioCouple],
      stripCaption: 'Maya & Paolo · 12.01.26',
    },
    {
      id: 'm-stu-1',
      galleryId: 'gal-camille-studio',
      filename: 'PDC_Studio_001_PlasterBench.jpg',
      mimeType: 'image/jpeg',
      width: 1200,
      height: 1600,
      sizeBytes: 2780000,
      collectionId: 'col-stu-1',
      sortOrder: 0,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-12-02T10:15:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.studioCouple,
      previewUrl: DEMO_PHOTO_ASSETS.studioCouple,
    },
    {
      id: 'm-stu-2',
      galleryId: 'gal-camille-studio',
      filename: 'PDC_Studio_009_Archway.jpg',
      mimeType: 'image/jpeg',
      width: 1200,
      height: 1600,
      sizeBytes: 2620000,
      collectionId: 'col-stu-1',
      sortOrder: 1,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-12-02T10:32:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.weddingFloral,
      previewUrl: DEMO_PHOTO_ASSETS.weddingFloral,
    },
    {
      id: 'm-stu-3',
      galleryId: 'gal-camille-studio',
      filename: 'PDC_Studio_017_GardenWalk.jpg',
      mimeType: 'image/jpeg',
      width: 1920,
      height: 1080,
      sizeBytes: 3150000,
      collectionId: 'col-stu-1',
      sortOrder: 2,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-12-02T11:04:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
      previewUrl: DEMO_PHOTO_ASSETS.weddingHero,
    },
    {
      id: 'm-stu-4',
      galleryId: 'gal-camille-studio',
      filename: 'PDC_Studio_025_Details.jpg',
      mimeType: 'image/jpeg',
      width: 1600,
      height: 1200,
      sizeBytes: 2480000,
      collectionId: 'col-stu-1',
      sortOrder: 3,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-12-02T11:28:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.debutTablescape,
      previewUrl: DEMO_PHOTO_ASSETS.debutTablescape,
    },
  ];

  const favorites: FavoriteSubmission[] = [
    {
      id: 'fav-demo-1',
      galleryId: 'gal-cebu-wedding',
      galleryName: 'Isabella & Mateo — Garden Wedding',
      sessionKey: 'guest-isabella-01',
      guestName: 'Isabella Reyes',
      guestEmail: 'isabella.reyes@example.ph',
      note: 'Would love 8x10 fine art matte prints of these three for our parents!',
      mediaIds: ['m-wed-1', 'm-wed-2', 'm-wed-4'],
      filenames: [
        'PDC_Wedding_001_GoldenWalk.jpg',
        'PDC_Wedding_014_LimestoneArch.jpg',
        'PDC_Wedding_042_StudioBench.jpg',
      ],
      isPrintInquiry: true,
      createdAt: addDaysIso(-3),
    },
    {
      id: 'fav-demo-2',
      galleryId: 'gal-chloe-debut',
      galleryName: 'Chloe’s 18th at Montebello Pavilion',
      sessionKey: 'guest-chloe-02',
      guestName: 'Tita Marisol Lim',
      guestEmail: '',
      note: 'Album shortlist for linen coffee-table book.',
      mediaIds: ['m-deb-1', 'm-deb-2'],
      filenames: ['PDC_Debut_001_PavilionTable.jpg', 'PDC_Debut_012_ArchPortrait.jpg'],
      isPrintInquiry: true,
      createdAt: addDaysIso(-1),
    },
  ];

  const demoAnalytics = buildDemoAnalytics();

  return {
    settings,
    platformSettings,
    plans,
    workspaceSettingsByUser: {
      [LEGACY_SUPER_ADMIN_OWNER_ID]: structuredClone(settings),
    },
    driveAuthorizations: [],
    galleries,
    collections,
    media,
    favorites,
    analytics: demoAnalytics,
    analyticsByGallery: {
      'gal-cebu-wedding': demoAnalytics.map((p) => ({ ...p, galleryId: 'gal-cebu-wedding' })),
    },
    users: [],
    billingOrders: [],
    billingPayments: [],
    eventPasses: [],
    feedback: [],
    brandAssets: [],
    memberships: [],
    invitations: [],
    pendingEmailAssignments: [],
  };
}

const STORE_DATA_FILE = process.env.VERCEL
  ? path.join('/tmp', 'papergallery-data.json')
  : path.resolve(process.cwd(), '.papergallery-data.json');

const REDIS_STATE_KEY = 'papergallery:studio_state:v1';
const REDIS_BRAND_ASSET_PREFIX = 'papergallery:brand_asset:v1:';

interface RemoteKvConfig {
  url: string;
  token: string;
  provider: string;
}

export const readOnlyPreview = process.env.PICLAYA_READ_ONLY === 'true';

function getRemoteKvConfig(): RemoteKvConfig | null {
  if (readOnlyPreview) {
    const url = (process.env.KV_REST_API_URL || '').trim().replace(/\/+$/, '');
    const token = (process.env.KV_REST_API_READ_ONLY_TOKEN || '').trim();
    return url && token ? { url, token, provider: 'Upstash Redis (read-only)' } : null;
  }
  const upstashUrl = (process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
  const upstashToken = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (upstashUrl && upstashToken) {
    return { url: upstashUrl, token: upstashToken, provider: 'Upstash Redis' };
  }

  const kvUrl = (process.env.KV_REST_API_URL || '').trim().replace(/\/+$/, '');
  const kvToken = (process.env.KV_REST_API_TOKEN || '').trim();
  if (kvUrl && kvToken) {
    return { url: kvUrl, token: kvToken, provider: 'Vercel KV / Upstash' };
  }

  for (const [key, rawVal] of Object.entries(process.env)) {
    const val = (rawVal || '').trim().replace(/\/+$/, '');
    if (!val || !val.startsWith('https://')) continue;
    if (key.endsWith('_REST_API_URL')) {
      const tokenKey = key.replace(/_REST_API_URL$/, '_REST_API_TOKEN');
      const token = (process.env[tokenKey] || '').trim();
      if (token) return { url: val, token, provider: 'Vercel Upstash Redis' };
    }
    if (key.endsWith('_REDIS_REST_URL')) {
      const tokenKey = key.replace(/_REDIS_REST_URL$/, '_REDIS_REST_TOKEN');
      const token = (process.env[tokenKey] || '').trim();
      if (token) return { url: val, token, provider: 'Upstash Redis' };
    }
  }

  return null;
}

function normalizeLegacyRole(raw: unknown, email: string): UserRole {
  if (isAdminEmail(email)) return 'super_admin';
  if (raw === 'super_admin' || raw === 'admin') return 'super_admin';
  return 'user';
}

function normalizeLegacyStatus(raw: unknown): AccountStatus {
  if (raw === 'suspended' || raw === 'disabled') return 'suspended';
  return 'active';
}

function hydrateMediaUrls(item: GalleryMediaItem): GalleryMediaItem {
  if (!item.driveFileId) return item;
  const encodedId = encodeURIComponent(item.driveFileId);
  return {
    ...item,
    thumbUrl: item.thumbUrl || `/api/workspace/drive-media/${encodedId}/thumb`,
    previewUrl: item.previewUrl || `/api/workspace/drive-media/${encodedId}/preview`,
  };
}

function hydrateLoadedState(parsed: Partial<ServerStoreState>, fallback: ServerStoreState): ServerStoreState | null {
  if (!Array.isArray(parsed.galleries) || !Array.isArray(parsed.media)) {
    return null;
  }

  const now = new Date().toISOString();
  const rawBannerText =
    typeof parsed.platformSettings?.earlyAccessBannerText === 'string'
      ? parsed.platformSettings.earlyAccessBannerText.trim()
      : '';
  const hydratedBannerText =
    !rawBannerText ||
    rawBannerText === 'All available features are free during early access. No payment is required today.'
      ? DEFAULT_PUBLIC_BETA_BANNER_TEXT
      : rawBannerText;

  const defaultBaseUrl = resolveDefaultPublicBaseUrl();
  const platformSettings: PlatformSettings = {
    ...fallback.platformSettings,
    ...(parsed.platformSettings || {}),
    earlyAccessBannerText: hydratedBannerText,
    publicBaseUrl: sanitizeStoredPublicBaseUrl(
      parsed.platformSettings?.publicBaseUrl || parsed.settings?.publicBaseUrl,
      defaultBaseUrl,
    ),
    featuredSampleGalleryId:
      typeof parsed.platformSettings?.featuredSampleGalleryId === 'string' &&
      parsed.platformSettings.featuredSampleGalleryId.trim()
        ? parsed.platformSettings.featuredSampleGalleryId.trim()
        : null,
    sampleGalleryIds: Array.isArray(parsed.platformSettings?.sampleGalleryIds)
      ? Array.from(
          new Set(
            parsed.platformSettings.sampleGalleryIds
              .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
              .map((id) => id.trim()),
          ),
        )
      : [],
  };

  // Merge plans against the authoritative server-owned plan catalog while keeping grandfathered early_access
  const defaultPlans = makeDefaultPlans();
  const parsedPlans = Array.isArray(parsed.plans) ? parsed.plans : [];
  const planMap = new Map<string, PlanDefinition>();
  for (const dp of defaultPlans) {
    planMap.set(dp.id, structuredClone(dp));
  }
  for (const pp of parsedPlans) {
    if (!pp?.id) continue;
    if (pp.id === FREE_PLAN_ID || pp.id === FREELANCER_PLAN_ID || pp.id === STUDIO_PLAN_ID) {
      // Keep canonical catalog limits/pricing for core packages
      continue;
    }
    if (pp.id === EARLY_ACCESS_PLAN_ID) {
      planMap.set(EARLY_ACCESS_PLAN_ID, {
        ...planMap.get(EARLY_ACCESS_PLAN_ID)!,
        ...pp,
        isDefault: false,
        active: true,
      });
      continue;
    }
    planMap.set(pp.id, pp);
  }
  const plans: PlanDefinition[] = Array.from(planMap.values());

  // Migrate legacy user records idempotently (admin -> super_admin, client -> user, disabled -> suspended)
  const hydratedUsers: UserProfile[] = (Array.isArray(parsed.users) ? parsed.users : []).map((raw) => {
    const u = raw as unknown as Record<string, unknown>;
    const email = String(u.email || '');
    const normalizedEmail = normalizeEmail(String(u.normalizedEmail || email));
    const role = normalizeLegacyRole(u.role, email);
    const status = normalizeLegacyStatus(u.status);
    const createdAt = String(u.createdAt || now);
    return {
      uid: String(u.uid || ''),
      fullName: String(u.fullName || normalizedEmail.split('@')[0] || 'Creator'),
      email,
      normalizedEmail,
      role,
      status,
      emailVerified: Boolean(u.emailVerified),
      createdAt,
      updatedAt: String(u.updatedAt || now),
      lastLoginAt: String(u.lastLoginAt || now),
      planId: typeof u.planId === 'string' && u.planId ? u.planId : EARLY_ACCESS_PLAN_ID,
      subscriptionStatus: (u.subscriptionStatus as SubscriptionStatus) || 'active',
      billingInterval: (u.billingInterval as BillingInterval) || 'none',
      subscriptionStartDate: String(u.subscriptionStartDate || createdAt),
      subscriptionEndDate: typeof u.subscriptionEndDate === 'string' ? u.subscriptionEndDate : null,
      entitlementVersion: typeof u.entitlementVersion === 'number' ? u.entitlementVersion : 1,
    };
  });

  // Determine canonical owner for any unowned legacy galleries
  const existingSuperAdmin = hydratedUsers.find((u) => u.role === 'super_admin');
  const legacyOwnerId = existingSuperAdmin?.uid || LEGACY_SUPER_ADMIN_OWNER_ID;

  const demoCorporate = fallback.galleries.find((g) => g.id === 'gal-ayala-gala');
  const sanitizeSampleDemoDesign = (cfg: GalleryDesignConfig | null | undefined) => {
    if (!cfg) return cfg;
    const isLegacyStudio = (cfg.businessName || '').trim().toLowerCase() === 'paper dreams cebu';
    if (!isLegacyStudio) return cfg;
    return {
      ...cfg,
      businessName: 'Piclaya',
      logoText: 'Piclaya',
      websiteUrl: (cfg.websiteUrl || '').includes('paperdreamscebu.com') ? '' : cfg.websiteUrl,
      facebookUrl: (cfg.facebookUrl || '').includes('paperdreamscebu') ? '' : cfg.facebookUrl,
      messengerUrl: (cfg.messengerUrl || '').includes('paperdreamscebu') ? '' : cfg.messengerUrl,
      footerMessage: (cfg.footerMessage || '').includes('Paper Dreams Cebu')
        ? 'Delivered with Piclaya.'
        : cfg.footerMessage,
      welcomeMessage: (cfg.welcomeMessage || '').includes('Paper Dreams Cebu')
        ? 'Intimate natural-light studio portrait session.'
        : cfg.welcomeMessage,
    };
  };

  const hydratedGalleries: InternalGallery[] = parsed.galleries.map((g) => {
    const copy = { ...g } as InternalGallery;
    if (!copy.ownerId) {
      copy.ownerId = legacyOwnerId;
    }
    if (copy.id === 'gal-ayala-gala' && !copy.passwordHash && demoCorporate?.passwordHash) {
      copy.passwordHash = demoCorporate.passwordHash;
    }
    // Only normalize seeded sample demo galleries; never overwrite real user-created studio branding
    if (copy.isSampleDemo) {
      copy.draftConfig = sanitizeSampleDemoDesign(copy.draftConfig) || copy.draftConfig;
      if (copy.publishedConfig) {
        copy.publishedConfig = sanitizeSampleDemoDesign(copy.publishedConfig) || copy.publishedConfig;
      }
    }
    return copy;
  });

  const mergedLegacySettings: AppSettings = {
    ...fallback.settings,
    ...(parsed.settings || {}),
    publicBaseUrl: platformSettings.publicBaseUrl,
  };

  const workspaceSettingsByUser: Record<string, AppSettings> = {};
  for (const [uid, ws] of Object.entries(parsed.workspaceSettingsByUser || {})) {
    if (!ws) continue;
    workspaceSettingsByUser[uid] = {
      ...ws,
      publicBaseUrl: sanitizeStoredPublicBaseUrl(ws.publicBaseUrl, platformSettings.publicBaseUrl),
    };
  }
  if (!workspaceSettingsByUser[legacyOwnerId]) {
    workspaceSettingsByUser[legacyOwnerId] = structuredClone(mergedLegacySettings);
  }

  // Hydrate Drive folder authorizations + idempotently register existing gallery folders
  const driveAuthorizations: DriveFolderAuthorization[] = Array.isArray(parsed.driveAuthorizations)
    ? parsed.driveAuthorizations.map((a) => ({ ...a }))
    : [];

  for (const gal of hydratedGalleries) {
    if (!gal.driveFolderId || gal.isSampleDemo) continue;
    const exists = driveAuthorizations.some(
      (a) => a.folderId === gal.driveFolderId && a.status === 'verified',
    );
    if (!exists) {
      driveAuthorizations.push({
        folderId: gal.driveFolderId,
        ownerId: gal.ownerId,
        folderName: gal.driveFolderName || gal.eventName,
        status: 'verified',
        verificationToken: `PG-LEGACY-${gal.id.slice(0, 8).toUpperCase()}`,
        verifiedVia: 'legacy_migration',
        createdAt: gal.createdAt || now,
        verifiedAt: gal.createdAt || now,
      });
    }
  }

  const analytics = Array.isArray(parsed.analytics) ? parsed.analytics : fallback.analytics;
  const analyticsByGallery: Record<string, DailyAnalyticsPoint[]> =
    parsed.analyticsByGallery && typeof parsed.analyticsByGallery === 'object'
      ? parsed.analyticsByGallery
      : {};

  // If upgrading from legacy global analytics, attach historical series to the owner's first gallery
  if (Object.keys(analyticsByGallery).length === 0 && analytics.length > 0 && hydratedGalleries[0]) {
    const primaryGalId = hydratedGalleries[0].id;
    analyticsByGallery[primaryGalId] = analytics.map((p) => ({ ...p, galleryId: primaryGalId }));
  }

  return {
    settings: mergedLegacySettings,
    platformSettings,
    plans,
    workspaceSettingsByUser,
    driveAuthorizations,
    galleries: hydratedGalleries,
    collections: Array.isArray(parsed.collections) ? parsed.collections : [],
    media: parsed.media.map(hydrateMediaUrls),
    favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
    analytics,
    analyticsByGallery,
    users: hydratedUsers,
    billingOrders: Array.isArray(parsed.billingOrders) ? parsed.billingOrders : [],
    billingPayments: Array.isArray(parsed.billingPayments) ? parsed.billingPayments : [],
    eventPasses: Array.isArray(parsed.eventPasses) ? parsed.eventPasses : [],
    feedback: Array.isArray(parsed.feedback)
      ? parsed.feedback
          .filter((item): item is FeedbackSubmission => Boolean(item && typeof item.id === 'string'))
          .map((item) => ({
            ...item,
            category: isFeedbackCategory(item.category) ? item.category : 'other',
            status: isFeedbackStatus(item.status) ? item.status : 'new',
            pagePath: sanitizeFeedbackPagePath(item.pagePath),
          }))
      : [],
    brandAssets: Array.isArray(parsed.brandAssets)
      ? parsed.brandAssets.filter(
          (a): a is BrandAssetRecord =>
            Boolean(a && typeof a.id === 'string' && typeof a.ownerId === 'string' && typeof a.storageFilename === 'string'),
        )
      : [],
    // Non-destructively preserved legacy records
    memberships: Array.isArray(parsed.memberships) ? parsed.memberships : [],
    invitations: Array.isArray(parsed.invitations) ? parsed.invitations : [],
    pendingEmailAssignments: Array.isArray(parsed.pendingEmailAssignments)
      ? parsed.pendingEmailAssignments
      : [],
  };
}

export interface StudioStorage {
  load(): ServerStoreState | null;
  save(state: ServerStoreState): void;
  getLogo(id: string): Buffer | null;
  saveLogo(id: string, bytes: Buffer): void;
  removeLogo(id: string): void;
}

export class GalleryServerStore {
  private studio?: StudioStorage;

  // Called under the Durable Object initialization gate. No writes to Redis,
  // even on missing data, malformed responses, or retries after interruption.
  async openStudio(storage: StudioStorage) {
    const existing = storage.load();
    if (existing) {
      const state = hydrateLoadedState(existing, this.createSeedState());
      if (!state) throw new Error('Invalid Cloudflare snapshot');
      this.state = state;
    } else {
      const url = process.env.KV_REST_API_URL?.trim().replace(/\/+$/, '');
      const token = process.env.KV_REST_API_READ_ONLY_TOKEN?.trim();
      if (!url || !token) throw new Error('Missing read-only import credentials');
      const read = async (key: string) => {
        const res = await fetch(url + '/get/' + encodeURIComponent(key), {
          headers: {Authorization: 'Bearer ' + token}, cache: 'no-store', redirect: 'manual'
        });
        if (!res.ok) throw new Error('Snapshot read failed');
        const {result} = await res.json() as {result?: string};
        if (!result || typeof result !== 'string') throw new Error('Missing snapshot record');
        return result;
      };
      const raw = JSON.parse(await read(REDIS_STATE_KEY));
      const state = hydrateLoadedState(raw, this.createSeedState());
      if (!state || !Array.isArray(raw.users) || !raw.users.length ||
          state.users.length !== raw.users.length || state.galleries.length !== raw.galleries.length ||
          state.media.length !== raw.media.length) throw new Error('Incomplete source snapshot');
      const origin = resolveDefaultPublicBaseUrl();
      state.settings.publicBaseUrl = state.platformSettings.publicBaseUrl = origin;
      for (const ws of Object.values(state.workspaceSettingsByUser)) ws.publicBaseUrl = origin;
      for (const asset of state.brandAssets) {
        const bytes = Buffer.from(await read(REDIS_BRAND_ASSET_PREFIX + asset.id), 'base64');
        if (!bytes.length) throw new Error('Empty logo');
        storage.saveLogo(asset.id, bytes);
      }
      // The state manifest is the commit marker, written last.
      storage.save(state);
      this.state = state;
    }
    this.studio = storage;
  }

  private state: ServerStoreState;
  private readonly dataFilePath: string;
  private remoteHydratedAt = 0;
  private inFlightHydration: Promise<void> | null = null;
  private pendingRemoteWrite: Promise<void> | null = null;
  private lastRemoteError: string | null = null;

  constructor(dataFilePath: string = STORE_DATA_FILE) {
    this.dataFilePath = dataFilePath;
    this.state = this.loadLocalFileOrInitial();
  }

  private createSeedState(): ServerStoreState {
    if (process.env.START_EMPTY === 'true') {
      const platformSettings = makeDefaultPlatformSettings();
      const legacySettings = makeLegacyOwnerSettings();
      return {
        settings: legacySettings,
        platformSettings,
        plans: makeDefaultPlans(),
        workspaceSettingsByUser: {
          [LEGACY_SUPER_ADMIN_OWNER_ID]: structuredClone(legacySettings),
        },
        driveAuthorizations: [],
        galleries: [],
        collections: [],
        media: [],
        favorites: [],
        analytics: [],
        analyticsByGallery: {},
        users: [],
        billingOrders: [],
        billingPayments: [],
        eventPasses: [],
        feedback: [],
        brandAssets: [],
        memberships: [],
        invitations: [],
        pendingEmailAssignments: [],
      };
    }
    return createInitialStore();
  }

  private loadLocalFileOrInitial(): ServerStoreState {
    const fallback = this.createSeedState();
    if (readOnlyPreview) return fallback;
    try {
      if (fs.existsSync(this.dataFilePath)) {
        const raw = fs.readFileSync(this.dataFilePath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<ServerStoreState>;
        const hydrated = hydrateLoadedState(parsed, fallback);
        if (hydrated) return hydrated;
      }
    } catch {
      // Fall back cleanly if local file is unreadable
    }
    return fallback;
  }

  getPersistenceStatus(): {
    mode: 'redis' | 'local_file' | 'ephemeral_tmp' | 'sqlite';
    persistent: boolean;
    provider: string;
    lastError: string | null;
  } {
    if (this.studio) return {mode: 'sqlite', persistent: true, provider: 'Cloudflare Durable Object', lastError: null};
    const kv = getRemoteKvConfig();
    if (kv) {
      return {
        mode: 'redis',
        persistent: true,
        provider: kv.provider,
        lastError: this.lastRemoteError,
      };
    }
    if (process.env.VERCEL) {
      return {
        mode: 'ephemeral_tmp',
        persistent: false,
        provider: 'Vercel temporary memory (connect Upstash Redis for permanent storage)',
        lastError: null,
      };
    }
    return {
      mode: 'local_file',
      persistent: true,
      provider: 'Local disk storage',
      lastError: null,
    };
  }

  async ensureHydrated(force: boolean = false): Promise<void> {
    if (this.studio) return;
    const kv = getRemoteKvConfig();
    if (!kv) return;

    const now = Date.now();
    if (!force && this.remoteHydratedAt > 0 && now - this.remoteHydratedAt < 15_000) {
      return;
    }

    if (this.inFlightHydration) {
      await this.inFlightHydration;
      if (!force) return;
    }

    const task = (async () => {
      try {
        const res = await fetch(`${kv.url}/get/${encodeURIComponent(REDIS_STATE_KEY)}`, {
          headers: { Authorization: `Bearer ${kv.token}` },
          cache: 'no-store',
        });
        if (!res.ok) {
          this.lastRemoteError = `Remote storage read failed (${res.status})`;
          return;
        }
        const body = (await res.json()) as { result?: string | null };
        if (typeof body.result === 'string' && body.result.length > 2) {
          const parsed = JSON.parse(body.result) as Partial<ServerStoreState>;
          const hydrated = hydrateLoadedState(parsed, this.createSeedState());
          if (!hydrated && readOnlyPreview) throw new Error('Invalid Redis state');
          if (hydrated) {
            this.state = hydrated;
          }
        } else if (readOnlyPreview) {
          throw new Error('Missing Redis state');
        } else if (this.remoteHydratedAt === 0) {
          await this.writeRemoteState(kv);
        }
        this.remoteHydratedAt = Date.now();
        this.lastRemoteError = null;
      } catch (err) {
        this.lastRemoteError = err instanceof Error ? err.message : 'Unable to reach remote storage.';
      }
    })().finally(() => {
      if (this.inFlightHydration === task) {
        this.inFlightHydration = null;
      }
    });

    this.inFlightHydration = task;
    await task;
  }

  private async writeRemoteState(kv: RemoteKvConfig): Promise<void> {
    try {
      const res = await fetch(kv.url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${kv.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(['SET', REDIS_STATE_KEY, JSON.stringify(this.state)]),
      });
      if (!res.ok) {
        this.lastRemoteError = `Remote storage write failed (${res.status})`;
      } else {
        this.remoteHydratedAt = Date.now();
        this.lastRemoteError = null;
      }
    } catch (err) {
      this.lastRemoteError = err instanceof Error ? err.message : 'Unable to save to remote storage.';
    }
  }

  private queueRemoteOperation(fn: (kv: RemoteKvConfig) => Promise<void>) {
    if (this.studio || readOnlyPreview) return;
    const kv = getRemoteKvConfig();
    if (!kv) return;
    const prev = this.pendingRemoteWrite || Promise.resolve();
    const next = prev.catch(() => undefined).then(() => fn(kv));
    this.pendingRemoteWrite = next;
  }

  private async writeRemoteBrandAsset(kv: RemoteKvConfig, assetId: string, buffer: Buffer): Promise<void> {
    try {
      const res = await fetch(kv.url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${kv.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(['SET', `${REDIS_BRAND_ASSET_PREFIX}${assetId}`, buffer.toString('base64')]),
      });
      if (!res.ok) {
        this.lastRemoteError = `Remote brand asset write failed (${res.status})`;
      }
    } catch (err) {
      this.lastRemoteError = err instanceof Error ? err.message : 'Unable to save brand asset to remote storage.';
    }
  }

  private async deleteRemoteBrandAsset(kv: RemoteKvConfig, assetId: string): Promise<void> {
    try {
      await fetch(kv.url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${kv.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(['DEL', `${REDIS_BRAND_ASSET_PREFIX}${assetId}`]),
      });
    } catch {
      // Non-fatal cleanup error
    }
  }

  async readBrandAssetBuffer(asset: BrandAssetRecord): Promise<Buffer | null> {
    if (this.studio) return this.studio.getLogo(asset.id);
    const filePath = this.resolveBrandAssetFilePath(asset);
    if (filePath && fs.existsSync(filePath)) {
      try {
        return fs.readFileSync(filePath);
      } catch {
        // Fall through to remote KV lookup
      }
    }

    const kv = getRemoteKvConfig();
    if (!kv) return null;

    try {
      const res = await fetch(
        `${kv.url}/get/${encodeURIComponent(`${REDIS_BRAND_ASSET_PREFIX}${asset.id}`)}`,
        {
          headers: { Authorization: `Bearer ${kv.token}` },
          cache: 'no-store',
        },
      );
      if (!res.ok) return null;
      const body = (await res.json()) as { result?: string | null };
      if (typeof body.result !== 'string' || body.result.length === 0) return null;
      const buffer = Buffer.from(body.result, 'base64');
      if (buffer.length === 0) return null;

      // Warm local disk cache for subsequent requests on this container
      if (filePath) {
        try {
          fs.mkdirSync(path.dirname(filePath), { recursive: true });
          fs.writeFileSync(filePath, buffer);
        } catch {
          // Non-fatal cache write failure
        }
      }
      return buffer;
    } catch {
      return null;
    }
  }

  private persistState() {
    if (this.studio) return this.studio.save(this.state);
    if (readOnlyPreview) return;
    try {
      const tmpPath = `${this.dataFilePath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(this.state), 'utf8');
      fs.renameSync(tmpPath, this.dataFilePath);
    } catch {
      // Non-fatal in read-only filesystems
    }

    this.queueRemoteOperation((kv) => this.writeRemoteState(kv));
  }

  async flushPersistence(): Promise<void> {
    const current = this.pendingRemoteWrite;
    if (current) {
      try {
        await current;
      } finally {
        if (this.pendingRemoteWrite === current) {
          this.pendingRemoteWrite = null;
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Public Site Info & Platform Settings
  // ---------------------------------------------------------------------------

  getPlatformSettings(): PlatformSettings {
    return { ...this.state.platformSettings };
  }

  isPublicBetaEnabled(): boolean {
    return Boolean(this.state.platformSettings.earlyAccessEnabled);
  }

  updatePlatformSettings(patch: Partial<PlatformSettings>): PlatformSettings {
    const cleanPatch: Partial<PlatformSettings> = {};
    if (typeof patch.appName === 'string' && patch.appName.trim()) {
      cleanPatch.appName = patch.appName.trim().slice(0, 60);
    }
    if (typeof patch.brandingTagline === 'string') {
      cleanPatch.brandingTagline = patch.brandingTagline.trim().slice(0, 180);
    }
    if (typeof patch.earlyAccessEnabled === 'boolean') {
      cleanPatch.earlyAccessEnabled = patch.earlyAccessEnabled;
    }
    if (typeof patch.earlyAccessBannerText === 'string') {
      cleanPatch.earlyAccessBannerText = patch.earlyAccessBannerText.trim().slice(0, 220);
    }
    if (typeof patch.registrationOpen === 'boolean') {
      cleanPatch.registrationOpen = patch.registrationOpen;
    }
    if (typeof patch.defaultExpirationDays === 'number' && Number.isFinite(patch.defaultExpirationDays)) {
      cleanPatch.defaultExpirationDays = Math.max(7, Math.min(3650, Math.round(patch.defaultExpirationDays)));
    }
    if (typeof patch.maxZipFiles === 'number' && Number.isFinite(patch.maxZipFiles)) {
      cleanPatch.maxZipFiles = Math.max(5, Math.min(250, Math.round(patch.maxZipFiles)));
    }
    if (typeof patch.maxZipMb === 'number' && Number.isFinite(patch.maxZipMb)) {
      cleanPatch.maxZipMb = Math.max(25, Math.min(2048, Math.round(patch.maxZipMb)));
    }
    if (typeof patch.supportEmail === 'string') {
      cleanPatch.supportEmail = patch.supportEmail.trim().slice(0, 160);
    }
    if (typeof patch.publicBaseUrl === 'string') {
      cleanPatch.publicBaseUrl = sanitizeStoredPublicBaseUrl(
        patch.publicBaseUrl,
        resolveDefaultPublicBaseUrl(),
      );
    }

    this.state.platformSettings = {
      ...this.state.platformSettings,
      ...cleanPatch,
    };
    this.persistState();
    return { ...this.state.platformSettings };
  }

  private isGalleryEligibleAsPublicSample(gallery: InternalGallery | undefined | null): boolean {
    if (!gallery) return false;
    return (
      gallery.status === 'published' &&
      gallery.accessMode === 'unlisted' &&
      Boolean(gallery.publishedConfig) &&
      !isGalleryExpired(gallery.expiresAt)
    );
  }

  resolvePublicSampleGalleries(): {
    featuredSampleGallerySlug: string;
    sampleGalleries: PublicSampleGallerySummary[];
  } {
    const p = this.state.platformSettings;
    const configuredIds = Array.isArray(p.sampleGalleryIds) ? p.sampleGalleryIds : [];
    const seen = new Set<string>();
    const eligibleList: InternalGallery[] = [];

    const tryPush = (id: string | null | undefined) => {
      if (!id || seen.has(id)) return;
      const found = this.state.galleries.find((g) => g.id === id);
      if (found && this.isGalleryEligibleAsPublicSample(found)) {
        seen.add(found.id);
        eligibleList.push(found);
      }
    };

    // Place the featured gallery first if still eligible
    tryPush(p.featuredSampleGalleryId);
    for (const id of configuredIds) {
      tryPush(id);
    }

    const featuredGallery =
      (p.featuredSampleGalleryId &&
        eligibleList.find((g) => g.id === p.featuredSampleGalleryId)) ||
      eligibleList[0] ||
      null;

    return {
      featuredSampleGallerySlug: featuredGallery?.slug || 'cebu-garden-wedding',
      sampleGalleries: eligibleList.map((g) => ({
        id: g.id,
        slug: g.slug,
        eventName: g.eventName,
        eventDate: g.eventDate,
        category: g.category,
        photoCount: g.photoCount,
      })),
    };
  }

  getPublicSiteInfo(): PublicSiteInfo {
    const p = this.state.platformSettings;
    const brandName =
      !p.appName || p.appName === 'PaperGallery' || p.appName === 'Paper Gallery'
        ? 'Piclaya'
        : p.appName;
    const supportEmail =
      !p.supportEmail || p.supportEmail === 'hello@papergallery.app'
        ? 'hello@piclaya.app'
        : p.supportEmail;
    const { featuredSampleGallerySlug, sampleGalleries } = this.resolvePublicSampleGalleries();
    return {
      appName: brandName,
      brandingTagline: p.brandingTagline,
      earlyAccessEnabled: p.earlyAccessEnabled,
      earlyAccessBannerText: p.earlyAccessBannerText,
      registrationOpen: p.registrationOpen,
      supportEmail,
      businessName: brandName,
      logoText: brandName,
      contactEmail: supportEmail,
      websiteUrl: p.publicBaseUrl,
      facebookUrl: '',
      messengerUrl: '',
      footerMessage: `${brandName} — Turn Google Drive folders into professional photo galleries.`,
      featuredSampleGallerySlug,
      sampleGalleries,
    };
  }

  // ---------------------------------------------------------------------------
  // Plans & Centralized Server-Side Entitlement Resolution
  // ---------------------------------------------------------------------------

  listPlans(): PlanDefinition[] {
    return this.state.plans.map((p) => structuredClone(p));
  }

  getPlanById(planId: string): PlanDefinition {
    return (
      this.state.plans.find((p) => p.id === planId) ||
      this.state.plans.find((p) => p.id === FREE_PLAN_ID) ||
      this.state.plans[0] ||
      makeDefaultPlans()[0]
    );
  }

  /**
   * Lazily and consistently reconciles expired prepaid plans and expired gallery-bound Event Passes.
   * - Expired Freelancer/Studio plan returns the workspace to Free while preserving all galleries,
   *   photos, and client selections.
   * - Expired Event Pass automatically archives ONLY its assigned gallery while retaining its
   *   settings, selections, and order records.
   */
  reconcileWorkspaceExpirations(uid: string, nowIso: string = new Date().toISOString()): boolean {
    const nowMs = Date.parse(nowIso);
    if (Number.isNaN(nowMs)) return false;

    let mutated = false;
    const user = this.getUserByUid(uid);
    if (
      user &&
      (user.planId === FREELANCER_PLAN_ID || user.planId === STUDIO_PLAN_ID) &&
      user.subscriptionEndDate
    ) {
      const endMs = Date.parse(user.subscriptionEndDate);
      if (Number.isFinite(endMs) && endMs <= nowMs) {
        user.planId = FREE_PLAN_ID;
        user.subscriptionStatus = 'active';
        user.billingInterval = 'none';
        user.subscriptionEndDate = null;
        user.entitlementVersion = (user.entitlementVersion || 1) + 1;
        user.updatedAt = nowIso;
        mutated = true;
      }
    }

    for (const pass of this.state.eventPasses) {
      if (pass.ownerId !== uid || pass.status !== 'active') continue;
      const expMs = Date.parse(pass.expiresAt);
      if (Number.isFinite(expMs) && expMs <= nowMs) {
        pass.status = 'expired';
        mutated = true;
        const gal = this.findGalleryById(pass.galleryId);
        if (gal && gal.ownerId === uid && gal.status !== 'archived') {
          gal.status = 'archived';
          gal.updatedAt = nowIso;
          pass.archivedAtExpiry = true;
        }
      }
    }

    if (mutated) {
      this.persistState();
    }
    return mutated;
  }

  getActiveEventPassForGallery(
    ownerUid: string,
    galleryId: string,
    nowIso: string = new Date().toISOString(),
  ): EventPassGrant | null {
    const nowMs = Date.parse(nowIso);
    const pass = this.state.eventPasses.find(
      (p) =>
        p.ownerId === ownerUid &&
        p.galleryId === galleryId &&
        p.status === 'active' &&
        Date.parse(p.expiresAt) > nowMs,
    );
    return pass ? { ...pass } : null;
  }

  hasFreelancerToolsForGallery(
    owner: UserProfile,
    galleryId: string | null,
    nowIso: string = new Date().toISOString(),
  ): boolean {
    this.reconcileWorkspaceExpirations(owner.uid, nowIso);
    const { entitlements } = this.getUserPlanAndEntitlements(owner, nowIso);
    if (entitlements.customBranding && entitlements.removePlatformAttribution) {
      return true;
    }
    if (galleryId) {
      return Boolean(this.getActiveEventPassForGallery(owner.uid, galleryId, nowIso));
    }
    return false;
  }

  getUserPlanAndEntitlements(
    user: UserProfile,
    nowIso: string = new Date().toISOString(),
  ): { plan: PlanDefinition; entitlements: PlanEntitlements } {
    this.reconcileWorkspaceExpirations(user.uid, nowIso);
    const freshUser = this.getUserByUid(user.uid) || user;
    const plan = this.getPlanById(freshUser.planId || FREE_PLAN_ID);
    return {
      plan: structuredClone(plan),
      entitlements: structuredClone(plan.entitlements),
    };
  }

  /**
   * Computes active published gallery usage.
   * Drafts, archived galleries, and expired galleries NEVER count toward the active limit.
   * Galleries covered by an active Event Pass occupy their own dedicated pass slot.
   */
  getActiveGalleryUsage(
    ownerUid: string,
    nowIso: string = new Date().toISOString(),
  ): {
    effectivePlan: PlanDefinition;
    entitlements: PlanEntitlements;
    totalPublishedCount: number;
    basePublishedCount: number;
    eventPassPublishedCount: number;
    activeEventPasses: EventPassGrant[];
    baseLimit: number | null;
    isOverBaseLimit: boolean;
  } {
    this.reconcileWorkspaceExpirations(ownerUid, nowIso);
    const nowMs = Date.parse(nowIso);
    const user = this.getUserByUid(ownerUid);
    const effectivePlan = this.getPlanById(user?.planId || FREE_PLAN_ID);
    const entitlements = structuredClone(effectivePlan.entitlements);

    const activeEventPasses = this.state.eventPasses
      .filter((p) => p.ownerId === ownerUid && p.status === 'active' && Date.parse(p.expiresAt) > nowMs)
      .map((p) => ({ ...p }));
    const activePassGalleryIds = new Set(activeEventPasses.map((p) => p.galleryId));

    const publishedGalleries = this.state.galleries.filter((g) => {
      if (g.ownerId !== ownerUid) return false;
      if (g.status !== 'published') return false;
      const expMs = Date.parse(g.expiresAt);
      if (Number.isFinite(expMs) && expMs <= nowMs) return false;
      return true;
    });

    let basePublishedCount = 0;
    let eventPassPublishedCount = 0;
    for (const g of publishedGalleries) {
      if (activePassGalleryIds.has(g.id)) {
        eventPassPublishedCount += 1;
      } else {
        basePublishedCount += 1;
      }
    }

    const baseLimit = entitlements.maxGalleries;
    return {
      effectivePlan: structuredClone(effectivePlan),
      entitlements,
      totalPublishedCount: publishedGalleries.length,
      basePublishedCount,
      eventPassPublishedCount,
      activeEventPasses,
      baseLimit,
      isOverBaseLimit: baseLimit !== null && basePublishedCount > baseLimit,
    };
  }

  checkCanPublishGallery(
    ownerUid: string,
    targetGalleryId: string | null,
    nowIso: string = new Date().toISOString(),
  ):
    | { allowed: true }
    | {
        allowed: false;
        status: 403;
        code: 'ACTIVE_GALLERY_LIMIT_REACHED';
        error: string;
        activeCount: number;
        limit: number;
        planId: string;
        galleryId?: string;
      } {
    const usage = this.getActiveGalleryUsage(ownerUid, nowIso);
    const existing = targetGalleryId ? this.findGalleryById(targetGalleryId) : undefined;

    // Re-publishing updates to an already active gallery does not consume an additional slot
    if (
      existing &&
      existing.ownerId === ownerUid &&
      existing.status === 'published' &&
      Date.parse(existing.expiresAt) > Date.parse(nowIso)
    ) {
      return { allowed: true };
    }

    // An active Event Pass bound specifically to this gallery unlocks THIS gallery only
    if (targetGalleryId && this.getActiveEventPassForGallery(ownerUid, targetGalleryId, nowIso)) {
      return { allowed: true };
    }

    if (usage.baseLimit !== null && usage.basePublishedCount >= usage.baseLimit) {
      const isFree = usage.effectivePlan.id === FREE_PLAN_ID;
      return {
        allowed: false,
        status: 403,
        code: 'ACTIVE_GALLERY_LIMIT_REACHED',
        error: isFree
          ? 'You’re using all 3 Free galleries.'
          : `You’re using all ${usage.baseLimit} active galleries on ${usage.effectivePlan.name}.`,
        activeCount: usage.basePublishedCount,
        limit: usage.baseLimit,
        planId: usage.effectivePlan.id,
        ...(targetGalleryId ? { galleryId: targetGalleryId } : {}),
      };
    }

    return { allowed: true };
  }

  getWorkspaceBillingSummary(
    uid: string,
    paymongoMeta: { mode: PayMongoMode; configured: boolean; paymentMethods: string[] },
    nowIso: string = new Date().toISOString(),
  ): WorkspaceBillingSummary {
    const usage = this.getActiveGalleryUsage(uid, nowIso);
    const user = this.getUserByUid(uid);
    const orders = this.state.billingOrders
      .filter((o) => o.ownerId === uid)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map((o) => ({ ...o }));
    const payments = this.state.billingPayments
      .filter((p) => p.ownerId === uid)
      .sort((a, b) => Date.parse(b.paidAt) - Date.parse(a.paidAt))
      .map((p) => ({ ...p }));
    const expiredEventPasses = this.state.eventPasses
      .filter((p) => p.ownerId === uid && p.status === 'expired')
      .sort((a, b) => Date.parse(b.expiresAt) - Date.parse(a.expiresAt))
      .map((p) => ({ ...p }));

    const lastPlanPayment = payments.find(
      (p) => p.packageId === FREELANCER_PLAN_ID || p.packageId === STUDIO_PLAN_ID,
    );
    const isNowFreeAfterPaid =
      usage.effectivePlan.id === FREE_PLAN_ID &&
      Boolean(lastPlanPayment && Date.parse(lastPlanPayment.accessEndAt) <= Date.parse(nowIso));

    const userGalleries = this.state.galleries.filter((g) => g.ownerId === uid);
    const draftGalleriesCount = userGalleries.filter((g) => g.status === 'draft').length;
    const archivedGalleriesCount = userGalleries.filter((g) => g.status === 'archived').length;
    const canRemoveAttribution =
      usage.effectivePlan.id === FREELANCER_PLAN_ID ||
      usage.effectivePlan.id === STUDIO_PLAN_ID ||
      usage.effectivePlan.id === EARLY_ACCESS_PLAN_ID;

    return {
      effectivePlanId: usage.effectivePlan.id,
      effectivePlanName: usage.effectivePlan.name,
      isGrandfatheredEarlyAccess: usage.effectivePlan.id === EARLY_ACCESS_PLAN_ID,
      canRemoveAttribution,
      activeGalleriesCount: usage.totalPublishedCount,
      baseActiveGalleriesCount: usage.basePublishedCount,
      draftGalleriesCount,
      archivedGalleriesCount,
      activeGalleriesLimit: usage.baseLimit,
      activeEventPassesCount: usage.activeEventPasses.length,
      isOverFreeLimitAfterExpiry: usage.effectivePlan.id === FREE_PLAN_ID && usage.isOverBaseLimit,
      paidThroughAt: user?.subscriptionEndDate || null,
      lastExpiredPlanId: isNowFreeAfterPaid && lastPlanPayment ? lastPlanPayment.packageId : null,
      lastExpiredAt: isNowFreeAfterPaid && lastPlanPayment ? lastPlanPayment.accessEndAt : null,
      billingMode: paymongoMeta.mode,
      paymongoConfigured: paymongoMeta.configured,
      paymentMethods: [...paymongoMeta.paymentMethods],
      activeEventPasses: usage.activeEventPasses,
      expiredEventPasses,
      orders,
      payments,
      rolloutPolicy: { ...ROLLOUT_POLICY },
    };
  }

  // ---------------------------------------------------------------------------
  // Prepaid Billing Orders, Atomic Webhook Confirmation & Event Passes
  // ---------------------------------------------------------------------------

  createPendingBillingOrder(input: {
    owner: UserProfile;
    packageId: PaidPackageId;
    billingPeriod: CheckoutBillingPeriod;
    galleryId?: string | null;
    mode: PayMongoMode;
    nowIso?: string;
  }):
    | { ok: true; order: BillingOrder; accessEndDatePreview: string; durationLabel: string; shortDescription: string }
    | { ok: false; status: number; code?: string; error: string } {
    if (this.isPublicBetaEnabled()) {
      return {
        ok: false,
        status: 403,
        code: 'PUBLIC_BETA_PAYMENTS_DISABLED',
        error: 'Paid plans and checkout are paused while Piclaya is in Public Beta. Enjoy free access during the beta.',
      };
    }

    const nowIso = input.nowIso || new Date().toISOString();
    const offer = resolvePrepaidOffer(input.packageId, input.billingPeriod);
    if (!offer) {
      return { ok: false, status: 400, error: 'Unsupported package or billing period.' };
    }
    if (!offer.checkoutEnabled) {
      const catEntry = SERVER_PLAN_CATALOG[input.packageId];
      return {
        ok: false,
        status: 400,
        error:
          catEntry?.checkoutDisabledReason ||
          'Checkout is not enabled for this package yet because its paid features are still planned.',
      };
    }

    let boundGalleryId: string | null = null;
    let boundGalleryName: string | null = null;
    if (input.packageId === 'event-pass') {
      const targetId = typeof input.galleryId === 'string' ? input.galleryId.trim() : '';
      if (!targetId) {
        return {
          ok: false,
          status: 400,
          error: 'An Event Pass must be attached to one of your galleries.',
        };
      }
      const gal = this.findGalleryById(targetId);
      if (!gal) {
        return { ok: false, status: 404, error: 'Selected gallery not found.' };
      }
      if (gal.ownerId !== input.owner.uid) {
        return {
          ok: false,
          status: 403,
          error: 'You can only purchase an Event Pass for a gallery in your own workspace.',
        };
      }
      boundGalleryId = gal.id;
      boundGalleryName = gal.eventName;
    }

    // Preview the access end date (early renewal extends existing paid-through date)
    this.reconcileWorkspaceExpirations(input.owner.uid, nowIso);
    const freshOwner = this.getUserByUid(input.owner.uid) || input.owner;
    let previewBase = nowIso;
    if (
      input.packageId !== 'event-pass' &&
      freshOwner.planId === input.packageId &&
      freshOwner.subscriptionEndDate &&
      Date.parse(freshOwner.subscriptionEndDate) > Date.parse(nowIso)
    ) {
      previewBase = freshOwner.subscriptionEndDate;
    } else if (input.packageId === 'event-pass' && boundGalleryId) {
      const existingPass = this.getActiveEventPassForGallery(input.owner.uid, boundGalleryId, nowIso);
      if (existingPass && Date.parse(existingPass.expiresAt) > Date.parse(nowIso)) {
        previewBase = existingPass.expiresAt;
      }
    }
    const accessEndDatePreview = calculatePrepaidAccessEndDate(previewBase, offer.billingPeriod);

    const order: BillingOrder = {
      id: `ord_${crypto.randomBytes(8).toString('hex')}`,
      ownerId: input.owner.uid,
      packageId: offer.packageId,
      billingPeriod: offer.billingPeriod,
      galleryId: boundGalleryId,
      galleryName: boundGalleryName,
      amountPhp: offer.amountPhp,
      amountCentavos: offer.amountCentavos,
      currency: 'PHP',
      mode: input.mode,
      status: 'pending',
      checkoutSessionId: null,
      checkoutUrl: null,
      paymentId: null,
      paymentMethod: null,
      grantedAccessStartAt: null,
      grantedAccessEndAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
      paidAt: null,
    };

    this.state.billingOrders.unshift(order);
    this.persistState();
    return {
      ok: true,
      order: { ...order },
      accessEndDatePreview,
      durationLabel: offer.durationLabel,
      shortDescription: offer.shortDescription,
    };
  }

  attachCheckoutSessionToOrder(
    orderId: string,
    checkoutSessionId: string,
    checkoutUrl: string,
  ): BillingOrder | null {
    const order = this.state.billingOrders.find((o) => o.id === orderId);
    if (!order) return null;
    order.checkoutSessionId = checkoutSessionId;
    order.checkoutUrl = checkoutUrl;
    order.updatedAt = new Date().toISOString();
    this.persistState();
    return { ...order };
  }

  getBillingOrderById(orderId: string): BillingOrder | undefined {
    const found = this.state.billingOrders.find((o) => o.id === orderId);
    return found ? { ...found } : undefined;
  }

  markBillingOrderStatus(
    orderId: string,
    status: 'canceled' | 'failed' | 'expired',
    nowIso: string = new Date().toISOString(),
  ): BillingOrder | null {
    const order = this.state.billingOrders.find((o) => o.id === orderId);
    if (!order) return null;
    // Never downgrade an already paid order
    if (order.status === 'paid') return { ...order };
    order.status = status;
    order.updatedAt = nowIso;
    this.persistState();
    return { ...order };
  }

  /**
   * Atomically verifies and confirms a PayMongo payment against a stored order, records the
   * payment, and grants or extends the paid entitlement (or gallery-bound Event Pass).
   * Strictly idempotent on both orderId and paymongoPaymentId / paymongoEventId.
   */
  confirmOrderPaymentAtomically(input: {
    orderId?: string | null;
    checkoutSessionId?: string | null;
    paymongoPaymentId: string;
    paymongoEventId?: string | null;
    amountCentavos: number;
    currency: string;
    livemode: boolean;
    paymentMethod?: string | null;
    paidAt?: string | null;
    nowIso?: string;
  }):
    | {
        ok: true;
        idempotentDuplicate: boolean;
        order: BillingOrder;
        payment: BillingPayment;
        eventPass?: EventPassGrant;
      }
    | { ok: false; status: number; error: string } {
    const nowIso = input.nowIso || new Date().toISOString();
    const nowMs = Date.parse(nowIso);

    // 1. Check global payment/event idempotency first
    const existingPaymentByProviderId = this.state.billingPayments.find(
      (p) =>
        p.paymongoPaymentId === input.paymongoPaymentId ||
        (input.paymongoEventId && p.paymongoEventId === input.paymongoEventId),
    );
    if (existingPaymentByProviderId) {
      const existingOrder = this.state.billingOrders.find(
        (o) => o.id === existingPaymentByProviderId.orderId,
      );
      if (existingOrder) {
        return {
          ok: true,
          idempotentDuplicate: true,
          order: { ...existingOrder },
          payment: { ...existingPaymentByProviderId },
        };
      }
    }

    // 2. Match stored order by orderId or checkoutSessionId
    const order =
      (input.orderId
        ? this.state.billingOrders.find((o) => o.id === input.orderId)
        : undefined) ||
      (input.checkoutSessionId
        ? this.state.billingOrders.find((o) => o.checkoutSessionId === input.checkoutSessionId)
        : undefined);

    if (!order) {
      return { ok: false, status: 404, error: 'Stored billing order not found for payment.' };
    }

    // If the order was already confirmed paid, treat as idempotent duplicate
    if (order.status === 'paid') {
      const existingPayment = this.state.billingPayments.find((p) => p.orderId === order.id);
      if (existingPayment) {
        return {
          ok: true,
          idempotentDuplicate: true,
          order: { ...order },
          payment: { ...existingPayment },
        };
      }
    }

    // 3. Strict amount, currency, checkout session, and test/live mode verification
    if (
      order.checkoutSessionId &&
      input.checkoutSessionId &&
      order.checkoutSessionId !== input.checkoutSessionId
    ) {
      return { ok: false, status: 400, error: 'Checkout session ID does not match stored order.' };
    }

    if (input.amountCentavos !== order.amountCentavos) {
      return {
        ok: false,
        status: 400,
        error: `Paid amount (${input.amountCentavos}) does not match order amount (${order.amountCentavos}).`,
      };
    }

    if ((input.currency || '').toUpperCase() !== order.currency) {
      return {
        ok: false,
        status: 400,
        error: `Paid currency (${input.currency}) does not match order currency (${order.currency}).`,
      };
    }

    const expectedLivemode = order.mode === 'live';
    if (input.livemode !== expectedLivemode) {
      return {
        ok: false,
        status: 400,
        error: `PayMongo mode mismatch: order is ${order.mode} mode but payment livemode=${String(input.livemode)}.`,
      };
    }

    const owner = this.getUserByUid(order.ownerId);
    if (!owner) {
      return { ok: false, status: 404, error: 'Workspace owner account no longer exists.' };
    }

    // 4. Reconcile any prior expirations at nowIso before granting/extending
    this.reconcileWorkspaceExpirations(owner.uid, nowIso);

    let accessStartAt = nowIso;
    let accessEndAt = calculatePrepaidAccessEndDate(nowIso, order.billingPeriod);
    let grantedEventPass: EventPassGrant | undefined;

    if (order.packageId === 'event-pass') {
      if (!order.galleryId) {
        return { ok: false, status: 400, error: 'Event Pass order is missing its target gallery.' };
      }
      const gallery = this.findGalleryById(order.galleryId);
      if (!gallery || gallery.ownerId !== owner.uid) {
        return { ok: false, status: 404, error: 'Event Pass target gallery not found.' };
      }

      const existingPass = this.state.eventPasses.find(
        (p) =>
          p.ownerId === owner.uid &&
          p.galleryId === gallery.id &&
          p.status === 'active' &&
          Date.parse(p.expiresAt) > nowMs,
      );

      if (existingPass) {
        accessStartAt = existingPass.expiresAt;
        accessEndAt = calculatePrepaidAccessEndDate(existingPass.expiresAt, 'one_time_60d');
        existingPass.expiresAt = accessEndAt;
        existingPass.orderId = order.id;
        existingPass.paymentId = input.paymongoPaymentId;
        grantedEventPass = { ...existingPass };
      } else {
        accessStartAt = nowIso;
        accessEndAt = calculatePrepaidAccessEndDate(nowIso, 'one_time_60d');
        const createdPass: EventPassGrant = {
          id: `ep_${crypto.randomBytes(6).toString('hex')}`,
          ownerId: owner.uid,
          galleryId: gallery.id,
          galleryName: gallery.eventName,
          orderId: order.id,
          paymentId: input.paymongoPaymentId,
          status: 'active',
          startsAt: accessStartAt,
          expiresAt: accessEndAt,
          archivedAtExpiry: false,
          createdAt: nowIso,
        };
        this.state.eventPasses.unshift(createdPass);
        grantedEventPass = { ...createdPass };
      }
    } else {
      // Freelancer or Studio prepaid workspace plan
      // Early renewal of the same active package extends from existing subscriptionEndDate (not today)
      const isEarlyRenewal =
        owner.planId === order.packageId &&
        Boolean(owner.subscriptionEndDate) &&
        Date.parse(owner.subscriptionEndDate!) > nowMs;

      accessStartAt = isEarlyRenewal ? owner.subscriptionEndDate! : nowIso;
      accessEndAt = calculatePrepaidAccessEndDate(accessStartAt, order.billingPeriod);

      owner.planId = order.packageId;
      owner.subscriptionStatus = 'active';
      owner.billingInterval = order.billingPeriod === 'annual' ? 'annual' : 'monthly';
      if (!isEarlyRenewal) {
        owner.subscriptionStartDate = nowIso;
      }
      owner.subscriptionEndDate = accessEndAt;
      owner.entitlementVersion = (owner.entitlementVersion || 1) + 1;
      owner.updatedAt = nowIso;
    }

    const paidAtIso = input.paidAt || nowIso;
    const payment: BillingPayment = {
      id: `pay_${crypto.randomBytes(8).toString('hex')}`,
      orderId: order.id,
      ownerId: owner.uid,
      packageId: order.packageId,
      billingPeriod: order.billingPeriod,
      galleryId: order.galleryId,
      paymongoPaymentId: input.paymongoPaymentId,
      paymongoEventId: input.paymongoEventId || null,
      checkoutSessionId: input.checkoutSessionId || order.checkoutSessionId || '',
      amountPhp: order.amountPhp,
      amountCentavos: order.amountCentavos,
      currency: order.currency,
      mode: order.mode,
      paymentMethod: input.paymentMethod || null,
      accessStartAt,
      accessEndAt,
      paidAt: paidAtIso,
      createdAt: nowIso,
    };

    order.status = 'paid';
    order.paymentId = input.paymongoPaymentId;
    order.paymentMethod = input.paymentMethod || null;
    order.grantedAccessStartAt = accessStartAt;
    order.grantedAccessEndAt = accessEndAt;
    order.paidAt = paidAtIso;
    order.updatedAt = nowIso;

    this.state.billingPayments.unshift(payment);
    // Single atomic persistence write for order + payment + user/eventPass entitlement
    this.persistState();

    return {
      ok: true,
      idempotentDuplicate: false,
      order: { ...order },
      payment: { ...payment },
      ...(grantedEventPass ? { eventPass: grantedEventPass } : {}),
    };
  }

  upsertPlan(planId: string, patch: Partial<PlanDefinition>): PlanDefinition | null {
    const idx = this.state.plans.findIndex((p) => p.id === planId);
    if (idx < 0) return null;
    const existing = this.state.plans[idx];
    const nextEntitlements: PlanEntitlements = {
      ...existing.entitlements,
      ...(patch.entitlements || {}),
    };
    const updated: PlanDefinition = {
      ...existing,
      name: typeof patch.name === 'string' && patch.name.trim() ? patch.name.trim().slice(0, 60) : existing.name,
      description:
        typeof patch.description === 'string' ? patch.description.trim().slice(0, 240) : existing.description,
      active: typeof patch.active === 'boolean' ? patch.active : existing.active,
      priceMonthlyUsd:
        typeof patch.priceMonthlyUsd === 'number' && patch.priceMonthlyUsd >= 0
          ? patch.priceMonthlyUsd
          : existing.priceMonthlyUsd,
      priceAnnualUsd:
        typeof patch.priceAnnualUsd === 'number' && patch.priceAnnualUsd >= 0
          ? patch.priceAnnualUsd
          : existing.priceAnnualUsd,
      entitlementVersion: existing.entitlementVersion + 1,
      entitlements: nextEntitlements,
      updatedAt: new Date().toISOString(),
    };
    this.state.plans[idx] = updated;
    this.persistState();
    return structuredClone(updated);
  }

  // ---------------------------------------------------------------------------
  // User Accounts, Role Resolution, & Idempotent Legacy Ownership Migration
  // ---------------------------------------------------------------------------

  getUserByUid(uid: string): UserProfile | undefined {
    return this.state.users.find((u) => u.uid === uid);
  }

  getUserByNormalizedEmail(email: string): UserProfile | undefined {
    const normalized = normalizeEmail(email);
    if (!normalized) return undefined;
    return this.state.users.find((u) => u.normalizedEmail === normalized);
  }

  syncAuthenticatedUser(
    claims: VerifiedFirebaseToken,
    fullNameOverride?: string,
  ):
    | { ok: true; profile: UserProfile; isNewUser: boolean }
    | { ok: false; status: number; code?: string; error: string } {
    if (!claims.emailVerified) {
      return {
        ok: false,
        status: 403,
        code: 'EMAIL_NOT_VERIFIED',
        error: 'Please verify your email address before using Piclaya.',
      };
    }

    const now = new Date().toISOString();
    const normalized = normalizeEmail(claims.email);
    const existing = this.getUserByUid(claims.uid);

    // Role is strictly server-determined: public registration ALWAYS receives 'user'
    const resolvedRole: UserRole = isAdminEmail(claims.email)
      ? 'super_admin'
      : existing?.role === 'super_admin'
        ? 'super_admin'
        : 'user';

    if (!existing && !this.state.platformSettings.registrationOpen && resolvedRole !== 'super_admin') {
      return {
        ok: false,
        status: 403,
        error: 'New account registration is currently paused by the platform administrator.',
      };
    }

    const cleanOverride =
      typeof fullNameOverride === 'string' && fullNameOverride.trim().length > 0
        ? fullNameOverride.trim().slice(0, 120)
        : '';

    let profile: UserProfile;
    let isNewUser = false;

    if (existing) {
      existing.email = claims.email || existing.email;
      existing.normalizedEmail = normalized || existing.normalizedEmail;
      existing.emailVerified = Boolean(claims.emailVerified);
      existing.role = resolvedRole;
      if (cleanOverride) {
        existing.fullName = cleanOverride;
      } else if (!existing.fullName && claims.fullName) {
        existing.fullName = claims.fullName.slice(0, 120);
      }
      if (!existing.planId) existing.planId = FREE_PLAN_ID;
      if (!existing.subscriptionStatus) existing.subscriptionStatus = 'active';
      if (!existing.billingInterval) existing.billingInterval = 'none';
      if (!existing.subscriptionStartDate) existing.subscriptionStartDate = existing.createdAt || now;
      if (typeof existing.entitlementVersion !== 'number') existing.entitlementVersion = 1;
      existing.lastLoginAt = now;
      existing.updatedAt = now;
      profile = existing;
    } else {
      isNewUser = true;
      // Every new photographer automatically starts on Free (3 active galleries, no card required).
      // Bootstrapped super_admin preserves early_access so legacy seeded galleries remain active.
      const defaultPlan =
        resolvedRole === 'super_admin'
          ? this.getPlanById(EARLY_ACCESS_PLAN_ID)
          : this.getPlanById(FREE_PLAN_ID);
      profile = {
        uid: claims.uid,
        fullName: cleanOverride || claims.fullName || normalized.split('@')[0] || 'Creator',
        email: claims.email,
        normalizedEmail: normalized,
        role: resolvedRole,
        status: 'active',
        emailVerified: Boolean(claims.emailVerified),
        createdAt: now,
        updatedAt: now,
        lastLoginAt: now,
        planId: defaultPlan.id,
        subscriptionStatus: 'active',
        billingInterval: 'none',
        subscriptionStartDate: now,
        subscriptionEndDate: null,
        entitlementVersion: defaultPlan.entitlementVersion || 1,
      };
      this.state.users.unshift(profile);
    }

    // Idempotent migration: when the bootstrapped Super Admin signs in, claim any legacy unowned
    // galleries, Paper Dreams Cebu workspace settings, and legacy Drive authorizations under their UID
    if (profile.role === 'super_admin') {
      this.claimLegacySuperAdminResources(profile.uid);
    }

    // Ensure every user has their own isolated workspace settings
    if (!this.state.workspaceSettingsByUser[profile.uid]) {
      this.state.workspaceSettingsByUser[profile.uid] = makeDefaultUserWorkspaceSettings(
        profile,
        this.state.platformSettings,
      );
    }

    this.persistState();
    return { ok: true, profile: { ...profile }, isNewUser };
  }

  private claimLegacySuperAdminResources(superAdminUid: string) {
    let migrated = false;
    for (const g of this.state.galleries) {
      if (!g.ownerId || g.ownerId === LEGACY_SUPER_ADMIN_OWNER_ID) {
        g.ownerId = superAdminUid;
        migrated = true;
      }
    }
    for (const auth of this.state.driveAuthorizations) {
      if (!auth.ownerId || auth.ownerId === LEGACY_SUPER_ADMIN_OWNER_ID) {
        auth.ownerId = superAdminUid;
        migrated = true;
      }
    }
    if (
      this.state.workspaceSettingsByUser[LEGACY_SUPER_ADMIN_OWNER_ID] &&
      !this.state.workspaceSettingsByUser[superAdminUid]
    ) {
      this.state.workspaceSettingsByUser[superAdminUid] = structuredClone(
        this.state.workspaceSettingsByUser[LEGACY_SUPER_ADMIN_OWNER_ID],
      );
      delete this.state.workspaceSettingsByUser[LEGACY_SUPER_ADMIN_OWNER_ID];
      migrated = true;
    }
    if (migrated) {
      this.persistState();
    }
  }

  updateUserFullName(uid: string, fullName: string): UserProfile | null {
    const user = this.getUserByUid(uid);
    if (!user) return null;
    const cleaned = fullName.trim().slice(0, 120);
    if (!cleaned) return null;
    user.fullName = cleaned;
    user.updatedAt = new Date().toISOString();
    this.persistState();
    return { ...user };
  }

  // ---------------------------------------------------------------------------
  // Per-User Isolated Workspace Settings & Scoped Bootstrap
  // ---------------------------------------------------------------------------

  getWorkspaceSettings(uid: string): AppSettings {
    const existing = this.state.workspaceSettingsByUser[uid];
    if (existing) {
      return {
        ...existing,
        publicBaseUrl: sanitizeStoredPublicBaseUrl(
          existing.publicBaseUrl,
          sanitizeStoredPublicBaseUrl(
            this.state.platformSettings.publicBaseUrl,
            DEFAULT_PUBLIC_GALLERY_BASE_URL,
          ),
        ),
        maxZipFiles: this.state.platformSettings.maxZipFiles,
        maxZipMb: this.state.platformSettings.maxZipMb,
      };
    }
    const user = this.getUserByUid(uid);
    const created = makeDefaultUserWorkspaceSettings(
      user || { fullName: 'Photography Studio', email: '' },
      this.state.platformSettings,
    );
    this.state.workspaceSettingsByUser[uid] = created;
    return { ...created };
  }

  updateWorkspaceSettings(
    uid: string,
    patch: Partial<AppSettings>,
    nowIso: string = new Date().toISOString(),
  ): AppSettings {
    const current = this.getWorkspaceSettings(uid);
    const sanitized: Partial<AppSettings> = {};
    if (typeof patch.businessName === 'string') sanitized.businessName = patch.businessName.trim().slice(0, 120);
    if (typeof patch.logoText === 'string') sanitized.logoText = patch.logoText.trim().slice(0, 80);
    if (typeof patch.logoUrl === 'string') sanitized.logoUrl = patch.logoUrl.trim().slice(0, 400);
    if (typeof patch.contactEmail === 'string') sanitized.contactEmail = patch.contactEmail.trim().slice(0, 160);
    if (typeof patch.websiteUrl === 'string') sanitized.websiteUrl = patch.websiteUrl.trim().slice(0, 300);
    if (typeof patch.facebookUrl === 'string') sanitized.facebookUrl = patch.facebookUrl.trim().slice(0, 300);
    if (typeof patch.messengerUrl === 'string') sanitized.messengerUrl = patch.messengerUrl.trim().slice(0, 300);
    if (typeof patch.footerMessage === 'string') sanitized.footerMessage = patch.footerMessage.trim().slice(0, 200);
    if (typeof patch.defaultExpirationDays === 'number' && Number.isFinite(patch.defaultExpirationDays)) {
      sanitized.defaultExpirationDays = Math.max(7, Math.min(3650, Math.round(patch.defaultExpirationDays)));
    }
    if (typeof patch.defaultAllowIndividualDownload === 'boolean') {
      sanitized.defaultAllowIndividualDownload = patch.defaultAllowIndividualDownload;
    }
    if (typeof patch.defaultAllowBulkDownload === 'boolean') {
      sanitized.defaultAllowBulkDownload = patch.defaultAllowBulkDownload;
    }
    if (
      patch.defaultAccessMode === '' ||
      patch.defaultAccessMode === 'unlisted' ||
      patch.defaultAccessMode === 'password' ||
      patch.defaultAccessMode === 'private'
    ) {
      sanitized.defaultAccessMode = patch.defaultAccessMode;
    }
    if (typeof patch.defaultAutoSync === 'boolean') {
      sanitized.defaultAutoSync = patch.defaultAutoSync;
    }
    if (patch.defaultTheme === 'light' || patch.defaultTheme === 'dark') {
      sanitized.defaultTheme = patch.defaultTheme;
    }
    if (typeof patch.defaultBackgroundColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(patch.defaultBackgroundColor)) {
      sanitized.defaultBackgroundColor = patch.defaultBackgroundColor;
    }
    if (typeof patch.defaultAccentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(patch.defaultAccentColor)) {
      sanitized.defaultAccentColor = patch.defaultAccentColor;
    }
    if (patch.defaultHeadingFont === 'Cormorant Garamond' || patch.defaultHeadingFont === 'Manrope') {
      sanitized.defaultHeadingFont = patch.defaultHeadingFont;
    }
    if (patch.defaultBodyFont === 'Manrope' || patch.defaultBodyFont === 'Cormorant Garamond') {
      sanitized.defaultBodyFont = patch.defaultBodyFont;
    }
    if (typeof patch.hidePlatformAttribution === 'boolean') {
      const user = this.getUserByUid(uid);
      const canRemove = user
        ? this.getUserPlanAndEntitlements(user, nowIso).entitlements.removePlatformAttribution
        : false;
      sanitized.hidePlatformAttribution = canRemove ? patch.hidePlatformAttribution : false;
    }
    if (typeof patch.publicBaseUrl === 'string') {
      const normalized = normalizePublicBaseUrl(patch.publicBaseUrl);
      sanitized.publicBaseUrl =
        !normalized || isLegacyPublicGalleryHost(normalized) ? '' : normalized;
    }

    // Reject raw base64/data: URLs on legacy logoUrl field too
    if (typeof sanitized.logoUrl === 'string' && /^(data:|javascript:|vbscript:|blob:)/i.test(sanitized.logoUrl)) {
      sanitized.logoUrl = '';
    }

    if (patch.brandKit && typeof patch.brandKit === 'object') {
      const normalizedKit = normalizeAccountBrandKit(patch.brandKit, {
        ...current,
        ...sanitized,
      });
      // Enforce strict owner isolation on any referenced /api/brand-assets/:id
      if (normalizedKit.lightLogo?.assetId && !this.isBrandAssetOwnedByUser(uid, normalizedKit.lightLogo.assetId)) {
        normalizedKit.lightLogo = null;
      }
      if (normalizedKit.darkLogo?.assetId && !this.isBrandAssetOwnedByUser(uid, normalizedKit.darkLogo.assetId)) {
        normalizedKit.darkLogo = null;
      }
      normalizedKit.updatedAt = nowIso;
      sanitized.brandKit = normalizedKit;
      // Keep top-level workspace studio profile fields cleanly in sync when Brand Kit provides them
      if (normalizedKit.businessName && !sanitized.businessName) {
        sanitized.businessName = normalizedKit.businessName;
      }
      if (normalizedKit.websiteUrl && sanitized.websiteUrl === undefined) {
        sanitized.websiteUrl = normalizedKit.websiteUrl;
      }
      if (normalizedKit.lightLogo?.url) {
        sanitized.logoUrl = normalizedKit.lightLogo.url;
      } else if (normalizedKit.darkLogo?.url) {
        sanitized.logoUrl = normalizedKit.darkLogo.url;
      } else if (patch.brandKit.lightLogo === null && patch.brandKit.darkLogo === null) {
        sanitized.logoUrl = '';
      }
    }

    const updated: AppSettings = {
      ...current,
      ...sanitized,
      maxZipFiles: this.state.platformSettings.maxZipFiles,
      maxZipMb: this.state.platformSettings.maxZipMb,
    };
    this.state.workspaceSettingsByUser[uid] = updated;
    this.persistState();
    return { ...updated };
  }

  // ---------------------------------------------------------------------------
  // Authorized Brand Logo Asset Storage (Owner-Isolated, Reference-Safe)
  // ---------------------------------------------------------------------------

  private getBrandAssetsRootDir(): string {
    return path.resolve(path.dirname(this.dataFilePath), 'brand-assets');
  }

  private getOwnerBrandAssetDirSegment(ownerId: string): string {
    return crypto.createHash('sha256').update(ownerId).digest('hex').slice(0, 24);
  }

  resolveBrandAssetFilePath(asset: BrandAssetRecord): string | null {
    const rootDir = this.getBrandAssetsRootDir();
    const ownerDir = this.getOwnerBrandAssetDirSegment(asset.ownerId);
    const safeFilename = path.basename(asset.storageFilename);
    if (!/^[a-zA-Z0-9_-]+\.(png|webp|jpg)$/.test(safeFilename)) return null;
    const resolved = path.resolve(rootDir, ownerDir, safeFilename);
    if (!resolved.startsWith(rootDir + path.sep)) return null;
    return resolved;
  }

  validateLogoImageBuffer(
    buffer: Buffer,
    mimeType: string,
  ): { ok: true; mimeType: 'image/png' | 'image/webp' | 'image/jpeg'; ext: 'png' | 'webp' | 'jpg'; width?: number; height?: number } | { ok: false; status: number; error: string } {
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
      return { ok: false, status: 400, error: 'Logo file is empty.' };
    }
    if (buffer.length > MAX_BRAND_LOGO_BYTES) {
      return { ok: false, status: 413, error: 'Logo file exceeds the 2 MB maximum size.' };
    }

    const normalizedMime = mimeType.toLowerCase().split(';')[0].trim();
    if (!ALLOWED_BRAND_LOGO_MIME_TYPES.includes(normalizedMime as 'image/png' | 'image/webp' | 'image/jpeg')) {
      return { ok: false, status: 400, error: 'Unsupported logo format. Please upload PNG, WebP, or JPEG.' };
    }

    // Verify true binary magic bytes (reject spoofed SVG/HTML/script files)
    if (normalizedMime === 'image/png') {
      const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      if (buffer.length < 24 || !buffer.subarray(0, 8).equals(pngSig)) {
        return { ok: false, status: 400, error: 'Invalid PNG logo file.' };
      }
      const width = buffer.readUInt32BE(16);
      const height = buffer.readUInt32BE(20);
      return {
        ok: true,
        mimeType: 'image/png',
        ext: 'png',
        width: width > 0 && width <= 12000 ? width : undefined,
        height: height > 0 && height <= 12000 ? height : undefined,
      };
    }

    if (normalizedMime === 'image/webp') {
      if (
        buffer.length < 16 ||
        buffer.subarray(0, 4).toString('ascii') !== 'RIFF' ||
        buffer.subarray(8, 12).toString('ascii') !== 'WEBP'
      ) {
        return { ok: false, status: 400, error: 'Invalid WebP logo file.' };
      }
      return { ok: true, mimeType: 'image/webp', ext: 'webp' };
    }

    // image/jpeg
    if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
      return { ok: false, status: 400, error: 'Invalid JPEG logo file.' };
    }
    return { ok: true, mimeType: 'image/jpeg', ext: 'jpg' };
  }

  createBrandAsset(
    ownerId: string,
    input: {
      buffer: Buffer;
      mimeType: string;
      filename?: string;
      variantHint?: 'light' | 'dark';
    },
    nowIso: string = new Date().toISOString(),
  ): { ok: true; asset: BrandAssetRecord & { url: string } } | { ok: false; status: number; error: string } {
    const check = this.validateLogoImageBuffer(input.buffer, input.mimeType);
    if (!check.ok) return check;

    const id = `ba_${crypto.randomBytes(10).toString('hex')}`;
    const storageFilename = `${id}.${check.ext}`;
    const rawName = (input.filename || `logo.${check.ext}`).replace(/[\r\n\\/:*?"<>|]+/g, '_').trim();
    const safeDisplayName = rawName.slice(0, 120) || `logo.${check.ext}`;

    const record: BrandAssetRecord = {
      id,
      ownerId,
      filename: safeDisplayName,
      mimeType: check.mimeType,
      sizeBytes: input.buffer.length,
      width: check.width,
      height: check.height,
      variantHint: input.variantHint === 'dark' ? 'dark' : input.variantHint === 'light' ? 'light' : undefined,
      storageFilename,
      createdAt: nowIso,
    };

    const filePath = this.resolveBrandAssetFilePath(record);
    if (!filePath) {
      return { ok: false, status: 500, error: 'Unable to store brand logo safely.' };
    }

    try {
      if (this.studio) this.studio.saveLogo(record.id, input.buffer);
      else {
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, input.buffer);
      }
    } catch {
      return { ok: false, status: 500, error: 'Failed to persist brand logo to storage.' };
    }

    this.state.brandAssets.unshift(record);
    this.queueRemoteOperation((kv) => this.writeRemoteBrandAsset(kv, record.id, input.buffer));
    this.persistState();

    return {
      ok: true,
      asset: {
        ...record,
        url: `/api/brand-assets/${record.id}`,
      },
    };
  }

  listBrandAssetsForUser(ownerId: string): Array<BrandAssetRecord & { url: string }> {
    return this.state.brandAssets
      .filter((a) => a.ownerId === ownerId)
      .map((a) => ({ ...a, url: `/api/brand-assets/${a.id}` }));
  }

  getBrandAssetById(assetId: string): BrandAssetRecord | undefined {
    if (!/^[a-zA-Z0-9_-]{6,120}$/.test(assetId)) return undefined;
    return this.state.brandAssets.find((a) => a.id === assetId);
  }

  isBrandAssetOwnedByUser(ownerId: string, assetId: string): boolean {
    const asset = this.getBrandAssetById(assetId);
    return Boolean(asset && asset.ownerId === ownerId);
  }

  countBrandAssetReferences(ownerId: string, assetId: string): number {
    let count = 0;
    const settings = this.state.workspaceSettingsByUser[ownerId];
    if (settings?.brandKit) {
      const kitIds = extractBrandAssetIdsFromBranding(settings.brandKit);
      if (kitIds.includes(assetId)) count += 1;
    }
    if (settings?.logoUrl && settings.logoUrl.endsWith(`/api/brand-assets/${assetId}`)) {
      count += 1;
    }
    for (const gal of this.state.galleries) {
      if (gal.ownerId !== ownerId) continue;
      const draftIds = extractBrandAssetIdsFromBranding(gal.draftConfig?.branding);
      if (draftIds.includes(assetId) || gal.draftConfig?.logoUrl?.endsWith(`/api/brand-assets/${assetId}`)) {
        count += 1;
      }
      const pubIds = extractBrandAssetIdsFromBranding(gal.publishedConfig?.branding);
      if (pubIds.includes(assetId) || gal.publishedConfig?.logoUrl?.endsWith(`/api/brand-assets/${assetId}`)) {
        count += 1;
      }
    }
    return count;
  }

  deleteBrandAssetIfUnused(
    ownerId: string,
    assetId: string,
  ): { ok: true; deletedFile: boolean; inUseCount: number } | { ok: false; status: number; error: string } {
    const asset = this.getBrandAssetById(assetId);
    if (!asset) {
      return { ok: false, status: 404, error: 'Brand logo asset not found.' };
    }
    if (asset.ownerId !== ownerId) {
      return { ok: false, status: 403, error: 'You do not have permission to delete this brand logo.' };
    }

    const inUseCount = this.countBrandAssetReferences(ownerId, assetId);
    if (inUseCount > 0) {
      // Preserve shared logo file while still referenced by another gallery or Account Brand Kit
      return { ok: true, deletedFile: false, inUseCount };
    }

    const filePath = this.resolveBrandAssetFilePath(asset);
    if (filePath && fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch {
        // Ignore filesystem unlink errors if already gone
      }
    }
    this.state.brandAssets = this.state.brandAssets.filter((a) => a.id !== assetId);
    this.queueRemoteOperation((kv) => this.deleteRemoteBrandAsset(kv, assetId));
    this.persistState();
    this.studio?.removeLogo(assetId);
    return { ok: true, deletedFile: true, inUseCount: 0 };
  }

  private sanitizeDesignConfigForOwner(
    ownerId: string,
    config: GalleryDesignConfig,
  ): { ok: true; config: GalleryDesignConfig } | { ok: false; status: number; error: string } {
    const next: GalleryDesignConfig = { ...config };

    // Reject raw base64/data: URLs in legacy logoUrl field
    if (typeof next.logoUrl === 'string' && /^(data:|javascript:|vbscript:|blob:)/i.test(next.logoUrl.trim())) {
      next.logoUrl = '';
    }
    if (typeof next.websiteUrl === 'string' && next.websiteUrl.trim()) {
      const urlCheck = validateSafeBrandWebsiteUrl(next.websiteUrl);
      next.websiteUrl = urlCheck.valid ? urlCheck.normalized : '';
    }

    if (next.branding !== undefined) {
      // Check raw asset ownership before normalization so cross-tenant attachment fails explicitly with 403
      const rawIds = extractBrandAssetIdsFromBranding(next.branding);
      for (const assetId of rawIds) {
        const asset = this.getBrandAssetById(assetId);
        if (asset && asset.ownerId !== ownerId) {
          return {
            ok: false,
            status: 403,
            error: 'You cannot attach a brand logo owned by another account.',
          };
        }
      }
      const normalizedBranding = normalizeBrandingConfig(next);
      // Drop any unknown/foreign assetId references safely
      if (normalizedBranding.lightLogo?.assetId && !this.isBrandAssetOwnedByUser(ownerId, normalizedBranding.lightLogo.assetId)) {
        normalizedBranding.lightLogo = null;
      }
      if (normalizedBranding.darkLogo?.assetId && !this.isBrandAssetOwnedByUser(ownerId, normalizedBranding.darkLogo.assetId)) {
        normalizedBranding.darkLogo = null;
      }
      next.branding = normalizedBranding;
    }

    if (next.footer !== undefined) {
      next.footer = sanitizeFooterConfigForPersistence(next);
    }

    return { ok: true, config: next };
  }

  private appendOwnerMediaToken(url: string, ownerMediaToken?: string): string {
    if (!ownerMediaToken) return url;
    if (!url.startsWith('/api/workspace/drive-media/') && !url.startsWith('/api/admin/drive-media/')) {
      return url;
    }
    const normalizedPath = url.replace('/api/admin/drive-media/', '/api/workspace/drive-media/');
    const sep = normalizedPath.includes('?') ? '&' : '?';
    return `${normalizedPath}${sep}at=${encodeURIComponent(ownerMediaToken)}`;
  }

  private aggregateAnalyticsForGalleryIds(galleryIds: Set<string>): DailyAnalyticsPoint[] {
    const byDate = new Map<string, DailyAnalyticsPoint>();
    for (const galId of galleryIds) {
      const points = this.state.analyticsByGallery[galId] || [];
      for (const p of points) {
        const existing = byDate.get(p.dateKey);
        if (existing) {
          existing.visits += p.visits;
          existing.uniqueSessions += p.uniqueSessions;
          existing.photoDownloads += p.photoDownloads;
          existing.bulkDownloads += p.bulkDownloads;
          existing.favoritesCount += p.favoritesCount;
        } else {
          byDate.set(p.dateKey, {
            dateKey: p.dateKey,
            visits: p.visits,
            uniqueSessions: p.uniqueSessions,
            photoDownloads: p.photoDownloads,
            bulkDownloads: p.bulkDownloads,
            favoritesCount: p.favoritesCount,
          });
        }
      }
    }
    return Array.from(byDate.values()).sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  }

  getWorkspaceBootstrapForUser(
    user: UserProfile,
    ownerMediaToken?: string,
    paymongoMeta: { mode: PayMongoMode; configured: boolean; paymentMethods: string[] } = {
      mode: 'test',
      configured: false,
      paymentMethods: ['gcash', 'paymaya', 'card', 'qrph', 'grab_pay'],
    },
    nowIso: string = new Date().toISOString(),
  ) {
    this.reconcileWorkspaceExpirations(user.uid, nowIso);
    const freshUser = this.getUserByUid(user.uid) || user;
    const ownedGalleries = this.state.galleries.filter((g) => g.ownerId === freshUser.uid);
    const ownedGalleryIds = new Set(ownedGalleries.map((g) => g.id));
    const { plan, entitlements } = this.getUserPlanAndEntitlements(freshUser, nowIso);
    const billing = this.getWorkspaceBillingSummary(freshUser.uid, paymongoMeta, nowIso);

    return {
      userProfile: { ...freshUser },
      plan,
      entitlements,
      billing,
      platformSettings: this.getPlatformSettings(),
      settings: this.getWorkspaceSettings(freshUser.uid),
      galleries: ownedGalleries.map((g) => this.stripInternalGallery(g)),
      collections: this.state.collections.filter((c) => ownedGalleryIds.has(c.galleryId)),
      media: this.state.media
        .filter((m) => ownedGalleryIds.has(m.galleryId))
        .map((raw) => {
          const hydrated = hydrateMediaUrls(raw);
          if (!ownerMediaToken || !hydrated.driveFileId) return hydrated;
          return {
            ...hydrated,
            thumbUrl: this.appendOwnerMediaToken(hydrated.thumbUrl, ownerMediaToken),
            previewUrl: this.appendOwnerMediaToken(hydrated.previewUrl, ownerMediaToken),
          };
        }),
      favorites: this.state.favorites.filter((f) => ownedGalleryIds.has(f.galleryId)),
      analytics: this.aggregateAnalyticsForGalleryIds(ownedGalleryIds),
      analyticsByGallery: Object.fromEntries(
        ownedGalleries.map((g) => [
          g.id,
          (this.state.analyticsByGallery[g.id] || []).map((p) => ({ ...p })),
        ]),
      ),
      driveAuthorizations: this.state.driveAuthorizations
        .filter((a) => a.ownerId === freshUser.uid)
        .map((a) => ({ ...a })),
      brandAssets: this.listBrandAssetsForUser(freshUser.uid),
      persistence: this.getPersistenceStatus(),
    };
  }

  // ---------------------------------------------------------------------------
  // Google Drive Folder Authorization (Tenant Isolation for Shared Service Account)
  // ---------------------------------------------------------------------------

  getDriveAuthorization(folderId: string): DriveFolderAuthorization | undefined {
    return this.state.driveAuthorizations.find((a) => a.folderId === folderId && a.status === 'verified');
  }

  getDriveAuthorizationForUser(uid: string, folderId: string): DriveFolderAuthorization | undefined {
    return this.state.driveAuthorizations.find((a) => a.folderId === folderId && a.ownerId === uid);
  }

  requestDriveFolderVerification(
    uid: string,
    folderId: string,
    folderName: string = 'Google Drive Folder',
  ):
    | { ok: true; authorization: DriveFolderAuthorization }
    | { ok: false; status: number; error: string } {
    const verifiedByOther = this.state.driveAuthorizations.find(
      (a) => a.folderId === folderId && a.status === 'verified' && a.ownerId !== uid,
    );
    if (verifiedByOther) {
      return {
        ok: false,
        status: 403,
        error:
          'This Google Drive folder is already authorized to another Piclaya account and cannot be imported into your workspace.',
      };
    }

    const existing = this.getDriveAuthorizationForUser(uid, folderId);
    if (existing) {
      return { ok: true, authorization: { ...existing } };
    }

    const created: DriveFolderAuthorization = {
      folderId,
      ownerId: uid,
      folderName,
      status: 'pending',
      verificationToken: `PG-VERIFY-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
      createdAt: new Date().toISOString(),
      verifiedAt: null,
    };
    this.state.driveAuthorizations.unshift(created);
    this.persistState();
    return { ok: true, authorization: { ...created } };
  }

  verifyDriveFolderOwnership(
    user: UserProfile,
    folderInfo: DriveFolderOwnershipInfo,
  ):
    | { ok: true; verified: true; authorization: DriveFolderAuthorization }
    | { ok: true; verified: false; authorization: DriveFolderAuthorization; reason: string }
    | { ok: false; status: number; error: string } {
    const verifiedByOther = this.state.driveAuthorizations.find(
      (a) => a.folderId === folderInfo.folderId && a.status === 'verified' && a.ownerId !== user.uid,
    );
    if (verifiedByOther) {
      return {
        ok: false,
        status: 403,
        error:
          'This Google Drive folder is already authorized to another Piclaya account and cannot be connected here.',
      };
    }

    const reqResult = this.requestDriveFolderVerification(user.uid, folderInfo.folderId, folderInfo.folderName);
    if (!reqResult.ok) return reqResult;

    const record = this.state.driveAuthorizations.find(
      (a) => a.folderId === folderInfo.folderId && a.ownerId === user.uid,
    )!;
    record.folderName = folderInfo.folderName || record.folderName;

    if (record.status === 'verified') {
      this.persistState();
      return { ok: true, verified: true, authorization: { ...record } };
    }

    const now = new Date().toISOString();

    // Authorization Path A: Verified Firebase email matches Google Drive folder owner email
    const normalizedUserEmail = normalizeEmail(user.email);
    if (
      user.emailVerified &&
      normalizedUserEmail &&
      folderInfo.ownerEmails.includes(normalizedUserEmail)
    ) {
      record.status = 'verified';
      record.verifiedVia = 'drive_owner_email';
      record.verifiedAt = now;
      this.persistState();
      return { ok: true, verified: true, authorization: { ...record } };
    }

    // Authorization Path B: Folder is readable via Google Drive Viewer sharing ("Anyone with the link -> Viewer"
    // or shared directly with the read-only connector). Bind to this user immediately so non-technical
    // photographers never have to edit Google Drive folder descriptions, while still preventing another
    // tenant from claiming an already-connected folder.
    record.status = 'verified';
    record.verifiedVia =
      folderInfo.description && folderInfo.description.includes(record.verificationToken)
        ? 'folder_token'
        : 'viewer_link';
    record.verifiedAt = now;
    this.persistState();
    return { ok: true, verified: true, authorization: { ...record } };
  }

  /**
   * Ensures a user can only read Drive proxy media belonging to their own galleries or verified Drive folders.
   */
  isDriveFileAuthorizedForUser(uid: string, driveFileId: string): boolean {
    if (!uid || !driveFileId) return false;
    const ownedGalleryIds = new Set(
      this.state.galleries.filter((g) => g.ownerId === uid).map((g) => g.id),
    );
    return this.state.media.some(
      (m) => m.driveFileId === driveFileId && ownedGalleryIds.has(m.galleryId),
    );
  }

  // ---------------------------------------------------------------------------
  // Gallery CRUD — Strictly Owner-Scoped
  // ---------------------------------------------------------------------------

  private stripInternalGallery(g: InternalGallery): GalleryRecord {
    const { passwordHash: _ignored, ...publicRecord } = g;
    return publicRecord;
  }

  findGalleryById(id: string): InternalGallery | undefined {
    return this.state.galleries.find((g) => g.id === id);
  }

  findGalleryBySlug(slug: string): InternalGallery | undefined {
    return this.state.galleries.find((g) => g.slug.toLowerCase() === slug.toLowerCase());
  }

  isGalleryOwner(gallery: InternalGallery, uid: string): boolean {
    return Boolean(uid && gallery.ownerId === uid);
  }

  createGallery(
    owner: UserProfile,
    input: {
      gallery: Omit<GalleryRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'visitsCount' | 'downloadsCount' | 'favoritesCount'>;
      password?: string;
      collections: GalleryCollection[];
      media: GalleryMediaItem[];
    },
    nowIso: string = new Date().toISOString(),
  ):
    | { ok: true; gallery: GalleryRecord; collections: GalleryCollection[]; media: GalleryMediaItem[] }
    | {
        ok: false;
        status: number;
        error: string;
        code?: 'ACTIVE_GALLERY_LIMIT_REACHED';
        activeCount?: number;
        limit?: number;
        planId?: string;
      } {
    const { entitlements } = this.getUserPlanAndEntitlements(owner, nowIso);

    // Drafts and archived galleries NEVER count against the active gallery limit.
    // Enforce the active gallery limit ONLY when creating a directly published gallery.
    if (input.gallery.status === 'published') {
      const limitCheck = this.checkCanPublishGallery(owner.uid, null, nowIso);
      if (!limitCheck.allowed) {
        return {
          ok: false,
          status: limitCheck.status,
          code: limitCheck.code,
          error: limitCheck.error,
          activeCount: limitCheck.activeCount,
          limit: limitCheck.limit,
          planId: limitCheck.planId,
        };
      }
    }

    if (
      entitlements.maxPhotosPerGallery !== null &&
      input.media.length > entitlements.maxPhotosPerGallery
    ) {
      return {
        ok: false,
        status: 403,
        error: `Your current plan allows up to ${entitlements.maxPhotosPerGallery} photos per gallery.`,
      };
    }

    // If attaching a live Google Drive folder, enforce verified ownership by this user
    if (input.gallery.driveFolderId && !input.gallery.isSampleDemo) {
      const auth = this.getDriveAuthorization(input.gallery.driveFolderId);
      if (!auth || auth.ownerId !== owner.uid) {
        return {
          ok: false,
          status: 403,
          error: 'This Google Drive folder is not verified for your account. Verify folder ownership first.',
        };
      }
    }

    const now = new Date().toISOString();
    const id = `gal-${crypto.randomBytes(6).toString('hex')}`;

    // Ensure slug uniqueness without mutating existing galleries
    let slug = input.gallery.slug.trim().toLowerCase();
    if (!slug) slug = `gallery-${crypto.randomBytes(4).toString('hex')}`;
    if (this.findGalleryBySlug(slug)) {
      slug = `${slug.slice(0, 62)}-${crypto.randomBytes(3).toString('hex')}`;
    }

    const accessMode = input.gallery.accessMode || 'unlisted';
    const trimmedPassword = typeof input.password === 'string' ? input.password.trim() : '';
    if (input.gallery.status === 'published' && accessMode === 'password' && trimmedPassword.length < 4) {
      return {
        ok: false,
        status: 400,
        error: 'A password of at least 4 characters is required to publish a password-protected gallery.',
      };
    }
    const hasPassword = accessMode === 'password' && Boolean(trimmedPassword);
    const passwordHash = hasPassword ? hashGalleryPassword(trimmedPassword) : undefined;

    const ownerSettings = this.getWorkspaceSettings(owner.uid);
    const defaultDesign = createDefaultDesignConfig(ownerSettings, input.media[0]?.id || '');
    let mergedDraftConfig: GalleryDesignConfig = {
      ...defaultDesign,
      ...(input.gallery.draftConfig || {}),
    };

    // Copy-on-create: if user enabled Account Brand Kit auto-apply for new galleries
    // and no explicit gallery branding was supplied, apply a copy of the Brand Kit.
    if (
      !input.gallery.draftConfig?.branding &&
      ownerSettings.brandKit?.applyToNewGalleries &&
      isAccountBrandKitConfigured(ownerSettings.brandKit)
    ) {
      mergedDraftConfig = {
        ...mergedDraftConfig,
        ...buildGalleryBrandingPatchFromBrandKit(ownerSettings.brandKit, mergedDraftConfig, nowIso),
      };
    }

    // Copy-on-create: if user configured reusable footer defaults in Brand Kit and enabled auto-apply
    if (
      !input.gallery.draftConfig?.footer &&
      ownerSettings.brandKit?.applyToNewGalleries &&
      isAccountFooterDefaultsConfigured(ownerSettings.brandKit.footerDefaults)
    ) {
      mergedDraftConfig = {
        ...mergedDraftConfig,
        ...buildGalleryFooterPatchFromBrandKit(ownerSettings.brandKit, mergedDraftConfig),
      };
    }

    const sanitizedDraft = this.sanitizeDesignConfigForOwner(owner.uid, mergedDraftConfig);
    if (!sanitizedDraft.ok) {
      return { ok: false, status: sanitizedDraft.status, error: sanitizedDraft.error };
    }
    const draftConfig = sanitizedDraft.config;

    const newGallery: InternalGallery = {
      ...input.gallery,
      clientName: typeof input.gallery.clientName === 'string' ? input.gallery.clientName.trim() : '',
      eventDate: typeof input.gallery.eventDate === 'string' ? input.gallery.eventDate.trim() : '',
      category: typeof input.gallery.category === 'string' ? input.gallery.category : '',
      description: typeof input.gallery.description === 'string' ? input.gallery.description.trim() : '',
      id,
      ownerId: owner.uid, // Always assigned server-side; browser cannot forge ownerId
      slug,
      accessMode,
      hasPassword,
      passwordHash,
      draftConfig,
      publishedConfig: input.gallery.status === 'published' ? structuredClone(draftConfig) : null,
      hasUnpublishedChanges: input.gallery.status !== 'published',
      autoSyncEnabled:
        typeof input.gallery.autoSyncEnabled === 'boolean'
          ? input.gallery.autoSyncEnabled
          : Boolean(input.gallery.driveFolderId && !input.gallery.isSampleDemo),
      photoCount: input.media.filter((m) => !m.hidden).length,
      visitsCount: 0,
      downloadsCount: 0,
      favoritesCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    const collectionIdMap = new Map<string, string>();
    const newCollections: GalleryCollection[] = input.collections.map((c, idx) => {
      const mappedId = `col-${crypto.randomBytes(5).toString('hex')}`;
      collectionIdMap.set(c.id, mappedId);
      return {
        id: mappedId,
        galleryId: id,
        name: c.name.trim() || 'Highlights',
        sortOrder: idx,
        createdAt: now,
      };
    });

    if (newCollections.length === 0) {
      const fallbackColId = `col-${crypto.randomBytes(5).toString('hex')}`;
      newCollections.push({
        id: fallbackColId,
        galleryId: id,
        name: 'Highlights',
        sortOrder: 0,
        createdAt: now,
      });
    }

    const defaultColId = newCollections[0].id;
    const mediaIdMap = new Map<string, string>();
    const newMedia: GalleryMediaItem[] = input.media.map((m, idx) => {
      const mappedMediaId = `m-${crypto.randomBytes(5).toString('hex')}`;
      mediaIdMap.set(m.id, mappedMediaId);
      const rawThumb = m.driveFileId
        ? `/api/workspace/drive-media/${encodeURIComponent(m.driveFileId)}/thumb`
        : m.thumbUrl;
      const rawPreview = m.driveFileId
        ? `/api/workspace/drive-media/${encodeURIComponent(m.driveFileId)}/preview`
        : m.previewUrl;
      return {
        ...m,
        id: mappedMediaId,
        galleryId: id,
        collectionId: collectionIdMap.get(m.collectionId) || defaultColId,
        sortOrder: idx,
        thumbUrl: rawThumb,
        previewUrl: rawPreview,
      };
    });

    if (draftConfig.coverMediaId && mediaIdMap.has(draftConfig.coverMediaId)) {
      const mappedCover = mediaIdMap.get(draftConfig.coverMediaId)!;
      newGallery.draftConfig.coverMediaId = mappedCover;
      if (newGallery.publishedConfig) {
        newGallery.publishedConfig.coverMediaId = mappedCover;
      }
    } else if (newMedia[0]) {
      newGallery.draftConfig.coverMediaId = newMedia[0].id;
      if (newGallery.publishedConfig) {
        newGallery.publishedConfig.coverMediaId = newMedia[0].id;
      }
    }

    this.state.galleries.unshift(newGallery);
    this.state.collections.push(...newCollections);
    this.state.media.push(...newMedia);
    this.persistState();

    return {
      ok: true,
      gallery: this.stripInternalGallery(newGallery),
      collections: newCollections,
      media: newMedia,
    };
  }

  updateGallery(
    id: string,
    ownerUid: string,
    patch: Partial<GalleryRecord> & {
      newPassword?: string;
      collections?: GalleryCollection[];
      media?: GalleryMediaItem[];
    },
    nowIso: string = new Date().toISOString(),
  ):
    | { ok: true; gallery: GalleryRecord }
    | {
        ok: false;
        status: number;
        error: string;
        code?: 'ACTIVE_GALLERY_LIMIT_REACHED';
        activeCount?: number;
        limit?: number;
        planId?: string;
        galleryId?: string;
      } {
    const gallery = this.findGalleryById(id);
    if (!gallery) return { ok: false, status: 404, error: 'Gallery not found.' };
    if (gallery.ownerId !== ownerUid) {
      return { ok: false, status: 403, error: 'You do not have permission to modify this gallery.' };
    }

    // Enforce active gallery limit whenever transitioning an inactive gallery to published
    if (patch.status === 'published' && gallery.status !== 'published') {
      const limitCheck = this.checkCanPublishGallery(ownerUid, gallery.id, nowIso);
      if (!limitCheck.allowed) {
        return {
          ok: false,
          status: limitCheck.status,
          code: limitCheck.code,
          error: limitCheck.error,
          activeCount: limitCheck.activeCount,
          limit: limitCheck.limit,
          planId: limitCheck.planId,
          galleryId: gallery.id,
        };
      }
    }

    const now = nowIso;

    if (typeof patch.eventName === 'string') gallery.eventName = patch.eventName.trim() || gallery.eventName;
    if (typeof patch.clientName === 'string') gallery.clientName = patch.clientName.trim() || gallery.clientName;
    if (typeof patch.eventDate === 'string') gallery.eventDate = patch.eventDate;
    if (patch.category) gallery.category = patch.category;
    if (typeof patch.description === 'string') gallery.description = patch.description;
    if (patch.status) {
      gallery.status = patch.status;
      if (patch.status === 'published' && !gallery.publishedConfig) {
        gallery.publishedConfig = structuredClone(gallery.draftConfig);
        gallery.hasUnpublishedChanges = false;
      }
    }
    if (typeof patch.allowIndividualDownload === 'boolean') {
      gallery.allowIndividualDownload = patch.allowIndividualDownload;
    }
    if (typeof patch.allowBulkDownload === 'boolean') {
      gallery.allowBulkDownload = patch.allowBulkDownload;
    }
    if (typeof patch.autoSyncEnabled === 'boolean') {
      gallery.autoSyncEnabled = patch.autoSyncEnabled;
    }
    if (typeof patch.expiresAt === 'string') gallery.expiresAt = patch.expiresAt;

    if (patch.accessMode) {
      gallery.accessMode = patch.accessMode;
      if (patch.accessMode !== 'password') {
        gallery.hasPassword = false;
        gallery.passwordHash = undefined;
      }
    }

    if (typeof patch.newPassword === 'string' && patch.newPassword.trim().length > 0) {
      gallery.accessMode = 'password';
      gallery.hasPassword = true;
      gallery.passwordHash = hashGalleryPassword(patch.newPassword.trim());
    }

    if (patch.draftConfig) {
      const mergedDraft: GalleryDesignConfig = { ...gallery.draftConfig, ...patch.draftConfig };
      const sanitizedDraft = this.sanitizeDesignConfigForOwner(ownerUid, mergedDraft);
      if (!sanitizedDraft.ok) {
        return { ok: false, status: sanitizedDraft.status, error: sanitizedDraft.error };
      }
      gallery.draftConfig = sanitizedDraft.config;
      if (gallery.status === 'published') {
        gallery.hasUnpublishedChanges = true;
      }
    }

    if (Array.isArray(patch.collections)) {
      this.state.collections = this.state.collections.filter((c) => c.galleryId !== id);
      this.state.collections.push(
        ...patch.collections.map((c, idx) => ({ ...c, galleryId: id, sortOrder: idx })),
      );
    }

    if (Array.isArray(patch.media)) {
      this.state.media = this.state.media.filter((m) => m.galleryId !== id);
      const normalizedMedia = patch.media.map((m, idx) => ({
        ...m,
        galleryId: id,
        sortOrder: idx,
        thumbUrl: m.driveFileId
          ? `/api/workspace/drive-media/${encodeURIComponent(m.driveFileId)}/thumb`
          : m.thumbUrl,
        previewUrl: m.driveFileId
          ? `/api/workspace/drive-media/${encodeURIComponent(m.driveFileId)}/preview`
          : m.previewUrl,
      }));
      this.state.media.push(...normalizedMedia);
      gallery.photoCount = normalizedMedia.filter((m) => !m.hidden).length;
    }

    gallery.updatedAt = now;
    this.persistState();
    return { ok: true, gallery: this.stripInternalGallery(gallery) };
  }

  publishGallery(
    id: string,
    ownerUid: string,
    nowIso: string = new Date().toISOString(),
  ):
    | { ok: true; gallery: GalleryRecord }
    | {
        ok: false;
        status: number;
        error: string;
        code?: 'ACTIVE_GALLERY_LIMIT_REACHED';
        activeCount?: number;
        limit?: number;
        planId?: string;
        galleryId?: string;
      } {
    const gallery = this.findGalleryById(id);
    if (!gallery) return { ok: false, status: 404, error: 'Gallery not found.' };
    if (gallery.ownerId !== ownerUid) {
      return { ok: false, status: 403, error: 'You do not have permission to publish this gallery.' };
    }

    const limitCheck = this.checkCanPublishGallery(ownerUid, gallery.id, nowIso);
    if (!limitCheck.allowed) {
      return {
        ok: false,
        status: limitCheck.status,
        code: limitCheck.code,
        error: limitCheck.error,
        activeCount: limitCheck.activeCount,
        limit: limitCheck.limit,
        planId: limitCheck.planId,
        galleryId: gallery.id,
      };
    }

    gallery.status = 'published';
    gallery.publishedConfig = structuredClone(gallery.draftConfig);
    gallery.hasUnpublishedChanges = false;
    gallery.updatedAt = nowIso;
    this.persistState();
    return { ok: true, gallery: this.stripInternalGallery(gallery) };
  }

  /**
   * Reconciles a gallery's media list against fresh Google Drive folder files while preserving
   * existing item IDs, cover selection, hidden flags, collections, and custom ordering.
   */
  syncGalleryMediaFromDrive(
    galleryId: string,
    remoteFiles: Array<{
      driveFileId: string;
      filename: string;
      mimeType: string;
      width: number;
      height: number;
      sizeBytes: number;
      takenAt: string;
    }>,
    folderName?: string,
  ):
    | {
        ok: true;
        addedCount: number;
        removedCount: number;
        totalVisible: number;
        changed: boolean;
        syncedAt: string;
      }
    | { ok: false; status: number; error: string } {
    const gallery = this.findGalleryById(galleryId);
    if (!gallery) return { ok: false, status: 404, error: 'Gallery not found.' };

    const owner = this.getUserByUid(gallery.ownerId);
    const maxPhotos = owner
      ? this.getUserPlanAndEntitlements(owner).entitlements.maxPhotosPerGallery
      : null;

    const existingGalleryMedia = this.state.media
      .filter((m) => m.galleryId === galleryId)
      .sort((a, b) => a.sortOrder - b.sortOrder);

    const existingCollections = this.state.collections
      .filter((c) => c.galleryId === galleryId)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const defaultColId = existingCollections[0]?.id || '';

    const remoteByDriveId = new Map(remoteFiles.map((f) => [f.driveFileId, f]));
    const keptItems: GalleryMediaItem[] = [];
    const seenDriveIds = new Set<string>();
    let removedCount = 0;
    let metadataChanged = false;

    for (const item of existingGalleryMedia) {
      if (!item.driveFileId) {
        keptItems.push(item);
        continue;
      }
      const remote = remoteByDriveId.get(item.driveFileId);
      if (!remote) {
        removedCount += 1;
        continue;
      }
      seenDriveIds.add(item.driveFileId);
      const updatedItem: GalleryMediaItem = {
        ...item,
        filename: remote.filename || item.filename,
        mimeType: remote.mimeType || item.mimeType,
        width: remote.width || item.width,
        height: remote.height || item.height,
        sizeBytes: remote.sizeBytes || item.sizeBytes,
        takenAt: remote.takenAt || item.takenAt,
      };
      if (
        updatedItem.filename !== item.filename ||
        updatedItem.sizeBytes !== item.sizeBytes ||
        updatedItem.width !== item.width ||
        updatedItem.height !== item.height
      ) {
        metadataChanged = true;
      }
      keptItems.push(updatedItem);
    }

    let nextSortOrder =
      keptItems.length > 0 ? Math.max(...keptItems.map((m) => m.sortOrder)) + 1 : 0;
    let addedCount = 0;

    for (const remote of remoteFiles) {
      if (seenDriveIds.has(remote.driveFileId)) continue;
      if (maxPhotos !== null && keptItems.length >= maxPhotos) break;

      const encodedId = encodeURIComponent(remote.driveFileId);
      keptItems.push({
        id: `m-${crypto.randomBytes(5).toString('hex')}`,
        galleryId,
        driveFileId: remote.driveFileId,
        filename: remote.filename,
        mimeType: remote.mimeType,
        width: remote.width,
        height: remote.height,
        sizeBytes: remote.sizeBytes,
        collectionId: defaultColId,
        sortOrder: nextSortOrder,
        hidden: false,
        isPhotostrip: remote.height > remote.width * 2.2,
        takenAt: remote.takenAt,
        thumbUrl: `/api/workspace/drive-media/${encodedId}/thumb`,
        previewUrl: `/api/workspace/drive-media/${encodedId}/preview`,
      });
      seenDriveIds.add(remote.driveFileId);
      nextSortOrder += 1;
      addedCount += 1;
    }

    const now = new Date().toISOString();
    const changed = addedCount > 0 || removedCount > 0 || metadataChanged;

    if (changed) {
      this.state.media = this.state.media.filter((m) => m.galleryId !== galleryId);
      this.state.media.push(...keptItems);

      const visibleAfter = keptItems.filter((m) => !m.hidden);
      gallery.photoCount = visibleAfter.length;

      // Ensure cover photo remains valid if old cover was deleted from Drive or gallery was initially empty
      const hasValidDraftCover = keptItems.some((m) => m.id === gallery.draftConfig.coverMediaId);
      if (!hasValidDraftCover && visibleAfter[0]) {
        gallery.draftConfig.coverMediaId = visibleAfter[0].id;
      }
      if (gallery.publishedConfig) {
        const hasValidPubCover = keptItems.some(
          (m) => m.id === gallery.publishedConfig?.coverMediaId,
        );
        if (!hasValidPubCover && visibleAfter[0]) {
          gallery.publishedConfig.coverMediaId = visibleAfter[0].id;
        }
      }
      gallery.updatedAt = now;
    }

    if (folderName && folderName.trim()) {
      gallery.driveFolderName = folderName.trim();
    }
    gallery.driveLastSyncedAt = now;
    this.persistState();

    return {
      ok: true,
      addedCount,
      removedCount,
      totalVisible: keptItems.filter((m) => !m.hidden).length,
      changed,
      syncedAt: now,
    };
  }

  duplicateGallery(
    id: string,
    owner: UserProfile,
  ): { ok: true; gallery: GalleryRecord } | { ok: false; status: number; error: string } {
    const original = this.findGalleryById(id);
    if (!original) return { ok: false, status: 404, error: 'Gallery not found.' };
    if (original.ownerId !== owner.uid) {
      return { ok: false, status: 403, error: 'You do not have permission to duplicate this gallery.' };
    }

    const originalCollections = this.state.collections.filter((c) => c.galleryId === id);
    const originalMedia = this.state.media.filter((m) => m.galleryId === id);

    const created = this.createGallery(owner, {
      gallery: {
        slug: `${original.slug.slice(0, 56)}-copy-${crypto.randomBytes(3).toString('hex')}`,
        eventName: `${original.eventName} (Copy)`,
        clientName: original.clientName,
        eventDate: original.eventDate,
        category: original.category,
        description: original.description,
        status: 'draft',
        accessMode: original.accessMode === 'password' ? 'unlisted' : original.accessMode,
        hasPassword: false,
        allowIndividualDownload: original.allowIndividualDownload,
        allowBulkDownload: original.allowBulkDownload,
        expiresAt: addDaysIso(this.getWorkspaceSettings(owner.uid).defaultExpirationDays || 90),
        photoCount: original.photoCount,
        driveFolderId: original.driveFolderId,
        driveFolderName: original.driveFolderName,
        driveLastSyncedAt: original.driveLastSyncedAt,
        isSampleDemo: original.isSampleDemo,
        draftConfig: structuredClone(original.draftConfig),
        publishedConfig: null,
        hasUnpublishedChanges: true,
      },
      collections: structuredClone(originalCollections),
      media: structuredClone(originalMedia),
    });

    if (!created.ok) return created;
    return { ok: true, gallery: created.gallery };
  }

  deleteGallery(
    id: string,
    ownerUid: string,
  ): { ok: true } | { ok: false; status: number; error: string } {
    const gallery = this.findGalleryById(id);
    if (!gallery) return { ok: false, status: 404, error: 'Gallery not found.' };
    if (gallery.ownerId !== ownerUid) {
      return { ok: false, status: 403, error: 'You do not have permission to delete this gallery.' };
    }

    this.state.galleries = this.state.galleries.filter((g) => g.id !== id);
    this.state.collections = this.state.collections.filter((c) => c.galleryId !== id);
    this.state.media = this.state.media.filter((m) => m.galleryId !== id);
    this.state.favorites = this.state.favorites.filter((f) => f.galleryId !== id);
    delete this.state.analyticsByGallery[id];
    this.persistState();
    return { ok: true };
  }

  // ---------------------------------------------------------------------------
  // Public Gallery Delivery (Visitors + Private Owner Enforcement)
  // ---------------------------------------------------------------------------

  verifyGalleryUnlock(slug: string, password: string): boolean {
    const gallery = this.findGalleryBySlug(slug);
    if (!gallery || gallery.accessMode !== 'password' || !gallery.passwordHash) {
      return false;
    }
    return verifyGalleryPassword(password, gallery.passwordHash);
  }

  getMediaItem(slug: string, mediaId: string): { gallery: InternalGallery; item: GalleryMediaItem } | null {
    const gallery = this.findGalleryBySlug(slug);
    if (!gallery) return null;
    const item = this.state.media.find((m) => m.galleryId === gallery.id && m.id === mediaId);
    if (!item || item.hidden) return null;
    return { gallery, item };
  }

  buildPublicGalleryResponse(
    slug: string,
    options: {
      authenticatedUser?: UserProfile | null;
      hasValidPasswordSession?: boolean;
      passwordSessionToken?: string | null;
      privateMediaToken?: string | null;
      resolveDirectThumbUrl?: (driveFileId: string) => string | null;
      resolveDirectPreviewUrl?: (driveFileId: string) => string | null;
      nowIso?: string;
    } = {},
  ): PublicGalleryResponse {
    const gallery = this.findGalleryBySlug(slug);
    if (gallery) {
      this.reconcileWorkspaceExpirations(gallery.ownerId, options.nowIso);
    }
    if (!gallery || gallery.status === 'draft' || gallery.status === 'archived' || !gallery.publishedConfig) {
      return {
        status: 'unavailable',
        message: 'This gallery is not published or is no longer available.',
      };
    }

    const expired = gallery.status === 'expired' || isGalleryExpired(gallery.expiresAt);
    if (expired) {
      return {
        status: 'expired',
        message: `This gallery expired on ${gallery.expiresAt.slice(0, 10)}. Please contact the photographer if you need the archive reopened.`,
      };
    }

    const config = gallery.publishedConfig;

    // PRIVATE mode: strictly requires authenticated gallery owner or active super_admin
    if (gallery.accessMode === 'private') {
      const user = options.authenticatedUser;
      if (!user) {
        return {
          status: 'auth_required',
          message: 'This gallery is private. Sign in with the owner account to view it.',
        };
      }
      if (user.status !== 'active' || (user.uid !== gallery.ownerId && user.role !== 'super_admin')) {
        return {
          status: 'forbidden',
          message: 'This gallery is private and can only be viewed by its owner.',
        };
      }
    }

    // PASSWORD mode: open to anonymous public visitors after unlocking with gallery password
    if (gallery.accessMode === 'password' && !options.hasValidPasswordSession) {
      return {
        status: 'locked',
        message: 'This gallery is password-protected.',
        lockedPreview: {
          eventName: gallery.eventName,
          eventDate: gallery.eventDate,
          businessName: config.businessName || 'Piclaya',
          coverPreviewUrl: '',
          theme: config.theme,
          accentColor: config.accentColor,
        },
      };
    }

    const galleryCollections = this.state.collections
      .filter((c) => c.galleryId === gallery.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((c) => ({ id: c.id, name: c.name, sortOrder: c.sortOrder }));

    const authSuffixParts: string[] = [];
    if (gallery.accessMode === 'private' && options.privateMediaToken) {
      authSuffixParts.push(`mt=${encodeURIComponent(options.privateMediaToken)}`);
    }
    if (gallery.accessMode === 'password' && options.passwordSessionToken) {
      authSuffixParts.push(`st=${encodeURIComponent(options.passwordSessionToken)}`);
    }
    const authSuffix = authSuffixParts.length > 0 ? `?${authSuffixParts.join('&')}` : '';

    // Allow fast direct Google CDN URLs ONLY for published unlisted galleries;
    // password-protected and private galleries always stream through server-verified proxy endpoints.
    const allowDirectCdn = gallery.accessMode === 'unlisted';

    const visibleMedia = this.state.media
      .filter((m) => m.galleryId === gallery.id && !m.hidden)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((m) => {
        const proxyThumb = `/api/media/${encodeURIComponent(gallery.slug)}/${encodeURIComponent(m.id)}/thumb${authSuffix}`;
        const proxyPreview = `/api/media/${encodeURIComponent(gallery.slug)}/${encodeURIComponent(m.id)}/preview${authSuffix}`;
        const directThumb =
          allowDirectCdn && m.driveFileId && options.resolveDirectThumbUrl
            ? options.resolveDirectThumbUrl(m.driveFileId)
            : null;
        const directPreview =
          allowDirectCdn && m.driveFileId && options.resolveDirectPreviewUrl
            ? options.resolveDirectPreviewUrl(m.driveFileId)
            : null;

        return {
          id: m.id,
          filename: m.filename,
          mimeType: m.mimeType,
          width: m.width,
          height: m.height,
          sizeBytes: m.sizeBytes,
          collectionId: m.collectionId,
          sortOrder: m.sortOrder,
          isPhotostrip: m.isPhotostrip,
          takenAt: m.takenAt,
          thumbUrl: directThumb || proxyThumb,
          previewUrl: directPreview || proxyPreview,
          fallbackThumbUrl: directThumb ? proxyThumb : undefined,
          fallbackPreviewUrl: directPreview ? proxyPreview : undefined,
          downloadUrl: `/api/media/${encodeURIComponent(gallery.slug)}/${encodeURIComponent(m.id)}/download${authSuffix}`,
          stripFrames: m.stripFrames,
          stripCaption: m.stripCaption,
        };
      });

    const coverItem = visibleMedia.find((m) => m.id === config.coverMediaId) || visibleMedia[0];

    // Check whether "Powered by PaperGallery" attribution should be shown
    // Allowed only if owner has Freelancer/Studio/Early Access OR an active Event Pass on THIS gallery
    const ownerProfile = this.getUserByUid(gallery.ownerId);
    const ownerSettings = this.getWorkspaceSettings(gallery.ownerId);
    const ownerHasFreelancerForGallery = ownerProfile
      ? this.hasFreelancerToolsForGallery(ownerProfile, gallery.id, options.nowIso)
      : false;
    const requestedHideAttribution = Boolean(
      ownerSettings.hidePlatformAttribution || config.hidePlatformAttribution,
    );
    const showPlatformAttribution = !(ownerHasFreelancerForGallery && requestedHideAttribution);

    return {
      status: 'ready',
      gallery: {
        id: gallery.id,
        slug: gallery.slug,
        eventName: gallery.eventName,
        eventDate: gallery.eventDate,
        category: gallery.category,
        description: gallery.description,
        accessMode: gallery.accessMode,
        allowIndividualDownload: gallery.allowIndividualDownload,
        allowBulkDownload: gallery.allowBulkDownload,
        expiresAt: gallery.expiresAt,
        photoCount: visibleMedia.length,
        config,
        collections: galleryCollections,
        coverPreviewUrl: coverItem?.previewUrl || '',
        maxZipFiles: this.state.platformSettings.maxZipFiles || 50,
        maxZipMb: this.state.platformSettings.maxZipMb || 250,
        showPlatformAttribution,
        isSampleDemo: Boolean(gallery.isSampleDemo),
        autoSyncEnabled:
          gallery.autoSyncEnabled !== false && Boolean(gallery.driveFolderId && !gallery.isSampleDemo),
        driveLastSyncedAt: gallery.driveLastSyncedAt,
      },
      media: visibleMedia,
    };
  }

  // ---------------------------------------------------------------------------
  // Scoped Analytics & Favorites Recording
  // ---------------------------------------------------------------------------

  private getOrCreateGalleryTodayPoint(galleryId: string): DailyAnalyticsPoint {
    const todayKey = new Date().toISOString().slice(0, 10);
    if (!this.state.analyticsByGallery[galleryId]) {
      this.state.analyticsByGallery[galleryId] = [];
    }
    const list = this.state.analyticsByGallery[galleryId];
    let point = list.find((d) => d.dateKey === todayKey);
    if (!point) {
      point = {
        dateKey: todayKey,
        galleryId,
        visits: 0,
        uniqueSessions: 0,
        photoDownloads: 0,
        bulkDownloads: 0,
        favoritesCount: 0,
      };
      list.push(point);
      if (list.length > 90) {
        list.splice(0, list.length - 90);
      }
    }
    return point;
  }

  recordGalleryVisit(slug: string, isNewSession: boolean) {
    const gallery = this.findGalleryBySlug(slug);
    if (!gallery) return;
    gallery.visitsCount += 1;
    const pt = this.getOrCreateGalleryTodayPoint(gallery.id);
    pt.visits += 1;
    if (isNewSession) pt.uniqueSessions += 1;
    this.persistState();
  }

  recordDownload(slug: string, kind: 'single' | 'bulk', count: number = 1) {
    const gallery = this.findGalleryBySlug(slug);
    if (!gallery) return;
    gallery.downloadsCount += Math.max(1, count);
    const pt = this.getOrCreateGalleryTodayPoint(gallery.id);
    if (kind === 'bulk') {
      pt.bulkDownloads += 1;
    } else {
      pt.photoDownloads += Math.max(1, count);
    }
    this.persistState();
  }

  submitFavorites(
    slug: string,
    payload: {
      sessionKey: string;
      guestName?: string;
      guestEmail?: string;
      note?: string;
      mediaIds: string[];
      isPrintInquiry: boolean;
    },
  ): FavoriteSubmission | null {
    const gallery = this.findGalleryBySlug(slug);
    if (!gallery) return null;

    const validItems = this.state.media.filter(
      (m) => m.galleryId === gallery.id && !m.hidden && payload.mediaIds.includes(m.id),
    );
    if (validItems.length === 0) return null;

    const submission: FavoriteSubmission = {
      id: `fav-${crypto.randomBytes(5).toString('hex')}`,
      galleryId: gallery.id,
      galleryName: gallery.eventName,
      sessionKey: (payload.sessionKey || 'guest').slice(0, 64),
      guestName: (payload.guestName || '').trim().slice(0, 120),
      guestEmail: (payload.guestEmail || '').trim().slice(0, 160),
      note: (payload.note || '').trim().slice(0, 600),
      mediaIds: validItems.map((i) => i.id),
      filenames: validItems.map((i) => i.filename),
      isPrintInquiry: Boolean(payload.isPrintInquiry),
      createdAt: new Date().toISOString(),
    };

    this.state.favorites.unshift(submission);
    gallery.favoritesCount += validItems.length;
    const pt = this.getOrCreateGalleryTodayPoint(gallery.id);
    pt.favoritesCount += validItems.length;
    this.persistState();
    return submission;
  }

  buildDemoSampleMedia(collectionId: string): GalleryMediaItem[] {
    const now = new Date().toISOString();
    const assets = [
      { file: 'Sample_001_GardenCeremony.jpg', url: DEMO_PHOTO_ASSETS.weddingHero, w: 1920, h: 1080, size: 3240000 },
      { file: 'Sample_002_FloralArch.jpg', url: DEMO_PHOTO_ASSETS.weddingFloral, w: 1200, h: 1600, size: 2810000 },
      { file: 'Sample_003_ReceptionTable.jpg', url: DEMO_PHOTO_ASSETS.debutTablescape, w: 1600, h: 1200, size: 2670000 },
      { file: 'Sample_004_EditorialPortrait.jpg', url: DEMO_PHOTO_ASSETS.studioCouple, w: 1200, h: 1600, size: 2590000 },
      { file: 'Sample_005_EveningToast.jpg', url: DEMO_PHOTO_ASSETS.photoboothToast, w: 1080, h: 1920, size: 2390000 },
      { file: 'Sample_006_GrandBallroom.jpg', url: DEMO_PHOTO_ASSETS.corporateGala, w: 1920, h: 1080, size: 3410000 },
    ];
    return assets.map((a, idx) => ({
      id: `demo-${crypto.randomBytes(4).toString('hex')}`,
      galleryId: 'pending',
      filename: a.file,
      mimeType: 'image/jpeg',
      width: a.w,
      height: a.h,
      sizeBytes: a.size,
      collectionId,
      sortOrder: idx,
      hidden: false,
      isPhotostrip: false,
      takenAt: now,
      thumbUrl: a.url,
      previewUrl: a.url,
    }));
  }

  // ---------------------------------------------------------------------------
  // Super Administrator Platform Management Methods
  // ---------------------------------------------------------------------------

  getSuperAdminOverview(): SuperAdminOverview {
    const totalUsers = this.state.users.length;
    const activeUsers = this.state.users.filter((u) => u.status === 'active').length;
    const suspendedUsers = this.state.users.filter((u) => u.status === 'suspended').length;
    const totalGalleries = this.state.galleries.length;
    const publishedGalleries = this.state.galleries.filter((g) => g.status === 'published').length;
    const draftGalleries = this.state.galleries.filter((g) => g.status === 'draft').length;
    const totalPhotos = this.state.galleries.reduce((sum, g) => sum + g.photoCount, 0);
    const totalVisits = this.state.galleries.reduce((sum, g) => sum + g.visitsCount, 0);
    const totalDownloads = this.state.galleries.reduce((sum, g) => sum + g.downloadsCount, 0);
    const totalFavorites = this.state.galleries.reduce((sum, g) => sum + g.favoritesCount, 0);
    const verifiedDriveFolders = this.state.driveAuthorizations.filter((a) => a.status === 'verified').length;

    const totalFeedbackCount = this.state.feedback.length;
    const openFeedbackCount = this.state.feedback.filter(
      (item) => item.status === 'new' || item.status === 'under_review' || item.status === 'in_progress',
    ).length;

    return {
      totalUsers,
      activeUsers,
      suspendedUsers,
      totalGalleries,
      publishedGalleries,
      draftGalleries,
      totalPhotos,
      totalVisits,
      totalDownloads,
      totalFavorites,
      verifiedDriveFolders,
      earlyAccessEnabled: this.state.platformSettings.earlyAccessEnabled,
      registrationOpen: this.state.platformSettings.registrationOpen,
      totalFeedbackCount,
      openFeedbackCount,
    };
  }

  listUsersForSuperAdmin(): SuperAdminUserSummary[] {
    return this.state.users.map((user) => {
      const userGalleries = this.state.galleries.filter((g) => g.ownerId === user.uid);
      return {
        profile: { ...user },
        galleryCount: userGalleries.length,
        publishedGalleryCount: userGalleries.filter((g) => g.status === 'published').length,
        photoCount: userGalleries.reduce((sum, g) => sum + g.photoCount, 0),
        totalVisits: userGalleries.reduce((sum, g) => sum + g.visitsCount, 0),
        totalDownloads: userGalleries.reduce((sum, g) => sum + g.downloadsCount, 0),
      };
    });
  }

  updateUserBySuperAdmin(
    actorUid: string,
    targetUid: string,
    patch: { status?: AccountStatus; planId?: string },
  ): { ok: true; user: UserProfile } | { ok: false; status: number; error: string } {
    const user = this.getUserByUid(targetUid);
    if (!user) return { ok: false, status: 404, error: 'User account not found.' };

    if (patch.status) {
      if (
        patch.status === 'suspended' &&
        (targetUid === actorUid || (user.role === 'super_admin' && isAdminEmail(user.email)))
      ) {
        return {
          ok: false,
          status: 400,
          error: 'The primary Super Administrator account cannot be suspended.',
        };
      }
      user.status = patch.status;
    }

    if (patch.planId) {
      const plan = this.state.plans.find((p) => p.id === patch.planId);
      if (!plan) {
        return { ok: false, status: 400, error: 'Selected plan definition does not exist.' };
      }
      user.planId = plan.id;
      user.entitlementVersion = plan.entitlementVersion;
    }

    user.updatedAt = new Date().toISOString();
    this.persistState();
    return { ok: true, user: { ...user } };
  }

  deleteUserBySuperAdmin(
    actorUid: string,
    targetUid: string,
  ):
    | {
        ok: true;
        deletedUser: { uid: string; email: string; fullName: string };
        deletedGalleryCount: number;
      }
    | { ok: false; status: number; error: string } {
    const cleanTargetUid = String(targetUid || '').trim();
    if (!cleanTargetUid) {
      return { ok: false, status: 400, error: 'Missing user account ID.' };
    }
    const user = this.getUserByUid(cleanTargetUid);
    if (!user) {
      return { ok: false, status: 404, error: 'User account not found.' };
    }

    if (cleanTargetUid === actorUid) {
      return {
        ok: false,
        status: 400,
        error: 'You cannot delete your own Super Administrator account.',
      };
    }

    if (user.role === 'super_admin' || isAdminEmail(user.email)) {
      return {
        ok: false,
        status: 400,
        error: 'Super Administrator accounts cannot be deleted from the console.',
      };
    }

    const normalizedUserEmail = normalizeEmail(user.email);
    const deletedGalleryIds = new Set(
      this.state.galleries
        .filter((g) => g.ownerId === cleanTargetUid)
        .map((g) => g.id),
    );

    this.state.users = this.state.users.filter((u) => u.uid !== cleanTargetUid);
    delete this.state.workspaceSettingsByUser[cleanTargetUid];
    this.state.driveAuthorizations = this.state.driveAuthorizations.filter(
      (a) => a.ownerId !== cleanTargetUid,
    );
    this.state.galleries = this.state.galleries.filter((g) => !deletedGalleryIds.has(g.id));
    this.state.collections = this.state.collections.filter(
      (c) => !deletedGalleryIds.has(c.galleryId),
    );
    this.state.media = this.state.media.filter((m) => !deletedGalleryIds.has(m.galleryId));
    this.state.favorites = this.state.favorites.filter(
      (f) => !deletedGalleryIds.has(f.galleryId),
    );
    for (const gid of deletedGalleryIds) {
      delete this.state.analyticsByGallery[gid];
    }
    this.state.billingOrders = this.state.billingOrders.filter(
      (o) => o.ownerId !== cleanTargetUid,
    );
    this.state.billingPayments = this.state.billingPayments.filter(
      (p) => p.ownerId !== cleanTargetUid,
    );
    this.state.eventPasses = this.state.eventPasses.filter(
      (ep) => ep.ownerId !== cleanTargetUid && !deletedGalleryIds.has(ep.galleryId),
    );
    this.state.feedback = this.state.feedback.filter((f) => f.userId !== cleanTargetUid);
    this.state.memberships = this.state.memberships.filter(
      (m) => m.userId !== cleanTargetUid && !deletedGalleryIds.has(m.galleryId),
    );
    this.state.invitations = this.state.invitations.filter(
      (inv) => !deletedGalleryIds.has(inv.galleryId),
    );
    this.state.pendingEmailAssignments = this.state.pendingEmailAssignments.filter(
      (a) =>
        !deletedGalleryIds.has(a.galleryId) &&
        a.claimedByUid !== cleanTargetUid &&
        (!normalizedUserEmail || a.normalizedEmail !== normalizedUserEmail),
    );

    // Scrub deleted galleries from homepage sample selections so links stay valid
    if (deletedGalleryIds.size > 0) {
      const currentSamples = Array.isArray(this.state.platformSettings.sampleGalleryIds)
        ? this.state.platformSettings.sampleGalleryIds
        : [];
      this.state.platformSettings.sampleGalleryIds = currentSamples.filter(
        (id) => !deletedGalleryIds.has(id),
      );
      if (
        this.state.platformSettings.featuredSampleGalleryId &&
        deletedGalleryIds.has(this.state.platformSettings.featuredSampleGalleryId)
      ) {
        this.state.platformSettings.featuredSampleGalleryId =
          this.state.platformSettings.sampleGalleryIds[0] || null;
      }
    }

    this.persistState();
    return {
      ok: true,
      deletedUser: {
        uid: user.uid,
        email: user.email,
        fullName: user.fullName,
      },
      deletedGalleryCount: deletedGalleryIds.size,
    };
  }

  listSampleGalleryCandidatesForSuperAdmin(): {
    candidates: SuperAdminSampleCandidate[];
    featuredSampleGalleryId: string | null;
    sampleGalleryIds: string[];
    resolvedFeaturedSlug: string;
  } {
    const p = this.state.platformSettings;
    const sampleSet = new Set(Array.isArray(p.sampleGalleryIds) ? p.sampleGalleryIds : []);
    const userByUid = new Map(this.state.users.map((u) => [u.uid, u]));

    const candidates: SuperAdminSampleCandidate[] = this.state.galleries
      .map((g) => {
        const owner = userByUid.get(g.ownerId);
        const expired = g.status === 'expired' || isGalleryExpired(g.expiresAt);
        const eligibleAsSample = this.isGalleryEligibleAsPublicSample(g);

        // Strictly never expose cover photos for private, password-protected, draft, archived, or expired galleries
        let coverUrl = '';
        if (eligibleAsSample) {
          const visibleMedia = this.state.media
            .filter((m) => m.galleryId === g.id && !m.hidden)
            .sort((a, b) => a.sortOrder - b.sortOrder);
          const coverId = g.publishedConfig?.coverMediaId || g.draftConfig.coverMediaId;
          const coverItem = visibleMedia.find((m) => m.id === coverId) || visibleMedia[0];
          if (coverItem) {
            coverUrl = coverItem.driveFileId
              ? `/api/media/${encodeURIComponent(g.slug)}/${encodeURIComponent(coverItem.id)}/preview`
              : coverItem.previewUrl || coverItem.thumbUrl || '';
          }
        }

        return {
          id: g.id,
          slug: g.slug,
          eventName: g.eventName,
          clientName: g.clientName,
          eventDate: g.eventDate,
          category: g.category,
          status: g.status,
          accessMode: g.accessMode,
          photoCount: g.photoCount,
          ownerEmail: owner?.email || '',
          ownerName: owner?.fullName || (g.isSampleDemo ? 'Built-in seed' : 'Workspace owner'),
          isExpired: expired,
          eligibleAsSample,
          isSample: sampleSet.has(g.id),
          isFeaturedSample: p.featuredSampleGalleryId === g.id,
          coverUrl,
        };
      })
      .sort((a, b) => {
        if (a.isFeaturedSample !== b.isFeaturedSample) return a.isFeaturedSample ? -1 : 1;
        if (a.isSample !== b.isSample) return a.isSample ? -1 : 1;
        if (a.eligibleAsSample !== b.eligibleAsSample) return a.eligibleAsSample ? -1 : 1;
        return a.eventName.localeCompare(b.eventName);
      });

    const { featuredSampleGallerySlug } = this.resolvePublicSampleGalleries();

    return {
      candidates,
      featuredSampleGalleryId: p.featuredSampleGalleryId ?? null,
      sampleGalleryIds: Array.isArray(p.sampleGalleryIds) ? [...p.sampleGalleryIds] : [],
      resolvedFeaturedSlug: featuredSampleGallerySlug,
    };
  }

  updateSampleGalleriesBySuperAdmin(input: {
    featuredSampleGalleryId?: string | null;
    sampleGalleryIds?: string[];
  }):
    | {
        ok: true;
        settings: PlatformSettings;
        candidates: SuperAdminSampleCandidate[];
        featuredSampleGalleryId: string | null;
        sampleGalleryIds: string[];
        resolvedFeaturedSlug: string;
      }
    | { ok: false; status: number; error: string } {
    const current = this.state.platformSettings;
    let nextFeatured: string | null =
      input.featuredSampleGalleryId === undefined
        ? current.featuredSampleGalleryId ?? null
        : typeof input.featuredSampleGalleryId === 'string' && input.featuredSampleGalleryId.trim()
          ? input.featuredSampleGalleryId.trim()
          : null;

    let nextIds: string[] =
      input.sampleGalleryIds === undefined
        ? Array.isArray(current.sampleGalleryIds)
          ? [...current.sampleGalleryIds]
          : []
        : Array.from(
            new Set(
              input.sampleGalleryIds
                .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
                .map((id) => id.trim()),
            ),
          );

    if (nextFeatured) {
      const featuredGallery = this.state.galleries.find((g) => g.id === nextFeatured);
      if (!featuredGallery) {
        return { ok: false, status: 400, error: 'Selected homepage demo gallery was not found.' };
      }
      if (!this.isGalleryEligibleAsPublicSample(featuredGallery)) {
        return {
          ok: false,
          status: 400,
          error:
            'Only published, active galleries with Unlisted access can be used as a public sample gallery.',
        };
      }
      if (!nextIds.includes(nextFeatured)) {
        nextIds = [nextFeatured, ...nextIds];
      }
    }

    for (const id of nextIds) {
      const found = this.state.galleries.find((g) => g.id === id);
      if (!found) {
        return { ok: false, status: 400, error: `Selected sample gallery (${id}) was not found.` };
      }
      if (!this.isGalleryEligibleAsPublicSample(found)) {
        return {
          ok: false,
          status: 400,
          error: `"${found.eventName}" cannot be added as a public sample because it is not published, active, and set to Unlisted access.`,
        };
      }
    }

    if (nextFeatured && !nextIds.includes(nextFeatured)) {
      nextFeatured = nextIds[0] || null;
    }

    this.state.platformSettings = {
      ...this.state.platformSettings,
      featuredSampleGalleryId: nextFeatured,
      sampleGalleryIds: nextIds,
    };
    this.persistState();

    const listing = this.listSampleGalleryCandidatesForSuperAdmin();
    return {
      ok: true,
      settings: this.getPlatformSettings(),
      ...listing,
    };
  }

  // ---------------------------------------------------------------------------
  // User Feedback & Bug Reports (Authenticated Submit + Super Admin Triage)
  // ---------------------------------------------------------------------------

  createFeedbackSubmission(input: {
    user: UserProfile;
    category: FeedbackCategory;
    subject: string;
    description: string;
    pagePath: string;
    nowIso?: string;
  }): FeedbackSubmission {
    const now = input.nowIso || new Date().toISOString();
    const record: FeedbackSubmission = {
      id: `fb-${crypto.randomUUID().slice(0, 10)}`,
      userId: input.user.uid,
      userEmail: input.user.email,
      userName: input.user.fullName || input.user.email.split('@')[0] || 'Creator',
      category: input.category,
      subject: input.subject,
      description: input.description,
      pagePath: sanitizeFeedbackPagePath(input.pagePath),
      status: 'new',
      createdAt: now,
      updatedAt: now,
      updatedByUid: null,
    };
    this.state.feedback.unshift(record);
    this.persistState();
    return { ...record };
  }

  listFeedbackForSuperAdmin(filters?: {
    category?: FeedbackCategory;
    status?: FeedbackStatus;
  }): FeedbackSubmission[] {
    return this.state.feedback
      .filter((item) => {
        if (filters?.category && item.category !== filters.category) return false;
        if (filters?.status && item.status !== filters.status) return false;
        return true;
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      .map((item) => ({ ...item }));
  }

  updateFeedbackStatusBySuperAdmin(
    feedbackId: string,
    status: FeedbackStatus,
    adminUid: string,
    nowIso?: string,
  ): { ok: true; feedback: FeedbackSubmission } | { ok: false; status: number; error: string } {
    const item = this.state.feedback.find((entry) => entry.id === feedbackId);
    if (!item) {
      return { ok: false, status: 404, error: 'Feedback entry not found.' };
    }
    item.status = status;
    item.updatedAt = nowIso || new Date().toISOString();
    item.updatedByUid = adminUid;
    this.persistState();
    return { ok: true, feedback: { ...item } };
  }
}

export const galleryStore = new GalleryServerStore();
