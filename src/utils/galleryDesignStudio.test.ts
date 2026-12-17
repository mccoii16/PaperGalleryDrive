import test from 'node:test';
import assert from 'node:assert/strict';
import type { GalleryDesignConfig } from '../types/gallery';
import {
  STUDIO_DESIGN_VERSION,
  computeStudioLayoutColumns,
  isStudioDesignActive,
  resolveActiveGalleryLayout,
  resolveContentWidth,
  resolveCoverPresentation,
  resolveEffectiveGridWidth,
  resolveGalleryFontFamily,
  resolveGallerySpacingPx,
  resolveStudioGalleryTheme,
} from './galleryDesignStudio';
import { resolveGalleryTheme } from './galleryGridUtils';

function makeBaseConfig(overrides: Partial<GalleryDesignConfig> = {}): GalleryDesignConfig {
  return {
    coverMediaId: 'm1',
    coverStyle: 'split',
    coverFocalX: 50,
    coverFocalY: 42,
    overlayOpacity: 32,
    titleAlignment: 'center',
    coverHeight: 'cinema',
    headingFont: 'Cormorant Garamond',
    bodyFont: 'Manrope',
    headingSize: 'lg',
    bodySize: 'md',
    headingWeight: 400,
    textAlignment: 'left',
    headingColor: '#191919',
    bodyColor: '#57534E',
    theme: 'light',
    backgroundColor: '#F9F8F5',
    accentColor: '#B84634',
    imageSpacing: 'airy',
    contentWidth: 'narrow',
    showBranding: true,
    showHeader: true,
    showFooter: true,
    layout: 'editorial',
    businessName: 'Studio Lumiere',
    logoText: 'Lumiere',
    logoUrl: '',
    websiteUrl: '',
    facebookUrl: '',
    messengerUrl: '',
    bookingCtaEnabled: false,
    bookingCtaLabel: 'Inquire now',
    footerMessage: '',
    welcomeMessage: 'Welcome to the gallery.',
    ...overrides,
  };
}

test('existing galleries without designVersion preserve exact v1 classic behavior', () => {
  const legacy = makeBaseConfig();
  assert.equal(isStudioDesignActive(legacy), false);
  assert.deepEqual(resolveStudioGalleryTheme(legacy), resolveGalleryTheme(legacy));
  assert.equal(resolveActiveGalleryLayout(legacy), 'masonry');
  assert.equal(resolveGallerySpacingPx(legacy), 12);
  assert.equal(resolveContentWidth(legacy).maxWidthPx, null);

  const cover = resolveCoverPresentation(legacy, 1280);
  assert.equal(cover.isStudio, false);
  assert.equal(cover.style, 'fullscreen');
  assert.equal(cover.titleAlignment, 'left');
  assert.equal(cover.headingFontWeight, 700);
});

test('Studio v2 honors overlayOpacity === 0 without coercing to 32%', () => {
  const studioZero = makeBaseConfig({
    designVersion: STUDIO_DESIGN_VERSION,
    coverStyle: 'fullscreen',
    overlayOpacity: 0,
  });
  const cover = resolveCoverPresentation(studioZero, 1280);
  assert.equal(cover.isStudio, true);
  assert.equal(cover.overlayOpacityPct, 0);
  assert.equal(cover.scrimAlpha, 0);

  const studioMid = makeBaseConfig({
    designVersion: STUDIO_DESIGN_VERSION,
    overlayOpacity: 45,
  });
  assert.equal(resolveCoverPresentation(studioMid, 1280).scrimAlpha, 0.45);
});

test('Studio v2 honors cover styles, heights, alignments, typography, and focal positions', () => {
  const splitCompact = makeBaseConfig({
    designVersion: STUDIO_DESIGN_VERSION,
    coverStyle: 'split',
    coverHeight: 'compact',
    titleAlignment: 'right',
    coverFocalX: 25,
    coverFocalY: 70,
    headingFont: 'Cormorant Garamond',
    bodyFont: 'Manrope',
    headingSize: 'sm',
    headingWeight: 600,
    bodySize: 'sm',
  });
  const cover = resolveCoverPresentation(splitCompact, 1280);
  assert.equal(cover.style, 'split');
  assert.equal(cover.heightKey, 'compact');
  assert.equal(cover.titleAlignment, 'right');
  assert.equal(cover.focalX, 25);
  assert.equal(cover.focalY, 70);
  assert.equal(cover.headingFontWeight, 600);
  assert.equal(cover.bodyFontSizePx, 13);
  assert.ok(cover.headingFontFamily.includes('Cormorant Garamond'));
  assert.ok(cover.bodyFontFamily.includes('Manrope'));
  assert.equal(cover.isCompactViewport, false);

  // Mobile preview width marks split layout as stacked/compact
  assert.equal(resolveCoverPresentation(splitCompact, 390).isCompactViewport, true);

  // Minimal cover style
  const minimal = makeBaseConfig({
    designVersion: STUDIO_DESIGN_VERSION,
    coverStyle: 'minimal',
    coverHeight: 'cinema',
  });
  const minCover = resolveCoverPresentation(minimal, 1280);
  assert.equal(minCover.style, 'minimal');
  assert.equal(minCover.minHeightCss, '260px');
});

