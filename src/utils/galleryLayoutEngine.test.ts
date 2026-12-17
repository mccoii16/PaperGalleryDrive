import test from 'node:test';
import assert from 'node:assert/strict';
import type { GalleryDesignConfig } from '../types/gallery';
import { STUDIO_DESIGN_VERSION } from './galleryDesignStudio';
import {
  buildResetLayoutPatch,
  computeJustifiedRows,
  normalizeGalleryLayoutConfig,
  PHASE_4A_LAYOUT_OPTIONS,
  resolveEffectiveLayoutSettings,
} from './galleryLayoutEngine';

function makeConfig(overrides: Partial<GalleryDesignConfig> = {}): GalleryDesignConfig {
  return {
    coverMediaId: 'm1',
    coverStyle: 'fullscreen',
    coverFocalX: 50,
    coverFocalY: 42,
    overlayOpacity: 32,
    titleAlignment: 'center',
    coverHeight: 'standard',
    headingFont: 'Cormorant Garamond',
    bodyFont: 'Manrope',
    headingSize: 'lg',
    bodySize: 'md',
    headingWeight: 500,
    textAlignment: 'center',
    headingColor: '#191919',
    bodyColor: '#57534E',
    theme: 'light',
    backgroundColor: '#FAF7F2',
    accentColor: '#7020F8',
    imageSpacing: 'balanced',
    contentWidth: 'standard',
    showBranding: true,
    showHeader: true,
    showFooter: true,
    layout: 'masonry',
    businessName: 'Studio Lumiere',
    logoText: 'Lumiere',
    logoUrl: '',
    websiteUrl: 'https://example.com',
    facebookUrl: '',
    messengerUrl: '',
    bookingCtaEnabled: false,
    bookingCtaLabel: 'Inquire now',
    footerMessage: 'Thank you for celebrating with us.',
    welcomeMessage: 'Welcome to the gallery.',
    designVersion: STUDIO_DESIGN_VERSION,
    ...overrides,
  };
}

const LIGHT_THEME = { isDark: false, borderSubtle: 'rgba(17, 17, 20, 0.1)' };
const DARK_THEME = { isDark: true, borderSubtle: 'rgba(255, 255, 255, 0.14)' };

test('Phase 4A exposes exactly four layout types: masonry, grid, justified, minimal', () => {
  assert.deepEqual(
    PHASE_4A_LAYOUT_OPTIONS.map((opt) => opt.id),
    ['masonry', 'grid', 'justified', 'minimal'],
  );
});

test('Classic v1 galleries preserve legacy masonry behavior and ignore Studio layoutConfig', () => {
  const legacy = makeConfig({
    designVersion: undefined,
    layout: 'justified',
    imageSpacingPx: 40,
    imageCornerRadiusPx: 28,
    layoutConfig: {
      widthPreset: 'narrow',
      outerMarginPx: 60,
      borderThickness: 'medium',
      shadow: 'elevated',
    },
  });

  const resolved = resolveEffectiveLayoutSettings(legacy, LIGHT_THEME, 1440, 0);
  assert.equal(resolved.isStudio, false);
  assert.equal(resolved.layout, 'masonry');
  assert.equal(resolved.maxWidthPx, null);
  assert.equal(resolved.gapPx, 10);
  assert.equal(resolved.cornerRadiusPx, 8);
  assert.equal(resolved.borderWidthPx, 0);
  assert.equal(resolved.shadowCss, undefined);
});

test('normalizeGalleryLayoutConfig clamps out-of-range values to documented Studio bounds', () => {
  const cfg = makeConfig({
    layout: 'grid',
    layoutConfig: {
      desktopColumns: 20,
      tabletColumns: 0,
      mobileColumns: 9,
      outerMarginPx: 200,
      justifiedRowHeightPx: 999,
      minimalMaxWidthPx: 200,
      borderColorMode: 'custom',
      borderColor: 'not-a-hex',
    },
  });

  const norm = normalizeGalleryLayoutConfig(cfg);
  assert.equal(norm.desktopColumns, 6);
  assert.equal(norm.tabletColumns, 1);
  assert.equal(norm.mobileColumns, 3);
  assert.equal(norm.outerMarginPx, 80);
  assert.equal(norm.justifiedRowHeightPx, 420);
  assert.equal(norm.minimalMaxWidthPx, 560);
  assert.equal(norm.borderColor, '#D8D8E2');
});

