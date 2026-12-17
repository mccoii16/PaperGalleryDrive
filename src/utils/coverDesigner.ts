import type {
  CoverHeightPreset,
  CoverImageFitMode,
  CoverNinePointPosition,
  CoverOverlayType,
  CoverPosterBackdrop,
  CoverTemplateId,
  CoverTextStyleConfig,
  GalleryDesignConfig,
  PublicGalleryMediaItem,
} from '../types/gallery';
import {
  getRelativeLuminance,
  hexToRgba,
  isStudioDesignActive,
  mixHex,
  parseHexColor,
} from './galleryDesignStudio';
import {
  clampFontWeightForFamily,
  getFontSpec,
  resolveCuratedFontStack,
} from './galleryFonts';

export interface CoverTemplateMeta {
  id: CoverTemplateId;
  label: string;
  description: string;
  portraitFriendly?: boolean;
}

export const COVER_TEMPLATES: readonly CoverTemplateMeta[] = [
  {
    id: 'classic',
    label: 'Classic',
    description: 'Timeless horizontal gallery banner',
  },
  {
    id: 'cinematic',
    label: 'Cinematic',
    description: 'Immersive full-width hero up to 100svh',
  },
  {
    id: 'editorial',
    label: 'Editorial',
    description: 'Magazine composition with asymmetrical space',
    portraitFriendly: true,
  },
  {
    id: 'split',
    label: 'Split',
    description: 'Photograph and typography in side-by-side columns',
    portraitFriendly: true,
  },
  {
    id: 'minimal',
    label: 'Minimal',
    description: 'Generous whitespace with tastefully framed photo',
    portraitFriendly: true,
  },
  {
    id: 'framed',
    label: 'Framed',
    description: 'Fine-art margins with optional thin border',
    portraitFriendly: true,
  },
  {
    id: 'poster',
    label: 'Poster',
    description: 'Full uncropped portrait over blur, solid or gradient',
    portraitFriendly: true,
  },
  {
    id: 'immersive',
    label: 'Immersive',
    description: 'Full-bleed frame with 9-point floating typography',
  },
] as const;

export const VALID_COVER_TEMPLATES: readonly CoverTemplateId[] = COVER_TEMPLATES.map(
  (t) => t.id,
);

export const COVER_HEIGHT_PRESETS: readonly {
  id: CoverHeightPreset;
  label: string;
  desktopVh: number;
  mobileVh: number;
}[] = [
  { id: 'compact', label: 'Compact', desktopVh: 36, mobileVh: 36 },
  { id: 'standard', label: 'Standard', desktopVh: 54, mobileVh: 50 },
  { id: 'large', label: 'Large', desktopVh: 70, mobileVh: 64 },
  { id: 'cinematic', label: 'Cinematic', desktopVh: 84, mobileVh: 78 },
  { id: 'fullscreen', label: 'Fullscreen', desktopVh: 100, mobileVh: 100 },
  { id: 'custom', label: 'Custom', desktopVh: 64, mobileVh: 58 },
] as const;

export const COVER_OVERLAY_OPTIONS: readonly {
  id: CoverOverlayType;
  label: string;
}[] = [
  { id: 'none', label: 'None' },
  { id: 'solid', label: 'Solid' },
  { id: 'bottom-gradient', label: 'Bottom' },
  { id: 'top-gradient', label: 'Top' },
  { id: 'left-gradient', label: 'Left' },
  { id: 'right-gradient', label: 'Right' },
  { id: 'vignette', label: 'Vignette' },
] as const;

export const NINE_POINT_POSITIONS: readonly CoverNinePointPosition[] = [
  'top-left',
  'top-center',
  'top-right',
  'middle-left',
  'middle-center',
  'middle-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
] as const;

/**
 * Resolves the active cover template with full backward compatibility for existing coverStyle values.
 */
export function resolveCoverTemplate(config: GalleryDesignConfig): CoverTemplateId {
  if (!isStudioDesignActive(config)) return 'classic';
  if (config.coverTemplate && VALID_COVER_TEMPLATES.includes(config.coverTemplate)) {
    return config.coverTemplate;
  }
  if (config.coverStyle === 'split') return 'split';
  if (config.coverStyle === 'minimal') return 'minimal';
  return 'cinematic';
}

