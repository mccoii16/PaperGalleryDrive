import type {
  CoverStyle,
  GalleryDesignConfig,
  GalleryLayoutMode,
} from '../types/gallery';
import {
  resolveGalleryTheme,
  type DensityLevel,
  type ResolvedGalleryTheme,
} from './galleryGridUtils';
import { getPublicGalleryMasonryColumns } from './masonryLayout';
import { getFontSpec, resolveCuratedFontStack } from './galleryFonts';
import { applyBrandColorOverridesToTheme } from './brandingEngine';

export const STUDIO_DESIGN_VERSION = 2 as const;

export const VALID_GALLERY_LAYOUTS: readonly GalleryLayoutMode[] = [
  'masonry',
  'grid',
  'justified',
  'minimal',
  'editorial',
  'spotlight',
  'mosaic',
  'classic',
  'photostrip',
] as const;

export interface StudioLayoutOption {
  id: GalleryLayoutMode;
  label: string;
  description: string;
}

export const STUDIO_LAYOUT_OPTIONS: readonly StudioLayoutOption[] = [
  {
    id: 'masonry',
    label: 'Masonry',
    description: 'Natural aspect ratios in balanced columns',
  },
  {
    id: 'editorial',
    label: 'Editorial',
    description: 'Spacious magazine rhythm with lead frames',
  },
  {
    id: 'mosaic',
    label: 'Mosaic',
    description: 'Dynamic featured spans & crisp alignment',
  },
  {
    id: 'classic',
    label: 'Classic Grid',
    description: 'Uniform 4:3 frames with structured balance',
  },
  {
    id: 'photostrip',
    label: 'Photostrip',
    description: 'Uncut portrait & booth-strip showcase',
  },
] as const;

export const STUDIO_LIGHT_CANVAS_SWATCHES = [
  { label: 'Pure White', hex: '#FFFFFF' },
  { label: 'Studio Alabaster', hex: '#FAF9FF' },
  { label: 'Warm Paper', hex: '#F9F8F5' },
  { label: 'Soft Linen', hex: '#F3EEE6' },
  { label: 'Cool Mist', hex: '#F2F4F8' },
] as const;

export const STUDIO_DARK_CANVAS_SWATCHES = [
  { label: 'Obsidian', hex: '#111114' },
  { label: 'Editorial Charcoal', hex: '#141413' },
  { label: 'Deep Slate', hex: '#12151C' },
  { label: 'Warm Espresso', hex: '#1A1614' },
  { label: 'Forest Ink', hex: '#101C1A' },
] as const;

export const STUDIO_INK_SWATCHES = [
  { label: 'Graphite', hex: '#111114' },
  { label: 'Charcoal', hex: '#27272E' },
  { label: 'Warm Slate', hex: '#57534E' },
  { label: 'Muted Cool', hex: '#64646E' },
  { label: 'Soft Ivory', hex: '#F7F7FA' },
  { label: 'Silver Mist', hex: '#B5B5C2' },
] as const;

export const STUDIO_ACCENT_SWATCHES = [
  { label: 'Piclaya Violet', hex: '#7020F8' },
  { label: 'Obsidian', hex: '#111114' },
  { label: 'Terracotta', hex: '#B84634' },
  { label: 'Deep Pine', hex: '#195451' },
  { label: 'Rosewood', hex: '#A85572' },
  { label: 'Champagne Gold', hex: '#9A7440' },
] as const;

/**
 * Returns true when the gallery has explicitly opted into Gallery Design Studio v2 rendering.
 * Existing published galleries with undefined or 1 retain classic v1 behavior unchanged.
 */
export function isStudioDesignActive(config: Pick<GalleryDesignConfig, 'designVersion'>): boolean {
  return config.designVersion === STUDIO_DESIGN_VERSION;
}

/**
 * Resolves a CSS font-family stack for configured gallery heading/body fonts.
 */
