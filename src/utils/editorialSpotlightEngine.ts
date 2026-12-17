import type {
  EditorialEmphasis,
  EditorialImageDisplay,
  EditorialStyle,
  GalleryLayoutConfig,
  SpotlightAlignment,
  SpotlightFrequency,
  SpotlightSupportingLayout,
  SpotlightWidthPreset,
} from '../types/gallery';

export type EditorialCompositionPattern =
  | 'landscape-plus-two'
  | 'portrait-beside-two'
  | 'side-by-side-pair'
  | 'two-thirds-split'
  | 'full-width';

export interface EditorialIndexedItem<T> {
  item: T;
  index: number;
  aspectRatio: number;
}

export interface EditorialCompositionBlock<T> {
  id: string;
  blockIndex: number;
  pattern: EditorialCompositionPattern;
  emphasisSide: 'left' | 'right';
  items: EditorialIndexedItem<T>[];
  /** Column width fraction (0.45..0.75) for the primary column in 2-column asymmetric patterns. */
  primaryColumnFraction: number;
  /** True when a single-item block is a portrait photograph and should stay centered with restrained width. */
  isSoloPortrait: boolean;
}

export interface EditorialOptions {
  style: EditorialStyle;
  emphasis: EditorialEmphasis;
  imageDisplay: EditorialImageDisplay;
  containerWidth: number;
  /** Optional true gallery sequence index per item (preserves Lightbox order inside Storytelling groups). */
  getGlobalIndex?: (localIndex: number) => number;
}

export interface EditorialStyleDefaults {
  sectionSpacingPx: number;
  emphasis: EditorialEmphasis;
}

export const EDITORIAL_STYLE_DEFAULTS: Record<EditorialStyle, EditorialStyleDefaults> = {
  balanced: { sectionSpacingPx: 48, emphasis: 'moderate' },
  asymmetric: { sectionSpacingPx: 40, emphasis: 'moderate' },
  spacious: { sectionSpacingPx: 72, emphasis: 'dramatic' },
};

export const EDITORIAL_STYLE_OPTIONS: ReadonlyArray<{
  value: EditorialStyle;
  label: string;
}> = [
  { value: 'balanced', label: 'Balanced' },
  { value: 'asymmetric', label: 'Asymmetric' },
  { value: 'spacious', label: 'Spacious' },
] as const;

export const EDITORIAL_EMPHASIS_OPTIONS: ReadonlyArray<{
  value: EditorialEmphasis;
  label: string;
}> = [
  { value: 'subtle', label: 'Subtle' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'dramatic', label: 'Dramatic' },
] as const;

export const EDITORIAL_IMAGE_DISPLAY_OPTIONS: ReadonlyArray<{
  value: EditorialImageDisplay;
  label: string;
}> = [
  { value: 'preserve', label: 'Preserve Original Ratio' },
  { value: 'fill', label: 'Fill Frame' },
] as const;

export const SPOTLIGHT_FREQUENCY_OPTIONS: ReadonlyArray<{
  value: SpotlightFrequency;
  label: string;
  shortLabel: string;
}> = [
  { value: 4, label: 'Every 4 photos', shortLabel: '4' },
  { value: 6, label: 'Every 6 photos', shortLabel: '6' },
  { value: 8, label: 'Every 8 photos', shortLabel: '8' },
  { value: 12, label: 'Every 12 photos', shortLabel: '12' },
] as const;

export const SPOTLIGHT_WIDTH_OPTIONS: ReadonlyArray<{
  value: SpotlightWidthPreset;
  label: string;
  shortLabel: string;
  fraction: number;
}> = [
  { value: 'full', label: 'Full gallery width', shortLabel: 'Full', fraction: 1 },
  { value: '85', label: '85%', shortLabel: '85%', fraction: 0.85 },
  { value: '70', label: '70%', shortLabel: '70%', fraction: 0.7 },
] as const;

export const SPOTLIGHT_ALIGNMENT_OPTIONS: ReadonlyArray<{
  value: SpotlightAlignment;
  label: string;
  shortLabel: string;
}> = [
  { value: 'center', label: 'Center', shortLabel: 'Center' },
  { value: 'left', label: 'Left', shortLabel: 'Left' },
  { value: 'right', label: 'Right', shortLabel: 'Right' },
  { value: 'alternating', label: 'Alternating', shortLabel: 'Alt' },
] as const;

