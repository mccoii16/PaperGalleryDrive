import type {
  GalleryDesignConfig,
  LightboxBackgroundStyle,
  LightboxMotionConfig,
  LightboxOpenAnimation,
  LightboxPhotoTransition,
  LightboxTransitionSpeed,
  SlideshowDurationPresetSec,
  SlideshowMotionConfig,
  SlideshowTransitionStyle,
} from '../types/gallery';
import type { ResolvedGalleryTheme } from './galleryGridUtils';
import { getRelativeLuminance, isStudioDesignActive } from './galleryDesignStudio';
import { clampNumber, type MotionOptionItem } from './galleryMotion';

export const LIGHTBOX_OPEN_OPTIONS: readonly MotionOptionItem<LightboxOpenAnimation>[] = [
  { id: 'none', label: 'None', description: 'Immediate crisp open' },
  { id: 'soft-fade', label: 'Soft Fade', description: 'Quiet translucent entrance' },
  { id: 'expand-thumbnail', label: 'Expand from Thumbnail', description: 'Grow smoothly from grid tile' },
] as const;

export const LIGHTBOX_TRANSITION_OPTIONS: readonly MotionOptionItem<LightboxPhotoTransition>[] = [
  { id: 'none', label: 'None', description: 'Instant photograph switch' },
  { id: 'crossfade', label: 'Crossfade', description: 'Seamless tonal blend' },
  { id: 'slide', label: 'Horizontal Slide', description: 'Directional gallery glide' },
  { id: 'fade-scale', label: 'Fade & Scale', description: 'Subtle optical bloom' },
] as const;

export const LIGHTBOX_SPEED_OPTIONS: readonly { value: LightboxTransitionSpeed; label: string }[] = [
  { value: 'fast', label: 'Fast' },
  { value: 'normal', label: 'Normal' },
  { value: 'slow', label: 'Slow' },
] as const;

export const LIGHTBOX_BACKGROUND_OPTIONS: readonly MotionOptionItem<LightboxBackgroundStyle>[] = [
  { id: 'pure-black', label: 'Pure Black', description: 'Deep gallery darkroom' },
  { id: 'pure-white', label: 'Pure White', description: 'Museum white mat' },
  { id: 'match-theme', label: 'Match Gallery Theme', description: 'Follow active gallery palette' },
  { id: 'blurred-photo', label: 'Blurred Current Photo', description: 'Soft ambient color wash' },
] as const;

export const SLIDESHOW_DURATION_OPTIONS: readonly {
  value: SlideshowDurationPresetSec;
  label: string;
}[] = [
  { value: 3, label: '3s' },
  { value: 5, label: '5s' },
  { value: 7, label: '7s' },
  { value: 10, label: '10s' },
] as const;

export const SLIDESHOW_TRANSITION_OPTIONS: readonly MotionOptionItem<SlideshowTransitionStyle>[] = [
  { id: 'crossfade', label: 'Crossfade', description: 'Silky overlap between frames' },
  { id: 'smooth-slide', label: 'Smooth Slide', description: 'Gentle horizontal cadence' },
  { id: 'cinematic', label: 'Cinematic', description: 'Subtle slow zoom + crossfade' },
] as const;

export const DEFAULT_LIGHTBOX_MOTION_CONFIG: LightboxMotionConfig = {
  openAnimation: 'expand-thumbnail',
  photoTransition: 'crossfade',
  transitionSpeed: 'normal',
  backgroundStyle: 'pure-black',
  blurIntensityPx: 28,
  backdropDarknessPct: 58,
  autoHideControls: true,
};

export const DEFAULT_SLIDESHOW_MOTION_CONFIG: SlideshowMotionConfig = {
  durationSec: 5,
  transition: 'crossfade',
  loop: true,
  autoHideControls: true,
};

const VALID_OPEN = new Set<LightboxOpenAnimation>(['none', 'soft-fade', 'expand-thumbnail']);
const VALID_TRANSITION = new Set<LightboxPhotoTransition>(['none', 'crossfade', 'slide', 'fade-scale']);
const VALID_SPEED = new Set<LightboxTransitionSpeed>(['fast', 'normal', 'slow']);
const VALID_BG = new Set<LightboxBackgroundStyle>([
  'pure-black',
  'pure-white',
  'match-theme',
  'blurred-photo',
]);
const VALID_SLIDESHOW_DURATIONS = new Set<SlideshowDurationPresetSec>([3, 5, 7, 10]);
const VALID_SLIDESHOW_TRANSITIONS = new Set<SlideshowTransitionStyle>([
  'crossfade',
  'smooth-slide',
  'cinematic',
]);