/**
 * Resolves the active height preset for either desktop or mobile, falling back safely to legacy coverHeight.
 */
export function resolveHeightPreset(
  config: GalleryDesignConfig,
  isMobileViewport: boolean,
): CoverHeightPreset {
  if (isMobileViewport && config.coverMobileHeightPreset) {
    return config.coverMobileHeightPreset;
  }
  if (config.coverHeightPreset) {
    return config.coverHeightPreset;
  }
  if (config.coverHeight === 'compact') return 'compact';
  if (config.coverHeight === 'cinema') return 'cinematic';
  return 'standard';
}

/**
 * Computes responsive CSS min-height for desktop or mobile viewports.
 * Uses `svh` on live guest pages so mobile browser address bar changes never jump layout,
 * and caps cleanly when inside an editor preview frame.
 */
export function resolveResponsiveCoverHeightCss(
  config: GalleryDesignConfig,
  template: CoverTemplateId,
  containerWidth: number,
  isPreview = false,
): { minHeight: string; heightPreset: CoverHeightPreset; effectiveVh: number } {
  const isMobile = containerWidth < 720;
  const preset = resolveHeightPreset(config, isMobile);

  const customVh = isMobile
    ? config.coverMobileCustomHeightVh ?? config.coverCustomHeightVh ?? 62
    : config.coverCustomHeightVh ?? 65;

  const clampedCustomVh = Math.max(30, Math.min(100, Math.round(customVh)));

  const presetVhMap: Record<Exclude<CoverHeightPreset, 'custom'>, number> = isMobile
    ? {
        compact: 36,
        standard: 50,
        large: 64,
        cinematic: 78,
        fullscreen: 100,
      }
    : {
        compact: 36,
        standard: 54,
        large: 70,
        cinematic: 84,
        fullscreen: 100,
      };

  const effectiveVh = preset === 'custom' ? clampedCustomVh : presetVhMap[preset];

  // Classic banner defaults a bit more compact unless user explicitly selects a taller preset
  if (template === 'classic' && !config.coverHeightPreset && !config.coverMobileHeightPreset) {
    return {
      minHeight: isMobile ? '280px' : 'clamp(280px, 34svh, 400px)',
      heightPreset: preset,
      effectiveVh,
    };
  }

  // Minimal template keeps clean typographic proportion
  if (template === 'minimal') {
    const minPx = Math.round(Math.max(180, effectiveVh * (isMobile ? 3.2 : 4.6)));
    return {
      minHeight: `${minPx}px`,
      heightPreset: preset,
      effectiveVh,
    };
  }

  // Inside the editor preview frame (which sits inside a shorter split workspace), keep fullscreen
  // clearly immersive without pushing the toolbar off-canvas unpredictably
  if (isPreview) {
    const previewPx = Math.round(Math.max(240, (effectiveVh / 100) * (isMobile ? 640 : 680)));
    return {
      minHeight: `${previewPx}px`,
      heightPreset: preset,
      effectiveVh,
    };
  }

  if (preset === 'fullscreen') {
    const headerOffset = config.showHeader ? ' - 68px' : '';
    return {
      minHeight: `calc(100svh${headerOffset})`,
      heightPreset: preset,
      effectiveVh: 100,
    };
  }

  const floorPx = isMobile ? 240 : 280;
  return {
    minHeight: `max(${floorPx}px, ${effectiveVh}svh)`,
    heightPreset: preset,
    effectiveVh,
  };
}

/**
 * Resolves the active 9-point anchor position, falling back gracefully to legacy titleAlignment.
 */
export function resolveNinePointPosition(config: GalleryDesignConfig): CoverNinePointPosition {
  if (config.coverTextPosition && NINE_POINT_POSITIONS.includes(config.coverTextPosition)) {
    return config.coverTextPosition;
  }
  if (config.titleAlignment === 'center') return 'bottom-center';
  if (config.titleAlignment === 'right') return 'bottom-right';
  return 'bottom-left';
}

export interface NinePointFlexLayout {
  verticalAlign: 'flex-start' | 'center' | 'flex-end';
  horizontalAlign: 'flex-start' | 'center' | 'flex-end';
  defaultTextAlign: 'left' | 'center' | 'right';
}

