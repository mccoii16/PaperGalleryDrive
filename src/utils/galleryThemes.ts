import type {
  CoverHeightPreset,
  CoverNinePointPosition,
  CoverOverlayType,
  CoverStyle,
  CoverTemplateId,
  CoverTextStyleConfig,
  GalleryDesignConfig,
  GalleryFontFamily,
  GalleryLayoutMode,
  GalleryThemeId,
} from '../types/gallery';
import { STUDIO_DESIGN_VERSION } from './galleryDesignStudio';
import { FONT_PAIRING_PRESETS } from './galleryFonts';

export type ThemeApplyScope = 'full' | 'colors' | 'typography';

export interface GalleryThemeDefinition {
  id: GalleryThemeId;
  name: string;
  tagline: string;
  mood: string;
  mode: 'light' | 'dark';
  palette: {
    background: string;
    heading: string;
    body: string;
    accent: string;
  };
  typography: {
    headingFont: GalleryFontFamily;
    bodyFont: GalleryFontFamily;
    headingSize: 'sm' | 'md' | 'lg';
    bodySize: 'sm' | 'md';
    headingWeight: 400 | 500 | 600;
    textAlignment: 'left' | 'center';
    coverTitle: CoverTextStyleConfig;
    coverSubtitle: CoverTextStyleConfig;
    coverSupport: CoverTextStyleConfig;
  };
  cover: {
    template: CoverTemplateId;
    legacyStyle: CoverStyle;
    heightPreset: CoverHeightPreset;
    legacyHeight: 'compact' | 'standard' | 'cinema';
    textPosition: CoverNinePointPosition;
    textAlign: 'left' | 'center' | 'right';
    overlayType: CoverOverlayType;
    overlayColor: string;
    overlayOpacity: number;
    textShadow: boolean;
    splitMediaPosition?: 'left' | 'right';
    frameMarginPx?: number;
    frameBorder?: boolean;
    coverBackgroundColor: string;
  };
  gallery: {
    layout: GalleryLayoutMode;
    imageSpacing: 'tight' | 'balanced' | 'airy';
    imageSpacingPx: number;
    contentWidth: 'narrow' | 'standard' | 'wide';
    cornerRadiusPx: number;
  };
}

