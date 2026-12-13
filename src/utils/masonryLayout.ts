import type { GalleryLayoutMode, GalleryStatus } from '../types/gallery';

export type CanonicalGalleryLayout = 'masonry';

export interface MasonryColumnItem<T> {
  item: T;
  index: number;
}

export interface MasonryDistributionResult<T> {
  columns: Array<Array<MasonryColumnItem<T>>>;
  columnHeights: number[];
}

/**
 * Centralized backward-compatible layout resolver.
 * Safely resolves all legacy layout modes ('editorial', 'classic', 'mosaic', 'grid', 'photostrip')
 * and any missing/unknown values to the unified 'masonry' presentation without altering saved data.
 */
export function resolveCanonicalGalleryLayout(
  _savedLayout?: GalleryLayoutMode | string | null,
): CanonicalGalleryLayout {
  return 'masonry';
}

/**
 * Computes responsive masonry column counts for the Galleries Dashboard (/galleries):
 * - Desktop (>= 1024px): 3 columns
 * - Tablet (640px–1023px): 2 columns
 * - Mobile (< 640px): 1 column
 */
export function getDashboardMasonryColumns(widthPx: number): number {
  if (widthPx >= 1024) return 3;
  if (widthPx >= 640) return 2;
  return 1;
}

/**
 * Computes responsive masonry column counts for Public Client Galleries (/g/:slug) and Previews:
 * Default (density = 0):
 * - Desktop (>= 1200px): 5 masonry columns
 * - Tablet (768px–1199px): 3 masonry columns
 * - Mobile (< 768px): 2 masonry columns
 *
 * Density adjustments adjust column count / thumbnail size only (never switch layout type):
 * - density = -1 (smaller thumbnails): +1 column
 * - density = 0 (default): 5 / 3 / 2
 * - density = 1 (larger thumbnails): -1 column
 * - density = 2 (extra large thumbnails): -2 columns
 */
export function getPublicGalleryMasonryColumns(
  widthPx: number,
  density: -1 | 0 | 1 | 2 = 0,
): number {
  let base: number;
  if (widthPx >= 1200) {
    base = 5;
  } else if (widthPx >= 768) {
    base = 3;
  } else {
    base = 2;
  }

  const adjusted = base - density;
  const minCols = widthPx < 768 ? 1 : 2;
  const maxCols = widthPx >= 1200 ? 6 : widthPx >= 768 ? 4 : 3;
  return Math.max(minCols, Math.min(maxCols, adjusted));
}

/**
 * Computes a normalized natural aspect ratio (width / height) for an image or photostrip.
 * Preserves natural vertical portraits, wide landscapes, squares, and tall 2×6 photobooth strips
 * while guarding against missing/zero/extreme metadata.
 */
export function getNormalizedAspectRatio(
  width?: number | null,
  height?: number | null,
  isPhotostrip = false,
): number {
  if (isPhotostrip) {
    if (width && height && width > 0 && height > 0) {
      const ratio = width / height;
      return Math.max(0.26, Math.min(0.55, ratio));
    }
    return 1 / 3; // Classic 2×6 uncut vertical photobooth strip
  }

  if (width && height && width > 0 && height > 0) {
    const ratio = width / height;
    return Math.max(0.32, Math.min(3.2, ratio));
  }

  return 4 / 3;
}

/**
 * Deterministic shortest-column masonry distribution algorithm.
 * Places items in order into the currently shortest column so:
 * - Sort order flows naturally left-to-right across the top
 * - Column heights remain balanced even with mixed portraits, landscapes, and photostrips
 * - Appending paginated items never reshuffles earlier placements
 */