export const SPOTLIGHT_SUPPORTING_LAYOUT_OPTIONS: ReadonlyArray<{
  value: SpotlightSupportingLayout;
  label: string;
  shortLabel: string;
}> = [
  { value: 'masonry', label: 'Masonry', shortLabel: 'Masonry' },
  { value: 'grid', label: 'Uniform Grid', shortLabel: 'Grid' },
  { value: 'justified', label: 'Justified', shortLabel: 'Justified' },
] as const;

function sanitizeAspectRatio(raw: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) return 4 / 3;
  return Math.max(0.32, Math.min(3.2, raw));
}

function getTwoThirdsFraction(emphasis: EditorialEmphasis, isTablet: boolean): number {
  if (isTablet) {
    if (emphasis === 'subtle') return 0.56;
    if (emphasis === 'dramatic') return 0.63;
    return 0.6;
  }
  if (emphasis === 'subtle') return 0.58;
  if (emphasis === 'dramatic') return 0.72;
  return 0.65;
}

function getPortraitBesideTwoFraction(
  rLead: number,
  rTop: number,
  rBottom: number,
  emphasis: EditorialEmphasis,
  imageDisplay: EditorialImageDisplay,
  isTablet: boolean,
): number {
  if (imageDisplay === 'fill') {
    if (isTablet) {
      if (emphasis === 'subtle') return 0.52;
      if (emphasis === 'dramatic') return 0.6;
      return 0.56;
    }
    if (emphasis === 'subtle') return 0.54;
    if (emphasis === 'dramatic') return 0.64;
    return 0.58;
  }

  // In Preserve Original Ratio mode, solve for the visual column split where
  // the portrait height roughly equals the combined height of the two stacked photographs.
  const combinedInverse = 1 / Math.max(0.4, rTop) + 1 / Math.max(0.4, rBottom);
  const k = Math.max(0.4, rLead) * combinedInverse;
  const naturalShare = k / (1 + k);
  const emphasisNudge =
    emphasis === 'subtle' ? -0.02 : emphasis === 'dramatic' ? 0.045 : 0;

  const minShare = isTablet ? 0.48 : 0.46;
  const maxShare = isTablet ? 0.6 : 0.66;
  return Math.max(minShare, Math.min(maxShare, Number((naturalShare + emphasisNudge).toFixed(3))));
}

/**
 * Deterministic, order-preserving magazine Editorial composition engine.
 *
 * - Strictly preserves photograph sequence (0..n-1), emitting every item exactly once.
 * - Uses only a fixed 1..3 item lookahead from the current cursor so loading additional
 *   photographs via pagination preserves previously completed compositions.
 * - Adapts composition patterns to image orientation, Editorial Style, and Visual Emphasis.
 */
