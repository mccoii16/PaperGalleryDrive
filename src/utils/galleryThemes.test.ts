import test from 'node:test';
import assert from 'node:assert/strict';
import type { GalleryDesignConfig, GalleryThemeId } from '../types/gallery';
import {
  GALLERY_THEMES,
  buildThemeConfigPatch,
  getGalleryThemeById,
  isFontPairingCustomized,
  isThemeCustomized,
  resolveAllowedThemeLayout,
} from './galleryThemes';
import {
  resolveGalleryCornerRadiusPx,
  resolveGallerySpacingPx,
  resolveStudioGalleryTheme,
} from './galleryDesignStudio';
import { FONT_PAIRING_PRESETS, extractActiveGalleryFonts } from './galleryFonts';

function createBaseGalleryConfig(): GalleryDesignConfig {
  return {
    designVersion: 2,
    theme: 'light',
    backgroundColor: '#FFFFFF',
    headingColor: '#111114',
    bodyColor: '#64646E',
    accentColor: '#7020F8',
    headingFont: 'Cormorant Garamond',
    bodyFont: 'Manrope',
    headingSize: 'lg',
    bodySize: 'md',
    headingWeight: 500,
    textAlignment: 'center',
    coverStyle: 'fullscreen',
    coverHeight: 'standard',
    titleAlignment: 'center',
    overlayOpacity: 32,
    coverMediaId: 'photo-hero-123',
    coverFocalX: 64,
    coverFocalY: 28,
    coverMobileMediaId: 'photo-mobile-456',
    coverMobileFocalX: 48,
    coverMobileFocalY: 22,
    coverDisplayTitle: 'Elena & Mateo Forever',
    coverOverline: 'The Wedding Of',
    coverSubtitle: 'A Sunset Celebration in Cebu',
    coverLocation: 'Cebu City, Philippines',
    coverShowTitle: true,
    coverShowDate: false,
    coverShowLocation: true,
    coverShowWelcome: true,
    coverShowCta: true,
    coverCtaLabel: 'Explore Gallery',
    layout: 'masonry',
    imageSpacing: 'balanced',
    contentWidth: 'standard',
    showHeader: true,
    showBranding: true,
    businessName: 'Studio Lumina',
    logoText: 'LUMINA',
    logoUrl: 'https://example.com/logo.png',
    welcomeMessage: 'Thank you for celebrating with us!',
    showFooter: true,
    footerMessage: 'Captured by Studio Lumina',
    websiteUrl: 'https://studiolumina.ph',
    facebookUrl: 'https://facebook.com/studiolumina',
    messengerUrl: 'https://m.me/studiolumina',
    bookingCtaEnabled: true,
    bookingCtaLabel: 'Book Your Event',
    hidePlatformAttribution: true,
  };
}

