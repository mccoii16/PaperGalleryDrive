import type {
  EditorialEmphasis,
  EditorialImageDisplay,
  EditorialStyle,
  GalleryDesignConfig,
  GalleryLayoutConfig,
  GalleryLayoutMode,
  GalleryWidthPreset,
  Phase4ALayoutType,
  PhotoBorderThickness,
  PhotoShadowStyle,
  SpotlightAlignment,
  SpotlightFrequency,
  SpotlightSupportingLayout,
  SpotlightWidthPreset,
  StudioGalleryLayoutType,
  UniformGridAspectRatio,
  UniformGridImageFit,
} from '../types/gallery';
import type { DensityLevel, ResolvedGalleryTheme } from './galleryGridUtils';
import {
  computeStudioLayoutColumns,
  isStudioDesignActive,
  parseHexColor,
  resolveActiveGalleryLayout,
  resolveContentWidth,
  resolveGalleryCornerRadiusPx,
  resolveGallerySpacingPx,
} from './galleryDesignStudio';
import {
  EDITORIAL_STYLE_DEFAULTS,
  resolveResponsiveSectionSpacingPx,
} from './editorialSpotlightEngine';

export interface StudioLayoutSelectorOption {
  id: StudioGalleryLayoutType;
  label: string;
  shortLabel: string;
  description: string;
}

export interface Phase4ALayoutOption {
  id: Phase4ALayoutType;
  label: string;
  shortLabel: string;
  description: string;
}

export const PHASE_4A_LAYOUT_OPTIONS: readonly Phase4ALayoutOption[] = [
  {
    id: 'masonry',
    label: 'Masonry',
    shortLabel: 'Masonry',
    description: 'Natural proportions in balanced columns',
  },
  {
    id: 'grid',
    label: 'Uniform Grid',
    shortLabel: 'Grid',
    description: 'Consistent frame ratio with clean rhythm',
  },
  {
    id: 'justified',
    label: 'Justified',
    shortLabel: 'Justified',
    description: 'Equal-height rows with natural widths',
  },
  {
    id: 'minimal',
    label: 'Minimal',
    shortLabel: 'Minimal',
    description: 'Spacious single-column fine-art flow',
  },
] as const;

export const STUDIO_GALLERY_LAYOUT_OPTIONS: readonly StudioLayoutSelectorOption[] = [
  ...PHASE_4A_LAYOUT_OPTIONS,
  {
    id: 'editorial',
    label: 'Editorial',
    shortLabel: 'Editorial',
    description: 'Magazine-inspired alternating compositions',
  },
  {
    id: 'spotlight',
    label: 'Spotlight',
    shortLabel: 'Spotlight',
    description: 'Featured hero frames between supporting sets',
  },
] as const;

export const UNIFORM_GRID_ASPECT_OPTIONS: ReadonlyArray<{
  value: UniformGridAspectRatio;
  label: string;
  shortLabel: string;
  cssValue: string;
}> = [
  { value: '1:1', label: 'Square 1:1', shortLabel: '1:1', cssValue: '1 / 1' },
  { value: '4:5', label: 'Portrait 4:5', shortLabel: '4:5', cssValue: '4 / 5' },
  { value: '3:2', label: 'Landscape 3:2', shortLabel: '3:2', cssValue: '3 / 2' },
  { value: '16:9', label: 'Widescreen 16:9', shortLabel: '16:9', cssValue: '16 / 9' },
] as const;

export const GALLERY_WIDTH_OPTIONS: ReadonlyArray<{
  value: GalleryWidthPreset;
  label: string;
  maxWidthPx: number | null;
}> = [
  { value: 'full', label: 'Full', maxWidthPx: null },
  { value: 'wide', label: 'Wide', maxWidthPx: 1600 },
  { value: 'standard', label: 'Standard', maxWidthPx: 1340 },
  { value: 'narrow', label: 'Narrow', maxWidthPx: 960 },
] as const;

export const PHOTO_BORDER_OPTIONS: ReadonlyArray<{
  value: PhotoBorderThickness;
  label: string;
  widthPx: number;
}> = [
  { value: 'none', label: 'None', widthPx: 0 },
  { value: 'thin', label: 'Thin', widthPx: 1 },
  { value: 'medium', label: 'Medium', widthPx: 2 },
] as const;