export function buildEditorialCompositions<T>(
  items: readonly T[],
  getAspectRatio: (item: T, index: number) => number,
  options: EditorialOptions,
): EditorialCompositionBlock<T>[] {
  if (items.length === 0) return [];

  const { style, emphasis, imageDisplay, containerWidth } = options;
  const isTablet = containerWidth >= 640 && containerWidth < 960;

  const indexed: EditorialIndexedItem<T>[] = items.map((item, localIdx) => {
    const index = options.getGlobalIndex ? options.getGlobalIndex(localIdx) : localIdx;
    return {
      item,
      index,
      aspectRatio: sanitizeAspectRatio(getAspectRatio(item, index)),
    };
  });

  const blocks: EditorialCompositionBlock<T>[] = [];
  let cursor = 0;
  let blockIndex = 0;
  let lastPattern: EditorialCompositionPattern | null = null;
  let nextEmphasisSide: 'left' | 'right' = 'left';

  const fullWidthCadence =
    style === 'spacious'
      ? emphasis === 'subtle'
        ? 3
        : 2
      : style === 'balanced'
        ? emphasis === 'dramatic'
          ? 3
          : emphasis === 'moderate'
            ? 4
            : 5
        : emphasis === 'dramatic'
          ? 4
          : 5;

  while (cursor < indexed.length) {
    const remaining = indexed.length - cursor;
    const e0 = indexed[cursor];
    const isLandscape0 = e0.aspectRatio >= 1.12;
    const isPortrait0 = e0.aspectRatio <= 0.88;

    let pattern: EditorialCompositionPattern;
    let takeCount: 1 | 2 | 3;

    if (remaining === 1) {
      pattern = 'full-width';
      takeCount = 1;
    } else if (remaining === 2) {
      const e1 = indexed[cursor + 1];
      const ratioDiff = Math.abs(e0.aspectRatio - e1.aspectRatio);
      if (
        style === 'asymmetric' ||
        lastPattern === 'side-by-side-pair' ||
        (emphasis !== 'subtle' && ratioDiff >= 0.25)
      ) {
        pattern = 'two-thirds-split';
      } else {
        pattern = 'side-by-side-pair';
      }
      takeCount = 2;
    } else {
      // remaining >= 3 — strictly fixed lookahead (e0, e1, e2) for incremental stability
      const e1 = indexed[cursor + 1];
      const e2 = indexed[cursor + 2];

      const shouldUseFullWidth =
        lastPattern !== 'full-width' &&
        (
          (style === 'spacious' && blockIndex % fullWidthCadence === 0 && (isLandscape0 || blockIndex === 0)) ||
          (style !== 'spacious' && blockIndex > 0 && blockIndex % fullWidthCadence === 0 && isLandscape0)
        );

      if (shouldUseFullWidth) {
        pattern = 'full-width';
        takeCount = 1;
      } else if (style === 'asymmetric') {
        if (isPortrait0 && lastPattern !== 'portrait-beside-two') {
          pattern = 'portrait-beside-two';
          takeCount = 3;
        } else if (lastPattern !== 'two-thirds-split' && blockIndex % 3 !== 2) {
          pattern = 'two-thirds-split';
          takeCount = 2;
        } else if (isLandscape0 && lastPattern !== 'landscape-plus-two') {
          pattern = 'landscape-plus-two';
          takeCount = 3;
        } else if (lastPattern !== 'portrait-beside-two' && (isPortrait0 || blockIndex % 2 === 0)) {
          pattern = 'portrait-beside-two';
          takeCount = 3;
        } else {
          pattern = 'side-by-side-pair';
          takeCount = 2;
        }
      } else if (style === 'spacious') {
        if (isLandscape0 && lastPattern !== 'landscape-plus-two' && blockIndex % 2 === 1) {
          pattern = 'landscape-plus-two';
          takeCount = 3;
        } else if (isPortrait0 && lastPattern !== 'portrait-beside-two' && blockIndex % 3 === 1) {
          pattern = 'portrait-beside-two';
          takeCount = 3;
        } else if (lastPattern !== 'side-by-side-pair' && Math.abs(e0.aspectRatio - e1.aspectRatio) < 0.35) {
          pattern = 'side-by-side-pair';
          takeCount = 2;
        } else if (lastPattern !== 'two-thirds-split') {
          pattern = 'two-thirds-split';
          takeCount = 2;
        } else {
          pattern = 'side-by-side-pair';
          takeCount = 2;
        }
      } else {
        // Balanced magazine rhythm
        if (isLandscape0 && lastPattern !== 'landscape-plus-two' && blockIndex % 3 === 0) {
          pattern = 'landscape-plus-two';
          takeCount = 3;
        } else if (isPortrait0 && lastPattern !== 'portrait-beside-two' && blockIndex % 2 === 0) {
          pattern = 'portrait-beside-two';
          takeCount = 3;
        } else if (lastPattern !== 'two-thirds-split' && (blockIndex % 2 === 1 || Math.abs(e0.aspectRatio - e1.aspectRatio) >= 0.25)) {
          pattern = 'two-thirds-split';
          takeCount = 2;
        } else if (lastPattern !== 'side-by-side-pair') {
          pattern = 'side-by-side-pair';
          takeCount = 2;
        } else if (e2.aspectRatio <= 0.9 || isPortrait0) {
          pattern = 'portrait-beside-two';
          takeCount = 3;
        } else {
          pattern = 'landscape-plus-two';
          takeCount = 3;
        }
      }
    }

    const slice = indexed.slice(cursor, cursor + takeCount);
    const usesEmphasisSide = pattern === 'portrait-beside-two' || pattern === 'two-thirds-split';
    const emphasisSide = usesEmphasisSide ? nextEmphasisSide : 'left';
    if (usesEmphasisSide) {
      nextEmphasisSide = nextEmphasisSide === 'left' ? 'right' : 'left';
    }

    let primaryColumnFraction = 0.5;
    if (pattern === 'two-thirds-split') {
      primaryColumnFraction = getTwoThirdsFraction(emphasis, isTablet);
    } else if (pattern === 'portrait-beside-two' && slice.length === 3) {
      primaryColumnFraction = getPortraitBesideTwoFraction(
        slice[0].aspectRatio,
        slice[1].aspectRatio,
        slice[2].aspectRatio,
        emphasis,
        imageDisplay,
        isTablet,
      );
    }

    blocks.push({
      id: `editorial-${blockIndex}-${slice[0].index}`,
      blockIndex,
      pattern,
      emphasisSide,
      items: slice,
      primaryColumnFraction,
      isSoloPortrait: pattern === 'full-width' && slice[0].aspectRatio < 0.92,
    });

    cursor += takeCount;
    blockIndex += 1;
    lastPattern = pattern;
  }

  return blocks;
}

