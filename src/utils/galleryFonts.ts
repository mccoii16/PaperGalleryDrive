import type {
  CoverTextStyleConfig,
  GalleryDesignConfig,
  GalleryFontFamily,
} from '../types/gallery';

export type FontCategory = 'serif' | 'sans' | 'script';

export interface CuratedFontSpec {
  id: GalleryFontFamily;
  label: string;
  category: FontCategory;
  weights: readonly number[];
  cssStack: string;
  googleSpec: string;
  sampleText: string;
  /** Already preloaded in index.html */
  preloaded?: boolean;
}

export const CURATED_GALLERY_FONTS: readonly CuratedFontSpec[] = [
  // SERIF
  {
    id: 'Cormorant Garamond',
    label: 'Cormorant Garamond',
    category: 'serif',
    weights: [400, 500, 600],
    cssStack: '"Cormorant Garamond", Georgia, "Times New Roman", serif',
    googleSpec: 'Cormorant+Garamond:wght@400;500;600',
    sampleText: 'Timeless Editorial',
    preloaded: true,
  },
  {
    id: 'Playfair Display',
    label: 'Playfair Display',
    category: 'serif',
    weights: [400, 500, 600, 700],
    cssStack: '"Playfair Display", Georgia, serif',
    googleSpec: 'Playfair+Display:wght@400;500;600;700',
    sampleText: 'Classic Romance',
  },
  {
    id: 'DM Serif Display',
    label: 'DM Serif Display',
    category: 'serif',
    weights: [400],
    cssStack: '"DM Serif Display", Georgia, serif',
    googleSpec: 'DM+Serif+Display:wght@400',
    sampleText: 'Sculpted High Contrast',
  },
  {
    id: 'Bodoni Moda',
    label: 'Bodoni Moda',
    category: 'serif',
    weights: [400, 500, 600, 700],
    cssStack: '"Bodoni Moda", Georgia, serif',
    googleSpec: 'Bodoni+Moda:opsz,wght@6..96,400;6..96,500;6..96,600;6..96,700',
    sampleText: 'Luxury Monograph',
  },
  {
    id: 'Marcellus',
    label: 'Marcellus',
    category: 'serif',
    weights: [400],
    cssStack: '"Marcellus", Georgia, serif',
    googleSpec: 'Marcellus:wght@400',
    sampleText: 'Refined Inscription',
  },
  {
    id: 'Lora',
    label: 'Lora',
    category: 'serif',
    weights: [400, 500, 600, 700],
    cssStack: '"Lora", Georgia, serif',
    googleSpec: 'Lora:wght@400;500;600;700',
    sampleText: 'Warm Contemporary Serif',
  },

  // SANS SERIF
  {
    id: 'Manrope',
    label: 'Manrope',
    category: 'sans',
    weights: [400, 500, 600, 700],
    cssStack: '"Manrope", "Inter", system-ui, sans-serif',
    googleSpec: 'Manrope:wght@400;500;600;700',
    sampleText: 'Modern Studio Sans',
    preloaded: true,
  },
  {
    id: 'Inter',
    label: 'Inter',
    category: 'sans',
    weights: [400, 500, 600, 700],
    cssStack: '"Inter", system-ui, sans-serif',
    googleSpec: 'Inter:wght@400;500;600;700',
    sampleText: 'Crisp Swiss Clarity',
    preloaded: true,
  },
  {
    id: 'Montserrat',
    label: 'Montserrat',
    category: 'sans',
    weights: [400, 500, 600, 700],
    cssStack: '"Montserrat", system-ui, sans-serif',
    googleSpec: 'Montserrat:wght@400;500;600;700',
    sampleText: 'Geometric Architectural',
  },
  {
    id: 'DM Sans',
    label: 'DM Sans',
    category: 'sans',
    weights: [400, 500, 600, 700],
    cssStack: '"DM Sans", system-ui, sans-serif',
    googleSpec: 'DM+Sans:wght@400;500;600;700',
    sampleText: 'Clean Studio Grotesque',
  },
  {
    id: 'Poppins',
    label: 'Poppins',
    category: 'sans',
    weights: [400, 500, 600, 700],
    cssStack: '"Poppins", system-ui, sans-serif',
    googleSpec: 'Poppins:wght@400;500;600;700',
    sampleText: 'Balanced Geometric',
  },

  // SCRIPT
  {
    id: 'Great Vibes',
    label: 'Great Vibes',
    category: 'script',
    weights: [400],
    cssStack: '"Great Vibes", "Cormorant Garamond", cursive',
    googleSpec: 'Great+Vibes:wght@400',
    sampleText: 'Isabella & Mateo',
  },
  {
    id: 'Allura',
    label: 'Allura',
    category: 'script',
    weights: [400],
    cssStack: '"Allura", "Cormorant Garamond", cursive',
    googleSpec: 'Allura:wght@400',
    sampleText: 'Forever Begins',
  },
] as const;