export const PHOTO_SHADOW_OPTIONS: ReadonlyArray<{
  value: PhotoShadowStyle;
  label: string;
}> = [
  { value: 'none', label: 'None' },
  { value: 'subtle', label: 'Subtle' },
  { value: 'soft', label: 'Soft' },
  { value: 'elevated', label: 'Elevated' },
] as const;

export const DEFAULT_GALLERY_LAYOUT_CONFIG: Required<GalleryLayoutConfig> = {
  widthPreset: 'standard',
  desktopColumns: 4,
  tabletColumns: 3,
  mobileColumns: 2,
  outerMarginPx: 24,
  borderThickness: 'none',
  borderColorMode: 'theme',
  borderColor: '#D8D8E2',
  shadow: 'none',
  gridAspectRatio: '4:5',
  gridImageFit: 'fill',
  justifiedRowHeightPx: 260,
  minimalMaxWidthPx: 880,
  editorialStyle: 'balanced',
  editorialEmphasis: 'moderate',
  editorialSectionSpacingPx: EDITORIAL_STYLE_DEFAULTS.balanced.sectionSpacingPx,
  editorialImageDisplay: 'preserve',
  spotlightFrequency: 6,
  spotlightWidth: 'full',
  spotlightAlignment: 'center',
  spotlightSupportingLayout: 'masonry',
  spotlightStartWithSpotlight: true,
  spotlightSpacingPx: 48,
};

export function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function isPhase4ALayout(layout: GalleryLayoutMode): layout is Phase4ALayoutType {
  return (
    layout === 'masonry' ||
    layout === 'grid' ||
    layout === 'justified' ||
    layout === 'minimal'
  );
}

export function isStudioSelectorLayout(layout: GalleryLayoutMode): layout is StudioGalleryLayoutType {
  return (
    isPhase4ALayout(layout) ||
    layout === 'editorial' ||
    layout === 'spotlight'
  );
}

export function getLayoutDisplayLabel(layout: GalleryLayoutMode): string {
  switch (layout) {
    case 'masonry':
      return 'Masonry';
    case 'grid':
      return 'Uniform Grid';
    case 'justified':
      return 'Justified';
    case 'minimal':
      return 'Minimal';
    case 'editorial':
      return 'Editorial';
    case 'spotlight':
      return 'Spotlight';
    case 'mosaic':
      return 'Mosaic';
    case 'classic':
      return 'Classic Grid';
    case 'photostrip':
      return 'Photostrip';
    default:
      return 'Masonry';
  }
}

export function resolveWidthPresetFromConfig(config: GalleryDesignConfig): GalleryWidthPreset {
  const preset = config.layoutConfig?.widthPreset;
  if (preset === 'full' || preset === 'wide' || preset === 'standard' || preset === 'narrow') {
    return preset;
  }
  if (config.contentWidth === 'narrow') return 'narrow';
  if (config.contentWidth === 'standard') return 'standard';
  return 'full';
}