export interface SpotlightFeatureSegment<T> {
  kind: 'spotlight';
  id: string;
  spotlightIndex: number;
  item: T;
  index: number;
  aspectRatio: number;
  isPortrait: boolean;
  resolvedAlignment: 'center' | 'left' | 'right';
}

export interface SpotlightSupportingSegment<T> {
  kind: 'supporting';
  id: string;
  groupIndex: number;
  items: Array<{
    item: T;
    index: number;
    aspectRatio: number;
  }>;
}

export type SpotlightSegment<T> = SpotlightFeatureSegment<T> | SpotlightSupportingSegment<T>;

export interface SpotlightPartitionOptions {
  frequency: SpotlightFrequency;
  startWithSpotlight: boolean;
  alignment: SpotlightAlignment;
  /** Optional true gallery sequence index per item (used when storytelling partitions photos around story blocks or manual featured photos). */
  getGlobalIndex?: (localIndex: number) => number;
}

/**
 * Deterministic Spotlight partitioner.
 *
 * - Never reorders photographs and never duplicates or drops any item.
 * - Predictable cadence:
 *   - startWithSpotlight = true, frequency = 4 -> spotlights at 1-based positions 1, 5, 9, ...
 *   - startWithSpotlight = false, frequency = 4 -> spotlights at 1-based positions 4, 8, 12, ...
 * - Adapts portrait spotlights without shuffling order.
 */
export function buildSpotlightSegments<T>(
  items: readonly T[],
  getAspectRatio: (item: T, index: number) => number,
  options: SpotlightPartitionOptions,
): SpotlightSegment<T>[] {
  if (items.length === 0) return [];

  const freq =
    options.frequency === 4 ||
    options.frequency === 6 ||
    options.frequency === 8 ||
    options.frequency === 12
      ? options.frequency
      : 6;

  const segments: SpotlightSegment<T>[] = [];
  let pendingSupporting: Array<{ item: T; index: number; aspectRatio: number }> = [];
  let spotlightCount = 0;
  let groupCount = 0;

  const flushSupporting = () => {
    if (pendingSupporting.length === 0) return;
    segments.push({
      kind: 'supporting',
      id: `spotlight-group-${groupCount}-${pendingSupporting[0].index}`,
      groupIndex: groupCount,
      items: pendingSupporting,
    });
    groupCount += 1;
    pendingSupporting = [];
  };

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const globalIndex = options.getGlobalIndex ? options.getGlobalIndex(i) : i;
    const aspectRatio = sanitizeAspectRatio(getAspectRatio(item, globalIndex));
    const isSpotlight = options.startWithSpotlight
      ? globalIndex % freq === 0
      : (globalIndex + 1) % freq === 0;

    if (isSpotlight) {
      flushSupporting();
      const isPortrait = aspectRatio < 0.95;
      let resolvedAlignment: 'center' | 'left' | 'right';
      if (isPortrait) {
        // Portrait spotlights always center elegantly to avoid oversized or awkward side columns
        resolvedAlignment = 'center';
      } else if (options.alignment === 'alternating') {
        const cadenceSlot = options.startWithSpotlight
          ? Math.floor(globalIndex / freq)
          : Math.floor(globalIndex / freq);
        resolvedAlignment = cadenceSlot % 2 === 0 ? 'left' : 'right';
      } else if (options.alignment === 'left' || options.alignment === 'right') {
        resolvedAlignment = options.alignment;
      } else {
        resolvedAlignment = 'center';
      }

      segments.push({
        kind: 'spotlight',
        id: `spotlight-feature-${spotlightCount}-${globalIndex}`,
        spotlightIndex: spotlightCount,
        item,
        index: globalIndex,
        aspectRatio,
        isPortrait,
        resolvedAlignment,
      });
      spotlightCount += 1;
    } else {
      pendingSupporting.push({ item, index: globalIndex, aspectRatio });
    }
  }

  flushSupporting();
  return segments;
}

