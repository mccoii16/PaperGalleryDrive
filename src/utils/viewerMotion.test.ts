import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { GalleryDesignConfig } from '../types/gallery';
import { buildMotionFromPreset, cloneMotionConfig, normalizeMotionConfig } from './galleryMotion';
import { buildThemeConfigPatch } from './galleryThemes';
import {
  DEFAULT_LIGHTBOX_MOTION_CONFIG,
  DEFAULT_SLIDESHOW_MOTION_CONFIG,
  clampLightboxPan,
  clampLightboxZoom,
  getLightboxTransitionDurationMs,
  hasExplicitLightboxConfig,
  hasExplicitSlideshowConfig,
  normalizeLightboxMotionConfig,
  normalizeSlideshowMotionConfig,
  resolveEffectiveLightboxConfig,
  resolveEffectiveSlideshowConfig,
  resolveLightboxBackdrop,
} from './viewerMotion';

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
    bookingCtaLabel: '',
    welcomeMessage: '',
    footerMessage: '',
    ...overrides,
  };
}

describe('Phase 3B — Lightbox & Slideshow Pure Engine', () => {
  it('normalizes and clamps lightbox & slideshow configurations safely', () => {
    const lb = normalizeLightboxMotionConfig({
      blurIntensityPx: 999,
      backdropDarknessPct: 5,
      autoHideControls: false,
    });
    assert.equal(lb.blurIntensityPx, 48);
    assert.equal(lb.backdropDarknessPct, 20);
    assert.equal(lb.autoHideControls, false);
    assert.equal(lb.openAnimation, DEFAULT_LIGHTBOX_MOTION_CONFIG.openAnimation);

    const lbLow = normalizeLightboxMotionConfig({
      blurIntensityPx: 2,
      backdropDarknessPct: 120,
    });
    assert.equal(lbLow.blurIntensityPx, 12);
    assert.equal(lbLow.backdropDarknessPct, 85);

    const sl = normalizeSlideshowMotionConfig({
      durationSec: 7,
      transition: 'cinematic',
      loop: false,
      autoHideControls: false,
    });
    assert.deepEqual(sl, {
      durationSec: 7,
      transition: 'cinematic',
      loop: false,
      autoHideControls: false,
    });

    const slFallback = normalizeSlideshowMotionConfig(undefined);
    assert.deepEqual(slFallback, DEFAULT_SLIDESHOW_MOTION_CONFIG);
  });

  it('preserves untouched legacy mode for Classic v1 and unmodified Studio galleries', () => {
    const classic: GalleryDesignConfig = makeStudioConfig({ designVersion: 1 });
    const studioUnmodified = makeStudioConfig();

    assert.equal(hasExplicitLightboxConfig(classic), false);
    assert.equal(hasExplicitSlideshowConfig(classic), false);
    assert.equal(hasExplicitLightboxConfig(studioUnmodified), false);
    assert.equal(hasExplicitSlideshowConfig(studioUnmodified), false);

    const lightTheme = { pageBg: '#FAF7F2', lightboxBg: '#0B0B0F', isDark: false };
    const resolvedLb = resolveEffectiveLightboxConfig(classic, lightTheme, {
      reducedMotion: false,
    });
    assert.equal(resolvedLb.mode, 'legacy');
    assert.equal(resolvedLb.openAnimation, 'expand-thumbnail');
    assert.equal(resolvedLb.photoTransition, 'none');
    assert.equal(resolvedLb.autoHideControls, false);

    const resolvedSl = resolveEffectiveSlideshowConfig(classic, { reducedMotion: false });
    assert.equal(resolvedSl.mode, 'legacy');
    assert.equal(resolvedSl.autoHideDelayMs, 2500);
    assert.equal(resolvedSl.cinematicZoom, false);
  });

  it('resolves adaptive contrast accurately across Pure Black, Pure White, Match Theme, and Blurred Photo', () => {
    const amourTheme = { pageBg: '#FAF7F2', lightboxBg: '#0B0B0F', isDark: false };
    const noirTheme = { pageBg: '#101010', lightboxBg: '#0A0A0C', isDark: true };

    const pureWhite = resolveLightboxBackdrop('pure-white', noirTheme);
    assert.equal(pureWhite.backgroundColor, '#FFFFFF');
    assert.equal(pureWhite.isLightSurface, true);
    assert.equal(pureWhite.useBlurredPhoto, false);

    const pureBlack = resolveLightboxBackdrop('pure-black', amourTheme);
    assert.equal(pureBlack.isLightSurface, false);
    assert.equal(pureBlack.useBlurredPhoto, false);

    const matchAmour = resolveLightboxBackdrop('match-theme', amourTheme);
    assert.equal(matchAmour.backgroundColor, '#FAF7F2');
    assert.equal(matchAmour.isLightSurface, true);

    const matchNoir = resolveLightboxBackdrop('match-theme', noirTheme);
    assert.equal(matchNoir.backgroundColor, '#101010');
    assert.equal(matchNoir.isLightSurface, false);

    const blurred = resolveLightboxBackdrop('blurred-photo', amourTheme, 34, 65);
    assert.equal(blurred.useBlurredPhoto, true);
    assert.equal(blurred.isLightSurface, false);
    assert.equal(blurred.blurIntensityPx, 34);
    assert.equal(blurred.backdropDarknessOpacity, 0.65);
  });

  it('scales transition durations cleanly across fast, normal, and slow speeds', () => {
    const fast = getLightboxTransitionDurationMs('fast', 1);
    const normal = getLightboxTransitionDurationMs('normal', 1);
    const slow = getLightboxTransitionDurationMs('slow', 1);
    assert.ok(fast < normal && normal < slow);
    assert.ok(getLightboxTransitionDurationMs('normal', 1.4) < normal);
  });

  it('respects prefers-reduced-motion and global motion toggle while preserving viewer background and timing settings', () => {
    const baseMotion = buildMotionFromPreset('cinematic');
    const config = makeStudioConfig({
      motion: {
        ...baseMotion,
        enabled: true,
        lightbox: {
          openAnimation: 'soft-fade',
          photoTransition: 'slide',
          transitionSpeed: 'slow',
          backgroundStyle: 'pure-white',
          blurIntensityPx: 30,
          backdropDarknessPct: 60,
          autoHideControls: true,
        },
        slideshow: {
          durationSec: 7,
          transition: 'cinematic',
          loop: false,
          autoHideControls: false,
        },
      },
    });
    const theme = { pageBg: '#FFFFFF', lightboxBg: '#0B0B0F', isDark: false };

    const activeLb = resolveEffectiveLightboxConfig(config, theme, { reducedMotion: false });
    assert.equal(activeLb.mode, 'studio');
    assert.equal(activeLb.openAnimation, 'soft-fade');
    assert.equal(activeLb.photoTransition, 'slide');
    assert.equal(activeLb.backdrop.isLightSurface, true);
    assert.equal(activeLb.autoHideControls, true);
    assert.equal(activeLb.autoHideDelayMs, 3000);

    const reducedLb = resolveEffectiveLightboxConfig(config, theme, { reducedMotion: true });
    assert.equal(reducedLb.openAnimation, 'none');
    assert.equal(reducedLb.photoTransition, 'none');
    assert.equal(reducedLb.transitionDurationMs, 0);
    assert.equal(reducedLb.backdrop.style, 'pure-white');
    assert.equal(reducedLb.autoHideControls, true);

    const motionOffConfig = makeStudioConfig({
      motion: { ...config.motion!, enabled: false },
    });
    const offLb = resolveEffectiveLightboxConfig(motionOffConfig, theme, { reducedMotion: false });
    assert.equal(offLb.openAnimation, 'none');
    assert.equal(offLb.photoTransition, 'none');
    assert.equal(offLb.motionSuppressed, true);

    const activeSl = resolveEffectiveSlideshowConfig(config, { reducedMotion: false });
    assert.equal(activeSl.mode, 'studio');
    assert.equal(activeSl.durationSec, 7);
    assert.equal(activeSl.transition, 'cinematic');
    assert.equal(activeSl.cinematicZoom, true);
    assert.equal(activeSl.loop, false);
    assert.equal(activeSl.autoHideControls, false);

    const reducedSl = resolveEffectiveSlideshowConfig(config, { reducedMotion: true });
    assert.equal(reducedSl.cinematicZoom, false);
    assert.equal(reducedSl.transitionDurationMs, 0);
    assert.equal(reducedSl.durationSec, 7);
    assert.equal(reducedSl.loop, false);

    const offSl = resolveEffectiveSlideshowConfig(motionOffConfig, { reducedMotion: false });
    assert.equal(offSl.cinematicZoom, false);
    assert.equal(offSl.motionSuppressed, true);
  });

  it('preserves user-configured lightbox & slideshow settings when switching motion presets or visual themes', () => {
    const customLightbox = normalizeLightboxMotionConfig({
      openAnimation: 'soft-fade',
      photoTransition: 'fade-scale',
      backgroundStyle: 'blurred-photo',
      blurIntensityPx: 36,
      backdropDarknessPct: 70,
    });
    const customSlideshow = normalizeSlideshowMotionConfig({
      durationSec: 10,
      transition: 'smooth-slide',
      loop: false,
      autoHideControls: false,
    });

    const initial = normalizeMotionConfig({
      ...buildMotionFromPreset('elegant'),
      lightbox: customLightbox,
      slideshow: customSlideshow,
    });

    const switchedPreset = buildMotionFromPreset('editorial', initial);
    assert.deepEqual(switchedPreset.lightbox, customLightbox);
    assert.deepEqual(switchedPreset.slideshow, customSlideshow);

    const cloned = cloneMotionConfig(switchedPreset);
    assert.deepEqual(cloned.lightbox, customLightbox);
    assert.deepEqual(cloned.slideshow, customSlideshow);

    const studioConfig = makeStudioConfig({ motion: switchedPreset });
    const themeRes = buildThemeConfigPatch(studioConfig, 'noir', 'full');
    const merged = { ...studioConfig, ...themeRes.patch };
    assert.deepEqual(merged.motion?.lightbox, customLightbox);
    assert.deepEqual(merged.motion?.slideshow, customSlideshow);
  });

  it('clamps zoom scales and pan offsets within safe bounds', () => {
    assert.equal(clampLightboxZoom(0.5), 1);
    assert.equal(clampLightboxZoom(1.01), 1);
    assert.equal(clampLightboxZoom(2.25), 2.25);
    assert.equal(clampLightboxZoom(10), 3.5);

    assert.equal(clampLightboxPan(100, 1000, 1), 0);
    assert.equal(clampLightboxPan(600, 1000, 2), 500);
    assert.equal(clampLightboxPan(-650, 1000, 2), -500);
    assert.equal(clampLightboxPan(180, 1000, 2), 180);
  });
});
