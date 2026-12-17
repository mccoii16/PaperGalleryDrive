import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { GalleryDesignConfig } from '../types/gallery';
import { buildThemeConfigPatch } from './galleryThemes';
import {
  MOTION_PRESETS,
  buildMotionFromPreset,
  computeBatchStaggerDelayMs,
  computeIntensityMetrics,
  createDefaultMotionConfig,
  getMotionPresetById,
  hasExplicitMotionConfig,
  isCoverEffectCropSafeForFitMode,
  isLongRunningCoverMotion,
  isMotionCustomized,
  normalizeMotionConfig,
  resolveEffectiveGalleryMotion,
  scaleMotionDurationMs,
  splitLettersByWordForMotion,
  splitWordsForMotion,
  supportsCoverPlaybackRepeat,
} from './galleryMotion';

function makeStudioConfig(overrides: Partial<GalleryDesignConfig> = {}): GalleryDesignConfig {
  return {
    designVersion: 2,
    coverMediaId: 'cover-1',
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
    headingColor: '#111114',
    bodyColor: '#64646E',
    theme: 'light',
    backgroundColor: '#FFFFFF',
    accentColor: '#7020F8',
    imageSpacing: 'balanced',
    contentWidth: 'standard',
    showBranding: true,
    showHeader: true,
    showFooter: true,
    layout: 'masonry',
    businessName: 'Studio Test',
    logoText: 'ST',
    logoUrl: '',
    websiteUrl: '',
    facebookUrl: '',
    messengerUrl: '',
    bookingCtaEnabled: false,
    bookingCtaLabel: 'Inquire',
    footerMessage: '',
    welcomeMessage: '',
    ...overrides,
  };
}