export function normalizeGalleryLayoutConfig(
  config: GalleryDesignConfig,
): Required<GalleryLayoutConfig> {
  const raw = config.layoutConfig || {};
  const widthPreset = resolveWidthPresetFromConfig(config);

  const gridAspectRatio: UniformGridAspectRatio =
    raw.gridAspectRatio === '1:1' ||
    raw.gridAspectRatio === '4:5' ||
    raw.gridAspectRatio === '3:2' ||
    raw.gridAspectRatio === '16:9'
      ? raw.gridAspectRatio
      : DEFAULT_GALLERY_LAYOUT_CONFIG.gridAspectRatio;

  const gridImageFit: UniformGridImageFit =
    raw.gridImageFit === 'fit' || raw.gridImageFit === 'fill'
      ? raw.gridImageFit
      : DEFAULT_GALLERY_LAYOUT_CONFIG.gridImageFit;

  const borderThickness: PhotoBorderThickness =
    raw.borderThickness === 'thin' || raw.borderThickness === 'medium' || raw.borderThickness === 'none'
      ? raw.borderThickness
      : DEFAULT_GALLERY_LAYOUT_CONFIG.borderThickness;

  const borderColorMode: 'theme' | 'custom' =
    raw.borderColorMode === 'custom' ? 'custom' : 'theme';

  const borderColor = parseHexColor(raw.borderColor)
    ? raw.borderColor!.trim()
    : DEFAULT_GALLERY_LAYOUT_CONFIG.borderColor;

  const shadow: PhotoShadowStyle =
    raw.shadow === 'subtle' || raw.shadow === 'soft' || raw.shadow === 'elevated' || raw.shadow === 'none'
      ? raw.shadow
      : DEFAULT_GALLERY_LAYOUT_CONFIG.shadow;

  const editorialStyle: EditorialStyle =
    raw.editorialStyle === 'asymmetric' || raw.editorialStyle === 'spacious' || raw.editorialStyle === 'balanced'
      ? raw.editorialStyle
      : DEFAULT_GALLERY_LAYOUT_CONFIG.editorialStyle;

  const editorialEmphasis: EditorialEmphasis =
    raw.editorialEmphasis === 'subtle' || raw.editorialEmphasis === 'dramatic' || raw.editorialEmphasis === 'moderate'
      ? raw.editorialEmphasis
      : DEFAULT_GALLERY_LAYOUT_CONFIG.editorialEmphasis;

  const editorialImageDisplay: EditorialImageDisplay =
    raw.editorialImageDisplay === 'fill' || raw.editorialImageDisplay === 'preserve'
      ? raw.editorialImageDisplay
      : DEFAULT_GALLERY_LAYOUT_CONFIG.editorialImageDisplay;

  const defaultEditorialSpacing = EDITORIAL_STYLE_DEFAULTS[editorialStyle].sectionSpacingPx;

  const spotlightFrequency: SpotlightFrequency =
    raw.spotlightFrequency === 4 ||
    raw.spotlightFrequency === 6 ||
    raw.spotlightFrequency === 8 ||
    raw.spotlightFrequency === 12
      ? raw.spotlightFrequency
      : DEFAULT_GALLERY_LAYOUT_CONFIG.spotlightFrequency;

  const spotlightWidth: SpotlightWidthPreset =
    raw.spotlightWidth === 'full' || raw.spotlightWidth === '85' || raw.spotlightWidth === '70'
      ? raw.spotlightWidth
      : DEFAULT_GALLERY_LAYOUT_CONFIG.spotlightWidth;

  const spotlightAlignment: SpotlightAlignment =
    raw.spotlightAlignment === 'center' ||
    raw.spotlightAlignment === 'left' ||
    raw.spotlightAlignment === 'right' ||
    raw.spotlightAlignment === 'alternating'
      ? raw.spotlightAlignment
      : DEFAULT_GALLERY_LAYOUT_CONFIG.spotlightAlignment;

  const spotlightSupportingLayout: SpotlightSupportingLayout =
    raw.spotlightSupportingLayout === 'grid' ||
    raw.spotlightSupportingLayout === 'justified' ||
    raw.spotlightSupportingLayout === 'masonry'
      ? raw.spotlightSupportingLayout
      : DEFAULT_GALLERY_LAYOUT_CONFIG.spotlightSupportingLayout;

  const spotlightStartWithSpotlight =
    typeof raw.spotlightStartWithSpotlight === 'boolean'
      ? raw.spotlightStartWithSpotlight
      : DEFAULT_GALLERY_LAYOUT_CONFIG.spotlightStartWithSpotlight;

  return {
    widthPreset,
    desktopColumns: clampNumber(raw.desktopColumns, 1, 6, DEFAULT_GALLERY_LAYOUT_CONFIG.desktopColumns),
    tabletColumns: clampNumber(raw.tabletColumns, 1, 4, DEFAULT_GALLERY_LAYOUT_CONFIG.tabletColumns),
    mobileColumns: clampNumber(raw.mobileColumns, 1, 3, DEFAULT_GALLERY_LAYOUT_CONFIG.mobileColumns),
    outerMarginPx: clampNumber(raw.outerMarginPx, 0, 80, DEFAULT_GALLERY_LAYOUT_CONFIG.outerMarginPx),
    borderThickness,
    borderColorMode,
    borderColor,
    shadow,
    gridAspectRatio,
    gridImageFit,
    justifiedRowHeightPx: clampNumber(
      raw.justifiedRowHeightPx,
      160,
      420,
      DEFAULT_GALLERY_LAYOUT_CONFIG.justifiedRowHeightPx,
    ),
    minimalMaxWidthPx: clampNumber(
      raw.minimalMaxWidthPx,
      560,
      1200,
      DEFAULT_GALLERY_LAYOUT_CONFIG.minimalMaxWidthPx,
    ),
    editorialStyle,
    editorialEmphasis,
    editorialSectionSpacingPx: clampNumber(
      raw.editorialSectionSpacingPx,
      0,
      120,
      defaultEditorialSpacing,
    ),
    editorialImageDisplay,
    spotlightFrequency,
    spotlightWidth,
    spotlightAlignment,
    spotlightSupportingLayout,
    spotlightStartWithSpotlight,
    spotlightSpacingPx: clampNumber(
      raw.spotlightSpacingPx,
      0,
      120,
      DEFAULT_GALLERY_LAYOUT_CONFIG.spotlightSpacingPx,
    ),
  };
}