export const GALLERY_THEMES: readonly GalleryThemeDefinition[] = [
  {
    id: 'amour',
    name: 'Amour',
    tagline: 'Romantic, refined & luxurious',
    mood: 'Warm ivory paper, brushed bronze accents, and generous editorial rhythm.',
    mode: 'light',
    palette: {
      background: '#FAF7F2',
      heading: '#3B302B',
      body: '#71635D',
      accent: '#94734E',
    },
    typography: {
      headingFont: 'Cormorant Garamond',
      bodyFont: 'Manrope',
      headingSize: 'lg',
      bodySize: 'md',
      headingWeight: 500,
      textAlignment: 'center',
      coverTitle: {
        fontFamily: 'Cormorant Garamond',
        fontWeight: 500,
        fontSizePx: 64,
        letterSpacingEm: -0.015,
        lineHeight: 1.04,
        textTransform: 'none',
      },
      coverSubtitle: {
        fontFamily: 'Manrope',
        fontWeight: 400,
        fontSizePx: 16,
        letterSpacingEm: 0.01,
        lineHeight: 1.55,
        textTransform: 'none',
      },
      coverSupport: {
        fontFamily: 'Manrope',
        fontWeight: 500,
        fontSizePx: 12,
        letterSpacingEm: 0.16,
        lineHeight: 1.45,
        textTransform: 'uppercase',
      },
    },
    cover: {
      template: 'cinematic',
      legacyStyle: 'fullscreen',
      heightPreset: 'cinematic',
      legacyHeight: 'cinema',
      textPosition: 'bottom-left',
      textAlign: 'left',
      overlayType: 'bottom-gradient',
      overlayColor: '#1E1612',
      overlayOpacity: 38,
      textShadow: true,
      coverBackgroundColor: '#FAF7F2',
    },
    gallery: {
      layout: 'editorial',
      imageSpacing: 'airy',
      imageSpacingPx: 22,
      contentWidth: 'standard',
      cornerRadiusPx: 4,
    },
  },
  {
    id: 'noir',
    name: 'Noir',
    tagline: 'Cinematic, dark & minimal',
    mood: 'True obsidian darkroom backdrop with antique champagne gold and sharp masonry.',
    mode: 'dark',
    palette: {
      background: '#101010',
      heading: '#F8F8F8',
      body: '#C6C6C6',
      accent: '#D6BA87',
    },
    typography: {
      headingFont: 'Bodoni Moda',
      bodyFont: 'Inter',
      headingSize: 'lg',
      bodySize: 'md',
      headingWeight: 500,
      textAlignment: 'center',
      coverTitle: {
        fontFamily: 'Bodoni Moda',
        fontWeight: 500,
        fontSizePx: 60,
        letterSpacingEm: -0.02,
        lineHeight: 1.03,
        textTransform: 'none',
      },
      coverSubtitle: {
        fontFamily: 'Inter',
        fontWeight: 400,
        fontSizePx: 15,
        letterSpacingEm: 0.01,
        lineHeight: 1.55,
        textTransform: 'none',
      },
      coverSupport: {
        fontFamily: 'Inter',
        fontWeight: 500,
        fontSizePx: 11,
        letterSpacingEm: 0.2,
        lineHeight: 1.4,
        textTransform: 'uppercase',
      },
    },
    cover: {
      template: 'immersive',
      legacyStyle: 'fullscreen',
      heightPreset: 'fullscreen',
      legacyHeight: 'cinema',
      textPosition: 'bottom-left',
      textAlign: 'left',
      overlayType: 'vignette',
      overlayColor: '#08080A',
      overlayOpacity: 46,
      textShadow: true,
      coverBackgroundColor: '#101010',
    },
    gallery: {
      layout: 'masonry',
      imageSpacing: 'balanced',
      imageSpacingPx: 14,
      contentWidth: 'wide',
      cornerRadiusPx: 2,
    },
  },
  {
    id: 'lumiere',
    name: 'Lumiere',
    tagline: 'Bright, airy & gallery-framed',
    mood: 'Gallery white canvas, architectural margins, and quiet classical poise.',
    mode: 'light',
    palette: {
      background: '#FFFFFF',
      heading: '#222222',
      body: '#626262',
      accent: '#676767',
    },
    typography: {
      headingFont: 'Marcellus',
      bodyFont: 'Manrope',
      headingSize: 'lg',
      bodySize: 'md',
      headingWeight: 400,
      textAlignment: 'center',
      coverTitle: {
        fontFamily: 'Marcellus',
        fontWeight: 400,
        fontSizePx: 54,
        letterSpacingEm: 0.02,
        lineHeight: 1.08,
        textTransform: 'none',
      },
      coverSubtitle: {
        fontFamily: 'Manrope',
        fontWeight: 400,
        fontSizePx: 15,
        letterSpacingEm: 0.01,
        lineHeight: 1.55,
        textTransform: 'none',
      },
      coverSupport: {
        fontFamily: 'Manrope',
        fontWeight: 500,
        fontSizePx: 11.5,
        letterSpacingEm: 0.16,
        lineHeight: 1.4,
        textTransform: 'uppercase',
      },
    },
    cover: {
      template: 'framed',
      legacyStyle: 'fullscreen',
      heightPreset: 'large',
      legacyHeight: 'standard',
      textPosition: 'bottom-center',
      textAlign: 'center',
      overlayType: 'bottom-gradient',
      overlayColor: '#141414',
      overlayOpacity: 30,
      textShadow: true,
      frameMarginPx: 36,
      frameBorder: true,
      coverBackgroundColor: '#FFFFFF',
    },
    gallery: {
      layout: 'editorial',
      imageSpacing: 'airy',
      imageSpacingPx: 24,
      contentWidth: 'standard',
      cornerRadiusPx: 2,
    },
  },
  {
    id: 'soleil',
    name: 'Soleil',
    tagline: 'Warm, tropical & organic',
    mood: 'Sun-warmed sand tones, terracotta accents, split hero, and sunlit mosaic grid.',
    mode: 'light',
    palette: {
      background: '#FBF5EB',
      heading: '#493629',
      body: '#756052',
      accent: '#A95535',
    },
    typography: {
      headingFont: 'DM Serif Display',
      bodyFont: 'DM Sans',
      headingSize: 'lg',
      bodySize: 'md',
      headingWeight: 400,
      textAlignment: 'left',
      coverTitle: {
        fontFamily: 'DM Serif Display',
        fontWeight: 400,
        fontSizePx: 54,
        letterSpacingEm: -0.01,
        lineHeight: 1.06,
        textTransform: 'none',
      },
      coverSubtitle: {
        fontFamily: 'DM Sans',
        fontWeight: 400,
        fontSizePx: 16,
        letterSpacingEm: 0,
        lineHeight: 1.55,
        textTransform: 'none',
      },
      coverSupport: {
        fontFamily: 'DM Sans',
        fontWeight: 500,
        fontSizePx: 12,
        letterSpacingEm: 0.14,
        lineHeight: 1.45,
        textTransform: 'uppercase',
      },
    },
    cover: {
      template: 'split',
      legacyStyle: 'split',
      heightPreset: 'large',
      legacyHeight: 'standard',
      textPosition: 'middle-left',
      textAlign: 'left',
      overlayType: 'none',
      overlayColor: '#2A1D14',
      overlayOpacity: 0,
      textShadow: false,
      splitMediaPosition: 'right',
      coverBackgroundColor: '#FBF5EB',
    },
    gallery: {
      layout: 'mosaic',
      imageSpacing: 'balanced',
      imageSpacingPx: 14,
      contentWidth: 'standard',
      cornerRadiusPx: 8,
    },
  },
  {
    id: 'evergreen',
    name: 'Evergreen',
    tagline: 'Botanical, natural & timeless',
    mood: 'Soft sage-tinted paper, deep pine ink, and calm organic storytelling.',
    mode: 'light',
    palette: {
      background: '#F7F8F2',
      heading: '#263D32',
      body: '#58675E',
      accent: '#497052',
    },
    typography: {
      headingFont: 'Cormorant Garamond',
      bodyFont: 'Manrope',
      headingSize: 'lg',
      bodySize: 'md',
      headingWeight: 500,
      textAlignment: 'center',
      coverTitle: {
        fontFamily: 'Cormorant Garamond',
        fontWeight: 500,
        fontSizePx: 62,
        letterSpacingEm: -0.01,
        lineHeight: 1.05,
        textTransform: 'none',
      },
      coverSubtitle: {
        fontFamily: 'Manrope',
        fontWeight: 400,
        fontSizePx: 16,
        letterSpacingEm: 0,
        lineHeight: 1.55,
        textTransform: 'none',
      },
      coverSupport: {
        fontFamily: 'Manrope',
        fontWeight: 500,
        fontSizePx: 12,
        letterSpacingEm: 0.16,
        lineHeight: 1.45,
        textTransform: 'uppercase',
      },
    },
    cover: {
      template: 'cinematic',
      legacyStyle: 'fullscreen',
      heightPreset: 'cinematic',
      legacyHeight: 'cinema',
      textPosition: 'bottom-left',
      textAlign: 'left',
      overlayType: 'bottom-gradient',
      overlayColor: '#121E18',
      overlayOpacity: 40,
      textShadow: true,
      coverBackgroundColor: '#F7F8F2',
    },
    gallery: {
      layout: 'editorial',
      imageSpacing: 'airy',
      imageSpacingPx: 20,
      contentWidth: 'standard',
      cornerRadiusPx: 4,
    },
  },
  {
    id: 'velvet',
    name: 'Velvet',
    tagline: 'Luxury, dramatic & sophisticated',
    mood: 'Deep plum-velvet backdrop paired with rose-ivory ink and warm gold accents.',
    mode: 'dark',
    palette: {
      background: '#24171C',
      heading: '#FAEEE7',
      body: '#D6C4BF',
      accent: '#D8B180',
    },
    typography: {
      headingFont: 'Playfair Display',
      bodyFont: 'Inter',
      headingSize: 'lg',
      bodySize: 'md',
      headingWeight: 500,
      textAlignment: 'center',
      coverTitle: {
        fontFamily: 'Playfair Display',
        fontWeight: 500,
        fontSizePx: 58,
        letterSpacingEm: -0.01,
        lineHeight: 1.06,
        textTransform: 'none',
      },
      coverSubtitle: {
        fontFamily: 'Inter',
        fontWeight: 400,
        fontSizePx: 15,
        letterSpacingEm: 0.01,
        lineHeight: 1.55,
        textTransform: 'none',
      },
      coverSupport: {
        fontFamily: 'Inter',
        fontWeight: 500,
        fontSizePx: 11.5,
        letterSpacingEm: 0.18,
        lineHeight: 1.4,
        textTransform: 'uppercase',
      },
    },
    cover: {
      template: 'immersive',
      legacyStyle: 'fullscreen',
      heightPreset: 'cinematic',
      legacyHeight: 'cinema',
      textPosition: 'bottom-center',
      textAlign: 'center',
      overlayType: 'vignette',
      overlayColor: '#1A0E13',
      overlayOpacity: 48,
      textShadow: true,
      coverBackgroundColor: '#24171C',
    },
    gallery: {
      layout: 'masonry',
      imageSpacing: 'balanced',
      imageSpacingPx: 14,
      contentWidth: 'standard',
      cornerRadiusPx: 4,
    },
  },
  {
    id: 'blush',
    name: 'Blush',
    tagline: 'Soft, romantic & contemporary',
    mood: 'Delicate rose-pearl canvas, bottom-centered immersive cover, 12px spacing & 6px corners.',
    mode: 'light',
    palette: {
      background: '#FFF8F7',
      heading: '#382727',
      body: '#695553',
      accent: '#B65F6D',
    },
    typography: {
      headingFont: 'Playfair Display',
      bodyFont: 'Manrope',
      headingSize: 'lg',
      bodySize: 'md',
      headingWeight: 500,
      textAlignment: 'center',
      coverTitle: {
        fontFamily: 'Playfair Display',
        fontWeight: 500,
        fontSizePx: 56,
        letterSpacingEm: -0.01,
        lineHeight: 1.06,
        textTransform: 'none',
      },
      coverSubtitle: {
        fontFamily: 'Manrope',
        fontWeight: 400,
        fontSizePx: 16,
        letterSpacingEm: 0.005,
        lineHeight: 1.55,
        textTransform: 'none',
      },
      coverSupport: {
        fontFamily: 'Manrope',
        fontWeight: 500,
        fontSizePx: 12,
        letterSpacingEm: 0.15,
        lineHeight: 1.45,
        textTransform: 'uppercase',
      },
    },
    cover: {
      template: 'immersive',
      legacyStyle: 'fullscreen',
      heightPreset: 'large',
      legacyHeight: 'standard',
      textPosition: 'bottom-center',
      textAlign: 'center',
      overlayType: 'bottom-gradient',
      overlayColor: '#241518',
      overlayOpacity: 34,
      textShadow: true,
      coverBackgroundColor: '#FFF8F7',
    },
    gallery: {
      layout: 'masonry',
      imageSpacing: 'balanced',
      imageSpacingPx: 12,
      contentWidth: 'standard',
      cornerRadiusPx: 6,
    },
  },
  {
    id: 'canvas',
    name: 'Canvas',
    tagline: 'Modern, clean & professional',
    mood: 'Crisp studio white, neutral graphite ink, minimal cover, and structured classic grid.',
    mode: 'light',
    palette: {
      background: '#FFFFFF',
      heading: '#171717',
      body: '#565656',
      accent: '#292929',
    },
    typography: {
      headingFont: 'Manrope',
      bodyFont: 'Inter',
      headingSize: 'md',
      bodySize: 'md',
      headingWeight: 600,
      textAlignment: 'center',
      coverTitle: {
        fontFamily: 'Manrope',
        fontWeight: 600,
        fontSizePx: 46,
        letterSpacingEm: -0.03,
        lineHeight: 1.08,
        textTransform: 'none',
      },
      coverSubtitle: {
        fontFamily: 'Inter',
        fontWeight: 400,
        fontSizePx: 15,
        letterSpacingEm: 0,
        lineHeight: 1.5,
        textTransform: 'none',
      },
      coverSupport: {
        fontFamily: 'Inter',
        fontWeight: 500,
        fontSizePx: 11.5,
        letterSpacingEm: 0.14,
        lineHeight: 1.4,
        textTransform: 'uppercase',
      },
    },
    cover: {
      template: 'minimal',
      legacyStyle: 'minimal',
      heightPreset: 'standard',
      legacyHeight: 'standard',
      textPosition: 'top-center',
      textAlign: 'center',
      overlayType: 'none',
      overlayColor: '#111114',
      overlayOpacity: 0,
      textShadow: false,
      coverBackgroundColor: '#FFFFFF',
    },
    gallery: {
      layout: 'classic',
      imageSpacing: 'balanced',
      imageSpacingPx: 14,
      contentWidth: 'standard',
      cornerRadiusPx: 4,
    },
  },
  {
    id: 'fiesta',
    name: 'Fiesta',
    tagline: 'Vibrant, celebratory & playful',
    mood: 'Warm cream backdrop, deep berry-plum ink, joyful magenta accent, and dynamic mosaic.',
    mode: 'light',
    palette: {
      background: '#FFFAF5',
      heading: '#302540',
      body: '#62576B',
      accent: '#B43D62',
    },
    typography: {
      headingFont: 'Poppins',
      bodyFont: 'DM Sans',
      headingSize: 'lg',
      bodySize: 'md',
      headingWeight: 600,
      textAlignment: 'left',
      coverTitle: {
        fontFamily: 'Poppins',
        fontWeight: 600,
        fontSizePx: 48,
        letterSpacingEm: -0.02,
        lineHeight: 1.08,
        textTransform: 'none',
      },
      coverSubtitle: {
        fontFamily: 'DM Sans',
        fontWeight: 400,
        fontSizePx: 16,
        letterSpacingEm: 0,
        lineHeight: 1.55,
        textTransform: 'none',
      },
      coverSupport: {
        fontFamily: 'DM Sans',
        fontWeight: 600,
        fontSizePx: 11.5,
        letterSpacingEm: 0.14,
        lineHeight: 1.4,
        textTransform: 'uppercase',
      },
    },
    cover: {
      template: 'split',
      legacyStyle: 'split',
      heightPreset: 'large',
      legacyHeight: 'standard',
      textPosition: 'middle-left',
      textAlign: 'left',
      overlayType: 'none',
      overlayColor: '#251933',
      overlayOpacity: 0,
      textShadow: false,
      splitMediaPosition: 'right',
      coverBackgroundColor: '#FFFAF5',
    },
    gallery: {
      layout: 'mosaic',
      imageSpacing: 'balanced',
      imageSpacingPx: 12,
      contentWidth: 'standard',
      cornerRadiusPx: 8,
    },
  },
  {
    id: 'monochrome',
    name: 'Monochrome',
    tagline: 'Fashion-inspired & high-contrast',
    mood: 'Gallery-gray paper, stark black Bodoni headlines, asymmetrical editorial spread. Full-color photos preserved.',
    mode: 'light',
    palette: {
      background: '#F2F2F2',
      heading: '#111111',
      body: '#555555',
      accent: '#252525',
    },
    typography: {
      headingFont: 'Bodoni Moda',
      bodyFont: 'Montserrat',
      headingSize: 'lg',
      bodySize: 'md',
      headingWeight: 600,
      textAlignment: 'left',
      coverTitle: {
        fontFamily: 'Bodoni Moda',
        fontWeight: 600,
        fontSizePx: 60,
        letterSpacingEm: -0.02,
        lineHeight: 1.02,
        textTransform: 'none',
      },
      coverSubtitle: {
        fontFamily: 'Montserrat',
        fontWeight: 400,
        fontSizePx: 15,
        letterSpacingEm: 0.01,
        lineHeight: 1.55,
        textTransform: 'none',
      },
      coverSupport: {
        fontFamily: 'Montserrat',
        fontWeight: 500,
        fontSizePx: 11,
        letterSpacingEm: 0.2,
        lineHeight: 1.4,
        textTransform: 'uppercase',
      },
    },
    cover: {
      template: 'editorial',
      legacyStyle: 'fullscreen',
      heightPreset: 'large',
      legacyHeight: 'standard',
      textPosition: 'middle-left',
      textAlign: 'left',
      overlayType: 'none',
      overlayColor: '#111111',
      overlayOpacity: 0,
      textShadow: false,
      coverBackgroundColor: '#F2F2F2',
    },
    gallery: {
      layout: 'editorial',
      imageSpacing: 'airy',
      imageSpacingPx: 22,
      contentWidth: 'standard',
      cornerRadiusPx: 0,
    },
  },
] as const;

