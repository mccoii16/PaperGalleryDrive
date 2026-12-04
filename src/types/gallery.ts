export type EventCategory =
  | 'Wedding'
  | 'Birthday'
  | 'Corporate event'
  | 'Photobooth'
  | 'Studio session'
  | 'Other';

export type GalleryStatus = 'draft' | 'published' | 'expired' | 'archived';

export type AccessMode = 'unlisted' | 'password';

export type GalleryLayoutMode = 'editorial' | 'mosaic' | 'classic' | 'photostrip';

export type CoverStyle = 'fullscreen' | 'split' | 'minimal';

export type HeadingFont = 'Cormorant Garamond' | 'Manrope';
export type BodyFont = 'Manrope' | 'Cormorant Garamond';

export interface GalleryDesignConfig {
  // Cover
  coverMediaId: string;
  coverStyle: CoverStyle;
  coverFocalX: number; // 0-100
  coverFocalY: number; // 0-100
  overlayOpacity: number; // 0-80
  titleAlignment: 'left' | 'center' | 'right';
  coverHeight: 'compact' | 'standard' | 'cinema';

  // Typography
  headingFont: HeadingFont;
  bodyFont: BodyFont;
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

  // Branding & copy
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
  /** Local asset URL in demo mode or backend proxy path in production */
  thumbUrl: string;
  previewUrl: string;
  /** Private Drive file ID — stripped from public responses */
  driveFileId?: string;
  /** Optional strip frames for authentic 2x6 photobooth strip rendering */
  stripFrames?: string[];
  stripCaption?: string;
}

export interface GalleryRecord {
  id: string;
  slug: string;
  eventName: string;
  clientName: string;
  eventDate: string;
  category: EventCategory;
  description: string;
  status: GalleryStatus;
  accessMode: AccessMode;
  hasPassword: boolean;
  allowIndividualDownload: boolean;
  allowBulkDownload: boolean;
  expiresAt: string;
  photoCount: number;
  driveFolderId: string;
  driveFolderName?: string;
  driveLastSyncedAt: string | null;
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
  state: 'ready' | 'locked' | 'expired' | 'unavailable' | 'auth_required' | 'forbidden';
  gallery?: {
    slug: string;
    eventName: string;
    clientName: string;
    eventDate: string;
    category: EventCategory;
    description: string;
    allowIndividualDownload: boolean;
    allowBulkDownload: boolean;
    expiresAt: string;
    config: GalleryDesignConfig;
    collections: Array<{ id: string; name: string; sortOrder: number }>;
    media: PublicGalleryMediaItem[];
    maxZipFiles: number;
    maxZipMb: number;
  };
  lockedPreview?: {
    slug: string;
    eventName: string;
    eventDate: string;
    coverUrl: string;
    businessName: string;
    theme: 'light' | 'dark';
    backgroundColor: string;
    accentColor: string;
    footerMessage: string;
  };
  message?: string;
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
  dateKey: string;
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
  defaultTheme: 'light' | 'dark';
  defaultExpirationDays: number;
  defaultAllowIndividualDownload: boolean;
  defaultAllowBulkDownload: boolean;
  publicBaseUrl: string;
  updatedAt: string;
}

export interface PublicSiteInfo {
  businessName: string;
  logoText: string;
  contactEmail: string;
  websiteUrl: string;
  facebookUrl: string;
  messengerUrl: string;
  footerMessage: string;
}

export interface DriveProviderStatus {
  configured: boolean;
  mode: 'service_account' | 'unconfigured';
  serviceAccountEmailMasked: string | null;
  lastError: string | null;
  setupSteps: string[];
}

export interface DriveSyncResponse {
  ok: boolean;
  mode: 'live_drive' | 'demo_sample' | 'setup_required';
  folderId: string;
  folderName?: string;
  importedCount: number;
  unsupportedCount: number;
  unsupportedFiles?: string[];
  media: GalleryMediaItem[];
  message: string;
}

export type UserRole = 'admin' | 'client';
export type AccountStatus = 'active' | 'disabled';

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
}

export type MembershipStatus = 'active' | 'revoked';
export type AccessSource = 'admin_grant' | 'email_invite' | 'invite_link' | 'invite_code';

export interface GalleryMembership {
  id: string;
  galleryId: string;
  userId: string;
  status: MembershipStatus;
  accessSource: AccessSource;
  invitationId?: string;
  grantedBy: string;
  grantedAt: string;
  revokedAt?: string;
  expiresAt?: string;
}

export type InvitationType = 'single_use' | 'multi_use';
export type InvitationStatus = 'active' | 'revoked' | 'exhausted' | 'expired';

export interface GalleryInvitationSummary {
  id: string;
  galleryId: string;
  label?: string;
  invitationType: InvitationType;
  restrictedEmail?: string;
  expiresAt?: string;
  maxRedemptions: number;
  redemptionCount: number;
  status: InvitationStatus;
  codePreview: string;
  createdBy: string;
  createdAt: string;
  revokedAt?: string;
}

export interface CreatedGalleryInvitationResponse {
  invitation: GalleryInvitationSummary;
  token: string;
  accessCode: string;
  invitePath: string;
}

export type PendingAssignmentStatus = 'pending' | 'claimed' | 'revoked' | 'expired';

export interface PendingEmailAssignment {
  id: string;
  galleryId: string;
  normalizedEmail: string;
  status: PendingAssignmentStatus;
  createdBy: string;
  createdAt: string;
  expiresAt?: string;
  claimedAt?: string;
  claimedByUid?: string;
}

export interface ClientGallerySummary {
  id: string;
  slug: string;
  eventName: string;
  eventDate: string;
  category: EventCategory;
  photoCount: number;
  expiresAt: string;
  availabilityStatus: 'available' | 'expired' | 'unavailable';
  accessMode: AccessMode;
  coverUrl: string;
  membershipGrantedAt: string;
  membershipExpiresAt?: string;
}

