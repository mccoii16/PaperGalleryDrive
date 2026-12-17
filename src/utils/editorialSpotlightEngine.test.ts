import test from 'node:test';
import assert from 'node:assert/strict';
import type { GalleryDesignConfig } from '../types/gallery';
import { STUDIO_DESIGN_VERSION } from './galleryDesignStudio';
import {
  normalizeGalleryLayoutConfig,
  resolveEffectiveLayoutSettings,
  STUDIO_GALLERY_LAYOUT_OPTIONS,
} from './galleryLayoutEngine';
import {
  buildEditorialCompositions,
  buildEditorialStylePatch,
  buildSpotlightSegments,
  resolveResponsiveSectionSpacingPx,
  resolveSpotlightFrameLayout,
} from './editorialSpotlightEngine';

interface MockPhoto {
  id: string;
  ratio: number;
}

function makeMixedPhotos(count: number): MockPhoto[] {
  const ratios = [1.5, 0.67, 1.33, 0.75, 1.5, 0.8, 1.78, 0.67, 1.0, 1.45];
  return Array.from({ length: count }, (_, idx) => ({
    id: `photo-${idx + 1}`,
    ratio: ratios[idx % ratios.length],
  }));
}

function makeBaseConfig(overrides: Partial<GalleryDesignConfig> = {}): GalleryDesignConfig {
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
    welcomeMessage: '',
    designVersion: STUDIO_DESIGN_VERSION,
    ...overrides,
  };
}

test('Studio Gallery Layout selector exposes all 6 layouts in exact two-column order', () => {
  assert.deepEqual(
    STUDIO_GALLERY_LAYOUT_OPTIONS.map((o) => o.id),
    ['masonry', 'grid', 'justified', 'minimal', 'editorial', 'spotlight'],
  );
});

test('Editorial layout preserves exact sequence and single occurrence for 1, 2, 3, 5, 8, 15, 30, and 1000 photos', () => {
  const sizes = [1, 2, 3, 5, 8, 15, 30, 1000];
  const styles = ['balanced', 'asymmetric', 'spacious'] as const;

  for (const style of styles) {
    for (const count of sizes) {
      const photos = makeMixedPhotos(count);
      const blocks = buildEditorialCompositions(photos, (p) => p.ratio, {
        style,
        emphasis: 'moderate',
        imageDisplay: 'preserve',
        containerWidth: 1280,
      });

      const flattened = blocks.flatMap((b) => b.items);
      assert.equal(
        flattened.length,
        count,
        `Editorial (${style}, n=${count}) dropped or duplicated items`,
      );
      assert.deepEqual(
        flattened.map((x) => x.item.id),
        photos.map((p) => p.id),
        `Editorial (${style}, n=${count}) altered sequence`,
      );
      assert.deepEqual(
        flattened.map((x) => x.index),
        photos.map((_, idx) => idx),
      );
      for (const b of blocks) {
        assert.ok(b.items.length >= 1 && b.items.length <= 3, 'No empty or invalid editorial blocks');
      }
    }
  }
});

test('Editorial layout is deterministic, handles all-portrait / all-landscape / missing metadata, and alternates emphasis', () => {
  const mixed = makeMixedPhotos(30);
  const runA = buildEditorialCompositions(mixed, (p) => p.ratio, {
    style: 'balanced',
    emphasis: 'moderate',
    imageDisplay: 'preserve',
    containerWidth: 1280,
  });
  const runB = buildEditorialCompositions(mixed, (p) => p.ratio, {
    style: 'balanced',
    emphasis: 'moderate',
    imageDisplay: 'preserve',
    containerWidth: 1280,
  });
  assert.deepEqual(runA, runB, 'Editorial composition must be deterministic across refreshes');

  // Verify alternating left/right emphasis on asymmetric blocks
  const asymmetricSides = runA
    .filter((b) => b.pattern === 'portrait-beside-two' || b.pattern === 'two-thirds-split')
    .map((b) => b.emphasisSide);
  assert.ok(asymmetricSides.length >= 4);
  for (let i = 1; i < asymmetricSides.length; i += 1) {
    assert.notEqual(
      asymmetricSides[i],
      asymmetricSides[i - 1],
      'Adjacent asymmetric blocks should alternate left and right visual emphasis',
    );
  }

  // All-portrait, all-landscape, and missing/NaN metadata galleries all produce valid varied compositions
  const allPortrait = Array.from({ length: 15 }, (_, i) => ({ id: `p${i}`, ratio: 0.67 }));
  const allLandscape = Array.from({ length: 15 }, (_, i) => ({ id: `l${i}`, ratio: 1.5 }));
  const missingMeta = Array.from({ length: 15 }, (_, i) => ({ id: `m${i}`, ratio: Number.NaN }));

  for (const dataset of [allPortrait, allLandscape, missingMeta]) {
    const blocks = buildEditorialCompositions(dataset, (p) => p.ratio, {
      style: 'asymmetric',
      emphasis: 'dramatic',
      imageDisplay: 'fill',
      containerWidth: 1360,
    });
    const ids = blocks.flatMap((b) => b.items.map((x) => x.item.id));
    assert.deepEqual(ids, dataset.map((d) => d.id));
    const uniquePatterns = new Set(blocks.map((b) => b.pattern));
    assert.ok(uniquePatterns.size >= 2, 'Editorial should vary compositions even for uniform orientations');
  }
});

