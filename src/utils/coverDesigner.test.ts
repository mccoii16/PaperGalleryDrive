import test from 'node:test';
import assert from 'node:assert/strict';
import type { GalleryDesignConfig } from '../types/gallery';
import {
  COVER_TEMPLATES,
  NINE_POINT_POSITIONS,
  evaluateCoverReadability,
  evaluatePortraitCoverRecommendation,
  resolveActiveFocalPoint,
  resolveCoverImageFit,
  resolveCoverOverlay,
  resolveCoverRoleTypography,
  resolveCoverTemplate,
  resolveCoverZoom,
  resolveNinePointFlex,
  resolveNinePointPosition,
  resolveResponsiveCoverHeightCss,
} from './coverDesigner';
import {
  CURATED_GALLERY_FONTS,
  FONT_PAIRING_PRESETS,
  buildGoogleFontsStylesheetUrl,
  clampFontWeightForFamily,
  extractActiveGalleryFonts,
  getFontSpec,
} from './galleryFonts';

function makeConfig(overrides: Partial<GalleryDesignConfig> = {}): GalleryDesignConfig {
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
    headingWeight: 500,
    bodySize: 'md',
    textAlignment: 'center',
    coverMediaId: 'm1',
    coverStyle: 'fullscreen',
    coverHeight: 'standard',
    coverFocalX: 50,
    coverFocalY: 42,
    titleAlignment: 'left',
    overlayOpacity: 32,
    layout: 'masonry',
    imageSpacing: 'balanced',
    contentWidth: 'standard',
    showHeader: true,
    showFooter: true,
    showBranding: true,
    businessName: 'Studio Lumiere',
    logoText: '',
    logoUrl: '',
    welcomeMessage: 'Welcome to our gallery.',
    footerMessage: '',
    messengerUrl: '',
    facebookUrl: '',
    websiteUrl: '',
    bookingCtaEnabled: false,
    bookingCtaLabel: 'Inquire',
    ...overrides,
  };
}

test('resolves all 8 cover templates and preserves Classic v1 + legacy coverStyle compatibility', () => {
  assert.equal(COVER_TEMPLATES.length, 8);

  // Classic v1 always stays classic
  assert.equal(resolveCoverTemplate(makeConfig({ designVersion: 1, coverTemplate: 'poster' })), 'classic');
  assert.equal(resolveCoverTemplate(makeConfig({ designVersion: undefined, coverTemplate: 'editorial' })), 'classic');

  // Legacy Studio coverStyle fallback when coverTemplate is omitted
  assert.equal(resolveCoverTemplate(makeConfig({ coverStyle: 'split' })), 'split');
  assert.equal(resolveCoverTemplate(makeConfig({ coverStyle: 'minimal' })), 'minimal');
  assert.equal(resolveCoverTemplate(makeConfig({ coverStyle: 'fullscreen' })), 'cinematic');

  // Explicit templates all resolve cleanly
  for (const tpl of COVER_TEMPLATES) {
    assert.equal(resolveCoverTemplate(makeConfig({ coverTemplate: tpl.id })), tpl.id);
  }
});

test('portrait recommendation triggers only for portrait photos in wide Fill covers and never mutates config', () => {
  const portrait = { width: 1200, height: 1800, isPhotostrip: false };
  const landscape = { width: 1800, height: 1200, isPhotostrip: false };

  const shouldWarn = evaluatePortraitCoverRecommendation(portrait, 'cinematic', 'fill', 1280);
  assert.equal(shouldWarn.shouldRecommend, true);
  assert.match(shouldWarn.message, /Poster, Split, or Fit/i);

  // Does not warn for portrait-friendly Poster / Split or Fit display mode or landscape photo or mobile viewport
  assert.equal(evaluatePortraitCoverRecommendation(portrait, 'poster', 'fill', 1280).shouldRecommend, false);
  assert.equal(evaluatePortraitCoverRecommendation(portrait, 'split', 'fill', 1280).shouldRecommend, false);
  assert.equal(evaluatePortraitCoverRecommendation(portrait, 'cinematic', 'fit', 1280).shouldRecommend, false);
  assert.equal(evaluatePortraitCoverRecommendation(landscape, 'cinematic', 'fill', 1280).shouldRecommend, false);
  assert.equal(evaluatePortraitCoverRecommendation(portrait, 'cinematic', 'fill', 390).shouldRecommend, false);
});

test('all 7 overlay modes resolve cleanly and 0% opacity genuinely removes overlay CSS', () => {
  const zeroOpacity = resolveCoverOverlay(
    makeConfig({ coverOverlayType: 'solid', overlayOpacity: 0 }),
    'cinematic',
  );
  assert.equal(zeroOpacity.opacityPct, 0);
  assert.equal(zeroOpacity.cssStyle, null);

  const noneType = resolveCoverOverlay(
    makeConfig({ coverOverlayType: 'none', overlayOpacity: 60 }),
    'cinematic',
  );
  assert.equal(noneType.cssStyle, null);

  const types = [
    'solid',
    'bottom-gradient',
    'top-gradient',
    'left-gradient',
    'right-gradient',
    'vignette',
  ] as const;

  for (const type of types) {
    const res = resolveCoverOverlay(
      makeConfig({ coverOverlayType: type, overlayOpacity: 45, coverOverlayColor: '#121218' }),
      'immersive',
    );
    assert.ok(res.cssStyle !== null, `expected CSS style for overlay type ${type}`);
    assert.equal(res.opacityPct, 45);
  }
});