test('all 10 original themes exist with exact requested hex palettes, fonts, covers, and layouts', () => {
  assert.equal(GALLERY_THEMES.length, 10);

  const expected: Record<
    GalleryThemeId,
    {
      bg: string;
      heading: string;
      body: string;
      accent: string;
      headingFont: string;
      bodyFont: string;
      cover: string;
      layout: string;
      mode: 'light' | 'dark';
    }
  > = {
    amour: {
      bg: '#FAF7F2',
      heading: '#3B302B',
      body: '#71635D',
      accent: '#94734E',
      headingFont: 'Cormorant Garamond',
      bodyFont: 'Manrope',
      cover: 'cinematic',
      layout: 'editorial',
      mode: 'light',
    },
    noir: {
      bg: '#101010',
      heading: '#F8F8F8',
      body: '#C6C6C6',
      accent: '#D6BA87',
      headingFont: 'Bodoni Moda',
      bodyFont: 'Inter',
      cover: 'immersive',
      layout: 'masonry',
      mode: 'dark',
    },
    lumiere: {
      bg: '#FFFFFF',
      heading: '#222222',
      body: '#626262',
      accent: '#676767',
      headingFont: 'Marcellus',
      bodyFont: 'Manrope',
      cover: 'framed',
      layout: 'editorial',
      mode: 'light',
    },
    soleil: {
      bg: '#FBF5EB',
      heading: '#493629',
      body: '#756052',
      accent: '#A95535',
      headingFont: 'DM Serif Display',
      bodyFont: 'DM Sans',
      cover: 'split',
      layout: 'mosaic',
      mode: 'light',
    },
    evergreen: {
      bg: '#F7F8F2',
      heading: '#263D32',
      body: '#58675E',
      accent: '#497052',
      headingFont: 'Cormorant Garamond',
      bodyFont: 'Manrope',
      cover: 'cinematic',
      layout: 'editorial',
      mode: 'light',
    },
    velvet: {
      bg: '#24171C',
      heading: '#FAEEE7',
      body: '#D6C4BF',
      accent: '#D8B180',
      headingFont: 'Playfair Display',
      bodyFont: 'Inter',
      cover: 'immersive',
      layout: 'masonry',
      mode: 'dark',
    },
    blush: {
      bg: '#FFF8F7',
      heading: '#382727',
      body: '#695553',
      accent: '#B65F6D',
      headingFont: 'Playfair Display',
      bodyFont: 'Manrope',
      cover: 'immersive',
      layout: 'masonry',
      mode: 'light',
    },
    canvas: {
      bg: '#FFFFFF',
      heading: '#171717',
      body: '#565656',
      accent: '#292929',
      headingFont: 'Manrope',
      bodyFont: 'Inter',
      cover: 'minimal',
      layout: 'classic',
      mode: 'light',
    },
    fiesta: {
      bg: '#FFFAF5',
      heading: '#302540',
      body: '#62576B',
      accent: '#B43D62',
      headingFont: 'Poppins',
      bodyFont: 'DM Sans',
      cover: 'split',
      layout: 'mosaic',
      mode: 'light',
    },
    monochrome: {
      bg: '#F2F2F2',
      heading: '#111111',
      body: '#555555',
      accent: '#252525',
      headingFont: 'Bodoni Moda',
      bodyFont: 'Montserrat',
      cover: 'editorial',
      layout: 'editorial',
      mode: 'light',
    },
  };

  for (const [id, spec] of Object.entries(expected)) {
    const theme = getGalleryThemeById(id as GalleryThemeId);
    assert.ok(theme, `Theme ${id} must exist`);
    assert.equal(theme.palette.background, spec.bg);
    assert.equal(theme.palette.heading, spec.heading);
    assert.equal(theme.palette.body, spec.body);
    assert.equal(theme.palette.accent, spec.accent);
    assert.equal(theme.typography.headingFont, spec.headingFont);
    assert.equal(theme.typography.bodyFont, spec.bodyFont);
    assert.equal(theme.cover.template, spec.cover);
    assert.equal(theme.gallery.layout, spec.layout);
    assert.equal(theme.mode, spec.mode);
  }

  // Blush-specific editorial specs: 12px spacing, 6px corner radius, bottom-center + bottom-gradient
  const blush = getGalleryThemeById('blush')!;
  assert.equal(blush.gallery.imageSpacingPx, 12);
  assert.equal(blush.gallery.cornerRadiusPx, 6);
  assert.equal(blush.cover.textPosition, 'bottom-center');
  assert.equal(blush.cover.overlayType, 'bottom-gradient');
});

test('buildThemeConfigPatch never overwrites user photos, focal points, titles, branding, or visibility toggles across all 3 scopes', () => {
  const base = createBaseGalleryConfig();
  const protectedKeys: Array<keyof GalleryDesignConfig> = [
    'coverMediaId',
    'coverFocalX',
    'coverFocalY',
    'coverMobileMediaId',
    'coverMobileFocalX',
    'coverMobileFocalY',
    'coverDisplayTitle',
    'coverOverline',
    'coverSubtitle',
    'coverLocation',
    'coverShowTitle',
    'coverShowDate',
    'coverShowLocation',
    'coverShowWelcome',
    'coverShowCta',
    'coverCtaLabel',
    'showHeader',
    'showBranding',
    'businessName',
    'logoText',
    'logoUrl',
    'welcomeMessage',
    'showFooter',
    'footerMessage',
    'websiteUrl',
    'facebookUrl',
    'messengerUrl',
    'bookingCtaEnabled',
    'bookingCtaLabel',
    'hidePlatformAttribution',
  ];

  for (const scope of ['full', 'colors', 'typography'] as const) {
    for (const theme of GALLERY_THEMES) {
      const { patch } = buildThemeConfigPatch(base, theme.id, scope);
      const merged: GalleryDesignConfig = { ...base, ...patch };
      for (const key of protectedKeys) {
        assert.deepEqual(
          merged[key],
          base[key],
          `Protected key "${key}" must not be overwritten when applying ${theme.id} (${scope})`,
        );
      }
    }
  }
});

test('colors-only and typography-only scopes only change their targeted properties', () => {
  const base = createBaseGalleryConfig();

  const colorsRes = buildThemeConfigPatch(base, 'noir', 'colors');
  const withColors: GalleryDesignConfig = { ...base, ...colorsRes.patch };
  assert.equal(withColors.backgroundColor, '#101010');
  assert.equal(withColors.accentColor, '#D6BA87');
  assert.equal(withColors.headingFont, base.headingFont);
  assert.equal(withColors.coverTemplate, base.coverTemplate);
  assert.equal(withColors.layout, base.layout);

  const typoRes = buildThemeConfigPatch(base, 'monochrome', 'typography');
  const withTypo: GalleryDesignConfig = { ...base, ...typoRes.patch };
  assert.equal(withTypo.headingFont, 'Bodoni Moda');
  assert.equal(withTypo.bodyFont, 'Montserrat');
  assert.equal(withTypo.backgroundColor, base.backgroundColor);
  assert.equal(withTypo.accentColor, base.accentColor);
  assert.equal(withTypo.layout, base.layout);
});

