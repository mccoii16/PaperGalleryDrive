import type { AppSettings, GalleryDesignConfig } from '../types/gallery';

export const SUPPORTED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

export interface DriveFolderExtraction {
  valid: boolean;
  folderId: string | null;
  error?: string;
}

/**
 * Validates and extracts a Google Drive folder identifier from standard Drive URLs or raw IDs.
 */
export function extractDriveFolderId(rawInput: string): DriveFolderExtraction {
  const input = rawInput.trim();
  if (!input) {
    return {
      valid: false,
      folderId: null,
      error: 'Please paste your Google Drive folder link.',
    };
  }

  // Raw Drive ID pattern (kept silently for internal folder reuse without surfacing ID jargon)
  if (/^[a-zA-Z0-9_-]{18,64}$/.test(input)) {
    return { valid: true, folderId: input };
  }

  let parsed: URL;
  try {
    parsed = new URL(input);
  } catch {
    return {
      valid: false,
      folderId: null,
      error: "This doesn't look like a Google Drive folder link. Please check the link and try again.",
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      folderId: null,
      error: "This doesn't look like a Google Drive folder link. Please check the link and try again.",
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (hostname !== 'drive.google.com' && hostname !== 'www.drive.google.com') {
    return {
      valid: false,
      folderId: null,
      error: "This doesn't look like a Google Drive folder link. Please check the link and try again.",
    };
  }

  if (
    parsed.pathname.includes('/file/d/') ||
    parsed.pathname.includes('/uc') ||
    parsed.pathname.includes('/thumbnail')
  ) {
    return {
      valid: false,
      folderId: null,
      error: 'This link opens a single photo. Please copy the link to the folder containing your photos instead.',
    };
  }

  // Pattern 1: /drive/folders/<ID> or /drive/u/0/folders/<ID> or /drive/mobile/folders/<ID>
  const folderMatch = parsed.pathname.match(/\/folders\/([a-zA-Z0-9_-]{10,64})/);
  if (folderMatch && folderMatch[1]) {
    return { valid: true, folderId: folderMatch[1] };
  }

  // Pattern 2: /open?id=<ID> or ?id=<ID>
  const queryId = parsed.searchParams.get('id');
  if (queryId && /^[a-zA-Z0-9_-]{10,64}$/.test(queryId)) {
    return { valid: true, folderId: queryId };
  }

  return {
    valid: false,
    folderId: null,
    error: "This doesn't look like a Google Drive folder link. Please check the link and try again.",
  };
}

/**
 * Generates a URL-safe slug from an event name.
 */
export function slugifyEventName(name: string): string {
  const normalized = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
  return normalized.slice(0, 72) || 'untitled-gallery';
}

/**
 * Generates a hard-to-guess shareable slug for new unlisted galleries while keeping it human-readable.
 */
export function generateShareableSlug(name: string, randomSuffix?: string): string {
  const base = slugifyEventName(name).slice(0, 56);
  let suffix = (randomSuffix || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8);
  if (!suffix) {
    const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
    const bytes = new Uint8Array(8);
    if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
      globalThis.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i += 1) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    for (let i = 0; i < bytes.length; i += 1) {
      suffix += alphabet[bytes[i] % alphabet.length];
    }
  }
  return `${base}-${suffix}`;
}

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/.test(slug);
}

export function isGalleryExpired(expiresAt: string, now: Date = new Date()): boolean {
  const expiryMs = Date.parse(expiresAt);
  if (Number.isNaN(expiryMs)) return false;
  return expiryMs < now.getTime();
}