export function resolveNinePointFlex(position: CoverNinePointPosition): NinePointFlexLayout {
  const [v, h] = position.split('-') as ['top' | 'middle' | 'bottom', 'left' | 'center' | 'right'];
  return {
    verticalAlign: v === 'top' ? 'flex-start' : v === 'middle' ? 'center' : 'flex-end',
    horizontalAlign: h === 'left' ? 'flex-start' : h === 'center' ? 'center' : 'flex-end',
    defaultTextAlign: h,
  };
}

/**
 * Resolves the active overlay type, honoring true 0% opacity (never forcing a scrim).
 */
export function resolveCoverOverlay(
  config: GalleryDesignConfig,
  template: CoverTemplateId,
): {
  type: CoverOverlayType;
  color: string;
  opacityPct: number;
  cssStyle: Record<string, string> | null;
} {
  const rawOpacity =
    typeof config.overlayOpacity === 'number' && Number.isFinite(config.overlayOpacity)
      ? config.overlayOpacity
      : 32;
  const opacityPct = Math.max(0, Math.min(85, Math.round(rawOpacity)));

  const color = parseHexColor(config.coverOverlayColor)
    ? config.coverOverlayColor!
    : '#0C0C10';

  const defaultType: CoverOverlayType =
    template === 'split' || template === 'minimal' || template === 'poster'
      ? 'none'
      : resolveNinePointPosition(config).startsWith('top')
        ? 'top-gradient'
        : config.titleAlignment === 'left'
          ? 'left-gradient'
          : 'bottom-gradient';

  const type: CoverOverlayType = config.coverOverlayType ?? defaultType;

  if (type === 'none' || opacityPct <= 0) {
    return { type, color, opacityPct: 0, cssStyle: null };
  }

  const a = opacityPct / 100;
  const strong = Math.min(0.95, a * 1.12);
  const mid = a * 0.65;
  const soft = a * 0.16;

  switch (type) {
    case 'solid':
      return {
        type,
        color,
        opacityPct,
        cssStyle: {
          backgroundColor: hexToRgba(color, a, `rgba(12,12,16,${a})`),
        },
      };
    case 'bottom-gradient':
      return {
        type,
        color,
        opacityPct,
        cssStyle: {
          backgroundImage: `linear-gradient(180deg, ${hexToRgba(color, soft, 'rgba(12,12,16,0.05)')} 0%, ${hexToRgba(color, mid, 'rgba(12,12,16,0.3)')} 55%, ${hexToRgba(color, strong, 'rgba(12,12,16,0.75)')} 100%)`,
        },
      };
    case 'top-gradient':
      return {
        type,
        color,
        opacityPct,
        cssStyle: {
          backgroundImage: `linear-gradient(180deg, ${hexToRgba(color, strong, 'rgba(12,12,16,0.75)')} 0%, ${hexToRgba(color, mid, 'rgba(12,12,16,0.3)')} 48%, ${hexToRgba(color, soft, 'rgba(12,12,16,0.05)')} 100%)`,
        },
      };
    case 'left-gradient':
      return {
        type,
        color,
        opacityPct,
        cssStyle: {
          backgroundImage: `linear-gradient(90deg, ${hexToRgba(color, strong, 'rgba(12,12,16,0.75)')} 0%, ${hexToRgba(color, mid, 'rgba(12,12,16,0.35)')} 52%, ${hexToRgba(color, soft, 'rgba(12,12,16,0.05)')} 100%)`,
        },
      };
    case 'right-gradient':
      return {
        type,
        color,
        opacityPct,
        cssStyle: {
          backgroundImage: `linear-gradient(270deg, ${hexToRgba(color, strong, 'rgba(12,12,16,0.75)')} 0%, ${hexToRgba(color, mid, 'rgba(12,12,16,0.35)')} 52%, ${hexToRgba(color, soft, 'rgba(12,12,16,0.05)')} 100%)`,
        },
      };
    case 'vignette':
      return {
        type,
        color,
        opacityPct,
        cssStyle: {
          backgroundImage: `radial-gradient(ellipse at center, ${hexToRgba(color, soft * 0.5, 'rgba(12,12,16,0.02)')} 22%, ${hexToRgba(color, mid, 'rgba(12,12,16,0.35)')} 72%, ${hexToRgba(color, strong, 'rgba(12,12,16,0.8)')} 100%)`,
        },
      };
    default:
      return { type: 'none', color, opacityPct: 0, cssStyle: null };
  }
}