test('resolveAllowedThemeLayout preserves plan entitlements and explains fallback', () => {
  const allowed = resolveAllowedThemeLayout('editorial', ['masonry', 'editorial']);
  assert.equal(allowed.layout, 'editorial');
  assert.equal(allowed.fallbackUsed, false);
  assert.equal(allowed.fallbackReason, null);

  const restricted = resolveAllowedThemeLayout('mosaic', ['masonry']);
  assert.equal(restricted.layout, 'masonry');
  assert.equal(restricted.fallbackUsed, true);
  assert.ok(restricted.fallbackReason && restricted.fallbackReason.includes('Masonry'));

  const base = createBaseGalleryConfig();
  const res = buildThemeConfigPatch(base, 'soleil', 'full', ['masonry']);
  assert.equal(res.patch.layout, 'masonry');
  assert.equal(res.layoutFallbackUsed, true);
});

test('isThemeCustomized accurately detects pristine vs user-edited themes', () => {
  const base = createBaseGalleryConfig();
  const { patch } = buildThemeConfigPatch(base, 'blush', 'full');
  const applied: GalleryDesignConfig = { ...base, ...patch };

  assert.equal(isThemeCustomized(applied), false);
  assert.equal(resolveGallerySpacingPx(applied), 12);
  assert.equal(resolveGalleryCornerRadiusPx(applied), 6);

  // Modifying accent color marks theme as customized
  assert.equal(isThemeCustomized({ ...applied, accentColor: '#7020F8' }), true);
  // Modifying corner radius marks theme as customized
  assert.equal(isThemeCustomized({ ...applied, imageCornerRadiusPx: 14 }), true);
  // Modifying heading font marks theme as customized
  assert.equal(isThemeCustomized({ ...applied, headingFont: 'Lora' }), true);
});

test('isFontPairingCustomized detects manual edits after selecting a font pairing preset', () => {
  const base = createBaseGalleryConfig();
  const preset = FONT_PAIRING_PRESETS[0];
  const withPreset: GalleryDesignConfig = {
    ...base,
    coverFontPresetId: preset.id,
    headingFont: preset.headingFont,
    bodyFont: preset.bodyFont,
    coverTitleTypography: { ...preset.titleTypography },
    coverSubtitleTypography: { ...preset.subtitleTypography },
    coverSupportTypography: { ...preset.supportTypography },
  };

  assert.equal(isFontPairingCustomized(withPreset), false);
  assert.equal(
    isFontPairingCustomized({
      ...withPreset,
      coverTitleTypography: { ...preset.titleTypography, fontSizePx: 80 },
    }),
    true,
  );
  assert.equal(
    isFontPairingCustomized({
      ...withPreset,
      headingFont: 'Bodoni Moda',
    }),
    true,
  );
});

test('dark themes (Noir & Velvet) produce accessible dark ink on gold accents and harmonious dark surfaces while Classic v1 stays untouched', () => {
  const base = createBaseGalleryConfig();

  for (const id of ['noir', 'velvet'] as const) {
    const { patch } = buildThemeConfigPatch(base, id, 'full');
    const resolved = resolveStudioGalleryTheme({ ...base, ...patch });
    assert.equal(resolved.isDark, true);
    // Gold accents (#D6BA87, #D8B180) must pair with dark obsidian text, never white
    assert.equal(resolved.primaryBtnText, '#111114');
    assert.equal(resolved.accentText, '#111114');
    assert.ok(resolved.dropdownBg && resolved.dropdownBg.startsWith('#'));
    assert.ok(resolved.lightboxBg && resolved.lightboxBg.startsWith('#'));
  }

  // Classic v1 config must keep default spacing & 8px radius unaffected by Studio overrides
  const classicV1: GalleryDesignConfig = {
    ...base,
    designVersion: 1,
    imageSpacing: 'balanced',
    imageSpacingPx: 24,
    imageCornerRadiusPx: 0,
  };
  assert.equal(resolveGallerySpacingPx(classicV1), 10);
  assert.equal(resolveGalleryCornerRadiusPx(classicV1), 8);
});

test('each theme dynamically loads only its active fonts (never all 13 fonts)', () => {
  const base = createBaseGalleryConfig();
  for (const theme of GALLERY_THEMES) {
    const { patch } = buildThemeConfigPatch(base, theme.id, 'full');
    const activeFonts = extractActiveGalleryFonts({ ...base, ...patch });
    assert.ok(activeFonts.length >= 1 && activeFonts.length <= 2, `${theme.id} should only load 1–2 fonts`);
    assert.ok(activeFonts.includes(theme.typography.headingFont));
    assert.ok(activeFonts.includes(theme.typography.bodyFont));
  }
});