export function normalizeLightboxMotionConfig(
  raw?: Partial<LightboxMotionConfig> | null,
): LightboxMotionConfig {
  if (!raw) return { ...DEFAULT_LIGHTBOX_MOTION_CONFIG };
  return {
    openAnimation:
      raw.openAnimation && VALID_OPEN.has(raw.openAnimation)
        ? raw.openAnimation
        : DEFAULT_LIGHTBOX_MOTION_CONFIG.openAnimation,
    photoTransition:
      raw.photoTransition && VALID_TRANSITION.has(raw.photoTransition)
        ? raw.photoTransition
        : DEFAULT_LIGHTBOX_MOTION_CONFIG.photoTransition,
    transitionSpeed:
      raw.transitionSpeed && VALID_SPEED.has(raw.transitionSpeed)
        ? raw.transitionSpeed
        : DEFAULT_LIGHTBOX_MOTION_CONFIG.transitionSpeed,
    backgroundStyle:
      raw.backgroundStyle && VALID_BG.has(raw.backgroundStyle)
        ? raw.backgroundStyle
        : DEFAULT_LIGHTBOX_MOTION_CONFIG.backgroundStyle,
    blurIntensityPx: Math.round(
      clampNumber(raw.blurIntensityPx ?? DEFAULT_LIGHTBOX_MOTION_CONFIG.blurIntensityPx, 12, 48),
    ),
    backdropDarknessPct: Math.round(
      clampNumber(
        raw.backdropDarknessPct ?? DEFAULT_LIGHTBOX_MOTION_CONFIG.backdropDarknessPct,
        20,
        85,
      ),
    ),
    autoHideControls:
      typeof raw.autoHideControls === 'boolean'
        ? raw.autoHideControls
        : DEFAULT_LIGHTBOX_MOTION_CONFIG.autoHideControls,
  };
}

export function normalizeSlideshowMotionConfig(
  raw?: Partial<SlideshowMotionConfig> | null,
): SlideshowMotionConfig {
  if (!raw) return { ...DEFAULT_SLIDESHOW_MOTION_CONFIG };
  return {
    durationSec:
      raw.durationSec && VALID_SLIDESHOW_DURATIONS.has(raw.durationSec)
        ? raw.durationSec
        : DEFAULT_SLIDESHOW_MOTION_CONFIG.durationSec,
    transition:
      raw.transition && VALID_SLIDESHOW_TRANSITIONS.has(raw.transition)
        ? raw.transition
        : DEFAULT_SLIDESHOW_MOTION_CONFIG.transition,
    loop:
      typeof raw.loop === 'boolean' ? raw.loop : DEFAULT_SLIDESHOW_MOTION_CONFIG.loop,
    autoHideControls:
      typeof raw.autoHideControls === 'boolean'
        ? raw.autoHideControls
        : DEFAULT_SLIDESHOW_MOTION_CONFIG.autoHideControls,
  };
}

export function hasExplicitLightboxConfig(
  config: Pick<GalleryDesignConfig, 'designVersion' | 'motion'>,
): boolean {
  return isStudioDesignActive(config) && Boolean(config.motion?.lightbox);
}

export function hasExplicitSlideshowConfig(
  config: Pick<GalleryDesignConfig, 'designVersion' | 'motion'>,
): boolean {
  return isStudioDesignActive(config) && Boolean(config.motion?.slideshow);
}

export function getLightboxTransitionDurationMs(
  speed: LightboxTransitionSpeed,
  speedMultiplier = 1,
): number {
  const baseMs = speed === 'fast' ? 200 : speed === 'slow' ? 520 : 340;
  const safeSpeed = clampNumber(speedMultiplier || 1, 0.6, 1.6);
  return Math.round(clampNumber(baseMs / safeSpeed, 140, 720));
}