describe('Phase 3A — Gallery Motion Presets & Engine', () => {
  it('defines all six coordinated motion presets with exact specifications', () => {
    assert.equal(MOTION_PRESETS.length, 6);

    const still = getMotionPresetById('still')!.config;
    assert.equal(still.enabled, false);
    assert.equal(still.cover.type, 'none');
    assert.equal(still.text.title.type, 'none');
    assert.equal(still.galleryReveal.type, 'none');
    assert.equal(still.hoverEffect, 'none');

    const elegant = getMotionPresetById('elegant')!.config;
    assert.equal(elegant.enabled, true);
    assert.equal(elegant.cover.type, 'soft-fade');
    assert.equal(elegant.text.title.type, 'fade-up');
    assert.equal(elegant.galleryReveal.type, 'staggered-fade');
    assert.equal(elegant.hoverEffect, 'gentle-zoom');
    assert.equal(elegant.intensity, 'subtle');

    const cinematic = getMotionPresetById('cinematic')!.config;
    assert.equal(cinematic.cover.type, 'cinematic-zoom');
    assert.equal(cinematic.text.title.type, 'mask-reveal');
    assert.equal(cinematic.galleryReveal.type, 'soft-rise');
    assert.equal(cinematic.hoverEffect, 'gentle-zoom');
    assert.equal(cinematic.intensity, 'moderate');

    const editorial = getMotionPresetById('editorial')!.config;
    assert.equal(editorial.cover.type, 'curtain-reveal');
    assert.equal(editorial.text.title.type, 'mask-reveal');
    assert.equal(editorial.galleryReveal.type, 'staggered-fade');
    assert.equal(editorial.hoverEffect, 'focus-mode');
    assert.equal(editorial.intensity, 'subtle');

    const romantic = getMotionPresetById('romantic')!.config;
    assert.equal(romantic.cover.type, 'cinematic-pullback');
    assert.equal(romantic.text.title.type, 'soft-fade');
    assert.equal(romantic.galleryReveal.type, 'soft-rise');
    assert.equal(romantic.hoverEffect, 'soft-shadow');
    assert.equal(romantic.intensity, 'subtle');

    const dynamic = getMotionPresetById('dynamic')!.config;
    assert.equal(dynamic.cover.type, 'ken-burns');
    assert.equal(dynamic.text.title.type, 'word-reveal');
    assert.equal(dynamic.galleryReveal.type, 'scale-reveal');
    assert.equal(dynamic.hoverEffect, 'floating-lift');
    assert.equal(dynamic.intensity, 'moderate');
  });

  it('detects manual customization relative to the selected preset', () => {
    const cinematic = buildMotionFromPreset('cinematic');
    assert.equal(isMotionCustomized(cinematic), false);

    const tweakedHover = { ...cinematic, hoverEffect: 'focus-mode' as const };
    assert.equal(isMotionCustomized(tweakedHover), true);

    const tweakedCoverDuration = {
      ...cinematic,
      cover: { ...cinematic.cover, durationMs: 6500 },
    };
    assert.equal(isMotionCustomized(tweakedCoverDuration), true);

    const tweakedTextLink = {
      ...cinematic,
      text: { ...cinematic.text, linked: false },
    };
    assert.equal(isMotionCustomized(tweakedTextLink), true);

    const tweakedMobileOnly = { ...cinematic, disableOnMobile: true };
    // disableOnMobile is an accessibility/device preference rather than preset divergence
    assert.equal(isMotionCustomized(tweakedMobileOnly), false);
  });

  it('preserves motion settings when switching visual gallery themes across all scopes', () => {
    const originalMotion = buildMotionFromPreset('editorial');
    originalMotion.hoverEffect = 'grayscale-to-color';
    const config = makeStudioConfig({ motion: originalMotion });

    for (const scope of ['full', 'colors', 'typography'] as const) {
      const res = buildThemeConfigPatch(config, 'noir', scope);
      assert.equal('motion' in res.patch, false);
      const merged: GalleryDesignConfig = { ...config, ...res.patch };
      assert.deepEqual(merged.motion, originalMotion);
    }
  });

  it('keeps legacy behavior untouched when config.motion is absent or Classic v1 is active', () => {
    const studioNoMotion = makeStudioConfig({ motion: undefined });
    assert.equal(hasExplicitMotionConfig(studioNoMotion), false);
    const resolvedLegacy = resolveEffectiveGalleryMotion(studioNoMotion, {
      reducedMotion: false,
      isCompactViewport: false,
      coverFitMode: 'fill',
    });
    assert.equal(resolvedLegacy.mode, 'legacy');

    const classicV1WithMotion = makeStudioConfig({
      designVersion: 1,
      motion: buildMotionFromPreset('cinematic'),
    });
    assert.equal(hasExplicitMotionConfig(classicV1WithMotion), false);
    const resolvedV1 = resolveEffectiveGalleryMotion(classicV1WithMotion, {
      reducedMotion: false,
      isCompactViewport: false,
      coverFitMode: 'fill',
    });
    assert.equal(resolvedV1.mode, 'legacy');
  });

  it('automatically disables decorative motion when prefers-reduced-motion is enabled', () => {
    const config = makeStudioConfig({ motion: buildMotionFromPreset('dynamic') });
    const resolved = resolveEffectiveGalleryMotion(config, {
      reducedMotion: true,
      isCompactViewport: false,
      coverFitMode: 'fill',
    });

    assert.equal(resolved.mode, 'studio');
    assert.equal(resolved.decorativeActive, false);
    assert.equal(resolved.cover.type, 'none');
    assert.equal(resolved.cover.showPauseControl, false);
    assert.equal(resolved.text.title.type, 'none');
    assert.equal(resolved.galleryReveal.type, 'none');
    assert.equal(resolved.hoverEffect, 'none');
  });

  it('respects disableOnMobile on compact viewports without affecting desktop', () => {
    const motion = buildMotionFromPreset('cinematic');
    motion.disableOnMobile = true;
    const config = makeStudioConfig({ motion });

    const mobileResolved = resolveEffectiveGalleryMotion(config, {
      reducedMotion: false,
      isCompactViewport: true,
      coverFitMode: 'fill',
    });
    assert.equal(mobileResolved.decorativeActive, false);
    assert.equal(mobileResolved.cover.type, 'none');
    assert.equal(mobileResolved.text.title.type, 'none');
    assert.equal(mobileResolved.galleryReveal.type, 'none');

    const desktopResolved = resolveEffectiveGalleryMotion(config, {
      reducedMotion: false,
      isCompactViewport: false,
      coverFitMode: 'fill',
    });
    assert.equal(desktopResolved.decorativeActive, true);
    assert.equal(desktopResolved.cover.type, 'cinematic-zoom');
    assert.equal(desktopResolved.cover.showPauseControl, true);
    assert.equal(desktopResolved.text.title.type, 'mask-reveal');
    assert.equal(desktopResolved.galleryReveal.type, 'soft-rise');
  });

  it('protects Fit and Original cover modes from crop-prone zoom, Ken Burns, and parallax motion', () => {
    assert.equal(isCoverEffectCropSafeForFitMode('cinematic-zoom', 'fill'), true);
    assert.equal(isCoverEffectCropSafeForFitMode('cinematic-zoom', 'fit'), false);
    assert.equal(isCoverEffectCropSafeForFitMode('ken-burns', 'original'), false);
    assert.equal(isCoverEffectCropSafeForFitMode('parallax', 'fit'), false);
    assert.equal(isCoverEffectCropSafeForFitMode('soft-fade', 'fit'), true);
    assert.equal(isCoverEffectCropSafeForFitMode('curtain-reveal', 'original'), true);

    const config = makeStudioConfig({ motion: buildMotionFromPreset('dynamic') });
    const resolvedFit = resolveEffectiveGalleryMotion(config, {
      reducedMotion: false,
      isCompactViewport: false,
      coverFitMode: 'fit',
    });

    assert.equal(resolvedFit.cover.requestedType, 'ken-burns');
    assert.equal(resolvedFit.cover.type, 'soft-fade');
    assert.equal(resolvedFit.cover.cropProtected, true);
    assert.equal(resolvedFit.cover.showPauseControl, false);
  });

  it('pauses motion when browser tab is hidden or user clicks pause control', () => {
    const config = makeStudioConfig({ motion: buildMotionFromPreset('cinematic') });
    const hiddenResolved = resolveEffectiveGalleryMotion(config, {
      reducedMotion: false,
      isCompactViewport: false,
      coverFitMode: 'fill',
      isTabHidden: true,
    });
    assert.equal(hiddenResolved.paused, true);

    const userPausedResolved = resolveEffectiveGalleryMotion(config, {
      reducedMotion: false,
      isCompactViewport: false,
      coverFitMode: 'fill',
      userPausedCover: true,
    });
    assert.equal(userPausedResolved.paused, true);
  });

  it('keeps intensity metrics restrained within professional photography bounds', () => {
    for (const intensity of ['subtle', 'moderate', 'expressive'] as const) {
      const m = computeIntensityMetrics(intensity);
      assert.ok(m.hoverZoomScale >= 1.02 && m.hoverZoomScale <= 1.05, `${intensity} hoverZoomScale`);
      assert.ok(m.hoverLiftPx >= 2 && m.hoverLiftPx <= 6, `${intensity} hoverLiftPx`);
      assert.ok(m.coverZoomScale > 1 && m.coverZoomScale <= 1.1, `${intensity} coverZoomScale`);
      assert.ok(m.parallaxOverscanScale >= 1.05, `${intensity} parallax overscan prevents edges`);
    }
  });

  it('caps gallery reveal stagger delays cleanly for large galleries', () => {
    assert.equal(computeBatchStaggerDelayMs(0, 50), 0);
    assert.equal(computeBatchStaggerDelayMs(3, 50), 150);
    // Index 500 wraps within visible batch window and never exceeds maxDelayMs
    const largeIdxDelay = computeBatchStaggerDelayMs(500, 60, 420);
    assert.ok(largeIdxDelay <= 420);
    assert.ok(largeIdxDelay >= 0);
    assert.equal(computeBatchStaggerDelayMs(7, 100, 420), 420);
  });

  it('tokenizes words and letters while preserving whitespace and exact text', () => {
    const phrase = 'Elena & Marco — Cebu';
    const words = splitWordsForMotion(phrase);
    assert.equal(words.map((w) => w.text).join(''), phrase);
    const nonSpaceWords = words.filter((w) => !w.isSpace);
    assert.equal(nonSpaceWords.length, 5);
    assert.equal(nonSpaceWords[0].index, 0);
    assert.equal(nonSpaceWords[4].index, 4);

    const letterGroups = splitLettersByWordForMotion(phrase);
    const reconstructed = letterGroups
      .map((g) => (g.isSpace ? g.spaceText : g.letters.map((l) => l.char).join('')))
      .join('');
    assert.equal(reconstructed, phrase);
  });

  it('normalizes partial motion configs and scales durations safely', () => {
    const def = createDefaultMotionConfig();
    assert.equal(def.enabled, false);
    assert.equal(def.presetId, 'still');

    const normalized = normalizeMotionConfig({
      ...def,
      speedMultiplier: 99,
      cover: { ...def.cover, durationMs: -100, playback: 'repeat' },
    });
    assert.equal(normalized.speedMultiplier, 1.8);
    assert.equal(normalized.cover.durationMs, 300);
    assert.equal(normalized.cover.playback, 'repeat');

    assert.equal(supportsCoverPlaybackRepeat('ken-burns'), true);
    assert.equal(supportsCoverPlaybackRepeat('soft-fade'), false);
    assert.equal(isLongRunningCoverMotion({ ...def.cover, type: 'cinematic-zoom', durationMs: 9000 }), true);
    assert.equal(isLongRunningCoverMotion({ ...def.cover, type: 'soft-fade', durationMs: 1100 }), false);

    assert.equal(scaleMotionDurationMs(1000, 1.25), 800);
    assert.equal(scaleMotionDurationMs(1000, 0.8), 1250);
  });
});
