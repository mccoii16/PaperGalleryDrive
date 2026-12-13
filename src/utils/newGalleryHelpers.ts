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

export function shouldAutoExpandAccessHelp(errorMessage: string | null | undefined): boolean {
  if (!errorMessage) return false;
  const lower = errorMessage.toLowerCase();
  // Pure link syntax errors don't need the Drive sharing panel to auto-expand
  if (
    lower.includes('valid google drive folder url') ||
    lower.includes('single file link') ||
    lower.includes('must point to drive.google.com') ||
    lower.includes('please paste a google drive folder')
  ) {
    return false;
  }
  return (
    lower.includes('access') ||
    lower.includes('permission') ||
    lower.includes('share') ||
    lower.includes('not found') ||
    lower.includes('403') ||
    lower.includes('404') ||
    lower.includes('verify') ||
    lower.includes('viewer') ||
    lower.includes('service account') ||
    lower.includes('forbidden') ||
    lower.includes('cannot read') ||
    lower.includes('could not find')
  );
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