export interface PortraitRecommendation {
  shouldRecommend: boolean;
  message: string;
}

/**
 * Detects when a portrait photograph is placed into a wide full-bleed cover with Fill mode
 * and returns a non-intrusive recommendation without changing the user's selected style.
 */
export function evaluatePortraitCoverRecommendation(
  coverMedia: Pick<PublicGalleryMediaItem, 'width' | 'height' | 'isPhotostrip'> | null | undefined,
  template: CoverTemplateId,
  fitMode: CoverImageFitMode,
  containerWidth = 1280,
): PortraitRecommendation {
  if (!coverMedia || containerWidth < 720) {
    return { shouldRecommend: false, message: '' };
  }
  const w = coverMedia.width || 0;
  const h = coverMedia.height || 0;
  const isPortrait = coverMedia.isPhotostrip || (w > 0 && h > 0 && w / h < 0.88);
  const isWideCroppingTemplate =
    template === 'classic' || template === 'cinematic' || template === 'immersive';

  if (isPortrait && isWideCroppingTemplate && fitMode === 'fill') {
    return {
      shouldRecommend: true,
      message:
        'This cover photo is portrait. Try Poster, Split, or Fit display mode to show more of the frame without heavy cropping.',
    };
  }
  return { shouldRecommend: false, message: '' };
}

export interface ContrastWarningResult {
  contrastRatio: number;
  isLowContrast: boolean;
  message: string;
}

/**
 * Computes WCAG contrast ratio between the active cover title color and its effective backdrop.
 * Surfaces a helpful readability warning when contrast falls below WCAG AA large-text threshold (3.0:1).
 */
export function evaluateCoverReadability(options: {
  textColorHex: string;
  surfaceBgHex: string;
  textOverPhoto: boolean;
  overlayType: CoverOverlayType;
  overlayColorHex: string;
  overlayOpacityPct: number;
  textShadow: boolean;
}): ContrastWarningResult {
  const {
    textColorHex,
    surfaceBgHex,
    textOverPhoto,
    overlayType,
    overlayColorHex,
    overlayOpacityPct,
    textShadow,
  } = options;

  const textLum = getRelativeLuminance(textColorHex);

  let effectiveBgHex = surfaceBgHex;
  if (textOverPhoto) {
    // Assume mid-bright photographic highlights (#9A958E) as worst-case bright photo area
    const basePhotoTone = '#9A958E';
    const effectiveOpacity =
      overlayType === 'none' || overlayOpacityPct <= 0
        ? 0
        : overlayType === 'solid'
          ? overlayOpacityPct / 100
          : Math.min(0.92, (overlayOpacityPct / 100) * 0.82);
    effectiveBgHex = mixHex(basePhotoTone, overlayColorHex, effectiveOpacity);
  }

  const bgLum = getRelativeLuminance(effectiveBgHex);
  const lighter = Math.max(textLum, bgLum);
  const darker = Math.min(textLum, bgLum);
  const rawRatio = (lighter + 0.05) / (darker + 0.05);
  // Subtle text shadow improves legibility slightly over photographs
  const effectiveRatio = textOverPhoto && textShadow ? rawRatio * 1.18 : rawRatio;
  const rounded = Math.round(effectiveRatio * 10) / 10;

  const threshold = textOverPhoto ? 3.0 : 4.2;
  if (effectiveRatio < threshold) {
    return {
      contrastRatio: rounded,
      isLowContrast: true,
      message: textOverPhoto
        ? `Low readability over bright photos (${rounded}:1). Increase overlay opacity, switch text color, or enable subtle text shadow.`
        : `Low contrast against cover background (${rounded}:1). Choose a higher-contrast title color or adjust background.`,
    };
  }

  return {
    contrastRatio: rounded,
    isLowContrast: false,
    message: '',
  };
}

export interface ResolvedTextRoleStyle {
  fontFamily: string;
  fontWeight: number;
  fontSizePx: number;
  letterSpacingEm: number;
  lineHeight: number;
  textTransform: 'none' | 'uppercase' | 'capitalize';
  color: string;
}