test('WCAG readability check flags low-contrast combinations and passes high-contrast ones', () => {
  const lowOverPhoto = evaluateCoverReadability({
    textColorHex: '#FFFFFF',
    surfaceBgHex: '#FFFFFF',
    textOverPhoto: true,
    overlayType: 'none',
    overlayColorHex: '#0C0C10',
    overlayOpacityPct: 0,
    textShadow: false,
  });
  assert.equal(lowOverPhoto.isLowContrast, true);

  const highOverPhoto = evaluateCoverReadability({
    textColorHex: '#FFFFFF',
    surfaceBgHex: '#FFFFFF',
    textOverPhoto: true,
    overlayType: 'bottom-gradient',
    overlayColorHex: '#0C0C10',
    overlayOpacityPct: 60,
    textShadow: true,
  });
  assert.equal(highOverPhoto.isLowContrast, false);

  const lowOnCanvas = evaluateCoverReadability({
    textColorHex: '#CCCCCC',
    surfaceBgHex: '#FFFFFF',
    textOverPhoto: false,
    overlayType: 'none',
    overlayColorHex: '#0C0C10',
    overlayOpacityPct: 0,
    textShadow: false,
  });
  assert.equal(lowOnCanvas.isLowContrast, true);
});

test('9-point positioning, separate desktop/mobile focal points, zoom, and svh cover heights work independently', () => {
  assert.equal(NINE_POINT_POSITIONS.length, 9);
  for (const pos of NINE_POINT_POSITIONS) {
    const resolved = resolveNinePointPosition(makeConfig({ coverTextPosition: pos }));
    assert.equal(resolved, pos);
    const flex = resolveNinePointFlex(resolved);
    assert.ok(['flex-start', 'center', 'flex-end'].includes(flex.verticalAlign));
    assert.ok(['flex-start', 'center', 'flex-end'].includes(flex.horizontalAlign));
  }

  const cfg = makeConfig({
    coverFocalX: 30,
    coverFocalY: 25,
    coverMobileFocalX: 70,
    coverMobileFocalY: 60,
    coverHeightPreset: 'fullscreen',
    coverMobileHeightPreset: 'custom',
    coverMobileCustomHeightVh: 72,
    coverZoom: 1.45,
  });

  assert.deepEqual(resolveActiveFocalPoint(cfg, false), { x: 30, y: 25 });
  assert.deepEqual(resolveActiveFocalPoint(cfg, true), { x: 70, y: 60 });
  assert.equal(resolveCoverZoom(cfg), 1.45);
  assert.equal(resolveCoverImageFit(makeConfig(), 'poster'), 'fit');

  const desktopHeight = resolveResponsiveCoverHeightCss(cfg, 'cinematic', 1440, false);
  assert.match(desktopHeight.minHeight, /100svh/);

  const mobileHeight = resolveResponsiveCoverHeightCss(cfg, 'cinematic', 390, false);
  assert.match(mobileHeight.minHeight, /72svh/);

  // Responsive typography scales down cleanly for narrow phones (375px / 390px)
  const desktopTitle = resolveCoverRoleTypography(cfg, 'title', 1440, '#FFFFFF');
  const phoneTitle = resolveCoverRoleTypography(cfg, 'title', 375, '#FFFFFF');
  assert.ok(phoneTitle.fontSizePx < desktopTitle.fontSizePx);
  assert.ok(phoneTitle.fontSizePx >= 26);
});

test('curated 13-font registry, 6 presets, weight clamping, and on-demand public font loading URL work accurately', () => {
  assert.equal(CURATED_GALLERY_FONTS.length, 13);
  assert.equal(FONT_PAIRING_PRESETS.length, 6);

  // Every preset references valid curated fonts
  for (const preset of FONT_PAIRING_PRESETS) {
    assert.equal(getFontSpec(preset.headingFont).id, preset.headingFont);
    assert.equal(getFontSpec(preset.bodyFont).id, preset.bodyFont);
    assert.equal(getFontSpec(preset.titleTypography.fontFamily).id, preset.titleTypography.fontFamily);
  }

  // Weight clamping respects actual available weights
  assert.equal(clampFontWeightForFamily('DM Serif Display', 700), 400);
  assert.equal(clampFontWeightForFamily('Great Vibes', 600), 400);
  assert.equal(clampFontWeightForFamily('Playfair Display', 600), 600);

  // Preloaded-only config needs zero additional stylesheet requests
  const preloadedOnly = makeConfig({ headingFont: 'Cormorant Garamond', bodyFont: 'Manrope' });
  assert.equal(buildGoogleFontsStylesheetUrl(extractActiveGalleryFonts(preloadedOnly)), null);

  // Custom fonts build a targeted URL containing ONLY active non-preloaded fonts
  const customFontsConfig = makeConfig({
    headingFont: 'Bodoni Moda',
    bodyFont: 'Manrope',
    coverTitleTypography: { fontFamily: 'Great Vibes' },
    coverSubtitleTypography: { fontFamily: 'Lora' },
  });
  const activeFonts = extractActiveGalleryFonts(customFontsConfig);
  const url = buildGoogleFontsStylesheetUrl(activeFonts);
  assert.ok(url !== null);
  assert.match(url!, /Bodoni\+Moda/);
  assert.match(url!, /Great\+Vibes/);
  assert.match(url!, /Lora/);
  assert.doesNotMatch(url!, /Poppins/);
  assert.doesNotMatch(url!, /Allura/);
  assert.doesNotMatch(url!, /Manrope/);
});