test('Editorial layout preserves completed early compositions when loading additional paginated photos', () => {
  const full60 = makeMixedPhotos(60);
  const batch30 = full60.slice(0, 30);

  const blocks30 = buildEditorialCompositions(batch30, (p) => p.ratio, {
    style: 'balanced',
    emphasis: 'moderate',
    imageDisplay: 'preserve',
    containerWidth: 1280,
  });
  const blocks60 = buildEditorialCompositions(full60, (p) => p.ratio, {
    style: 'balanced',
    emphasis: 'moderate',
    imageDisplay: 'preserve',
    containerWidth: 1280,
  });

  // All completed blocks before the tail boundary of batch30 remain 100% identical after loading more photos
  const stablePrefixCount = blocks30.length - 1;
  assert.ok(stablePrefixCount >= 8);
  for (let i = 0; i < stablePrefixCount; i += 1) {
    assert.equal(blocks60[i].pattern, blocks30[i].pattern);
    assert.equal(blocks60[i].emphasisSide, blocks30[i].emphasisSide);
    assert.deepEqual(
      blocks60[i].items.map((x) => x.item.id),
      blocks30[i].items.map((x) => x.item.id),
    );
  }
});

test('Spotlight layout follows predictable frequency cadence and emits every photo strictly once for 1, 2, 3, 5, 8, 15, 30 photos', () => {
  // Exact requirement check: Start With Spotlight = On & frequency = 4 -> 1-based photos 1, 5, 9, 13...
  const photos15 = makeMixedPhotos(15);
  const segsOn4 = buildSpotlightSegments(photos15, (p) => p.ratio, {
    frequency: 4,
    startWithSpotlight: true,
    alignment: 'alternating',
  });
  const spotlightOneBased = segsOn4
    .filter((s) => s.kind === 'spotlight')
    .map((s) => s.index + 1);
  assert.deepEqual(spotlightOneBased, [1, 5, 9, 13]);

  // Start With Spotlight = Off & frequency = 4 -> 1-based photos 4, 8, 12
  const segsOff4 = buildSpotlightSegments(photos15, (p) => p.ratio, {
    frequency: 4,
    startWithSpotlight: false,
    alignment: 'center',
  });
  const spotlightOffOneBased = segsOff4
    .filter((s) => s.kind === 'spotlight')
    .map((s) => s.index + 1);
  assert.deepEqual(spotlightOffOneBased, [4, 8, 12]);

  // Verify exact single occurrence & order across all required test gallery sizes
  for (const count of [1, 2, 3, 5, 8, 15, 30, 200]) {
    const sample = makeMixedPhotos(count);
    for (const freq of [4, 6, 8, 12] as const) {
      for (const startWithSpotlight of [true, false]) {
        const segments = buildSpotlightSegments(sample, (p) => p.ratio, {
          frequency: freq,
          startWithSpotlight,
          alignment: 'alternating',
        });
        const emittedIds: string[] = [];
        const emittedIndices: number[] = [];
        for (const seg of segments) {
          if (seg.kind === 'spotlight') {
            emittedIds.push(seg.item.id);
            emittedIndices.push(seg.index);
          } else {
            for (const entry of seg.items) {
              emittedIds.push(entry.item.id);
              emittedIndices.push(entry.index);
            }
          }
        }
        assert.deepEqual(emittedIds, sample.map((p) => p.id));
        assert.deepEqual(emittedIndices, sample.map((_, idx) => idx));
      }
    }
  }
});