test('Studio v2 honors custom colors including warm paper light & editorial charcoal without legacy override', () => {
  const warmPaper = makeBaseConfig({
    designVersion: STUDIO_DESIGN_VERSION,
    theme: 'light',
    backgroundColor: '#F9F8F5',
    headingColor: '#191919',
    bodyColor: '#57534E',
    accentColor: '#B84634',
  });
  const lightTheme = resolveStudioGalleryTheme(warmPaper);
  assert.equal(lightTheme.isDark, false);
  assert.equal(lightTheme.pageBg, '#F9F8F5');
  assert.equal(lightTheme.textPrimary, '#191919');
  assert.equal(lightTheme.textMuted, '#57534E');
  assert.equal(lightTheme.accent, '#B84634');
  assert.equal(lightTheme.primaryBtnBg, '#B84634');
  assert.equal(lightTheme.primaryBtnText, '#FFFFFF');

  const charcoal = makeBaseConfig({
    designVersion: STUDIO_DESIGN_VERSION,
    theme: 'dark',
    backgroundColor: '#141413',
    headingColor: '#F9F8F5',
    bodyColor: '#B5B0AC',
    accentColor: '#E5C38A',
  });
  const darkTheme = resolveStudioGalleryTheme(charcoal);
  assert.equal(darkTheme.isDark, true);
  assert.equal(darkTheme.pageBg, '#141413');
  assert.equal(darkTheme.textPrimary, '#F9F8F5');
  assert.equal(darkTheme.textMuted, '#B5B0AC');
  assert.equal(darkTheme.accent, '#E5C38A');
  // Light accent gets crisp dark ink contrast
  assert.equal(darkTheme.primaryBtnText, '#111114');
});

test('Studio v2 honors spacing, content width, and all five layout modes cleanly', () => {
  assert.equal(
    resolveGallerySpacingPx(makeBaseConfig({ designVersion: 2, imageSpacing: 'tight' })),
    6,
  );
  assert.equal(
    resolveGallerySpacingPx(makeBaseConfig({ designVersion: 2, imageSpacing: 'balanced' })),
    14,
  );
  assert.equal(
    resolveGallerySpacingPx(makeBaseConfig({ designVersion: 2, imageSpacing: 'airy' })),
    24,
  );

  assert.equal(
    resolveContentWidth(makeBaseConfig({ designVersion: 2, contentWidth: 'narrow' })).maxWidthPx,
    960,
  );
  assert.equal(
    resolveContentWidth(makeBaseConfig({ designVersion: 2, contentWidth: 'standard' })).maxWidthPx,
    1340,
  );
  assert.equal(
    resolveContentWidth(makeBaseConfig({ designVersion: 2, contentWidth: 'wide' })).maxWidthPx,
    null,
  );

  assert.equal(
    resolveEffectiveGridWidth(1440, makeBaseConfig({ designVersion: 2, contentWidth: 'narrow' })),
    960,
  );

  for (const mode of ['masonry', 'editorial', 'mosaic', 'classic', 'photostrip'] as const) {
    assert.equal(resolveActiveGalleryLayout(makeBaseConfig({ designVersion: 2, layout: mode })), mode);
    const desktopCols = computeStudioLayoutColumns(mode, 1360, 0);
    const mobileCols = computeStudioLayoutColumns(mode, 390, 0);
    assert.ok(desktopCols >= mobileCols);
    assert.ok(mobileCols >= 1);
  }
});

test('resolveGalleryFontFamily maps Cormorant Garamond and Manrope accurately', () => {
  assert.ok(resolveGalleryFontFamily('Cormorant Garamond').includes('Cormorant Garamond'));
  assert.ok(resolveGalleryFontFamily('Manrope').includes('Manrope'));
});