export interface ResolvedLightboxBackdrop {
  style: LightboxBackgroundStyle;
  backgroundColor: string;
  isLightSurface: boolean;
  useBlurredPhoto: boolean;
  blurIntensityPx: number;
  backdropDarknessOpacity: number;
}

export function resolveLightboxBackdrop(
  style: LightboxBackgroundStyle,
  theme: Pick<ResolvedGalleryTheme, 'pageBg' | 'lightboxBg' | 'isDark'>,
  blurIntensityPx = DEFAULT_LIGHTBOX_MOTION_CONFIG.blurIntensityPx,
  backdropDarknessPct = DEFAULT_LIGHTBOX_MOTION_CONFIG.backdropDarknessPct,
): ResolvedLightboxBackdrop {
  const safeBlur = Math.round(clampNumber(blurIntensityPx, 12, 48));
  const safeDarknessOpacity = clampNumber(backdropDarknessPct, 20, 85) / 100;

  if (style === 'pure-white') {
    return {
      style,
      backgroundColor: '#FFFFFF',
      isLightSurface: true,
      useBlurredPhoto: false,
      blurIntensityPx: safeBlur,
      backdropDarknessOpacity: safeDarknessOpacity,
    };
  }

  if (style === 'match-theme') {
    const bg = theme.pageBg || (theme.isDark ? '#101014' : '#FFFFFF');
    const luminance = getRelativeLuminance(bg);
    const isLightSurface = luminance >= 0.42;
    return {
      style,
      backgroundColor: bg,
      isLightSurface,
      useBlurredPhoto: false,
      blurIntensityPx: safeBlur,
      backdropDarknessOpacity: safeDarknessOpacity,
    };
  }

  if (style === 'blurred-photo') {
    return {
      style,
      backgroundColor: '#0A0A0E',
      isLightSurface: false,
      useBlurredPhoto: true,
      blurIntensityPx: safeBlur,
      backdropDarknessOpacity: safeDarknessOpacity,
    };
  }

  // pure-black
  return {
    style: 'pure-black',
    backgroundColor: '#060608',
    isLightSurface: false,
    useBlurredPhoto: false,
    blurIntensityPx: safeBlur,
    backdropDarknessOpacity: safeDarknessOpacity,
  };
}

export interface ResolvedLightboxConfig {
  mode: 'legacy' | 'studio';
  openAnimation: LightboxOpenAnimation;
  photoTransition: LightboxPhotoTransition;
  transitionSpeed: LightboxTransitionSpeed;
  transitionDurationMs: number;
  backdrop: ResolvedLightboxBackdrop;
  autoHideControls: boolean;
  autoHideDelayMs: number;
  motionSuppressed: boolean;
}

/**
 * Resolves effective Lightbox configuration.
 * - Preserves untouched legacy behavior when config.motion.lightbox is absent.
 * - Respects prefers-reduced-motion AND the global motion toggle (config.motion.enabled).
 */
export function resolveEffectiveLightboxConfig(
  config: GalleryDesignConfig,
  theme: Pick<ResolvedGalleryTheme, 'pageBg' | 'lightboxBg' | 'isDark'>,
  env: { reducedMotion: boolean },
): ResolvedLightboxConfig {
  const { reducedMotion } = env;

  if (!hasExplicitLightboxConfig(config)) {
    return {
      mode: 'legacy',
      openAnimation: reducedMotion ? 'none' : 'expand-thumbnail',
      photoTransition: 'none',
      transitionSpeed: 'normal',
      transitionDurationMs: 0,
      backdrop: {
        style: 'pure-black',
        backgroundColor: theme.lightboxBg || '#0B0B0F',
        isLightSurface: false,
        useBlurredPhoto: false,
        blurIntensityPx: DEFAULT_LIGHTBOX_MOTION_CONFIG.blurIntensityPx,
        backdropDarknessOpacity: DEFAULT_LIGHTBOX_MOTION_CONFIG.backdropDarknessPct / 100,
      },
      autoHideControls: false,
      autoHideDelayMs: 3000,
      motionSuppressed: reducedMotion,
    };
  }

  const normalized = normalizeLightboxMotionConfig(config.motion?.lightbox);
  const globalMotionEnabled = config.motion?.enabled !== false;
  const motionSuppressed = reducedMotion || !globalMotionEnabled;
  const speedMultiplier = config.motion?.speedMultiplier ?? 1;

  const openAnimation: LightboxOpenAnimation = motionSuppressed ? 'none' : normalized.openAnimation;
  const photoTransition: LightboxPhotoTransition = motionSuppressed
    ? 'none'
    : normalized.photoTransition;
  const transitionDurationMs =
    photoTransition === 'none'
      ? 0
      : getLightboxTransitionDurationMs(normalized.transitionSpeed, speedMultiplier);

  return {
    mode: 'studio',
    openAnimation,
    photoTransition,
    transitionSpeed: normalized.transitionSpeed,
    transitionDurationMs,
    backdrop: resolveLightboxBackdrop(
      normalized.backgroundStyle,
      theme,
      normalized.blurIntensityPx,
      normalized.backdropDarknessPct,
    ),
    autoHideControls: normalized.autoHideControls,
    autoHideDelayMs: 3000,
    motionSuppressed,
  };
}

