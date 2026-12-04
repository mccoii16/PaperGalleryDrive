export type GalleryStatus = 'draft' | 'published' | 'expired' | 'archived';

export type AccessMode = 'unlisted' | 'password' | 'private';

export type GalleryLayoutMode = 'editorial' | 'mosaic' | 'classic' | 'photostrip';

export type CoverStyle = 'fullscreen' | 'split' | 'minimal';

export type EventCategory =
  | 'Wedding'
  | 'Birthday'
  | 'Corporate event'
  | 'Photobooth'
  | 'Studio session'
  | 'Other';

export type UserRole = 'super_admin' | 'user';

export type AccountStatus = 'active' | 'suspended';

export type SubscriptionStatus = 'active' | 'trialing' | 'past_due' | 'canceled' | 'none';

export type BillingInterval = 'none' | 'monthly' | 'annual';

export interface PlanEntitlements {
  maxGalleries: number | null; // null = unlimited
  maxPhotosPerGallery: number | null; // null = unlimited
  allowedLayouts: GalleryLayoutMode[];
  customBranding: boolean;
  removePlatformAttribution: boolean;
  advancedAnalytics: boolean;
  customDomain: boolean;
  videoSupport: boolean;
  galleryExpirationControl: boolean;
  bulkDownloads: boolean;
}

export interface PlanDefinition {
  id: string;
  name: string;
  description: string;
  active: boolean;
  isDefault: boolean;
  priceMonthlyUsd: number;
  priceAnnualUsd: number;
  entitlementVersion: number;
  entitlements: PlanEntitlements;
  updatedAt: string;
}

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  normalizedEmail: string;
  role: UserRole;
  status: AccountStatus;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
  planId: string;
  subscriptionStatus: SubscriptionStatus;
  billingInterval: BillingInterval;
  subscriptionStartDate: string;
  subscriptionEndDate: string | null;
  entitlementVersion: number;
}

export interface PlatformSettings {
  appName: string;
  brandingTagline: string;
  earlyAccessEnabled: boolean;
  earlyAccessBannerText: string;
  registrationOpen: boolean;
  defaultExpirationDays: number;
  maxZipFiles: number;
  maxZipMb: number;
  supportEmail: string;
  publicBaseUrl: string;
}

export interface DriveFolderAuthorization {
  folderId: string;
  ownerId: string;
  folderName: string;
  status: 'pending' | 'verified';
  verificationToken: string;
  verifiedVia?: 'viewer_link' | 'drive_owner_email' | 'folder_token' | 'legacy_migration';
  createdAt: string;
  verifiedAt: string | null;
}

/**
 * Legacy invitation/membership interfaces preserved non-destructively in storage
 * so historical production records are never deleted during SaaS migration.
 */
export type MembershipStatus = 'active' | 'revoked';

export interface GalleryMembership {
  id: string;
  galleryId: string;
  userId: string;
  status: MembershipStatus;
  accessSource: 'invite_link' | 'access_code' | 'admin_grant' | 'email_invite';
  invitationId?: string;
  grantedBy: string;
  grantedAt: string;
  revokedAt?: string;
  expiresAt?: string;
}

export interface GalleryInvitation {
  id: string;
  galleryId: string;
  label: string;
  tokenHash: string;
  codeHash?: string;
  codePreview?: string;
  createdBy: string;
  createdAt: string;
  expiresAt: string;
  maxUses: number;
  usedCount: number;
  status: 'active' | 'revoked';
  restrictedEmail?: string;
  lastRedeemedAt?: string;
}

export interface PendingEmailAssignment {
  id: string;
  galleryId: string;
  email: string;
  normalizedEmail: string;
  status: 'pending' | 'claimed' | 'revoked' | 'expired';
  createdBy: string;
  createdAt: string;
  expiresAt?: string;
  claimedAt?: string;
  claimedByUid?: string;
}

export interface PublicSiteInfo {
  appName: string;
  brandingTagline: string;
  earlyAccessEnabled: boolean;
  earlyAccessBannerText: string;
  registrationOpen: boolean;
  supportEmail: string;
  businessName: string;
  logoText: string;
  contactEmail: string;
  websiteUrl: string;
  facebookUrl: string;
  messengerUrl: string;
  footerMessage: string;
}

export interface GalleryDesignConfig {
  // Cover
  coverMediaId: string;
  coverStyle: CoverStyle;
  coverFocalX: number; // 0 - 100
  coverFocalY: number; // 0 - 100
  overlayOpacity: number; // 0 - 75
  titleAlignment: 'left' | 'center' | 'right';
  coverHeight: 'compact' | 'standard' | 'cinema';

  // Typography
  headingFont: 'Cormorant Garamond' | 'Manrope';
  bodyFont: 'Manrope' | 'Cormorant Garamond';
  headingSize: 'sm' | 'md' | 'lg';
  bodySize: 'sm' | 'md';
  headingWeight: 400 | 500 | 600;
  textAlignment: 'left' | 'center';
  headingColor: string;
  bodyColor: string;

  // Appearance
  theme: 'light' | 'dark';
  backgroundColor: string;
  accentColor: string;
  imageSpacing: 'tight' | 'balanced' | 'airy';
  contentWidth: 'narrow' | 'standard' | 'wide';
  showBranding: boolean;
  showHeader: boolean;
  showFooter: boolean;

  // Layout
  layout: GalleryLayoutMode;

  // Branding & Welcome
  businessName: string;
  logoText: string;
  logoUrl: string;
  websiteUrl: string;
  facebookUrl: string;
  messengerUrl: string;
  bookingCtaEnabled: boolean;
  bookingCtaLabel: string;
  footerMessage: string;
  welcomeMessage: string;
}