const GALLERY_THEME_MAP = new Map<GalleryThemeId, GalleryThemeDefinition>(
  GALLERY_THEMES.map((t) => [t.id, t]),
);

export function getGalleryThemeById(
  id?: GalleryThemeId | string | null,
): GalleryThemeDefinition | null {
  if (!id) return null;
  return GALLERY_THEME_MAP.get(id as GalleryThemeId) || null;
}

export interface AllowedLayoutResolution {
  layout: GalleryLayoutMode;
  fallbackUsed: boolean;
  fallbackReason: string | null;
}

/**
 * Preserves existing plan entitlements: if a theme's preferred layout isn't included in
 * allowedLayouts, falls back cleanly to an allowed layout and returns a clear notice.
 */
export function resolveAllowedThemeLayout(
  desired: GalleryLayoutMode,
  allowedLayouts?: readonly GalleryLayoutMode[] | null,
): AllowedLayoutResolution {
  if (!allowedLayouts || allowedLayouts.length === 0 || allowedLayouts.includes(desired)) {
    return { layout: desired, fallbackUsed: false, fallbackReason: null };
  }
  const fallback: GalleryLayoutMode = allowedLayouts.includes('masonry')
    ? 'masonry'
    : allowedLayouts[0];
  const labelMap: Record<GalleryLayoutMode, string> = {
    masonry: 'Masonry',
    grid: 'Uniform Grid',
    justified: 'Justified',
    minimal: 'Minimal',
    editorial: 'Editorial',
    spotlight: 'Spotlight',
    mosaic: 'Mosaic',
    classic: 'Classic Grid',
    photostrip: 'Photostrip',
  };
  return {
    layout: fallback,
    fallbackUsed: true,
    fallbackReason: `Your current plan uses ${labelMap[fallback]} instead of ${labelMap[desired]} for the photo grid.`,
  };
}