/**
 * Resolves independent Cover Title, Subtitle, and Supporting typography with container-aware
 * responsive scaling so narrow viewports (375px / 390px) never clip or overflow.
 */
export function resolveCoverRoleTypography(
  config: GalleryDesignConfig,
  role: 'title' | 'subtitle' | 'support',
  containerWidth: number,
  defaultColor: string,
): ResolvedTextRoleStyle {
  const isCompact = containerWidth < 640;
  const isTablet = containerWidth >= 640 && containerWidth < 1024;
  const scale = isCompact ? 0.62 : isTablet ? 0.82 : 1;

  const roleConfig: CoverTextStyleConfig | undefined =
    role === 'title'
      ? config.coverTitleTypography
      : role === 'subtitle'
        ? config.coverSubtitleTypography
        : config.coverSupportTypography;

  const fallbackFont =
    role === 'title'
      ? config.headingFont || 'Cormorant Garamond'
      : config.bodyFont || 'Manrope';
  const fontId = roleConfig?.fontFamily || fallbackFont;
  const spec = getFontSpec(fontId);

  const defaultDesktopSize =
    role === 'title'
      ? config.headingSize === 'sm'
        ? 36
        : config.headingSize === 'md'
          ? 48
          : spec.category === 'script'
            ? 68
            : spec.category === 'serif'
              ? 60
              : 50
      : role === 'subtitle'
        ? config.bodySize === 'sm'
          ? 15
          : 18
        : config.bodySize === 'sm'
          ? 12
          : 13;

  const baseSize = roleConfig?.fontSizePx ?? defaultDesktopSize;
  const minFloor = role === 'title' ? 26 : role === 'subtitle' ? 13 : 11;
  const scaledSize = Math.max(minFloor, Math.round(baseSize * (role === 'title' ? scale : isCompact ? 0.92 : 1)));

  const defaultWeight =
    role === 'title'
      ? config.headingWeight ?? 500
      : role === 'subtitle'
        ? 400
        : 500;

  const fontWeight = clampFontWeightForFamily(fontId, roleConfig?.fontWeight ?? defaultWeight);

  const defaultTracking =
    role === 'title'
      ? spec.category === 'sans'
        ? -0.025
        : spec.category === 'script'
          ? 0.01
          : -0.01
      : role === 'support'
        ? 0.14
        : 0;

  const defaultLineHeight =
    role === 'title' ? (spec.category === 'script' ? 1.12 : 1.06) : 1.5;

  const defaultTransform =
    role === 'support' ? 'uppercase' : 'none';

  const color =
    roleConfig?.color && parseHexColor(roleConfig.color)
      ? roleConfig.color
      : defaultColor;

  return {
    fontFamily: resolveCuratedFontStack(fontId),
    fontWeight,
    fontSizePx: scaledSize,
    letterSpacingEm: roleConfig?.letterSpacingEm ?? defaultTracking,
    lineHeight: roleConfig?.lineHeight ?? defaultLineHeight,
    textTransform: roleConfig?.textTransform ?? defaultTransform,
    color,
  };
}

export function resolveActiveFocalPoint(
  config: GalleryDesignConfig,
  isMobileViewport: boolean,
): { x: number; y: number } {
  const x = isMobileViewport
    ? config.coverMobileFocalX ?? config.coverFocalX ?? 50
    : config.coverFocalX ?? 50;
  const y = isMobileViewport
    ? config.coverMobileFocalY ?? config.coverFocalY ?? 42
    : config.coverFocalY ?? 42;
  return {
    x: Math.max(0, Math.min(100, Math.round(x))),
    y: Math.max(0, Math.min(100, Math.round(y))),
  };
}

export function resolveCoverImageFit(
  config: GalleryDesignConfig,
  template: CoverTemplateId,
): CoverImageFitMode {
  if (config.coverImageFit) return config.coverImageFit;
  if (template === 'poster') return 'fit';
  return 'fill';
}

export function resolvePosterBackdrop(config: GalleryDesignConfig): CoverPosterBackdrop {
  return config.coverPosterBackdrop || 'blur';
}

export function resolveCoverZoom(config: GalleryDesignConfig): number {
  const raw = config.coverZoom;
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 1;
  return Math.max(1, Math.min(2.2, Number(raw.toFixed(2))));
}