test('Uniform Grid resolves aspect ratio, fill/fit mode, responsive columns, and mobile width guardrails', () => {
  const cfg = makeConfig({
    layout: 'grid',
    imageSpacingPx: 20,
    imageCornerRadiusPx: 32,
    layoutConfig: {
      widthPreset: 'wide',
      desktopColumns: 5,
      tabletColumns: 3,
      mobileColumns: 3,
      outerMarginPx: 80,
      gridAspectRatio: '4:5',
      gridImageFit: 'fit',
      borderThickness: 'thin',
      borderColorMode: 'theme',
      shadow: 'soft',
    },
  });

  const desktop = resolveEffectiveLayoutSettings(cfg, LIGHT_THEME, 1440, 0);
  assert.equal(desktop.layout, 'grid');
  assert.equal(desktop.maxWidthPx, 1600);
  assert.equal(desktop.columns, 5);
  assert.equal(desktop.gapPx, 20);
  assert.equal(desktop.outerMarginPx, 80);
  assert.equal(desktop.cornerRadiusPx, 32);
  assert.equal(desktop.gridAspectRatio, '4:5');
  assert.equal(desktop.gridAspectRatioCss, '4 / 5');
  assert.equal(desktop.gridImageFit, 'fit');
  assert.equal(desktop.borderWidthPx, 1);
  assert.equal(desktop.borderColor, LIGHT_THEME.borderSubtle);
  assert.ok(desktop.shadowCss && desktop.shadowCss.includes('rgba'));

  const tablet = resolveEffectiveLayoutSettings(cfg, LIGHT_THEME, 768, 0);
  assert.equal(tablet.columns, 3);
  assert.ok(tablet.outerMarginPx <= 56);

  // On 390px mobile with 80px desktop margin + 20px gap + 3 requested columns,
  // outerMargin is capped gracefully and columns stay legible (>= 104px per tile)
  const mobile = resolveEffectiveLayoutSettings(cfg, LIGHT_THEME, 390, 0);
  assert.ok(mobile.outerMarginPx <= 32, `Expected mobile margin <= 32, got ${mobile.outerMarginPx}`);
  const tileWidth = (mobile.innerWidthPx - mobile.gapPx * (mobile.columns - 1)) / mobile.columns;
  assert.ok(tileWidth >= 104, `Expected mobile tile width >= 104px, got ${tileWidth}`);
});

test('Photo borders and shadows adapt cleanly between light and dark gallery themes', () => {
  const customBorder = makeConfig({
    layout: 'masonry',
    layoutConfig: {
      borderThickness: 'medium',
      borderColorMode: 'custom',
      borderColor: '#94734E',
      shadow: 'elevated',
    },
  });

  const dark = resolveEffectiveLayoutSettings(customBorder, DARK_THEME, 1280, 0);
  const light = resolveEffectiveLayoutSettings(customBorder, LIGHT_THEME, 1280, 0);
  assert.equal(dark.borderWidthPx, 2);
  assert.equal(dark.borderColor, '#94734E');
  assert.ok(dark.shadowCss && light.shadowCss && dark.shadowCss !== light.shadowCss);
});

test('Minimal layout enforces centered single column, custom max photo width, and generous vertical spacing', () => {
  const minimal = makeConfig({
    layout: 'minimal',
    imageSpacingPx: 16,
    layoutConfig: {
      widthPreset: 'standard',
      minimalMaxWidthPx: 820,
      outerMarginPx: 32,
    },
  });

  const desktop = resolveEffectiveLayoutSettings(minimal, LIGHT_THEME, 1440, 0);
  assert.equal(desktop.layout, 'minimal');
  assert.equal(desktop.columns, 1);
  assert.equal(desktop.minimalMaxWidthPx, 820);
  assert.ok(desktop.minimalGapPx >= 32, `Expected generous vertical spacing, got ${desktop.minimalGapPx}`);

  // On narrow mobile screens, minimalMaxWidthPx never overflows container inner width
  const mobile = resolveEffectiveLayoutSettings(minimal, LIGHT_THEME, 390, 0);
  assert.ok(mobile.minimalMaxWidthPx <= mobile.innerWidthPx);
});