const FONT_MAP = new Map<GalleryFontFamily, CuratedFontSpec>(
  CURATED_GALLERY_FONTS.map((spec) => [spec.id, spec]),
);

export function getFontSpec(font?: GalleryFontFamily | string | null): CuratedFontSpec {
  if (font && FONT_MAP.has(font as GalleryFontFamily)) {
    return FONT_MAP.get(font as GalleryFontFamily)!;
  }
  return FONT_MAP.get('Manrope')!;
}

export function resolveCuratedFontStack(font?: GalleryFontFamily | string | null): string {
  return getFontSpec(font).cssStack;
}

export function getAvailableFontWeights(font?: GalleryFontFamily | string | null): readonly number[] {
  return getFontSpec(font).weights;
}

export function clampFontWeightForFamily(
  font: GalleryFontFamily | string | undefined,
  desiredWeight: number | undefined,
): number {
  const weights = getAvailableFontWeights(font);
  if (!desiredWeight) return weights[0];
  if (weights.includes(desiredWeight)) return desiredWeight;
  return weights.reduce((closest, candidate) =>
    Math.abs(candidate - desiredWeight) < Math.abs(closest - desiredWeight)
      ? candidate
      : closest,
  );
}

export interface FontPairingPreset {
  id: string;
  name: string;
  tagline: string;
  headingFont: GalleryFontFamily;
  bodyFont: GalleryFontFamily;
  titleTypography: CoverTextStyleConfig;
  subtitleTypography: CoverTextStyleConfig;
  supportTypography: CoverTextStyleConfig;
}

export const FONT_PAIRING_PRESETS: readonly FontPairingPreset[] = [
  {
    id: 'romantic-wedding',
    name: 'Romantic Wedding',
    tagline: 'Calligraphic script & refined serif',
    headingFont: 'Cormorant Garamond',
    bodyFont: 'Manrope',
    titleTypography: {
      fontFamily: 'Great Vibes',
      fontWeight: 400,
      fontSizePx: 68,
      letterSpacingEm: 0.01,
      lineHeight: 1.06,
      textTransform: 'none',
    },
    subtitleTypography: {
      fontFamily: 'Cormorant Garamond',
      fontWeight: 400,
      fontSizePx: 20,
      letterSpacingEm: 0.02,
      lineHeight: 1.4,
      textTransform: 'none',
    },
    supportTypography: {
      fontFamily: 'Manrope',
      fontWeight: 500,
      fontSizePx: 12,
      letterSpacingEm: 0.16,
      lineHeight: 1.45,
      textTransform: 'uppercase',
    },
  },
  {
    id: 'modern-minimal',
    name: 'Modern Minimal',
    tagline: 'Clean architectural sans-serif',
    headingFont: 'Manrope',
    bodyFont: 'Inter',
    titleTypography: {
      fontFamily: 'Manrope',
      fontWeight: 500,
      fontSizePx: 48,
      letterSpacingEm: -0.03,
      lineHeight: 1.08,
      textTransform: 'none',
    },
    subtitleTypography: {
      fontFamily: 'Inter',
      fontWeight: 400,
      fontSizePx: 16,
      letterSpacingEm: 0,
      lineHeight: 1.5,
      textTransform: 'none',
    },
    supportTypography: {
      fontFamily: 'Inter',
      fontWeight: 500,
      fontSizePx: 12,
      letterSpacingEm: 0.14,
      lineHeight: 1.4,
      textTransform: 'uppercase',
    },
  },
  {
    id: 'luxury-editorial',
    name: 'Luxury Editorial',
    tagline: 'High-fashion serif & quiet grotesque',
    headingFont: 'Bodoni Moda',
    bodyFont: 'Montserrat',
    titleTypography: {
      fontFamily: 'Bodoni Moda',
      fontWeight: 500,
      fontSizePx: 58,
      letterSpacingEm: -0.02,
      lineHeight: 1.02,
      textTransform: 'none',
    },
    subtitleTypography: {
      fontFamily: 'Lora',
      fontWeight: 400,
      fontSizePx: 17,
      letterSpacingEm: 0.01,
      lineHeight: 1.5,
      textTransform: 'none',
    },
    supportTypography: {
      fontFamily: 'Montserrat',
      fontWeight: 500,
      fontSizePx: 11,
      letterSpacingEm: 0.2,
      lineHeight: 1.4,
      textTransform: 'uppercase',
    },
  },
  {
    id: 'elegant-classic',
    name: 'Elegant Classic',
    tagline: 'Heirloom Playfair & literary Lora',
    headingFont: 'Playfair Display',
    bodyFont: 'DM Sans',
    titleTypography: {
      fontFamily: 'Playfair Display',
      fontWeight: 500,
      fontSizePx: 54,
      letterSpacingEm: -0.015,
      lineHeight: 1.06,
      textTransform: 'none',
    },
    subtitleTypography: {
      fontFamily: 'Lora',
      fontWeight: 400,
      fontSizePx: 17,
      letterSpacingEm: 0.005,
      lineHeight: 1.55,
      textTransform: 'none',
    },
    supportTypography: {
      fontFamily: 'DM Sans',
      fontWeight: 500,
      fontSizePx: 12,
      letterSpacingEm: 0.14,
      lineHeight: 1.45,
      textTransform: 'uppercase',
    },
  },
  {
    id: 'contemporary-studio',
    name: 'Contemporary Studio',
    tagline: 'Sculpted DM Serif & crisp DM Sans',
    headingFont: 'DM Serif Display',
    bodyFont: 'DM Sans',
    titleTypography: {
      fontFamily: 'DM Serif Display',
      fontWeight: 400,
      fontSizePx: 54,
      letterSpacingEm: -0.01,
      lineHeight: 1.05,
      textTransform: 'none',
    },
    subtitleTypography: {
      fontFamily: 'DM Sans',
      fontWeight: 400,
      fontSizePx: 16,
      letterSpacingEm: 0,
      lineHeight: 1.5,
      textTransform: 'none',
    },
    supportTypography: {
      fontFamily: 'DM Sans',
      fontWeight: 500,
      fontSizePx: 12,
      letterSpacingEm: 0.14,
      lineHeight: 1.45,
      textTransform: 'uppercase',
    },
  },
  {
    id: 'bold-contemporary',
    name: 'Bold Contemporary',
    tagline: 'Confident Montserrat & geometric Poppins',
    headingFont: 'Montserrat',
    bodyFont: 'Poppins',
    titleTypography: {
      fontFamily: 'Montserrat',
      fontWeight: 700,
      fontSizePx: 48,
      letterSpacingEm: 0.04,
      lineHeight: 1.06,
      textTransform: 'uppercase',
    },
    subtitleTypography: {
      fontFamily: 'Poppins',
      fontWeight: 400,
      fontSizePx: 16,
      letterSpacingEm: 0.01,
      lineHeight: 1.5,
      textTransform: 'none',
    },
    supportTypography: {
      fontFamily: 'Poppins',
      fontWeight: 500,
      fontSizePx: 11.5,
      letterSpacingEm: 0.18,
      lineHeight: 1.4,
      textTransform: 'uppercase',
    },
  },
] as const;