export interface ResolvedSlideshowConfig {
  mode: 'legacy' | 'studio';
  durationSec: SlideshowDurationPresetSec;
  transition: SlideshowTransitionStyle;
  transitionDurationMs: number;
  cinematicZoom: boolean;
  loop: boolean;
  autoHideControls: boolean;
  autoHideDelayMs: number;
  motionSuppressed: boolean;
}

/**
 * Resolves effective Slideshow configuration.
 * - Preserves existing localStorage-driven behavior when config.motion.slideshow is absent.
 * - Respects prefers-reduced-motion AND the global motion toggle (config.motion.enabled).
 */
export function resolveEffectiveSlideshowConfig(
  config: GalleryDesignConfig,
  env: { reducedMotion: boolean },
): ResolvedSlideshowConfig {
  const { reducedMotion } = env;

  if (!hasExplicitSlideshowConfig(config)) {
    return {
      mode: 'legacy',
      durationSec: DEFAULT_SLIDESHOW_MOTION_CONFIG.durationSec,
      transition: 'crossfade',
      transitionDurationMs: reducedMotion ? 0 : 800,
      cinematicZoom: false,
      loop: true,
      autoHideControls: true,
      autoHideDelayMs: 2500,
      motionSuppressed: reducedMotion,
    };
  }

  const normalized = normalizeSlideshowMotionConfig(config.motion?.slideshow);
  const globalMotionEnabled = config.motion?.enabled !== false;
  const motionSuppressed = reducedMotion || !globalMotionEnabled;

  const effectiveTransition: SlideshowTransitionStyle = motionSuppressed
    ? 'crossfade'
    : normalized.transition;

  const transitionDurationMs = motionSuppressed
    ? 0
    : effectiveTransition === 'cinematic'
      ? 1100
      : effectiveTransition === 'smooth-slide'
        ? 520
        : 680;

  return {
    mode: 'studio',
    durationSec: normalized.durationSec,
    transition: effectiveTransition,
    transitionDurationMs,
    cinematicZoom: !motionSuppressed && normalized.transition === 'cinematic',
    loop: normalized.loop,
    autoHideControls: normalized.autoHideControls,
    autoHideDelayMs: 3000,
    motionSuppressed,
  };
}

export const MIN_LIGHTBOX_ZOOM = 1;
export const MAX_LIGHTBOX_ZOOM = 3.5;

export function clampLightboxZoom(scale: number): number {
  if (!Number.isFinite(scale)) return MIN_LIGHTBOX_ZOOM;
  const clamped = clampNumber(scale, MIN_LIGHTBOX_ZOOM, MAX_LIGHTBOX_ZOOM);
  return clamped < 1.03 ? 1 : Number(clamped.toFixed(3));
}

export function clampLightboxPan(
  offsetPx: number,
  viewportSpanPx: number,
  zoomScale: number,
): number {
  if (!Number.isFinite(offsetPx) || zoomScale <= 1 || viewportSpanPx <= 0) return 0;
  const maxPan = Math.max(0, (viewportSpanPx * (zoomScale - 1)) / 2);
  return clampNumber(offsetPx, -maxPan, maxPan);
}