test('computeJustifiedRows handles 0, 1, 2, 3, 5, and 50 mixed-orientation photos cleanly without stretching incomplete final rows', () => {
  // 0 photos
  assert.deepEqual(computeJustifiedRows([], 1200, 260, 12, () => 1.5), []);

  // 1 portrait photo: must NOT stretch to 1200px wide!
  const onePortrait = [{ id: 'p1', ratio: 0.67 }];
  const oneRows = computeJustifiedRows(onePortrait, 1200, 260, 12, (i) => i.ratio);
  assert.equal(oneRows.length, 1);
  assert.equal(oneRows[0].isIncompleteFinalRow, true);
  assert.ok(oneRows[0].heightPx <= 275, `Single portrait height should stay near target, got ${oneRows[0].heightPx}`);
  assert.ok(oneRows[0].items[0].widthPx < 250, `Single portrait must not stretch wide, got ${oneRows[0].items[0].widthPx}`);

  // 2 photos (1 portrait + 1 landscape) on 1200px container: incomplete row stays proportional
  const twoPhotos = [
    { id: 'a', ratio: 0.75 },
    { id: 'b', ratio: 1.5 },
  ];
  const twoRows = computeJustifiedRows(twoPhotos, 1200, 260, 12, (i) => i.ratio);
  assert.equal(twoRows.length, 1);
  assert.equal(twoRows[0].isIncompleteFinalRow, true);
  const ratioA = twoRows[0].items[0].widthPx / twoRows[0].items[0].heightPx;
  const ratioB = twoRows[0].items[1].widthPx / twoRows[0].items[1].heightPx;
  assert.ok(Math.abs(ratioA - 0.75) < 0.05);
  assert.ok(Math.abs(ratioB - 1.5) < 0.05);

  // 3 and 5 photos preserve exact order & stay within container width
  for (const count of [3, 5]) {
    const sample = Array.from({ length: count }, (_, idx) => ({
      id: `m-${idx}`,
      ratio: idx % 2 === 0 ? 1.5 : 0.72,
    }));
    const rows = computeJustifiedRows(sample, 1080, 240, 14, (i) => i.ratio);
    const flattened = rows.flatMap((r) => r.items);
    assert.deepEqual(
      flattened.map((x) => x.item.id),
      sample.map((x) => x.id),
    );
    for (const row of rows) {
      const rowTotalWidth =
        row.items.reduce((sum, entry) => sum + entry.widthPx, 0) +
        14 * Math.max(0, row.items.length - 1);
      assert.ok(rowTotalWidth <= 1084, `Row width ${rowTotalWidth} exceeded container 1080px`);
    }
  }

  // 50 mixed portrait/landscape/square/panoramic photos
  const ratios = [1.5, 0.67, 1.33, 1.0, 0.8, 1.78, 0.66, 1.45, 2.2, 0.75];
  const fifty = Array.from({ length: 50 }, (_, idx) => ({
    id: `photo-${idx}`,
    ratio: ratios[idx % ratios.length],
  }));
  const fiftyRows = computeJustifiedRows(fifty, 1260, 260, 12, (i) => i.ratio);
  const flatIds = fiftyRows.flatMap((r) => r.items.map((x) => x.item.id));
  assert.equal(flatIds.length, 50);
  assert.deepEqual(flatIds, fifty.map((x) => x.id));

  // Every complete row should fill the container cleanly (within rounding tolerance) and keep harmonious height
  for (const row of fiftyRows) {
    const rowWidth =
      row.items.reduce((sum, entry) => sum + entry.widthPx, 0) +
      12 * Math.max(0, row.items.length - 1);
    assert.ok(rowWidth <= 1264, `Row overflowed container: ${rowWidth} > 1260`);
    if (!row.isIncompleteFinalRow) {
      assert.ok(rowWidth >= 1248, `Complete row left excessive whitespace: ${rowWidth} < 1260`);
      assert.ok(row.heightPx >= 150 && row.heightPx <= 400, `Unexpected row height ${row.heightPx}`);
    }
  }
});

test('switching layouts preserves layout-specific settings inside layoutConfig', () => {
  const initial = makeConfig({
    layout: 'grid',
    layoutConfig: {
      gridAspectRatio: '16:9',
      gridImageFit: 'fit',
      justifiedRowHeightPx: 320,
      minimalMaxWidthPx: 740,
      desktopColumns: 5,
    },
  });

  const switchedToJustified: GalleryDesignConfig = { ...initial, layout: 'justified' };
  const switchedToMinimal: GalleryDesignConfig = { ...switchedToJustified, layout: 'minimal' };
  const returnedToGrid: GalleryDesignConfig = { ...switchedToMinimal, layout: 'grid' };

  const gridResolved = resolveEffectiveLayoutSettings(returnedToGrid, LIGHT_THEME, 1440, 0);
  assert.equal(gridResolved.gridAspectRatio, '16:9');
  assert.equal(gridResolved.gridImageFit, 'fit');
  assert.equal(gridResolved.columns, 5);
  assert.equal(gridResolved.normalizedConfig.justifiedRowHeightPx, 320);
  assert.equal(gridResolved.normalizedConfig.minimalMaxWidthPx, 740);
});

test('buildResetLayoutPatch resets ONLY layout-related fields and preserves cover, theme, typography, and motion', () => {
  const customized = makeConfig({
    coverTemplate: 'editorial',
    themePresetId: 'amour',
    headingFont: 'Playfair Display',
    accentColor: '#94734E',
    layout: 'justified',
    imageSpacing: 'airy',
    imageSpacingPx: 36,
    imageCornerRadiusPx: 24,
    contentWidth: 'narrow',
    layoutConfig: {
      widthPreset: 'narrow',
      outerMarginPx: 64,
      justifiedRowHeightPx: 360,
      borderThickness: 'medium',
      shadow: 'elevated',
    },
  });

  const resetConfig: GalleryDesignConfig = {
    ...customized,
    ...buildResetLayoutPatch(),
  };

  // Layout fields reset
  assert.equal(resetConfig.layout, 'masonry');
  assert.equal(resetConfig.layoutConfig, undefined);
  assert.equal(resetConfig.imageSpacing, 'balanced');
  assert.equal(resetConfig.imageSpacingPx, undefined);
  assert.equal(resetConfig.imageCornerRadiusPx, 8);
  assert.equal(resetConfig.contentWidth, 'standard');

  // Non-layout fields preserved verbatim
  assert.equal(resetConfig.coverTemplate, 'editorial');
  assert.equal(resetConfig.themePresetId, 'amour');
  assert.equal(resetConfig.headingFont, 'Playfair Display');
  assert.equal(resetConfig.accentColor, '#94734E');
  assert.equal(resetConfig.businessName, 'Studio Lumiere');
  assert.equal(resetConfig.footerMessage, 'Thank you for celebrating with us.');
});