export function resolveGridAspectRatioCss(aspect: UniformGridAspectRatio): string {
  const match = UNIFORM_GRID_ASPECT_OPTIONS.find((opt) => opt.value === aspect);
  return match ? match.cssValue : '4 / 5';
}

export function resolvePhotoShadowCss(
  shadow: PhotoShadowStyle,
  isDarkTheme: boolean,
): string | undefined {
  if (shadow === 'none') return undefined;
  if (isDarkTheme) {
    switch (shadow) {
      case 'subtle':
        return '0 2px 8px rgba(0, 0, 0, 0.36)';
      case 'soft':
        return '0 8px 24px -4px rgba(0, 0, 0, 0.48), 0 2px 6px rgba(0, 0, 0, 0.28)';
      case 'elevated':
        return '0 18px 40px -10px rgba(0, 0, 0, 0.65), 0 6px 14px -4px rgba(0, 0, 0, 0.42)';
      default:
        return undefined;
    }
  }
  switch (shadow) {
    case 'subtle':
      return '0 2px 8px rgba(17, 17, 20, 0.08)';
    case 'soft':
      return '0 10px 26px -6px rgba(17, 17, 20, 0.14), 0 2px 6px rgba(17, 17, 20, 0.06)';
    case 'elevated':
      return '0 20px 44px -12px rgba(17, 17, 20, 0.22), 0 6px 14px -4px rgba(17, 17, 20, 0.10)';
    default:
      return undefined;
  }
}

export interface EffectiveGalleryLayoutSettings {
  layout: GalleryLayoutMode;
  isStudio: boolean;
  /** Max container width in px, or null for full viewport width. */
  maxWidthPx: number | null;
  /** Responsive horizontal padding on each side of the gallery container (px). */
  outerMarginPx: number;
  /** Effective inner grid width available for columns/rows (px). */
  innerWidthPx: number;
  /** Gap between tiles (px). */
  gapPx: number;
  /** Vertical gap for Minimal single-column stream (px). */
  minimalGapPx: number;
  /** Tile corner radius (0-32px). */
  cornerRadiusPx: number;
  /** Responsive column count for column-based layouts. */
  columns: number;
  /** Photo border thickness in px (0, 1, or 2). */
  borderWidthPx: number;
  /** Photo border color CSS string. */
  borderColor: string | undefined;
  /** Photo shadow CSS string. */
  shadowCss: string | undefined;
  /** Uniform Grid aspect ratio CSS (e.g. '4 / 5'). */
  gridAspectRatio: UniformGridAspectRatio;
  gridAspectRatioCss: string;
  /** Uniform Grid image scaling ('fill' | 'fit'). */
  gridImageFit: UniformGridImageFit;
  /** Justified target row height adjusted for viewport & guest density (px). */
  justifiedRowHeightPx: number;
  /** Minimal layout max photograph width (px). */
  minimalMaxWidthPx: number;
  /** Phase 4B — Editorial responsive section spacing (px). */
  editorialSectionSpacingPx: number;
  /** Phase 4B — Spotlight responsive vertical spacing (px). */
  spotlightSpacingPx: number;
  /** Phase 4B — Responsive column count for Spotlight supporting Masonry/Grid groups. */
  spotlightSupportingColumns: number;
  /** Normalized raw layoutConfig for sidebar display. */
  normalizedConfig: Required<GalleryLayoutConfig>;
  /** Whether custom Studio outer margins/width overrides should apply. */
  usesCustomContainerMetrics: boolean;
}