export interface GalleryCollection {
  id: string;
  galleryId: string;
  name: string;
  sortOrder: number;
  createdAt: string;
}

export interface GalleryMediaItem {
  id: string;
  galleryId: string;
  driveFileId?: string;
  filename: string;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  collectionId: string;
  sortOrder: number;
  hidden: boolean;
  isPhotostrip: boolean;
  takenAt: string;
  thumbUrl: string;
  previewUrl: string;
  stripFrames?: string[];
  stripCaption?: string;
}

export interface GalleryRecord {
  id: string;
  ownerId: string;
  slug: string;
  eventName: string;
  clientName: string;
  eventDate: string; // YYYY-MM-DD
  category: EventCategory;
  description: string;
  status: GalleryStatus;
  accessMode: AccessMode;
  hasPassword: boolean;
  allowIndividualDownload: boolean;
  allowBulkDownload: boolean;
  expiresAt: string; // ISO date string
  photoCount: number;
  driveFolderId: string;
  driveFolderName: string;
  driveLastSyncedAt: string;
  autoSyncEnabled?: boolean;
  isSampleDemo: boolean;
  draftConfig: GalleryDesignConfig;
  publishedConfig: GalleryDesignConfig | null;
  hasUnpublishedChanges: boolean;
  visitsCount: number;
  downloadsCount: number;
  favoritesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface FavoriteSubmission {
  id: string;
  galleryId: string;
  galleryName: string;
  sessionKey: string;
  guestName: string;
  guestEmail: string;
  note: string;
  mediaIds: string[];
  filenames: string[];
  isPrintInquiry: boolean;
  createdAt: string;
}

export interface DailyAnalyticsPoint {
  dateKey: string; // YYYY-MM-DD
  galleryId?: string;
  visits: number;
  uniqueSessions: number;
  photoDownloads: number;
  bulkDownloads: number;
  favoritesCount: number;
}

export interface AppSettings {
  businessName: string;
  logoText: string;
  logoUrl: string;
  contactEmail: string;
  websiteUrl: string;
  facebookUrl: string;
  messengerUrl: string;
  footerMessage: string;
  publicBaseUrl: string;
  defaultExpirationDays: number;
  defaultAllowIndividualDownload: boolean;
  defaultAllowBulkDownload: boolean;
  defaultTheme: 'light' | 'dark';
  defaultBackgroundColor: string;
  defaultAccentColor: string;
  defaultHeadingFont: 'Cormorant Garamond' | 'Manrope';
  defaultBodyFont: 'Manrope' | 'Cormorant Garamond';
  hidePlatformAttribution: boolean;
  maxZipFiles: number;
  maxZipMb: number;
}

export interface DriveProviderStatus {
  configured: boolean;
  mode: 'service_account' | 'unconfigured';
  serviceAccountEmailMasked: string | null;
  serviceAccountShareEmail?: string | null;
  lastError: string | null;
  setupSteps: string[];
}

export interface PublicGalleryMediaItem {
  id: string;
  filename: string;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  collectionId: string;
  sortOrder: number;
  isPhotostrip: boolean;
  takenAt: string;
  thumbUrl: string;
  previewUrl: string;
  fallbackThumbUrl?: string;
  fallbackPreviewUrl?: string;
  downloadUrl: string;
  stripFrames?: string[];
  stripCaption?: string;
}

export interface PublicGalleryResponse {
  status: 'ready' | 'locked' | 'expired' | 'unavailable' | 'auth_required' | 'forbidden';
  message?: string;
  gallery?: {
    id: string;
    slug: string;
    eventName: string;
    eventDate: string;
    category: EventCategory;
    description: string;
    accessMode: AccessMode;
    allowIndividualDownload: boolean;
    allowBulkDownload: boolean;
    expiresAt: string;
    photoCount: number;
    config: GalleryDesignConfig;
    collections: Array<{ id: string; name: string; sortOrder: number }>;
    coverPreviewUrl: string;
    maxZipFiles: number;
    maxZipMb: number;
    showPlatformAttribution: boolean;
    autoSyncEnabled?: boolean;
    driveLastSyncedAt?: string;
  };
  media?: PublicGalleryMediaItem[];
  lockedPreview?: {
    eventName: string;
    eventDate: string;
    businessName: string;
    coverPreviewUrl: string;
    theme: 'light' | 'dark';
    accentColor: string;
  };
}

export interface PersistenceStatus {
  mode: 'redis' | 'local_file' | 'ephemeral_tmp';
  persistent: boolean;
  provider: string;
  lastError: string | null;
}

export interface WorkspaceBootstrapPayload {
  userProfile: UserProfile;
  plan: PlanDefinition;
  entitlements: PlanEntitlements;
  platformSettings: PlatformSettings;
  settings: AppSettings;
  galleries: GalleryRecord[];
  collections: GalleryCollection[];
  media: GalleryMediaItem[];
  favorites: FavoriteSubmission[];
  analytics: DailyAnalyticsPoint[];
  driveAuthorizations: DriveFolderAuthorization[];
  driveStatus: DriveProviderStatus;
  persistence?: PersistenceStatus;
}

export type AdminBootstrapPayload = WorkspaceBootstrapPayload;

export interface SuperAdminOverview {
  totalUsers: number;
  activeUsers: number;
  suspendedUsers: number;
  totalGalleries: number;
  publishedGalleries: number;
  draftGalleries: number;
  totalPhotos: number;
  totalVisits: number;
  totalDownloads: number;
  totalFavorites: number;
  verifiedDriveFolders: number;
  earlyAccessEnabled: boolean;
  registrationOpen: boolean;
}

export interface SuperAdminUserSummary {
  profile: UserProfile;
  galleryCount: number;
  publishedGalleryCount: number;
  photoCount: number;
  totalVisits: number;
  totalDownloads: number;
}
