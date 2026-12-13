import type {
  GalleryDesignConfig,
  GalleryLayoutMode,
  PublicGalleryMediaItem,
} from '../types/gallery';

export type GalleryViewLayout = 'grid' | 'editorial' | 'mosaic' | 'photostrip';
export type GallerySortOption = 'order' | 'newest' | 'oldest' | 'filename';
export type DensityLevel = -1 | 0 | 1 | 2;

export const PICLAYA_MARK_ASSET = '/assets/aistudio/Piclaya-Mark_424b7879.png';
export const PICLAYA_LOGO_ASSET = '/assets/aistudio/Piclaya-Logo_ec9d428b.png';

const LEGACY_LIGHT_BG = new Set(['#f9f8f5', '#f7f6f2', '#f3ecdf', '#f7f1e7', '#faf9ff']);
const LEGACY_DARK_BG = new Set(['#101f1e', '#101d17', '#141413', '#101014']);
const LEGACY_LIGHT_HEADING = new Set(['#191919', '#171717', '#142d2b', '#201d1a']);
const LEGACY_DARK_HEADING = new Set(['#fffaf6', '#fffbf5', '#f9f8f5']);
const LEGACY_LIGHT_BODY = new Set(['#57534e', '#6e6a67', '#4e4842', '#3b5754', '#554f47']);
const LEGACY_DARK_BODY = new Set(['#d5cfc5', '#cfc8bc', '#b5b0ac']);
const LEGACY_ACCENT = new Set(['#b98094', '#f3d5de', '#d9b7c0', '#b84634', '#a33f30']);

export interface ResolvedGalleryTheme {
  isDark: boolean;
  pageBg: string;
  surfaceBg: string;
  headerBg: string;
  toolbarBg: string;
  textPrimary: string;
  textMuted: string;
  borderSubtle: string;
  accent: string;
  primaryBtnBg: string;
  primaryBtnText: string;
  tilePlaceholderBg: string;
}

/**
 * Resolves the clean Piclaya gallery palette (white, #111114 text, #7020F8 accent, or dark mode)
 * while respecting any non-legacy custom colors explicitly chosen by the gallery owner.
 */
export function resolveGalleryTheme(config: GalleryDesignConfig): ResolvedGalleryTheme {
  const isDark = config.theme === 'dark';
  const rawBg = (config.backgroundColor || '').trim().toLowerCase();
  const rawHeading = (config.headingColor || '').trim().toLowerCase();
  const rawBody = (config.bodyColor || '').trim().toLowerCase();
  const rawAccent = (config.accentColor || '').trim().toLowerCase();

  const pageBg = isDark
    ? !rawBg || LEGACY_DARK_BG.has(rawBg)
      ? '#111114'
      : config.backgroundColor
    : !rawBg || LEGACY_LIGHT_BG.has(rawBg)
      ? '#FFFFFF'
      : config.backgroundColor;

  const textPrimary = isDark
    ? !rawHeading || LEGACY_DARK_HEADING.has(rawHeading)
      ? '#F7F7FA'
      : config.headingColor
    : !rawHeading || LEGACY_LIGHT_HEADING.has(rawHeading)
      ? '#111114'
      : config.headingColor;

  const textMuted = isDark
    ? !rawBody || LEGACY_DARK_BODY.has(rawBody)
      ? '#A1A1AE'
      : config.bodyColor
    : !rawBody || LEGACY_LIGHT_BODY.has(rawBody)
      ? '#64646E'
      : config.bodyColor;

  const accent = !rawAccent || LEGACY_ACCENT.has(rawAccent)
    ? isDark
      ? '#9D68FF'
      : '#7020F8'
    : config.accentColor;

  return {
    isDark,
    pageBg,
    surfaceBg: isDark ? '#18181D' : '#F7F7FA',
    headerBg: pageBg,
    toolbarBg: isDark ? 'rgba(17, 17, 20, 0.94)' : 'rgba(255, 255, 255, 0.95)',
    textPrimary,
    textMuted,
    borderSubtle: isDark ? 'rgba(255, 255, 255, 0.11)' : '#E8E8EE',
    accent,
    primaryBtnBg: isDark ? '#FFFFFF' : '#111114',
    primaryBtnText: isDark ? '#111114' : '#FFFFFF',
    tilePlaceholderBg: isDark ? '#1D1D24' : '#F2F2F6',
  };
}

/**
 * Computes the responsive grid column count for a given container/viewport width and density offset.
 * Default (density = 0):
 * - >= 1200px: 5 columns (exact, including wide monitors)
 * - 900–1199px: 4 columns
 * - 640–899px: 3 columns
 * - < 640px: 2 columns
 */
export function computeGridColumns(widthPx: number, density: DensityLevel = 0): number {
  let base: number;
  if (widthPx >= 1200) {
    base = 5;
  } else if (widthPx >= 900) {
    base = 4;
  } else if (widthPx >= 640) {
    base = 3;
  } else {
    base = 2;
  }

  // density: -1 = denser (+1 col), 0 = default, 1 = larger (-1 col), 2 = extra large (-2 cols)
  const adjusted = base - density;
  const minCols = widthPx < 640 ? 1 : 2;
  const maxCols = widthPx >= 1200 ? 6 : widthPx >= 900 ? 5 : widthPx >= 640 ? 4 : 3;
  return Math.max(minCols, Math.min(maxCols, adjusted));
}

