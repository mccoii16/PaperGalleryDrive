import type {
  AccessMode,
  DriveFolderAuthorization,
  GalleryMediaItem,
  GalleryRecord,
} from '../types/gallery';
import { isValidSlug, slugifyEventName } from './galleryUtils';

export interface AccessModeOption {
  value: AccessMode;
  label: string;
  description: string;
}

export const ACCESS_MODE_OPTIONS: AccessModeOption[] = [
  {
    value: 'unlisted',
    label: 'Anyone with the gallery link',
    description: 'Anyone who gets the link can open this gallery.',
  },
  {
    value: 'password',
    label: 'Password protected',
    description: 'Guests enter a password before they can view or download photos.',
  },
  {
    value: 'private',
    label: 'Private (only you)',
    description: 'Only you can open this gallery while signed in to Piclaya.',
  },
];

export function getAccessModeOption(mode: AccessMode | ''): AccessModeOption | null {
  if (!mode) return null;
  return ACCESS_MODE_OPTIONS.find((opt) => opt.value === mode) || null;
}

export function suggestGalleryNameFromFolder(folderName: string): string {
  const cleaned = String(folderName || '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.slice(0, 120);
}

/**
 * Preserves any user-edited gallery name across retries or folder swaps.
 * Only populates from the Drive folder name when the user has not edited the field yet.
 */
export function resolveGalleryNameOnFolderConnect(params: {
  folderName: string;
  currentName: string;
  userEditedName: boolean;
}): string {
  if (params.userEditedName && params.currentName.trim().length > 0) {
    return params.currentName;
  }
  const suggested = suggestGalleryNameFromFolder(params.folderName);
  return suggested || params.currentName;
}

export function findExistingGalleriesForFolder(
  galleries: GalleryRecord[],
  folderId: string,
): GalleryRecord[] {
  const cleanId = folderId.trim();
  if (!cleanId) return [];
  return galleries
    .filter((g) => !g.isSampleDemo && g.driveFolderId === cleanId)
    .sort((a, b) => Date.parse(b.updatedAt || '') - Date.parse(a.updatedAt || ''));
}

export function buildMoreOptionsSummary(opts: {
  allowIndividualDownload: boolean;
  allowBulkDownload: boolean;
  expirationDays: number;
  autoSyncEnabled: boolean;
}): string {
  let downloadsPart = 'Downloads off';
  if (opts.allowIndividualDownload && opts.allowBulkDownload) {
    downloadsPart = 'Downloads on';
  } else if (opts.allowIndividualDownload) {
    downloadsPart = 'Photo downloads only';
  } else if (opts.allowBulkDownload) {
    downloadsPart = 'ZIP downloads only';
  }

  const safeDays = Math.max(1, Math.min(365, Math.round(opts.expirationDays || 90)));
  const expiryPart = `Expires in ${safeDays} ${safeDays === 1 ? 'day' : 'days'}`;
  const syncPart = opts.autoSyncEnabled ? 'Auto-sync on' : 'Auto-sync off';
  return `${downloadsPart} · ${expiryPart} · ${syncPart}`;
}

export type DriveGuideDevice = 'phone' | 'computer';
export type PhoneWalkthroughPlatform = 'iphone' | 'android';

export type DriveErrorKind =
  | 'empty'
  | 'invalid_link'
  | 'single_photo'
  | 'restricted'
  | 'empty_folder'
  | 'not_found'
  | 'org_restricted'
  | 'network'
  | 'temporary_service'
  | 'ownership_conflict';

export interface FriendlyDriveError {
  kind: DriveErrorKind;
  message: string;
  highlightStep2: boolean;
  showOpenDriveAction: boolean;
  showRetryAction: boolean;
}

export const FRIENDLY_DRIVE_ERROR_MESSAGES: Record<DriveErrorKind, string> = {
  empty: 'Please paste your Google Drive folder link.',
  invalid_link: "This doesn't look like a Google Drive folder link. Please check the link and try again.",
  single_photo: 'This link opens a single photo. Please copy the link to the folder containing your photos instead.',
  restricted:
    "We couldn't open your folder. In Google Drive, change General access to Anyone with the link and select Viewer.",
  empty_folder: "We couldn't find any photos in this folder. Add some photos to Google Drive, then try again.",
  not_found: "We couldn't find this folder. Please check that the link is correct.",
  org_restricted:
    'Your Google account may not allow public link sharing. Please check with your account administrator.',
  network: "We couldn't connect right now. Please check your internet connection and try again.",
  temporary_service: 'Google Drive is taking longer than usual. Please try again in a moment.',
  ownership_conflict:
    'This folder is already linked to another Piclaya account. Please choose a different folder.',
};

/**
 * Translates raw client validation, HTTP, Drive API, or network errors into calm,
 * plain-English guidance with zero technical jargon or service-account references.
 */
export function classifyDriveConnectionError(params: {
  rawMessage?: string | null;
  code?: string | null;
  isNetworkError?: boolean;
  photoCount?: number;
}): FriendlyDriveError {
  if (typeof params.photoCount === 'number' && params.photoCount === 0) {
    return {
      kind: 'empty_folder',
      message: FRIENDLY_DRIVE_ERROR_MESSAGES.empty_folder,
      highlightStep2: false,
      showOpenDriveAction: true,
      showRetryAction: true,
    };
  }

  const code = (params.code || '').toUpperCase();
  const raw = String(params.rawMessage || '').trim();
  const lower = raw.toLowerCase();

  if (code === 'FOLDER_OWNED_BY_OTHER') {
    return {
      kind: 'ownership_conflict',
      message: FRIENDLY_DRIVE_ERROR_MESSAGES.ownership_conflict,
      highlightStep2: false,
      showOpenDriveAction: false,
      showRetryAction: false,
    };
  }

  if (
    params.isNetworkError ||
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('load failed') ||
    lower.includes('internet connection') ||
    lower.includes('offline')
  ) {
    return {
      kind: 'network',
      message: FRIENDLY_DRIVE_ERROR_MESSAGES.network,
      highlightStep2: false,
      showOpenDriveAction: false,
      showRetryAction: true,
    };
  }

  if (lower.includes('please paste your google drive folder link') || lower.includes('please paste a google drive folder')) {
    return {
      kind: 'empty',
      message: FRIENDLY_DRIVE_ERROR_MESSAGES.empty,
      highlightStep2: false,
      showOpenDriveAction: false,
      showRetryAction: false,
    };
  }

  if (
    lower.includes('single photo') ||
    lower.includes('single file') ||
    lower.includes('/file/d/') ||
    lower.includes('does not refer to a folder')
  ) {
    return {
      kind: 'single_photo',
      message: FRIENDLY_DRIVE_ERROR_MESSAGES.single_photo,
      highlightStep2: false,
      showOpenDriveAction: true,
      showRetryAction: false,
    };
  }

  if (
    lower.includes("doesn't look like a google drive folder") ||
    lower.includes('valid google drive folder') ||
    lower.includes('must point to drive.google.com') ||
    lower.includes('folder identifier')
  ) {
    return {
      kind: 'invalid_link',
      message: FRIENDLY_DRIVE_ERROR_MESSAGES.invalid_link,
      highlightStep2: false,
      showOpenDriveAction: false,
      showRetryAction: false,
    };
  }

  if (
    lower.includes('organization') ||
    lower.includes('administrator') ||
    lower.includes('domain policy') ||
    lower.includes('cannotshareoutside') ||
    lower.includes('public link sharing') ||
    lower.includes('workspace policy')
  ) {
    return {
      kind: 'org_restricted',
      message: FRIENDLY_DRIVE_ERROR_MESSAGES.org_restricted,
      highlightStep2: false,
      showOpenDriveAction: true,
      showRetryAction: true,
    };
  }

  if (
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('too many requests') ||
    lower.includes('429') ||
    lower.includes('500') ||
    lower.includes('502') ||
    lower.includes('503') ||
    lower.includes('504') ||
    lower.includes('timed out') ||
    lower.includes('timeout') ||
    lower.includes('temporarily') ||
    lower.includes('not configured') ||
    lower.includes('service account') ||
    lower.includes('taking longer than usual')
  ) {
    return {
      kind: 'temporary_service',
      message: FRIENDLY_DRIVE_ERROR_MESSAGES.temporary_service,
      highlightStep2: false,
      showOpenDriveAction: false,
      showRetryAction: true,
    };
  }

  if (
    code === 'FOLDER_VERIFICATION_REQUIRED' ||
    lower.includes('403') ||
    lower.includes('permission') ||
    lower.includes('restricted') ||
    lower.includes('forbidden') ||
    lower.includes('not accessible') ||
    lower.includes('anyone with the link') ||
    lower.includes('general access') ||
    lower.includes('viewer') ||
    lower.includes('cannot read') ||
    lower.includes('access denied') ||
    lower.includes('reader email') ||
    lower.includes('connector email')
  ) {
    return {
      kind: 'restricted',
      message: FRIENDLY_DRIVE_ERROR_MESSAGES.restricted,
      highlightStep2: true,
      showOpenDriveAction: true,
      showRetryAction: true,
    };
  }

  if (
    lower.includes('404') ||
    lower.includes('not found') ||
    lower.includes('could not find') ||
    lower.includes('in the trash') ||
    lower.includes('trashed')
  ) {
    return {
      kind: 'not_found',
      message: FRIENDLY_DRIVE_ERROR_MESSAGES.not_found,
      highlightStep2: false,
      showOpenDriveAction: true,
      showRetryAction: true,
    };
  }

  // Safe fallback without ever echoing raw technical strings
  return {
    kind: 'restricted',
    message: FRIENDLY_DRIVE_ERROR_MESSAGES.restricted,
    highlightStep2: true,
    showOpenDriveAction: true,
    showRetryAction: true,
  };
}

export function detectPreferredDriveGuideDevice(params: {
  userAgent?: string;
  viewportWidth?: number;
  hasCoarsePointer?: boolean;
}): DriveGuideDevice {
  const ua = (params.userAgent || '').toLowerCase();
  if (/iphone|ipad|ipod|android|mobile|windows phone/.test(ua)) {
    return 'phone';
  }
  if (params.hasCoarsePointer && typeof params.viewportWidth === 'number' && params.viewportWidth < 900) {
    return 'phone';
  }
  if (typeof params.viewportWidth === 'number' && params.viewportWidth > 0 && params.viewportWidth < 768) {
    return 'phone';
  }
  return 'computer';
}

export function detectPhonePlatform(userAgent?: string): PhoneWalkthroughPlatform {
  const ua = (userAgent || '').toLowerCase();
  if (/android/.test(ua)) {
    return 'android';
  }
  return 'iphone';
}

export function getManualPasteHint(params: { userAgent?: string; isMobile?: boolean }): string {
  const ua = (params.userAgent || '').toLowerCase();
  const isMobile =
    params.isMobile ?? /iphone|ipad|ipod|android|mobile|windows phone/.test(ua);
  if (isMobile) {
    return 'Press and hold inside the box, then tap Paste.';
  }
  if (/mac os x|macintosh/.test(ua)) {
    return 'Click inside the box and press Command + V.';
  }
  return 'Click inside the box and press Ctrl + V.';
}

export function shouldShowGuideInitially(params: {
  hasConnectedFolders: boolean;
  hasExistingGalleries: boolean;
}): boolean {
  return !params.hasConnectedFolders && !params.hasExistingGalleries;
}

export function shouldAutoExpandAccessHelp(errorMessage: string | null | undefined): boolean {
  if (!errorMessage) return false;
  const classified = classifyDriveConnectionError({ rawMessage: errorMessage });
  return classified.highlightStep2;
}

export interface NewGalleryValidationResult {
  valid: boolean;
  fieldErrors: {
    folder?: string;
    eventName?: string;
    slug?: string;
    accessMode?: string;
    password?: string;
  };
  message?: string;
}

export function validateNewGallerySubmission(params: {
  intent: 'draft' | 'publish';
  eventName: string;
  slug: string;
  accessMode: AccessMode | '';
  password: string;
  driveFolderId: string;
  isSampleDemo?: boolean;
}): NewGalleryValidationResult {
  const fieldErrors: NewGalleryValidationResult['fieldErrors'] = {};
  const trimmedName = params.eventName.trim();
  const normalizedSlug = slugifyEventName(params.slug || trimmedName);

  if (!params.isSampleDemo && !params.driveFolderId.trim()) {
    fieldErrors.folder = 'Connect a Google Drive folder before continuing.';
  }

  if (!trimmedName) {
    fieldErrors.eventName = 'Enter a gallery name.';
  }

  if (params.slug.trim() && !isValidSlug(normalizedSlug)) {
    fieldErrors.slug = 'Use lowercase letters, numbers, and hyphens only.';
  }

  if (params.intent === 'publish') {
    if (!params.accessMode) {
      fieldErrors.accessMode = 'Choose who can view this gallery before publishing.';
    }
    if (params.accessMode === 'password' && params.password.trim().length < 4) {
      fieldErrors.password = 'Enter a password with at least 4 characters.';
    }
  } else if (
    params.accessMode === 'password' &&
    params.password.trim().length > 0 &&
    params.password.trim().length < 4
  ) {
    fieldErrors.password = 'Password must be at least 4 characters.';
  }

  const firstMessage =
    fieldErrors.folder ||
    fieldErrors.eventName ||
    fieldErrors.accessMode ||
    fieldErrors.password ||
    fieldErrors.slug;

  return {
    valid: !firstMessage,
    fieldErrors,
    message: firstMessage,
  };
}

export interface ConnectedFolderOption {
  folderId: string;
  folderName: string;
  coverThumbUrl: string | null;
  galleryCount: number;
  lastSyncedAt: string | null;
}

export function buildRecentConnectedFolders(
  driveAuthorizations: DriveFolderAuthorization[],
  galleries: GalleryRecord[],
  media: GalleryMediaItem[],
): ConnectedFolderOption[] {
  const map = new Map<string, ConnectedFolderOption>();

  const sortedGalleries = [...galleries]
    .filter((g) => !g.isSampleDemo && Boolean(g.driveFolderId))
    .sort((a, b) => Date.parse(b.updatedAt || '') - Date.parse(a.updatedAt || ''));

  const findCoverForGallery = (gallery: GalleryRecord): string | null => {
    const galleryMedia = media.filter((m) => m.galleryId === gallery.id && !m.hidden);
    if (galleryMedia.length === 0) return null;
    const coverId = gallery.publishedConfig?.coverMediaId || gallery.draftConfig.coverMediaId;
    const matched = galleryMedia.find((m) => m.id === coverId) || galleryMedia[0];
    return matched?.thumbUrl || matched?.previewUrl || null;
  };

  for (const auth of driveAuthorizations) {
    if (auth.status !== 'verified' || !auth.folderId) continue;
    map.set(auth.folderId, {
      folderId: auth.folderId,
      folderName: auth.folderName || auth.folderId,
      coverThumbUrl: null,
      galleryCount: 0,
      lastSyncedAt: auth.verifiedAt || auth.createdAt || null,
    });
  }

  for (const gallery of sortedGalleries) {
    const existing = map.get(gallery.driveFolderId);
    const thumb = findCoverForGallery(gallery);
    if (existing) {
      existing.galleryCount += 1;
      if (!existing.coverThumbUrl && thumb) {
        existing.coverThumbUrl = thumb;
      }
      if (!existing.folderName || existing.folderName === gallery.driveFolderId) {
        existing.folderName = gallery.driveFolderName || gallery.eventName;
      }
      if (
        gallery.driveLastSyncedAt &&
        (!existing.lastSyncedAt || Date.parse(gallery.driveLastSyncedAt) > Date.parse(existing.lastSyncedAt))
      ) {
        existing.lastSyncedAt = gallery.driveLastSyncedAt;
      }
    } else {
      map.set(gallery.driveFolderId, {
        folderId: gallery.driveFolderId,
        folderName: gallery.driveFolderName || gallery.eventName,
        coverThumbUrl: thumb,
        galleryCount: 1,
        lastSyncedAt: gallery.driveLastSyncedAt || gallery.updatedAt || null,
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    const aMs = a.lastSyncedAt ? Date.parse(a.lastSyncedAt) : 0;
    const bMs = b.lastSyncedAt ? Date.parse(b.lastSyncedAt) : 0;
    return bMs - aMs;
  });
}