export function resolveGalleryFontFamily(
  font?: GalleryDesignConfig['headingFont'] | GalleryDesignConfig['bodyFont'] | string,
): string {
  return resolveCuratedFontStack(font);
}

export function parseHexColor(raw: string | undefined | null): [number, number, number] | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    return [r, g, b];
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    return [r, g, b];
  }
  return null;
}

export function normalizeHexColor(raw: string | undefined | null, fallback: string): string {
  const rgb = parseHexColor(raw);
  if (!rgb) return fallback;
  return `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

export function getRelativeLuminance(hex: string): number {
  const rgb = parseHexColor(hex);
  if (!rgb) return 0.5;
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = getRelativeLuminance(hexA);
  const lumB = getRelativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

export function isDarkColor(hex: string): boolean {
  return getRelativeLuminance(hex) < 0.28;
}

export function getContrastingInk(bgHex: string): '#111114' | '#FFFFFF' {
  return getRelativeLuminance(bgHex) > 0.42 ? '#111114' : '#FFFFFF';
}

export function hexToRgba(hex: string, alpha: number, fallback: string): string {
  const rgb = parseHexColor(hex);
  if (!rgb) return fallback;
  const clamped = Math.max(0, Math.min(1, alpha));
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${clamped})`;
}

export function mixHex(hexA: string, hexB: string, weightB: number): string {
  const a = parseHexColor(hexA);
  const b = parseHexColor(hexB);
  if (!a || !b) return hexA;
  const t = Math.max(0, Math.min(1, weightB));
  const r = Math.round(a[0] * (1 - t) + b[0] * t);
  const g = Math.round(a[1] * (1 - t) + b[1] * t);
  const bl = Math.round(a[2] * (1 - t) + b[2] * t);
  return `#${[r, g, bl].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Version-aware theme resolver:
 * - v1 (classic): delegates verbatim to resolveGalleryTheme(config) so existing published galleries never shift.
 * - v2 (studio): faithfully applies owner-selected backgroundColor, headingColor, bodyColor, accentColor, and light/dark theme.
 */
export function resolveStudioGalleryTheme(config: GalleryDesignConfig): ResolvedGalleryTheme {
  if (!isStudioDesignActive(config)) {
    return resolveGalleryTheme(config);
  }

  const isDarkThemeFlag = config.theme === 'dark';
  const rawBg = (config.backgroundColor || '').trim();
  const pageBg = parseHexColor(rawBg) ? rawBg : isDarkThemeFlag ? '#111114' : '#FFFFFF';
  const pageIsDark = parseHexColor(pageBg) ? getRelativeLuminance(pageBg) < 0.28 : isDarkThemeFlag;

  const rawHeading = (config.headingColor || '').trim();
  const textPrimary = parseHexColor(rawHeading)
    ? rawHeading
    : pageIsDark
      ? '#F7F7FA'
      : '#111114';

  const rawBody = (config.bodyColor || '').trim();
  const textMuted = parseHexColor(rawBody)
    ? rawBody
    : pageIsDark
      ? '#A1A1AE'
      : '#64646E';

  const rawAccent = (config.accentColor || '').trim();
  const accent = parseHexColor(rawAccent)
    ? rawAccent
    : pageIsDark
      ? '#9D68FF'
      : '#7020F8';

  const surfaceBg = pageIsDark
    ? mixHex(pageBg, '#FFFFFF', 0.05)
    : mixHex(pageBg, '#111114', 0.035);

  const tilePlaceholderBg = pageIsDark
    ? mixHex(pageBg, '#FFFFFF', 0.08)
    : mixHex(pageBg, '#111114', 0.055);

  const borderSubtle = pageIsDark
    ? 'rgba(255, 255, 255, 0.14)'
    : 'rgba(17, 17, 20, 0.1)';

  const toolbarBg = hexToRgba(
    pageBg,
    0.94,
    pageIsDark ? 'rgba(17, 17, 20, 0.94)' : 'rgba(255, 255, 255, 0.95)',
  );

  const dropdownBg = pageIsDark ? mixHex(pageBg, '#FFFFFF', 0.08) : '#FFFFFF';
  const inputBg = pageIsDark ? mixHex(pageBg, '#000000', 0.28) : mixHex(pageBg, '#111114', 0.03);
  const lightboxBg = pageIsDark ? mixHex(pageBg, '#000000', 0.38) : '#0B0B0F';
  const accentText = getContrastingInk(accent);

  const resolvedBase: ResolvedGalleryTheme = {
    isDark: pageIsDark,
    pageBg,
    surfaceBg,
    headerBg: pageBg,
    toolbarBg,
    textPrimary,
    textMuted,
    borderSubtle,
    accent,
    accentText,
    primaryBtnBg: accent,
    primaryBtnText: accentText,
    tilePlaceholderBg,
    dropdownBg,
    inputBg,
    lightboxBg,
    activeCollectionAccent: accent,
    linkAccent: accent,
    selectedAccent: accent,
    decorativeAccent: accent,
  };

  return applyBrandColorOverridesToTheme(resolvedBase, config);
}

export interface CoverPresentation {
  isStudio: boolean;
  style: CoverStyle;
  heightKey: 'compact' | 'standard' | 'cinema';
  minHeightCss: string;
  titleAlignment: 'left' | 'center' | 'right';
  overlayOpacityPct: number;
  scrimAlpha: number;
  focalX: number;
  focalY: number;
  headingFontFamily: string;
  bodyFontFamily: string;
  headingFontSizeCss: string;
  headingFontWeight: number;
  bodyFontSizePx: number;
  isCompactViewport: boolean;
}

/**
 * Resolves all cover styling properties for both v1 (classic) and v2 (studio) modes.
 * Notably handles overlayOpacity === 0 accurately (never coerced via `||`).
 */
export function resolveCoverPresentation(
  config: GalleryDesignConfig,
  containerWidth = 1280,
): CoverPresentation {
  const isStudio = isStudioDesignActive(config);
  const isCompactViewport = containerWidth < 720;

  const rawOpacity =
    typeof config.overlayOpacity === 'number' && Number.isFinite(config.overlayOpacity)
      ? config.overlayOpacity
      : 32;
  const overlayOpacityPct = Math.max(0, Math.min(75, Math.round(rawOpacity)));

  const focalX =
    typeof config.coverFocalX === 'number' && Number.isFinite(config.coverFocalX)
      ? Math.max(0, Math.min(100, config.coverFocalX))
      : 50;
  const focalY =
    typeof config.coverFocalY === 'number' && Number.isFinite(config.coverFocalY)
      ? Math.max(0, Math.min(100, config.coverFocalY))
      : 42;

  if (!isStudio) {
    return {
      isStudio: false,
      style: 'fullscreen',
      heightKey: 'standard',
      minHeightCss: 'clamp(240px, 22vw, 360px)',
      titleAlignment: 'left',
      overlayOpacityPct,
      scrimAlpha: Math.min(0.88, 0.72 + Math.max(0, Math.min(0.22, ((overlayOpacityPct || 32) - 30) / 250))),
      focalX,
      focalY,
      headingFontFamily: 'var(--font-sans)',
      bodyFontFamily: 'var(--font-sans)',
      headingFontSizeCss: 'clamp(1.75rem, 3.75vw, 3.375rem)',
      headingFontWeight: 700,
      bodyFontSizePx: 14,
      isCompactViewport,
    };
  }

  const style: CoverStyle =
    config.coverStyle === 'split' || config.coverStyle === 'minimal' || config.coverStyle === 'fullscreen'
      ? config.coverStyle
      : 'fullscreen';

  const heightKey: 'compact' | 'standard' | 'cinema' =
    config.coverHeight === 'compact' || config.coverHeight === 'cinema' || config.coverHeight === 'standard'
      ? config.coverHeight
      : 'standard';

  let minHeightCss: string;
  if (style === 'minimal') {
    minHeightCss =
      heightKey === 'compact'
        ? '148px'
        : heightKey === 'cinema'
          ? '260px'
          : '196px';
  } else if (style === 'split') {
    minHeightCss = isCompactViewport
      ? 'auto'
      : heightKey === 'compact'
        ? '320px'
        : heightKey === 'cinema'
          ? '560px'
          : '430px';
  } else {
    minHeightCss =
      heightKey === 'compact'
        ? isCompactViewport
          ? '220px'
          : '270px'
        : heightKey === 'cinema'
          ? isCompactViewport
            ? '420px'
            : '600px'
          : isCompactViewport
            ? '300px'
            : '430px';
  }

  const titleAlignment: 'left' | 'center' | 'right' =
    config.titleAlignment === 'center' || config.titleAlignment === 'right' || config.titleAlignment === 'left'
      ? config.titleAlignment
      : 'left';

  const headingSize = config.headingSize || 'lg';
  const isSerif = getFontSpec(config.headingFont).category !== 'sans';
  const headingFontSizeCss =
    headingSize === 'sm'
      ? isCompactViewport
        ? isSerif
          ? '1.85rem'
          : '1.5rem'
        : isSerif
          ? '2.35rem'
          : '1.9rem'
      : headingSize === 'md'
        ? isCompactViewport
          ? isSerif
            ? '2.2rem'
            : '1.8rem'
          : isSerif
            ? '3.1rem'
            : '2.45rem'
        : isCompactViewport
          ? isSerif
            ? '2.55rem'
            : '2.1rem'
          : isSerif
            ? '3.9rem'
            : '3.15rem';

  const headingFontWeight =
    config.headingWeight === 400 || config.headingWeight === 500 || config.headingWeight === 600
      ? config.headingWeight
      : 500;

  const bodyFontSizePx = config.bodySize === 'sm' ? 13 : 15;

  return {
    isStudio: true,
    style,
    heightKey,
    minHeightCss,
    titleAlignment,
    overlayOpacityPct,
    scrimAlpha: overlayOpacityPct / 100,
    focalX,
    focalY,
    headingFontFamily: resolveGalleryFontFamily(config.headingFont),
    bodyFontFamily: resolveGalleryFontFamily(config.bodyFont),
    headingFontSizeCss,
    headingFontWeight,
    bodyFontSizePx,
    isCompactViewport,
  };
}

/**
 * Resolves grid gap in pixels.
 * - v1: preserves existing 8 / 10 / 12 px gaps.
 * - v2: delivers distinct visual breathing room (6 / 14 / 24 px).
 */
export function resolveGallerySpacingPx(config: GalleryDesignConfig): number {
  if (!isStudioDesignActive(config)) {
    return config.imageSpacing === 'tight' ? 8 : config.imageSpacing === 'airy' ? 12 : 10;
  }
  if (typeof config.imageSpacingPx === 'number' && Number.isFinite(config.imageSpacingPx)) {
    return Math.max(0, Math.min(48, Math.round(config.imageSpacingPx)));
  }
  if (config.imageSpacing === 'tight') return 6;
  if (config.imageSpacing === 'airy') return 24;
  return 14;
}

/**
 * Resolves tile corner radius in pixels.
 * - v1: preserves existing 8px rounded corners.
 * - v2: honors imageCornerRadiusPx (0–32px, default 8px).
 */
export function resolveGalleryCornerRadiusPx(config: GalleryDesignConfig): number {
  if (!isStudioDesignActive(config)) {
    return 8;
  }
  if (
    typeof config.imageCornerRadiusPx === 'number' &&
    Number.isFinite(config.imageCornerRadiusPx)
  ) {
    return Math.max(0, Math.min(32, Math.round(config.imageCornerRadiusPx)));
  }
  return 8;
}

export interface ContentWidthResolution {
  className: string;
  maxWidthPx: number | null;
}

/**
 * Resolves the horizontal container width for the gallery grid and toolbar inner bar.
 * - v1: full-bleed w-full px-[2vw]
 * - v2: narrow (960px), standard (1340px), wide (full-bleed)
 */
export function resolveContentWidth(config: GalleryDesignConfig): ContentWidthResolution {
  if (!isStudioDesignActive(config)) {
    return { className: 'w-full px-[2vw]', maxWidthPx: null };
  }
  if (config.contentWidth === 'narrow') {
    return { className: 'w-full max-w-[960px] mx-auto px-4 sm:px-6', maxWidthPx: 960 };
  }
  if (config.contentWidth === 'standard') {
    return { className: 'w-full max-w-[1340px] mx-auto px-4 sm:px-8', maxWidthPx: 1340 };
  }
  return { className: 'w-full px-[2vw]', maxWidthPx: null };
}

/**
 * Resolves active gallery layout mode.
 * - v1: always 'masonry' (backward compatible with existing published galleries)
 * - v2: honors config.layout across all 5 existing GalleryLayoutMode values
 */
export function resolveActiveGalleryLayout(config: GalleryDesignConfig): GalleryLayoutMode {
  if (!isStudioDesignActive(config)) {
    return 'masonry';
  }
  if (VALID_GALLERY_LAYOUTS.includes(config.layout)) {
    return config.layout;
  }
  return 'masonry';
}

/**
 * Computes responsive column counts for any GalleryLayoutMode, honoring containerWidth
 * (so Desktop / Tablet / Mobile editor previews behave identically to real viewports)
 * and the guest density slider.
 */
export function computeStudioLayoutColumns(
  layout: GalleryLayoutMode,
  effectiveWidthPx: number,
  density: DensityLevel = 0,
): number {
  if (layout === 'masonry') {
    return getPublicGalleryMasonryColumns(effectiveWidthPx, density);
  }

  if (layout === 'grid') {
    const base = effectiveWidthPx >= 1024 ? 4 : effectiveWidthPx >= 640 ? 3 : 2;
    const minCols = 1;
    const maxCols = effectiveWidthPx >= 1024 ? 6 : effectiveWidthPx >= 640 ? 4 : 3;
    return Math.max(minCols, Math.min(maxCols, base - density));
  }

  if (layout === 'justified' || layout === 'minimal' || layout === 'spotlight') {
    return 1;
  }

  if (layout === 'editorial') {
    const base = effectiveWidthPx >= 960 ? 2 : 1;
    if (effectiveWidthPx < 640) return 1;
    const adjusted = base - (density >= 2 ? 1 : density === -1 ? -1 : 0);
    return Math.max(1, Math.min(3, adjusted));
  }

  if (layout === 'mosaic') {
    if (effectiveWidthPx < 600) return 2;
    if (effectiveWidthPx < 980) return Math.max(2, Math.min(4, 3 - (density > 0 ? 1 : 0)));
    const base = 4;
    return Math.max(2, Math.min(5, base - density));
  }

  if (layout === 'classic') {
    const base = effectiveWidthPx >= 1120 ? 4 : effectiveWidthPx >= 720 ? 3 : 2;
    const minCols = effectiveWidthPx < 640 ? 1 : 2;
    const maxCols = effectiveWidthPx >= 1120 ? 5 : 4;
    return Math.max(minCols, Math.min(maxCols, base - density));
  }

  // photostrip
  const base = effectiveWidthPx >= 1120 ? 4 : effectiveWidthPx >= 700 ? 3 : 2;
  const minCols = effectiveWidthPx < 640 ? 1 : 2;
  return Math.max(minCols, Math.min(5, base - density));
}

/**
 * Computes effective grid container width taking contentWidth max-width into account.
 */
export function resolveEffectiveGridWidth(
  containerWidth: number,
  config: GalleryDesignConfig,
): number {
  const { maxWidthPx } = resolveContentWidth(config);
  if (!maxWidthPx) return containerWidth;
  return Math.min(containerWidth, maxWidthPx);
}