export interface ThemePatchResult {
  patch: Partial<GalleryDesignConfig>;
  layoutFallbackUsed: boolean;
  layoutFallbackReason: string | null;
}

/**
 * Builds a non-destructive GalleryDesignConfig patch for Full Theme, Colors Only, or Typography Only.
 * Strictly preserves all user content, photos, focal points, business branding, URLs, and visibility toggles.
 */
export function buildThemeConfigPatch(
  currentConfig: GalleryDesignConfig,
  themeId: GalleryThemeId,
  scope: ThemeApplyScope,
  allowedLayouts?: readonly GalleryLayoutMode[] | null,
): ThemePatchResult {
  const theme = getGalleryThemeById(themeId);
  if (!theme) {
    return { patch: {}, layoutFallbackUsed: false, layoutFallbackReason: null };
  }

  if (scope === 'colors') {
    // Strip manual cover text color overrides so cover typography automatically adapts to the new palette
    const stripColor = (style?: CoverTextStyleConfig): CoverTextStyleConfig | undefined =>
      style ? { ...style, color: undefined } : undefined;

    return {
      patch: {
        designVersion: STUDIO_DESIGN_VERSION,
        theme: theme.mode,
        backgroundColor: theme.palette.background,
        headingColor: theme.palette.heading,
        bodyColor: theme.palette.body,
        accentColor: theme.palette.accent,
        coverBackgroundColor: theme.cover.coverBackgroundColor,
        coverOverlayColor: theme.cover.overlayColor,
        coverTitleTypography: stripColor(currentConfig.coverTitleTypography),
        coverSubtitleTypography: stripColor(currentConfig.coverSubtitleTypography),
        coverSupportTypography: stripColor(currentConfig.coverSupportTypography),
      },
      layoutFallbackUsed: false,
      layoutFallbackReason: null,
    };
  }

  if (scope === 'typography') {
    const preserveColor = (
      next: CoverTextStyleConfig,
      prev?: CoverTextStyleConfig,
    ): CoverTextStyleConfig => ({
      ...next,
      ...(prev?.color ? { color: prev.color } : {}),
    });

    return {
      patch: {
        designVersion: STUDIO_DESIGN_VERSION,
        headingFont: theme.typography.headingFont,
        bodyFont: theme.typography.bodyFont,
        headingSize: theme.typography.headingSize,
        bodySize: theme.typography.bodySize,
        headingWeight: theme.typography.headingWeight,
        coverFontPresetId: undefined,
        coverTitleTypography: preserveColor(
          theme.typography.coverTitle,
          currentConfig.coverTitleTypography,
        ),
        coverSubtitleTypography: preserveColor(
          theme.typography.coverSubtitle,
          currentConfig.coverSubtitleTypography,
        ),
        coverSupportTypography: preserveColor(
          theme.typography.coverSupport,
          currentConfig.coverSupportTypography,
        ),
      },
      layoutFallbackUsed: false,
      layoutFallbackReason: null,
    };
  }

  // Full theme application — coordinates cover, colors, typography, spacing, radius, and layout
  // while NEVER touching event metadata, cover photo, focal points, welcome copy, or visibility flags.
  const layoutRes = resolveAllowedThemeLayout(theme.gallery.layout, allowedLayouts);

  return {
    patch: {
      designVersion: STUDIO_DESIGN_VERSION,
      themePresetId: theme.id,
      theme: theme.mode,
      backgroundColor: theme.palette.background,
      headingColor: theme.palette.heading,
      bodyColor: theme.palette.body,
      accentColor: theme.palette.accent,

      headingFont: theme.typography.headingFont,
      bodyFont: theme.typography.bodyFont,
      headingSize: theme.typography.headingSize,
      bodySize: theme.typography.bodySize,
      headingWeight: theme.typography.headingWeight,
      textAlignment: theme.typography.textAlignment,
      coverFontPresetId: undefined,
      coverTitleTypography: { ...theme.typography.coverTitle },
      coverSubtitleTypography: { ...theme.typography.coverSubtitle },
      coverSupportTypography: { ...theme.typography.coverSupport },

      coverTemplate: theme.cover.template,
      coverStyle: theme.cover.legacyStyle,
      coverHeightPreset: theme.cover.heightPreset,
      coverHeight: theme.cover.legacyHeight,
      coverTextPosition: theme.cover.textPosition,
      coverTextAlign: theme.cover.textAlign,
      titleAlignment: theme.cover.textAlign,
      coverOverlayType: theme.cover.overlayType,
      coverOverlayColor: theme.cover.overlayColor,
      overlayOpacity: theme.cover.overlayOpacity,
      coverTextShadow: theme.cover.textShadow,
      coverBackgroundColor: theme.cover.coverBackgroundColor,
      coverSplitMediaPosition: theme.cover.splitMediaPosition,
      coverFrameMarginPx: theme.cover.frameMarginPx,
      coverFrameBorder: theme.cover.frameBorder,

      layout: layoutRes.layout,
      imageSpacing: theme.gallery.imageSpacing,
      imageSpacingPx: theme.gallery.imageSpacingPx,
      contentWidth: theme.gallery.contentWidth,
      imageCornerRadiusPx: theme.gallery.cornerRadiusPx,
    },
    layoutFallbackUsed: layoutRes.fallbackUsed,
    layoutFallbackReason: layoutRes.fallbackReason,
  };
}