export interface SpotlightFrameLayout {
  maxWidthPx: number;
  alignClass: 'mx-auto' | 'mr-auto' | 'ml-auto';
}

/**
 * Computes responsive width & alignment for a Spotlight photograph.
 * - Landscape/square: honors Full / 85% / 70% width and Center / Left / Right / Alternating alignment on tablet/desktop, expanding cleanly to 100% on mobile.
 * - Portrait: renders centered with an appropriate maximum height cap so tall portraits never overwhelm the viewport or suffer harsh cropping.
 */
export function resolveSpotlightFrameLayout(
  segment: Pick<SpotlightFeatureSegment<unknown>, 'aspectRatio' | 'isPortrait' | 'resolvedAlignment'>,
  widthPreset: SpotlightWidthPreset,
  innerWidthPx: number,
  containerWidth: number,
): SpotlightFrameLayout {
  const safeInner = Math.max(240, Math.round(innerWidthPx));
  const isMobile = containerWidth < 640;
  const widthFraction =
    isMobile
      ? 1
      : widthPreset === '70'
        ? 0.7
        : widthPreset === '85'
          ? 0.85
          : 1;

  const targetWidthPx = Math.round(safeInner * widthFraction);

  if (segment.isPortrait) {
    const maxPortraitHeightPx =
      isMobile ? 500 : containerWidth < 1024 ? 540 : 640;
    const heightBoundedWidth = Math.round(maxPortraitHeightPx * segment.aspectRatio);
    const minReadableWidth = Math.min(targetWidthPx, isMobile ? 280 : 340);
    const maxWidthPx = Math.max(
      minReadableWidth,
      Math.min(targetWidthPx, heightBoundedWidth),
    );
    return {
      maxWidthPx,
      alignClass: 'mx-auto',
    };
  }

  const alignClass: 'mx-auto' | 'mr-auto' | 'ml-auto' =
    isMobile || widthFraction >= 0.99 || segment.resolvedAlignment === 'center'
      ? 'mx-auto'
      : segment.resolvedAlignment === 'left'
        ? 'mr-auto'
        : 'ml-auto';

  return {
    maxWidthPx: targetWidthPx,
    alignClass,
  };
}

/**
 * Computes responsive vertical spacing for Editorial sections or Spotlight blocks,
 * gracefully trimming excessive desktop whitespace on compact mobile screens.
 */
export function resolveResponsiveSectionSpacingPx(
  configuredPx: number,
  containerWidth: number,
): number {
  const clamped = Math.max(0, Math.min(120, Math.round(configuredPx)));
  if (containerWidth < 640) {
    return Math.min(clamped, Math.round(Math.min(52, clamped * 0.6)));
  }
  if (containerWidth < 960) {
    return Math.min(clamped, Math.round(Math.min(84, clamped * 0.82)));
  }
  return clamped;
}

/**
 * Builds a clean partial layoutConfig update when switching Editorial Style presets
 * so sensible spacing defaults apply without overwriting unrelated user settings.
 */
export function buildEditorialStylePatch(
  nextStyle: EditorialStyle,
  existingLayoutConfig?: GalleryLayoutConfig,
): Partial<GalleryLayoutConfig> {
  const styleDefaults = EDITORIAL_STYLE_DEFAULTS[nextStyle];
  const currentSpacing = existingLayoutConfig?.editorialSectionSpacingPx;
  const matchesKnownDefault =
    currentSpacing === undefined ||
    currentSpacing === EDITORIAL_STYLE_DEFAULTS.balanced.sectionSpacingPx ||
    currentSpacing === EDITORIAL_STYLE_DEFAULTS.asymmetric.sectionSpacingPx ||
    currentSpacing === EDITORIAL_STYLE_DEFAULTS.spacious.sectionSpacingPx;

  return {
    editorialStyle: nextStyle,
    ...(matchesKnownDefault ? { editorialSectionSpacingPx: styleDefaults.sectionSpacingPx } : {}),
  };
}