/**
 * Resolves all active layout metrics for a given viewport/preview containerWidth.
 * Preserves Classic v1 and pre-Phase-4A Studio galleries verbatim when layoutConfig is unset.
 */
export function resolveEffectiveLayoutSettings(
  config: GalleryDesignConfig,
  theme: Pick<ResolvedGalleryTheme, 'isDark' | 'borderSubtle'>,
  containerWidth: number,
  density: DensityLevel = 0,
): EffectiveGalleryLayoutSettings {
  const isStudio = isStudioDesignActive(config);
  const layout = resolveActiveGalleryLayout(config);
  const safeContainerWidth = Math.max(280, Math.round(containerWidth || 1280));
  const normalized = normalizeGalleryLayoutConfig(config);
  const raw = config.layoutConfig;

  const rawGapPx = resolveGallerySpacingPx(config);
  // Keep spacious desktop gutters from crushing 2-column photographs on 320px–420px phones
  const gapPx = safeContainerWidth < 430 ? Math.min(rawGapPx, 16) : rawGapPx;
  const cornerRadiusPx = resolveGalleryCornerRadiusPx(config);

  // Determine container max-width & responsive outer margin
  let maxWidthPx: number | null = null;
  let outerMarginPx = 0;
  let usesCustomContainerMetrics = false;

  if (!isStudio) {
    maxWidthPx = null;
    outerMarginPx = Math.round(safeContainerWidth * 0.02);
  } else {
    const hasCustomWidth = raw?.widthPreset !== undefined;
    const hasCustomMargin = typeof raw?.outerMarginPx === 'number' && Number.isFinite(raw.outerMarginPx);
    usesCustomContainerMetrics = hasCustomWidth || hasCustomMargin;

    if (hasCustomWidth) {
      const opt = GALLERY_WIDTH_OPTIONS.find((item) => item.value === normalized.widthPreset);
      maxWidthPx = opt ? opt.maxWidthPx : 1340;
    } else {
      maxWidthPx = resolveContentWidth(config).maxWidthPx;
    }

    if (hasCustomMargin) {
      // Prevent oversized margins from crushing mobile photo widths
      const responsiveCap =
        safeContainerWidth < 520
          ? Math.min(32, Math.floor(safeContainerWidth * 0.085))
          : safeContainerWidth < 820
            ? Math.min(56, Math.floor(safeContainerWidth * 0.08))
            : 80;
      outerMarginPx = Math.min(normalized.outerMarginPx, responsiveCap);
    } else if (maxWidthPx === null) {
      outerMarginPx = Math.round(safeContainerWidth * 0.02);
    } else {
      outerMarginPx = safeContainerWidth < 640 ? 16 : 32;
    }
  }

  const boundedOuterWidth = maxWidthPx ? Math.min(safeContainerWidth, maxWidthPx) : safeContainerWidth;
  const innerWidthPx = Math.max(220, boundedOuterWidth - outerMarginPx * 2);

  // Responsive column resolution with sensible minimum-width guardrails
  const resolveColumnLayoutCount = (
    targetLayout: 'masonry' | 'grid',
    preferExplicit: boolean,
  ): number => {
    const hasExplicitCols =
      (safeContainerWidth >= 1024 && raw?.desktopColumns !== undefined) ||
      (safeContainerWidth >= 640 && safeContainerWidth < 1024 && raw?.tabletColumns !== undefined) ||
      (safeContainerWidth < 640 && raw?.mobileColumns !== undefined);

    if (hasExplicitCols || preferExplicit || targetLayout === 'grid') {
      const baseCols =
        safeContainerWidth >= 1024
          ? normalized.desktopColumns
          : safeContainerWidth >= 640
            ? normalized.tabletColumns
            : normalized.mobileColumns;

      const maxBreakpointCols =
        safeContainerWidth >= 1024 ? 6 : safeContainerWidth >= 640 ? 4 : 3;

      const withDensity = Math.max(1, Math.min(maxBreakpointCols, baseCols - density));
      const minTileWidthPx = safeContainerWidth < 640 ? 104 : safeContainerWidth < 1024 ? 132 : 148;
      const maxFitCols = Math.max(
        1,
        Math.floor((innerWidthPx + gapPx) / (minTileWidthPx + gapPx)),
      );
      return Math.max(1, Math.min(withDensity, maxFitCols));
    }
    return computeStudioLayoutColumns('masonry', innerWidthPx, density);
  };

  let columns: number;
  if (!isStudio) {
    columns = computeStudioLayoutColumns('masonry', boundedOuterWidth, density);
  } else if (layout === 'minimal' || layout === 'justified' || layout === 'spotlight') {
    columns = 1;
  } else if (layout === 'masonry' || layout === 'grid') {
    columns = resolveColumnLayoutCount(layout, false);
  } else {
    // Editorial & legacy saved Studio layouts (mosaic, classic, photostrip)
    columns = computeStudioLayoutColumns(layout, innerWidthPx, density);
  }

  const spotlightSupportingColumns =
    normalized.spotlightSupportingLayout === 'grid'
      ? resolveColumnLayoutCount('grid', true)
      : resolveColumnLayoutCount('masonry', false);

  // Border & shadow styling (Studio only; zero overhead on Classic v1)
  const borderWidthPx =
    !isStudio
      ? 0
      : normalized.borderThickness === 'medium'
        ? 2
        : normalized.borderThickness === 'thin'
          ? 1
          : 0;

  const borderColor =
    borderWidthPx > 0
      ? normalized.borderColorMode === 'custom'
        ? normalized.borderColor
        : theme.borderSubtle
      : undefined;

  const shadowCss = isStudio
    ? resolvePhotoShadowCss(normalized.shadow, theme.isDark)
    : undefined;

  // Justified row height: gently scale on mobile/tablet and honor guest density
  const viewportScale =
    safeContainerWidth < 520 ? 0.68 : safeContainerWidth < 860 ? 0.84 : 1;
  const densityHeightFactor = 1 + density * 0.14;
  const justifiedRowHeightPx = Math.max(
    120,
    Math.min(480, Math.round(normalized.justifiedRowHeightPx * viewportScale * densityHeightFactor)),
  );

  // Minimal layout: generous vertical spacing and clamped max photo width (gently responsive to guest density slider)
  const minimalDensityFactor = 1 + density * 0.1;
  const minimalMaxWidthPx = Math.min(
    innerWidthPx,
    Math.max(420, Math.round(normalized.minimalMaxWidthPx * minimalDensityFactor)),
  );
  const minimalGapPx = Math.max(24, Math.round(gapPx * 1.5) + 12);

  // Phase 4B — Responsive Editorial section spacing and Spotlight block spacing
  const editorialSectionSpacingPx = resolveResponsiveSectionSpacingPx(
    normalized.editorialSectionSpacingPx,
    safeContainerWidth,
  );
  const spotlightSpacingPx = resolveResponsiveSectionSpacingPx(
    normalized.spotlightSpacingPx,
    safeContainerWidth,
  );

  return {
    layout,
    isStudio,
    maxWidthPx,
    outerMarginPx,
    innerWidthPx,
    gapPx,
    minimalGapPx,
    cornerRadiusPx,
    columns,
    borderWidthPx,
    borderColor,
    shadowCss,
    gridAspectRatio: normalized.gridAspectRatio,
    gridAspectRatioCss: resolveGridAspectRatioCss(normalized.gridAspectRatio),
    gridImageFit: normalized.gridImageFit,
    justifiedRowHeightPx,
    minimalMaxWidthPx,
    editorialSectionSpacingPx,
    spotlightSpacingPx,
    spotlightSupportingColumns,
    normalizedConfig: normalized,
    usesCustomContainerMetrics,
  };
}