test('Spotlight adapts portrait spotlights to centered height-capped frames and honors width/alignment for landscapes', () => {
  // Portrait spotlight on desktop: centered with restrained width (never stretched to full 1260px)
  const portraitFrame = resolveSpotlightFrameLayout(
    { aspectRatio: 0.67, isPortrait: true, resolvedAlignment: 'center' },
    'full',
    1260,
    1440,
  );
  assert.equal(portraitFrame.alignClass, 'mx-auto');
  assert.ok(portraitFrame.maxWidthPx <= 450, `Expected portrait spotlight capped cleanly, got ${portraitFrame.maxWidthPx}`);

  // Landscape spotlight at 70% width aligned right on desktop
  const landscapeRight = resolveSpotlightFrameLayout(
    { aspectRatio: 1.5, isPortrait: false, resolvedAlignment: 'right' },
    '70',
    1200,
    1440,
  );
  assert.equal(landscapeRight.maxWidthPx, 840);
  assert.equal(landscapeRight.alignClass, 'ml-auto');

  // Landscape spotlight on 390px mobile expands cleanly to 100% width centered (zero awkward desktop offset)
  const landscapeMobile = resolveSpotlightFrameLayout(
    { aspectRatio: 1.5, isPortrait: false, resolvedAlignment: 'right' },
    '70',
    358,
    390,
  );
  assert.equal(landscapeMobile.maxWidthPx, 358);
  assert.equal(landscapeMobile.alignClass, 'mx-auto');
});

test('Editorial & Spotlight settings normalize safely, trim spacing on mobile, and persist across layout switches', () => {
  const cfg = makeBaseConfig({
    layout: 'spotlight',
    layoutConfig: {
      editorialStyle: 'spacious',
      editorialEmphasis: 'dramatic',
      editorialSectionSpacingPx: 96,
      editorialImageDisplay: 'fill',
      spotlightFrequency: 8,
      spotlightWidth: '85',
      spotlightAlignment: 'alternating',
      spotlightSupportingLayout: 'justified',
      spotlightStartWithSpotlight: false,
      spotlightSpacingPx: 120,
    },
  });

  // Switch Spotlight -> Minimal -> Editorial -> back to Spotlight: all settings stay intact
  const switched: GalleryDesignConfig = { ...cfg, layout: 'minimal' };
  const backToEditorial: GalleryDesignConfig = { ...switched, layout: 'editorial' };
  const norm = normalizeGalleryLayoutConfig(backToEditorial);
  assert.equal(norm.editorialStyle, 'spacious');
  assert.equal(norm.editorialEmphasis, 'dramatic');
  assert.equal(norm.editorialSectionSpacingPx, 96);
  assert.equal(norm.editorialImageDisplay, 'fill');
  assert.equal(norm.spotlightFrequency, 8);
  assert.equal(norm.spotlightWidth, '85');
  assert.equal(norm.spotlightAlignment, 'alternating');
  assert.equal(norm.spotlightSupportingLayout, 'justified');
  assert.equal(norm.spotlightStartWithSpotlight, false);
  assert.equal(norm.spotlightSpacingPx, 120);

  // Mobile trims excessive 120px desktop spacing cleanly
  const mobileResolved = resolveEffectiveLayoutSettings(
    cfg,
    { isDark: false, borderSubtle: 'rgba(17,17,20,0.1)' },
    390,
    0,
  );
  assert.ok(mobileResolved.spotlightSpacingPx <= 52);
  assert.equal(resolveResponsiveSectionSpacingPx(120, 1440), 120);

  // Style patch updates default spacing when user hasn't customized it, but preserves custom spacing
  const defaultPatch = buildEditorialStylePatch('spacious', { editorialStyle: 'balanced' });
  assert.equal(defaultPatch.editorialSectionSpacingPx, 72);
  const customPatch = buildEditorialStylePatch('spacious', {
    editorialStyle: 'balanced',
    editorialSectionSpacingPx: 36,
  });
  assert.equal(customPatch.editorialSectionSpacingPx, undefined);
});