export function daysUntilExpiration(expiresAt: string, now: Date = new Date()): number {
  const expiryMs = Date.parse(expiresAt);
  if (Number.isNaN(expiryMs)) return 0;
  return Math.ceil((expiryMs - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function addDaysIso(days: number, from: Date = new Date()): string {
  const d = new Date(from.getTime() + days * 24 * 60 * 60 * 1000);
  return d.toISOString();
}

/**
 * Splits a list of media items into bounded ZIP batches respecting both max file count and max total bytes.
 */
export function splitIntoZipBatches<T extends { sizeBytes: number }>(
  items: T[],
  maxFiles: number = 50,
  maxBytes: number = 250 * 1024 * 1024,
): T[][] {
  if (items.length === 0) return [];
  const safeMaxFiles = Math.max(1, maxFiles);
  const safeMaxBytes = Math.max(1024 * 1024, maxBytes);

  const batches: T[][] = [];
  let current: T[] = [];
  let currentBytes = 0;

  for (const item of items) {
    const itemSize = Math.max(0, item.sizeBytes || 0);
    const exceedsFiles = current.length >= safeMaxFiles;
    const exceedsBytes = current.length > 0 && currentBytes + itemSize > safeMaxBytes;

    if (exceedsFiles || exceedsBytes) {
      batches.push(current);
      current = [];
      currentBytes = 0;
    }

    current.push(item);
    currentBytes += itemSize;
  }

  if (current.length > 0) {
    batches.push(current);
  }

  return batches;
}

/**
 * Builds an RFC-4180 compliant CSV string of favorited filenames for studio culling workflows.
 */
export function buildFavoritesCsv(
  rows: Array<{ filename: string; galleryName: string; guestName?: string; submittedAt?: string }>,
): string {
  const escapeCell = (val: string): string => {
    const str = String(val ?? '');
    // Prevent CSV formula injection when opened in Excel/Sheets
    const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    if (/[",\n\r]/.test(neutralized)) {
      return `"${neutralized.replace(/"/g, '""')}"`;
    }
    return neutralized;
  };

  const header = ['Filename', 'Gallery', 'Guest', 'Submitted At'].join(',');
  const body = rows.map((row) =>
    [
      escapeCell(row.filename),
      escapeCell(row.galleryName),
      escapeCell(row.guestName || 'Anonymous guest'),
      escapeCell(row.submittedAt || ''),
    ].join(','),
  );

  return [header, ...body].join('\n');
}

/**
 * Normalizes a Public Base URL, unwrapping accidental Google redirect wrappers
 * (e.g. https://www.google.com/url?sa=E&q=...) and trimming trailing slashes.
 */
export function normalizePublicBaseUrl(rawUrl: string): string {
  let candidate = (rawUrl || '').trim().replace(/^["']|["']$/g, '').trim();
  if (!candidate) return '';

  try {
    let parsed = new URL(candidate);
    if (
      (parsed.hostname === 'www.google.com' || parsed.hostname === 'google.com') &&
      parsed.pathname === '/url'
    ) {
      const target = parsed.searchParams.get('q') || parsed.searchParams.get('url');
      if (target) {
        candidate = target.trim();
        parsed = new URL(candidate);
      }
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    return `${parsed.origin}${cleanPath}`;
  } catch {
    return '';
  }
}

export const DEFAULT_PUBLIC_GALLERY_BASE_URL = 'https://piclaya.com';

/**
 * Returns true if the URL points to the legacy Paper Gallery Drive Vercel hostname
 * that should be replaced with the canonical Piclaya domain (https://piclaya.com).
 */
export function isLegacyPublicGalleryHost(rawUrl: string): boolean {
  const normalized = normalizePublicBaseUrl(rawUrl || '');
  if (!normalized) return false;
  try {
    const hostname = new URL(normalized).hostname.toLowerCase();
    return (
      hostname === 'paper-gallery-drive.vercel.app' ||
      hostname.endsWith('.paper-gallery-drive.vercel.app') ||
      (hostname.endsWith('.vercel.app') &&
        (hostname.includes('paper-gallery') || hostname.includes('paper-drive')))
    );
  } catch {
    return false;
  }
}

export function resolvePublicGalleryBaseUrl(publicBaseUrl: string, fallbackOrigin?: string): string {
  const normalizedPrimary = normalizePublicBaseUrl(publicBaseUrl);
  if (normalizedPrimary) {
    return isLegacyPublicGalleryHost(normalizedPrimary)
      ? DEFAULT_PUBLIC_GALLERY_BASE_URL
      : normalizedPrimary;
  }

  const normalizedFallback = normalizePublicBaseUrl(fallbackOrigin || '');
  if (normalizedFallback && !isLegacyPublicGalleryHost(normalizedFallback)) {
    try {
      const hostname = new URL(normalizedFallback).hostname.toLowerCase();
      if (!hostname.endsWith('.vercel.app')) {
        return normalizedFallback;
      }
    } catch {
      // fall through to default
    }
  }

  return DEFAULT_PUBLIC_GALLERY_BASE_URL;
}

/**
 * Builds the canonical public gallery URL using the configured production Public Base URL when present,
 * defaulting to https://piclaya.com and replacing legacy paper-gallery-drive.vercel.app links.
 */
export function buildPublicGalleryUrl(publicBaseUrl: string, slug: string, fallbackOrigin?: string): string {
  const cleanSlug = encodeURIComponent(slug.trim());
  const rawBase = resolvePublicGalleryBaseUrl(publicBaseUrl, fallbackOrigin);
  return `${rawBase}/g/${cleanSlug}`;
}

export function buildInviteUrl(publicBaseUrl: string, token: string, fallbackOrigin?: string): string {
  const cleanToken = encodeURIComponent(token.trim());
  const rawBase = resolvePublicGalleryBaseUrl(publicBaseUrl, fallbackOrigin);
  return `${rawBase}/invite/${cleanToken}`;
}

/**
 * Validates that a redirect target is a strictly internal application path (blocks open redirects).
 */
export function isSafeInternalPath(rawPath: string | null | undefined): string | null {
  if (!rawPath || typeof rawPath !== 'string') return null;
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith('/')) return null;
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return null;
  if (/[\r\n\0]/.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed, 'https://papergallery.internal');
    if (parsed.origin !== 'https://papergallery.internal') return null;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

export function normalizeEmailClient(email: string): string {
  return String(email || '').trim().toLowerCase();
}

/**
 * Validates external URLs to block javascript: and data: schemes.
 */
export function sanitizeExternalUrl(rawUrl: string | null | undefined): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unitIdx = 0;
  while (value >= 1024 && unitIdx < units.length - 1) {
    value /= 1024;
    unitIdx += 1;
  }
  return `${value >= 10 || unitIdx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[unitIdx]}`;
}

export function formatEventDate(isoDate: string): string {
  if (!isoDate) return 'Date TBD';
  const parsed = new Date(isoDate.length === 10 ? `${isoDate}T12:00:00Z` : isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed);
}

export function createDefaultDesignConfig(settings: AppSettings, coverMediaId = ''): GalleryDesignConfig {
  const isDark = settings.defaultTheme === 'dark';
  return {
    coverMediaId,
    coverStyle: 'split',
    coverFocalX: 50,
    coverFocalY: 42,
    overlayOpacity: 34,
    titleAlignment: 'left',
    coverHeight: 'standard',

    headingFont: settings.defaultHeadingFont || 'Cormorant Garamond',
    bodyFont: settings.defaultBodyFont || 'Manrope',
    headingSize: 'lg',
    bodySize: 'md',
    headingWeight: 400,
    textAlignment: 'left',
    headingColor: isDark ? '#FFFAF6' : '#142D2B',
    bodyColor: isDark ? '#D5CFC5' : '#3B5754',

    theme: settings.defaultTheme,
    backgroundColor: settings.defaultBackgroundColor || (isDark ? '#101F1E' : '#F3ECDF'),
    accentColor: settings.defaultAccentColor || '#B84634',
    imageSpacing: 'balanced',
    contentWidth: 'standard',
    showBranding: true,
    showHeader: true,
    showFooter: true,

    layout: 'masonry',

    businessName: settings.businessName,
    logoText: settings.logoText,
    logoUrl: settings.logoUrl,
    websiteUrl: settings.websiteUrl,
    facebookUrl: settings.facebookUrl,
    messengerUrl: settings.messengerUrl,
    bookingCtaEnabled: Boolean(settings.messengerUrl),
    bookingCtaLabel: 'Inquire on Messenger',
    footerMessage: settings.footerMessage,
    welcomeMessage: 'Thank you for celebrating with us. Browse, favorite, and download your keepsakes below.',
  };
}