/**
 * Maps saved GalleryLayoutMode to the initial guest view layout without mutating saved data.
 * - Uncut photostrips stay in 'photostrip'.
 * - On public galleries, standard/legacy masonry/editorial defaults open in the 5-column 'grid'
 *   while retaining Editorial and Masonry in the View menu.
 * - In the editor live preview, 'classic' maps to 'grid' and other layouts reflect the selected style.
 */
export function resolveInitialGuestLayout(
  savedLayout: GalleryLayoutMode,
  isPreview = false,
): GalleryViewLayout {
  if (savedLayout === 'photostrip') return 'photostrip';
  if (isPreview) {
    return savedLayout === 'classic' ? 'grid' : savedLayout;
  }
  return 'grid';
}

/**
 * Computes per-tile entrance stagger delay: 45ms per tile, capped at 225ms.
 * Always 0ms when prefers-reduced-motion is active.
 */
export function computeTileRevealDelayMs(
  visibleIndex: number,
  reducedMotion = false,
): number {
  if (reducedMotion || visibleIndex <= 0) return 0;
  return Math.min(225, Math.floor(visibleIndex) * 45);
}

export interface TileFraming {
  objectFit: 'cover' | 'contain';
  objectPosition: string;
}

/**
 * Determines optimal thumbnail framing:
 * - Standard photos use object-fit: cover.
 * - Portraits get a gentle upper bias (50% 24%) so faces and heads are framed cleanly.
 * - Uncut photostrips or extreme wide panoramas (> 2.35:1) use object-fit: contain.
 */
export function getTileFraming(item: Pick<PublicGalleryMediaItem, 'width' | 'height' | 'isPhotostrip'>): TileFraming {
  if (item.isPhotostrip) {
    return { objectFit: 'contain', objectPosition: '50% 50%' };
  }
  const w = item.width || 0;
  const h = item.height || 0;
  if (w > 0 && h > 0) {
    const ratio = w / h;
    if (ratio >= 2.35) {
      return { objectFit: 'contain', objectPosition: '50% 50%' };
    }
    if (ratio < 0.95) {
      // Portrait — slight upper bias for faces/portraits
      return { objectFit: 'cover', objectPosition: '50% 24%' };
    }
  }
  return { objectFit: 'cover', objectPosition: '50% 42%' };
}

/**
 * Sorts gallery media deterministically without mutating the input array.
 */
export function sortGalleryMedia(
  items: PublicGalleryMediaItem[],
  sortBy: GallerySortOption,
): PublicGalleryMediaItem[] {
  const copy = [...items];
  switch (sortBy) {
    case 'newest':
      return copy.sort((a, b) => {
        const ta = Date.parse(a.takenAt || '') || 0;
        const tb = Date.parse(b.takenAt || '') || 0;
        return tb - ta || a.sortOrder - b.sortOrder;
      });
    case 'oldest':
      return copy.sort((a, b) => {
        const ta = Date.parse(a.takenAt || '') || 0;
        const tb = Date.parse(b.takenAt || '') || 0;
        return ta - tb || a.sortOrder - b.sortOrder;
      });
    case 'filename':
      return copy.sort((a, b) =>
        a.filename.localeCompare(b.filename, undefined, { numeric: true, sensitivity: 'base' }),
      );
    case 'order':
    default:
      return copy.sort((a, b) => a.sortOrder - b.sortOrder);
  }
}

/**
 * Checks whether a gallery date string is valid and non-empty (so empty metadata can be omitted).
 */
export function hasValidEventDate(isoDate?: string | null): boolean {
  if (!isoDate || !isoDate.trim()) return false;
  const trimmed = isoDate.trim();
  const parsed = new Date(trimmed.length === 10 ? `${trimmed}T12:00:00Z` : trimmed);
  return !Number.isNaN(parsed.getTime());
}

/**
 * Computes the centered target display rectangle inside a viewport for an uncropped lightbox image.
 */
export function computeLightboxTargetRect(
  viewportWidth: number,
  viewportHeight: number,
  naturalWidth: number,
  naturalHeight: number,
  topInset = 68,
  bottomInset = 32,
  sideInset = 64,
): { left: number; top: number; width: number; height: number } {
  const availW = Math.max(160, viewportWidth - sideInset * 2);
  const availH = Math.max(160, viewportHeight - topInset - bottomInset);
  const nw = naturalWidth > 0 ? naturalWidth : 4;
  const nh = naturalHeight > 0 ? naturalHeight : 3;
  const scale = Math.min(availW / nw, availH / nh);
  const width = Math.round(nw * scale);
  const height = Math.round(nh * scale);
  const left = Math.round((viewportWidth - width) / 2);
  const top = Math.round(topInset + (availH - height) / 2);
  return { left, top, width, height };
}