export function distributeMasonryColumns<T>(
  items: readonly T[],
  columnCount: number,
  getHeightWeight: (item: T, index: number) => number,
): MasonryDistributionResult<T> {
  const safeCols = Math.max(1, Math.floor(columnCount));
  const columns: Array<Array<MasonryColumnItem<T>>> = Array.from({ length: safeCols }, () => []);
  const columnHeights = Array.from({ length: safeCols }, () => 0);

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    let shortestCol = 0;
    for (let c = 1; c < safeCols; c++) {
      if (columnHeights[c] < columnHeights[shortestCol]) {
        shortestCol = c;
      }
    }

    const rawWeight = getHeightWeight(item, i);
    const weight = Number.isFinite(rawWeight) && rawWeight > 0 ? rawWeight : 1;
    columns[shortestCol].push({ item, index: i });
    columnHeights[shortestCol] += weight;
  }

  return { columns, columnHeights };
}

/**
 * Estimates relative vertical height weight for a dashboard gallery card
 * (cover aspect ratio height + fixed metadata/footer height weight).
 */
export function getDashboardCardHeightWeight(
  coverWidth?: number | null,
  coverHeight?: number | null,
  isPhotostrip = false,
): number {
  const ratio = getNormalizedAspectRatio(coverWidth, coverHeight, isPhotostrip);
  // Clamp dashboard cover aspect ratio slightly so ultra-tall covers don't overwhelm the card
  const clampedCoverRatio = Math.max(0.62, Math.min(1.85, ratio));
  const imageHeightWeight = 1 / clampedCoverRatio;
  const cardBodyWeight = 0.52; // Title, metadata, stats, footer
  return imageHeightWeight + cardBodyWeight;
}

export interface ExpirationDisplay {
  label: string;
  tone: 'normal' | 'warning' | 'expired';
  daysRemaining: number | null;
}

/**
 * Formats relative expiration status for gallery dashboard cards.
 * - Never displays negative days
 * - Clearly highlights galleries approaching expiration (<= 14 days) or already expired
 * - Handles galleries without an expiration date gracefully
 */
export function formatGalleryExpiration(
  expiresAt?: string | null,
  status?: GalleryStatus,
  nowMs: number = Date.now(),
): ExpirationDisplay {
  if (status === 'archived') {
    return { label: 'Archived', tone: 'normal', daysRemaining: null };
  }

  if (!expiresAt || !expiresAt.trim()) {
    return { label: 'No expiry', tone: 'normal', daysRemaining: null };
  }

  const parsedMs = Date.parse(expiresAt);
  if (Number.isNaN(parsedMs)) {
    return { label: 'No expiry', tone: 'normal', daysRemaining: null };
  }

  const diffMs = parsedMs - nowMs;
  if (diffMs <= 0 || status === 'expired') {
    return { label: 'Expired', tone: 'expired', daysRemaining: 0 };
  }

  const days = Math.max(1, Math.ceil(diffMs / 86_400_000));
  return {
    label: days === 1 ? '1 day left' : `${days} days left`,
    tone: days <= 14 ? 'warning' : 'normal',
    daysRemaining: days,
  };
}

/**
 * Formats a short, clean event date matching the Piclaya dashboard card metadata (e.g., "Dec 6, 2026").
 */
export function formatShortEventDate(isoDate?: string | null): string {
  if (!isoDate || !isoDate.trim()) return '';
  const trimmed = isoDate.trim();
  const parsed = new Date(trimmed.length === 10 ? `${trimmed}T12:00:00Z` : trimmed);
  if (Number.isNaN(parsed.getTime())) return trimmed;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed);
}

/**
 * Extracts 1–2 uppercase initials from a user's full name or email for the circular profile avatar.
 */
export function getUserInitials(fullName?: string | null, email?: string | null): string {
  const cleanedName = (fullName || '').trim();
  if (cleanedName) {
    const parts = cleanedName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return cleanedName.slice(0, 2).toUpperCase();
  }
  const cleanedEmail = (email || '').trim();
  if (cleanedEmail) {
    return cleanedEmail.slice(0, 2).toUpperCase();
  }
  return 'ME';
}