/**
 * Extracts only the unique curated fonts actually required by a gallery config,
 * so public galleries never load unused webfonts.
 */
export function extractActiveGalleryFonts(config: GalleryDesignConfig): GalleryFontFamily[] {
  const candidates: Array<GalleryFontFamily | undefined> = [
    config.headingFont,
    config.bodyFont,
    config.coverTitleTypography?.fontFamily,
    config.coverSubtitleTypography?.fontFamily,
    config.coverSupportTypography?.fontFamily,
  ];
  const unique = new Set<GalleryFontFamily>();
  for (const font of candidates) {
    if (font && FONT_MAP.has(font)) {
      unique.add(font);
    }
  }
  return Array.from(unique);
}

/**
 * Builds a single Google Fonts stylesheet URL for only the non-preloaded requested fonts.
 * Returns null if every requested font is already preloaded in index.html.
 */
export function buildGoogleFontsStylesheetUrl(fonts: readonly GalleryFontFamily[]): string | null {
  const toLoad = Array.from(new Set(fonts))
    .map((id) => FONT_MAP.get(id))
    .filter((spec): spec is CuratedFontSpec => Boolean(spec && !spec.preloaded));

  if (toLoad.length === 0) return null;
  const query = toLoad.map((spec) => `family=${spec.googleSpec}`).join('&');
  return `https://fonts.googleapis.com/css2?${query}&display=swap`;
}

const injectedFontUrls = new Set<string>();

/**
 * Dynamically loads only the required Google Fonts stylesheets in the browser (idempotent).
 */
export function ensureGalleryFontsLoaded(fonts: readonly GalleryFontFamily[]): void {
  if (typeof document === 'undefined') return;
  const toLoad = Array.from(new Set(fonts))
    .map((id) => FONT_MAP.get(id))
    .filter((spec): spec is CuratedFontSpec => Boolean(spec && !spec.preloaded));

  for (const spec of toLoad) {
    const href = `https://fonts.googleapis.com/css2?family=${spec.googleSpec}&display=swap`;
    if (injectedFontUrls.has(href)) continue;
    const existing = document.head.querySelector(`link[data-piclaya-font="${CSS.escape(spec.id)}"]`);
    if (existing) {
      injectedFontUrls.add(href);
      continue;
    }
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.setAttribute('data-piclaya-font', spec.id);
    document.head.appendChild(link);
    injectedFontUrls.add(href);
  }
}

/**
 * Loads all curated fonts strictly for the editor font picker so samples render in their authentic typeface.
 */
export function ensureAllCuratedFontsLoadedForPicker(): void {
  ensureGalleryFontsLoaded(CURATED_GALLERY_FONTS.map((f) => f.id));
}