function normHex(value?: string): string {
  return (value || '').trim().toUpperCase();
}

function sameTextRole(
  actual: CoverTextStyleConfig | undefined,
  expected: CoverTextStyleConfig,
): boolean {
  if (!actual) return false;
  if (actual.fontFamily !== expected.fontFamily) return false;
  if ((actual.fontWeight ?? expected.fontWeight) !== expected.fontWeight) return false;
  if ((actual.fontSizePx ?? expected.fontSizePx) !== expected.fontSizePx) return false;
  if ((actual.letterSpacingEm ?? expected.letterSpacingEm) !== expected.letterSpacingEm) return false;
  if ((actual.lineHeight ?? expected.lineHeight) !== expected.lineHeight) return false;
  if ((actual.textTransform ?? expected.textTransform) !== expected.textTransform) return false;
  if (actual.color && normHex(actual.color) !== normHex(expected.color)) return false;
  return true;
}

/**
 * Detects whether the user has modified any visual setting away from their active theme's defaults.
 */
export function isThemeCustomized(
  config: GalleryDesignConfig,
  allowedLayouts?: readonly GalleryLayoutMode[] | null,
): boolean {
  const theme = getGalleryThemeById(config.themePresetId);
  if (!theme) return false;

  const expectedLayout = resolveAllowedThemeLayout(theme.gallery.layout, allowedLayouts).layout;

  if (config.theme !== theme.mode) return true;
  if (normHex(config.backgroundColor) !== normHex(theme.palette.background)) return true;
  if (normHex(config.headingColor) !== normHex(theme.palette.heading)) return true;
  if (normHex(config.bodyColor) !== normHex(theme.palette.body)) return true;
  if (normHex(config.accentColor) !== normHex(theme.palette.accent)) return true;

  if (config.headingFont !== theme.typography.headingFont) return true;
  if (config.bodyFont !== theme.typography.bodyFont) return true;
  if (config.headingSize !== theme.typography.headingSize) return true;
  if (config.bodySize !== theme.typography.bodySize) return true;
  if (config.headingWeight !== theme.typography.headingWeight) return true;
  if (config.textAlignment !== theme.typography.textAlignment) return true;

  if (!sameTextRole(config.coverTitleTypography, theme.typography.coverTitle)) return true;
  if (!sameTextRole(config.coverSubtitleTypography, theme.typography.coverSubtitle)) return true;
  if (!sameTextRole(config.coverSupportTypography, theme.typography.coverSupport)) return true;

  if (config.coverTemplate !== theme.cover.template) return true;
  if (config.coverHeightPreset !== theme.cover.heightPreset) return true;
  if (config.coverTextPosition !== theme.cover.textPosition) return true;
  if (config.coverTextAlign !== theme.cover.textAlign) return true;
  if (config.coverOverlayType !== theme.cover.overlayType) return true;
  if (normHex(config.coverOverlayColor) !== normHex(theme.cover.overlayColor)) return true;
  if (config.overlayOpacity !== theme.cover.overlayOpacity) return true;
  if (Boolean(config.coverTextShadow) !== theme.cover.textShadow) return true;
  if (normHex(config.coverBackgroundColor) !== normHex(theme.cover.coverBackgroundColor)) return true;

  if (config.layout !== expectedLayout) return true;
  if (config.imageSpacing !== theme.gallery.imageSpacing) return true;
  if ((config.imageSpacingPx ?? theme.gallery.imageSpacingPx) !== theme.gallery.imageSpacingPx) return true;
  if (config.contentWidth !== theme.gallery.contentWidth) return true;
  if ((config.imageCornerRadiusPx ?? theme.gallery.cornerRadiusPx) !== theme.gallery.cornerRadiusPx) return true;

  return false;
}

/**
 * Detects whether the user manually modified typography settings after selecting a one-click font pairing preset.
 */
export function isFontPairingCustomized(config: GalleryDesignConfig): boolean {
  if (!config.coverFontPresetId) return false;
  const preset = FONT_PAIRING_PRESETS.find((p) => p.id === config.coverFontPresetId);
  if (!preset) return true;

  if (config.headingFont !== preset.headingFont) return true;
  if (config.bodyFont !== preset.bodyFont) return true;
  if (!sameTextRole(config.coverTitleTypography, preset.titleTypography)) return true;
  if (!sameTextRole(config.coverSubtitleTypography, preset.subtitleTypography)) return true;
  if (!sameTextRole(config.coverSupportTypography, preset.supportTypography)) return true;
  return false;
}