export interface JustifiedRowItem<T> {
  item: T;
  index: number;
  aspectRatio: number;
  widthPx: number;
  heightPx: number;
}

export interface JustifiedRow<T> {
  items: JustifiedRowItem<T>[];
  heightPx: number;
  isIncompleteFinalRow: boolean;
}

/**
 * Pure O(n) justified photography row layout algorithm.
 *
 * - Preserves exact gallery order (never reorders photographs).
 * - Maintains consistent visual row heights across full rows without stretching or cropping.
 * - Handles incomplete final rows (and 1-, 2-, 3-, or 5-photo galleries) gracefully:
 *   trailing photographs are NEVER blown up to full container width; they keep their
 *   natural aspect ratios at a harmonious row height close to targetRowHeightPx.
 */
export function computeJustifiedRows<T>(
  items: readonly T[],
  containerWidthPx: number,
  targetRowHeightPx: number,
  gapPx: number,
  getAspectRatio: (item: T, index: number) => number,
): JustifiedRow<T>[] {
  if (items.length === 0) return [];

  const safeWidth = Math.max(200, Math.floor(containerWidthPx));
  const safeTarget = Math.max(110, Math.min(520, Math.round(targetRowHeightPx)));
  const safeGap = Math.max(0, Math.min(48, Math.round(gapPx)));

  // Normalize aspect ratios up front so all math is deterministic
  const entries = items.map((item, index) => {
    const rawRatio = getAspectRatio(item, index);
    const aspectRatio =
      typeof rawRatio === 'number' && Number.isFinite(rawRatio) && rawRatio > 0
        ? Math.max(0.28, Math.min(3.4, rawRatio))
        : 4 / 3;
    return { item, index, aspectRatio };
  });

  const rows: JustifiedRow<T>[] = [];
  let current: Array<{ item: T; index: number; aspectRatio: number }> = [];
  let sumAspect = 0;

  const finalizeCompleteRow = (
    rowEntries: Array<{ item: T; index: number; aspectRatio: number }>,
    rowSumAspect: number,
  ): JustifiedRow<T> => {
    const totalGaps = safeGap * Math.max(0, rowEntries.length - 1);
    const availableWidth = Math.max(120, safeWidth - totalGaps);
    const computedHeight = availableWidth / Math.max(0.2, rowSumAspect);
    // Keep extreme single-item wide/tall outliers within clean visual bounds
    const maxRowHeight = Math.min(safeTarget * 1.48, safeWidth * 1.25);
    const minRowHeight = Math.max(100, safeTarget * 0.58);
    const heightPx = Math.max(minRowHeight, Math.min(maxRowHeight, computedHeight));

    // Distribute exact pixel widths summing cleanly to availableWidth when full-width
    const rawWidths = rowEntries.map((entry) => entry.aspectRatio * heightPx);
    const totalRawWidth = rawWidths.reduce((acc, w) => acc + w, 0);
    const scale = totalRawWidth > 0 && computedHeight <= maxRowHeight ? availableWidth / totalRawWidth : 1;

    let remaining = Math.round(totalRawWidth * scale);
    const rowItems: JustifiedRowItem<T>[] = rowEntries.map((entry, idx) => {
      const isLast = idx === rowEntries.length - 1;
      const exactW = rawWidths[idx] * scale;
      const widthPx = isLast
        ? Math.max(40, Math.min(safeWidth, remaining))
        : Math.max(40, Math.round(exactW));
      remaining -= widthPx;
      return {
        item: entry.item,
        index: entry.index,
        aspectRatio: entry.aspectRatio,
        widthPx,
        heightPx: Math.round(heightPx),
      };
    });

    return {
      items: rowItems,
      heightPx: Math.round(heightPx),
      isIncompleteFinalRow: false,
    };
  };

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    const nextRow = [...current, entry];
    const nextSumAspect = sumAspect + entry.aspectRatio;
    const nextGaps = safeGap * (nextRow.length - 1);
    const nextNaturalWidth = nextSumAspect * safeTarget + nextGaps;

    if (nextNaturalWidth >= safeWidth) {
      if (current.length === 0) {
        // Single wide photo fills the row cleanly
        rows.push(finalizeCompleteRow(nextRow, nextSumAspect));
        current = [];
        sumAspect = 0;
      } else {
        // Compare breaking BEFORE adding `entry` vs AFTER adding `entry`
        const prevGaps = safeGap * (current.length - 1);
        const prevAvail = Math.max(120, safeWidth - prevGaps);
        const prevHeight = prevAvail / Math.max(0.2, sumAspect);

        const nextAvail = Math.max(120, safeWidth - nextGaps);
        const nextHeight = nextAvail / Math.max(0.2, nextSumAspect);

        const prevError = Math.abs(prevHeight - safeTarget);
        const nextError = Math.abs(nextHeight - safeTarget);

        // Prefer the break closer to targetRowHeightPx, while avoiding giant stretch on prevHeight
        if (prevError < nextError && prevHeight <= safeTarget * 1.38) {
          rows.push(finalizeCompleteRow(current, sumAspect));
          current = [entry];
          sumAspect = entry.aspectRatio;
        } else {
          rows.push(finalizeCompleteRow(nextRow, nextSumAspect));
          current = [];
          sumAspect = 0;
        }
      }
    } else {
      current = nextRow;
      sumAspect = nextSumAspect;
    }
  }

  // Handle incomplete final row gracefully
  if (current.length > 0) {
    const totalGaps = safeGap * (current.length - 1);
    const availableWidth = Math.max(120, safeWidth - totalGaps);
    const naturalWidthAtTarget = sumAspect * safeTarget + totalGaps;
    const fillRatio = naturalWidthAtTarget / safeWidth;

    // If the trailing row already fills >= 82% of the container width, justify it cleanly
    if (fillRatio >= 0.82) {
      rows.push(finalizeCompleteRow(current, sumAspect));
    } else {
      // Otherwise keep natural proportions at targetRowHeightPx (capped so it never overflows container)
      const maxFittingHeight = availableWidth / Math.max(0.2, sumAspect);
      const previousFullHeight =
        rows.length > 0 ? rows[rows.length - 1].heightPx : safeTarget;
      const desiredHeight = Math.min(safeTarget, Math.round(previousFullHeight * 1.05));
      const heightPx = Math.max(110, Math.min(desiredHeight, maxFittingHeight));

      const rawWidths = current.map((entry) => Math.max(40, Math.round(entry.aspectRatio * heightPx)));
      const rawSum = rawWidths.reduce((acc, w) => acc + w, 0);
      const shrinkRatio = rawSum > availableWidth && rawSum > 0 ? availableWidth / rawSum : 1;
      let remainingWidth = availableWidth;

      const rowItems: JustifiedRowItem<T>[] = current.map((entry, idx) => {
        const scaledW = Math.max(40, Math.floor(rawWidths[idx] * shrinkRatio));
        const widthPx = Math.min(remainingWidth, scaledW);
        remainingWidth = Math.max(40, remainingWidth - widthPx);
        return {
          item: entry.item,
          index: entry.index,
          aspectRatio: entry.aspectRatio,
          widthPx,
          heightPx: Math.round(heightPx),
        };
      });

      rows.push({
        items: rowItems,
        heightPx: Math.round(heightPx),
        isIncompleteFinalRow: true,
      });
    }
  }

  return rows;
}

/**
 * Builds a patch that resets ONLY layout-related settings back to defaults.
 * Preserves cover, typography, theme colors, motion, lightbox, slideshow, branding, navigation, and footer.
 */
export function buildResetLayoutPatch(): Partial<GalleryDesignConfig> {
  return {
    layout: 'masonry',
    imageSpacing: 'balanced',
    imageSpacingPx: undefined,
    imageCornerRadiusPx: 8,
    contentWidth: 'standard',
    layoutConfig: undefined,
  };
}
