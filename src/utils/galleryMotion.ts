import type {
  CoverCurtainDirection,
  CoverImageFitMode,
  CoverMotionConfig,
  CoverMotionType,
  GalleryDesignConfig,
  GalleryMotionConfig,
  GalleryRevealMotionConfig,
  GalleryRevealType,
  MotionIntensity,
  MotionPresetId,
  TextMotionType,
  TextRoleMotionConfig,
  TileHoverEffect,
} from '../types/gallery';
import { isStudioDesignActive } from './galleryDesignStudio';

export interface MotionPresetDefinition {
  id: MotionPresetId;
  name: string;
  tagline: string;
  config: GalleryMotionConfig;
}

export interface MotionOptionItem<T extends string> {
  id: T;
  label: string;
  description: string;
}

export const COVER_MOTION_OPTIONS: readonly MotionOptionItem<CoverMotionType>[] = [
  { id: 'none', label: 'None', description: 'Static cover photograph' },
  { id: 'soft-fade', label: 'Soft Fade', description: 'Gentle opacity entrance' },
  { id: 'cinematic-zoom', label: 'Cinematic Zoom', description: 'Slowly zoom into the frame' },
  { id: 'cinematic-pullback', label: 'Cinematic Pullback', description: 'Gradually settle back to framing' },
  { id: 'parallax', label: 'Parallax', description: 'Subtle vertical motion on scroll' },
  { id: 'curtain-reveal', label: 'Curtain Reveal', description: 'Directional editorial unveil' },
  { id: 'ken-burns', label: 'Ken Burns', description: 'Combined gentle pan and zoom' },
] as const;

export const TEXT_MOTION_OPTIONS: readonly MotionOptionItem<TextMotionType>[] = [
  { id: 'none', label: 'None', description: 'Immediate static typography' },
  { id: 'soft-fade', label: 'Soft Fade', description: 'Quiet opacity reveal' },
  { id: 'fade-up', label: 'Fade Up', description: 'Gentle upward settle' },
  { id: 'mask-reveal', label: 'Mask Reveal', description: 'Editorial clipped line reveal' },
  { id: 'word-reveal', label: 'Word Reveal', description: 'Staggered word-by-word cadence' },
  { id: 'letter-reveal', label: 'Letter Reveal', description: 'Fine character-by-character entrance' },
  { id: 'blur-to-focus', label: 'Blur to Focus', description: 'Optical rack-focus settle' },
] as const;

export const GALLERY_REVEAL_OPTIONS: readonly MotionOptionItem<GalleryRevealType>[] = [
  { id: 'none', label: 'None', description: 'Immediate display with zero reveal' },
  { id: 'staggered-fade', label: 'Staggered Fade', description: 'Quiet sequential opacity fade' },
  { id: 'soft-rise', label: 'Soft Rise', description: 'Refined upward settle on scroll' },
  { id: 'scale-reveal', label: 'Scale Reveal', description: 'Subtle optical bloom into place' },
  { id: 'curtain-reveal', label: 'Curtain Reveal', description: 'Architectural vertical unveil' },
  { id: 'alternating-reveal', label: 'Alternating Reveal', description: 'Balanced left-right entrance rhythm' },
] as const;

export const HOVER_EFFECT_OPTIONS: readonly MotionOptionItem<TileHoverEffect>[] = [
  { id: 'none', label: 'None', description: 'Static photograph frame on hover' },
  { id: 'gentle-zoom', label: 'Gentle Zoom', description: 'Restrained inner scale (1.02–1.05x)' },
  { id: 'soft-shadow', label: 'Soft Shadow', description: 'Elevated gallery print depth' },
  { id: 'floating-lift', label: 'Floating Lift', description: 'Subtle 2–6px vertical lift' },
  { id: 'focus-mode', label: 'Focus Mode', description: 'Gently dims surrounding photographs' },
  { id: 'grayscale-to-color', label: 'Grayscale to Color', description: 'Display monochrome until hovered' },
  { id: 'subtle-dark-overlay', label: 'Subtle Dark Overlay', description: 'Quiet dark veil with crisp focus' },
] as const;

export const CURTAIN_DIRECTION_OPTIONS: readonly { value: CoverCurtainDirection; label: string }[] = [
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
  { value: 'top', label: 'Top' },
  { value: 'bottom', label: 'Bottom' },
] as const;

function makeTextRole(
  type: TextMotionType,
  durationMs: number,
  delayMs: number,
  staggerMs: number,
  distancePx: number,
): TextRoleMotionConfig {
  return { type, durationMs, delayMs, staggerMs, distancePx };
}

function makeLinkedText(
  type: TextMotionType,
  baseDuration: number,
  staggerMs: number,
  distancePx: number,
): GalleryMotionConfig['text'] {
  return {
    linked: true,
    title: makeTextRole(type, baseDuration, 100, staggerMs, distancePx),
    subtitle: makeTextRole(type, baseDuration, 220, staggerMs, Math.max(8, Math.round(distancePx * 0.8))),
    support: makeTextRole(type, Math.max(360, baseDuration - 80), 320, staggerMs, Math.max(6, Math.round(distancePx * 0.65))),
  };
}

export const MOTION_PRESETS: readonly MotionPresetDefinition[] = [
  {
    id: 'still',
    name: 'Still',
    tagline: 'All decorative motion off',
    config: {
      enabled: false,
      presetId: 'still',
      intensity: 'subtle',
      speedMultiplier: 1,
      disableOnMobile: false,
      cover: {
        type: 'none',
        durationMs: 900,
        intensity: 'subtle',
        direction: 'left',
        delayMs: 0,
        playback: 'once',
      },
      text: makeLinkedText('none', 600, 35, 12),
      galleryReveal: {
        type: 'none',
        durationMs: 420,
        staggerMs: 45,
        once: true,
      },
      hoverEffect: 'none',
    },
  },
  {
    id: 'elegant',
    name: 'Elegant',
    tagline: 'Soft fade · Fade up · Gentle zoom',
    config: {
      enabled: true,
      presetId: 'elegant',
      intensity: 'subtle',
      speedMultiplier: 1,
      disableOnMobile: false,
      cover: {
        type: 'soft-fade',
        durationMs: 1100,
        intensity: 'subtle',
        direction: 'left',
        delayMs: 0,
        playback: 'once',
      },
      text: makeLinkedText('fade-up', 680, 40, 14),
      galleryReveal: {
        type: 'staggered-fade',
        durationMs: 460,
        staggerMs: 50,
        once: true,
      },
      hoverEffect: 'gentle-zoom',
    },
  },
  {
    id: 'cinematic',
    name: 'Cinematic',
    tagline: 'Slow zoom · Mask reveal · Soft rise',
    config: {
      enabled: true,
      presetId: 'cinematic',
      intensity: 'moderate',
      speedMultiplier: 1,
      disableOnMobile: false,
      cover: {
        type: 'cinematic-zoom',
        durationMs: 9000,
        intensity: 'moderate',
        direction: 'left',
        delayMs: 0,
        playback: 'once',
      },
      text: makeLinkedText('mask-reveal', 760, 45, 18),
      galleryReveal: {
        type: 'soft-rise',
        durationMs: 520,
        staggerMs: 55,
        once: true,
      },
      hoverEffect: 'gentle-zoom',
    },
  },
  {
    id: 'editorial',
    name: 'Editorial',
    tagline: 'Curtain reveal · Mask · Focus mode',
    config: {
      enabled: true,
      presetId: 'editorial',
      intensity: 'subtle',
      speedMultiplier: 1,
      disableOnMobile: false,
      cover: {
        type: 'curtain-reveal',
        durationMs: 950,
        intensity: 'subtle',
        direction: 'left',
        delayMs: 0,
        playback: 'once',
      },
      text: makeLinkedText('mask-reveal', 720, 40, 16),
      galleryReveal: {
        type: 'staggered-fade',
        durationMs: 480,
        staggerMs: 45,
        once: true,
      },
      hoverEffect: 'focus-mode',
    },
  },
  {
    id: 'romantic',
    name: 'Romantic',
    tagline: 'Pullback · Soft fade · Soft shadow',
    config: {
      enabled: true,
      presetId: 'romantic',
      intensity: 'subtle',
      speedMultiplier: 0.9,
      disableOnMobile: false,
      cover: {
        type: 'cinematic-pullback',
        durationMs: 9500,
        intensity: 'subtle',
        direction: 'left',
        delayMs: 0,
        playback: 'once',
      },
      text: makeLinkedText('soft-fade', 780, 40, 12),
      galleryReveal: {
        type: 'soft-rise',
        durationMs: 540,
        staggerMs: 60,
        once: true,
      },
      hoverEffect: 'soft-shadow',
    },
  },
  {
    id: 'dynamic',
    name: 'Dynamic',
    tagline: 'Ken Burns · Word reveal · Lift',
    config: {
      enabled: true,
      presetId: 'dynamic',
      intensity: 'moderate',
      speedMultiplier: 1.05,
      disableOnMobile: false,
      cover: {
        type: 'ken-burns',
        durationMs: 12000,
        intensity: 'moderate',
        direction: 'left',
        delayMs: 0,
        playback: 'once',
      },
      text: makeLinkedText('word-reveal', 640, 55, 16),
      galleryReveal: {
        type: 'scale-reveal',
        durationMs: 500,
        staggerMs: 50,
        once: true,
      },
      hoverEffect: 'floating-lift',
    },
  },
] as const;

const MOTION_PRESET_MAP = new Map<MotionPresetId, MotionPresetDefinition>(
  MOTION_PRESETS.map((p) => [p.id, p]),
);

export function getMotionPresetById(id?: MotionPresetId | string | null): MotionPresetDefinition | null {
  if (!id) return null;
  return MOTION_PRESET_MAP.get(id as MotionPresetId) || null;
}

export function cloneMotionConfig(motion: GalleryMotionConfig): GalleryMotionConfig {
  return {
    enabled: motion.enabled,
    presetId: motion.presetId,
    intensity: motion.intensity,
    speedMultiplier: motion.speedMultiplier,
    disableOnMobile: motion.disableOnMobile,
    cover: { ...motion.cover },
    text: {
      linked: motion.text.linked,
      title: { ...motion.text.title },
      subtitle: { ...motion.text.subtitle },
      support: { ...motion.text.support },
    },
    galleryReveal: { ...motion.galleryReveal },
    hoverEffect: motion.hoverEffect,
    ...(motion.lightbox ? { lightbox: { ...motion.lightbox } } : {}),
    ...(motion.slideshow ? { slideshow: { ...motion.slideshow } } : {}),
  };
}

/**
 * Default baseline when a photographer opens Motion & Effects on a gallery that
 * has not yet explicitly configured motion. Defaults to 'still' (enabled: false)
 * so nothing animates unexpectedly until chosen.
 */
export function createDefaultMotionConfig(): GalleryMotionConfig {
  return cloneMotionConfig(MOTION_PRESET_MAP.get('still')!.config);
}

/**
 * Builds a fresh GalleryMotionConfig from a named motion preset.
 * Preserves disableOnMobile preference if already chosen by the user.
 */
export function buildMotionFromPreset(
  presetId: MotionPresetId,
  existing?: GalleryMotionConfig,
): GalleryMotionConfig {
  const preset = MOTION_PRESET_MAP.get(presetId) || MOTION_PRESET_MAP.get('still')!;
  const next = cloneMotionConfig(preset.config);
  if (existing && typeof existing.disableOnMobile === 'boolean') {
    next.disableOnMobile = existing.disableOnMobile;
  }
  if (existing?.lightbox) {
    next.lightbox = { ...existing.lightbox };
  }
  if (existing?.slideshow) {
    next.slideshow = { ...existing.slideshow };
  }
  return next;
}

/**
 * Returns true only when Studio Design v2 is active AND the gallery has explicitly
 * saved a Phase 3A motion configuration. Existing published galleries without
 * config.motion remain on their untouched legacy presentation.
 */
export function hasExplicitMotionConfig(config: Pick<GalleryDesignConfig, 'designVersion' | 'motion'>): boolean {
  return isStudioDesignActive(config) && Boolean(config.motion);
}

/**
 * Normalizes a partial or saved GalleryMotionConfig into a safe, complete object.
 */
export function normalizeMotionConfig(raw?: GalleryMotionConfig | null): GalleryMotionConfig {
  if (!raw) return createDefaultMotionConfig();
  const base = getMotionPresetById(raw.presetId)?.config || createDefaultMotionConfig();
  return {
    enabled: Boolean(raw.enabled),
    presetId: raw.presetId,
    intensity: raw.intensity || base.intensity,
    speedMultiplier: clampNumber(raw.speedMultiplier ?? base.speedMultiplier, 0.5, 1.8),
    disableOnMobile: Boolean(raw.disableOnMobile),
    cover: {
      type: raw.cover?.type || base.cover.type,
      durationMs: clampNumber(raw.cover?.durationMs ?? base.cover.durationMs, 300, 20000),
      intensity: raw.cover?.intensity || raw.intensity || base.cover.intensity,
      direction: raw.cover?.direction || base.cover.direction,
      delayMs: clampNumber(raw.cover?.delayMs ?? base.cover.delayMs, 0, 1200),
      playback: raw.cover?.playback === 'repeat' ? 'repeat' : 'once',
    },
    text: {
      linked: raw.text?.linked !== false,
      title: {
        type: raw.text?.title?.type || base.text.title.type,
        durationMs: clampNumber(raw.text?.title?.durationMs ?? base.text.title.durationMs, 200, 2200),
        delayMs: clampNumber(raw.text?.title?.delayMs ?? base.text.title.delayMs, 0, 900),
        staggerMs: clampNumber(raw.text?.title?.staggerMs ?? base.text.title.staggerMs, 10, 140),
        distancePx: clampNumber(raw.text?.title?.distancePx ?? base.text.title.distancePx, 4, 40),
      },
      subtitle: {
        type: raw.text?.subtitle?.type || base.text.subtitle.type,
        durationMs: clampNumber(raw.text?.subtitle?.durationMs ?? base.text.subtitle.durationMs, 200, 2200),
        delayMs: clampNumber(raw.text?.subtitle?.delayMs ?? base.text.subtitle.delayMs, 0, 1000),
        staggerMs: clampNumber(raw.text?.subtitle?.staggerMs ?? base.text.subtitle.staggerMs, 10, 140),
        distancePx: clampNumber(raw.text?.subtitle?.distancePx ?? base.text.subtitle.distancePx, 4, 40),
      },
      support: {
        type: raw.text?.support?.type || base.text.support.type,
        durationMs: clampNumber(raw.text?.support?.durationMs ?? base.text.support.durationMs, 200, 2200),
        delayMs: clampNumber(raw.text?.support?.delayMs ?? base.text.support.delayMs, 0, 1100),
        staggerMs: clampNumber(raw.text?.support?.staggerMs ?? base.text.support.staggerMs, 10, 140),
        distancePx: clampNumber(raw.text?.support?.distancePx ?? base.text.support.distancePx, 4, 40),
      },
    },
    galleryReveal: {
      type: raw.galleryReveal?.type || base.galleryReveal.type,
      durationMs: clampNumber(raw.galleryReveal?.durationMs ?? base.galleryReveal.durationMs, 200, 1400),
      staggerMs: clampNumber(raw.galleryReveal?.staggerMs ?? base.galleryReveal.staggerMs, 0, 140),
      once: raw.galleryReveal?.once !== false,
    },
    hoverEffect: raw.hoverEffect || base.hoverEffect,
    ...(raw.lightbox ? { lightbox: { ...raw.lightbox } } : {}),
    ...(raw.slideshow ? { slideshow: { ...raw.slideshow } } : {}),
  };
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function sameTextRoleMotion(a: TextRoleMotionConfig, b: TextRoleMotionConfig): boolean {
  return (
    a.type === b.type &&
    a.durationMs === b.durationMs &&
    a.delayMs === b.delayMs &&
    a.staggerMs === b.staggerMs &&
    a.distancePx === b.distancePx
  );
}

/**
 * Returns true when individual motion settings have been customized away from
 * the currently selected motion preset.
 */
export function isMotionCustomized(motion?: GalleryMotionConfig | null): boolean {
  if (!motion || !motion.presetId) return false;
  const preset = getMotionPresetById(motion.presetId);
  if (!preset) return true;
  const p = preset.config;

  if (motion.enabled !== p.enabled) return true;
  if (motion.intensity !== p.intensity) return true;
  if (Math.abs((motion.speedMultiplier ?? 1) - p.speedMultiplier) > 0.01) return true;

  if (motion.cover.type !== p.cover.type) return true;
  if (motion.cover.durationMs !== p.cover.durationMs) return true;
  if (motion.cover.intensity !== p.cover.intensity) return true;
  if (motion.cover.direction !== p.cover.direction) return true;
  if (motion.cover.delayMs !== p.cover.delayMs) return true;
  if (motion.cover.playback !== p.cover.playback) return true;

  if (motion.text.linked !== p.text.linked) return true;
  if (!sameTextRoleMotion(motion.text.title, p.text.title)) return true;
  if (!sameTextRoleMotion(motion.text.subtitle, p.text.subtitle)) return true;
  if (!sameTextRoleMotion(motion.text.support, p.text.support)) return true;

  if (motion.galleryReveal.type !== p.galleryReveal.type) return true;
  if (motion.galleryReveal.durationMs !== p.galleryReveal.durationMs) return true;
  if (motion.galleryReveal.staggerMs !== p.galleryReveal.staggerMs) return true;
  if (motion.galleryReveal.once !== p.galleryReveal.once) return true;

  if (motion.hoverEffect !== p.hoverEffect) return true;

  return false;
}

export interface MotionIntensityMetrics {
  coverZoomScale: number;
  kenBurnsStartScale: number;
  kenBurnsEndScale: number;
  kenBurnsPanPct: number;
  parallaxMaxPx: number;
  parallaxOverscanScale: number;
  hoverZoomScale: number;
  hoverLiftPx: number;
  focusModeDimOpacity: number;
  revealDistancePx: number;
  revealStartScale: number;
}

export function computeIntensityMetrics(intensity: MotionIntensity): MotionIntensityMetrics {
  if (intensity === 'expressive') {
    return {
      coverZoomScale: 1.075,
      kenBurnsStartScale: 1.06,
      kenBurnsEndScale: 1.13,
      kenBurnsPanPct: 2.6,
      parallaxMaxPx: 40,
      parallaxOverscanScale: 1.14,
      hoverZoomScale: 1.05,
      hoverLiftPx: 6,
      focusModeDimOpacity: 0.6,
      revealDistancePx: 24,
      revealStartScale: 0.94,
    };
  }
  if (intensity === 'moderate') {
    return {
      coverZoomScale: 1.05,
      kenBurnsStartScale: 1.05,
      kenBurnsEndScale: 1.1,
      kenBurnsPanPct: 1.9,
      parallaxMaxPx: 28,
      parallaxOverscanScale: 1.1,
      hoverZoomScale: 1.036,
      hoverLiftPx: 4,
      focusModeDimOpacity: 0.7,
      revealDistancePx: 18,
      revealStartScale: 0.96,
    };
  }
  // subtle (default)
  return {
    coverZoomScale: 1.035,
    kenBurnsStartScale: 1.04,
    kenBurnsEndScale: 1.08,
    kenBurnsPanPct: 1.3,
    parallaxMaxPx: 18,
    parallaxOverscanScale: 1.07,
    hoverZoomScale: 1.024,
    hoverLiftPx: 2.5,
    focusModeDimOpacity: 0.78,
    revealDistancePx: 12,
    revealStartScale: 0.975,
  };
}

export function scaleMotionDurationMs(
  durationMs: number,
  speedMultiplier: number,
  minMs = 180,
  maxMs = 24000,
): number {
  const safeSpeed = clampNumber(speedMultiplier || 1, 0.5, 1.8);
  return Math.round(clampNumber(durationMs / safeSpeed, minMs, maxMs));
}

export function isCoverEffectCropSafeForFitMode(
  effect: CoverMotionType,
  fitMode: CoverImageFitMode,
): boolean {
  if (fitMode === 'fill' || fitMode === 'blur-fit') return true;
  // For Fit or Original Ratio modes, avoid zoom/pan/parallax effects that unintentionally crop the photo
  return effect === 'none' || effect === 'soft-fade' || effect === 'curtain-reveal';
}

export function supportsCoverPlaybackRepeat(type: CoverMotionType): boolean {
  return type === 'cinematic-zoom' || type === 'cinematic-pullback' || type === 'ken-burns';
}

export function isLongRunningCoverMotion(cover: CoverMotionConfig): boolean {
  if (!supportsCoverPlaybackRepeat(cover.type)) return false;
  return cover.playback === 'repeat' || cover.durationMs >= 4500;
}

export interface ResolvedGalleryMotion {
  mode: 'legacy' | 'studio';
  enabled: boolean;
  decorativeActive: boolean;
  reducedMotion: boolean;
  paused: boolean;
  speedMultiplier: number;
  globalIntensity: MotionIntensity;
  globalMetrics: MotionIntensityMetrics;
  cover: {
    type: CoverMotionType;
    requestedType: CoverMotionType;
    cropProtected: boolean;
    durationMs: number;
    delayMs: number;
    direction: CoverCurtainDirection;
    playback: 'once' | 'repeat';
    metrics: MotionIntensityMetrics;
    showPauseControl: boolean;
  };
  text: {
    title: TextRoleMotionConfig;
    subtitle: TextRoleMotionConfig;
    support: TextRoleMotionConfig;
  };
  galleryReveal: GalleryRevealMotionConfig;
  hoverEffect: TileHoverEffect;
}

/**
 * Resolves the active motion behavior for GalleryRenderer, GalleryCover, and GalleryTile.
 * - Preserves untouched legacy behavior when config.motion is absent (mode: 'legacy').
 * - Enforces prefers-reduced-motion, disableOnMobile, tab visibility pause, and Fit/Original crop safety.
 */
export function resolveEffectiveGalleryMotion(
  config: GalleryDesignConfig,
  env: {
    reducedMotion: boolean;
    isCompactViewport: boolean;
    coverFitMode: CoverImageFitMode;
    isTabHidden?: boolean;
    userPausedCover?: boolean;
  },
): ResolvedGalleryMotion {
  const {
    reducedMotion,
    isCompactViewport,
    coverFitMode,
    isTabHidden = false,
    userPausedCover = false,
  } = env;

  if (!hasExplicitMotionConfig(config)) {
    const subtleMetrics = computeIntensityMetrics('subtle');
    const noneRole = makeTextRole('none', 400, 0, 30, 12);
    return {
      mode: 'legacy',
      enabled: !reducedMotion,
      decorativeActive: !reducedMotion,
      reducedMotion,
      paused: isTabHidden,
      speedMultiplier: 1,
      globalIntensity: 'subtle',
      globalMetrics: subtleMetrics,
      cover: {
        type: 'none',
        requestedType: 'none',
        cropProtected: false,
        durationMs: 650,
        delayMs: 0,
        direction: 'left',
        playback: 'once',
        metrics: subtleMetrics,
        showPauseControl: false,
      },
      text: {
        title: noneRole,
        subtitle: noneRole,
        support: noneRole,
      },
      galleryReveal: {
        type: 'none',
        durationMs: 400,
        staggerMs: 40,
        once: true,
      },
      hoverEffect: 'gentle-zoom',
    };
  }

  const normalized = normalizeMotionConfig(config.motion);
  const mobileSuppressed = normalized.disableOnMobile && isCompactViewport;
  const decorativeActive = normalized.enabled && !reducedMotion && !mobileSuppressed;
  const speed = normalized.speedMultiplier;
  const globalMetrics = computeIntensityMetrics(normalized.intensity);
  const coverMetrics = computeIntensityMetrics(normalized.cover.intensity || normalized.intensity);

  const requestedCoverType = normalized.cover.type;
  const cropSafe = isCoverEffectCropSafeForFitMode(requestedCoverType, coverFitMode);
  let effectiveCoverType: CoverMotionType = decorativeActive ? requestedCoverType : 'none';
  if (effectiveCoverType !== 'none' && !cropSafe) {
    // Gracefully downgrade crop-prone zoom/parallax in Fit/Original mode to a non-cropping Soft Fade
    effectiveCoverType = 'soft-fade';
  }

  const coverDurationMs =
    effectiveCoverType === 'soft-fade' && !cropSafe
      ? scaleMotionDurationMs(1000, speed, 300, 2400)
      : scaleMotionDurationMs(normalized.cover.durationMs, speed, 300, 24000);

  const coverDelayMs = Math.min(900, Math.round(normalized.cover.delayMs / speed));

  const showPauseControl =
    decorativeActive &&
    cropSafe &&
    isLongRunningCoverMotion({
      ...normalized.cover,
      type: effectiveCoverType,
      durationMs: coverDurationMs,
    });

  const resolveTextRole = (role: TextRoleMotionConfig): TextRoleMotionConfig => {
    if (!decorativeActive || role.type === 'none') {
      return { ...role, type: 'none', delayMs: 0 };
    }
    return {
      type: role.type,
      durationMs: scaleMotionDurationMs(role.durationMs, speed, 200, 2400),
      delayMs: Math.min(850, Math.round(role.delayMs / speed)),
      staggerMs: Math.max(12, Math.min(120, Math.round(role.staggerMs / speed))),
      distancePx: Math.max(4, Math.min(36, Math.round(role.distancePx))),
    };
  };

  const titleText = resolveTextRole(normalized.text.title);
  const subtitleText = normalized.text.linked
    ? resolveTextRole({
        ...normalized.text.title,
        delayMs: Math.min(750, normalized.text.title.delayMs + 110),
        distancePx: Math.max(6, Math.round(normalized.text.title.distancePx * 0.85)),
      })
    : resolveTextRole(normalized.text.subtitle);
  const supportText = normalized.text.linked
    ? resolveTextRole({
        ...normalized.text.title,
        delayMs: Math.min(850, normalized.text.title.delayMs + 200),
        distancePx: Math.max(4, Math.round(normalized.text.title.distancePx * 0.7)),
      })
    : resolveTextRole(normalized.text.support);

  const galleryReveal: GalleryRevealMotionConfig = decorativeActive
    ? {
        type: normalized.galleryReveal.type,
        durationMs: scaleMotionDurationMs(normalized.galleryReveal.durationMs, speed, 200, 1600),
        staggerMs: Math.max(0, Math.min(120, Math.round(normalized.galleryReveal.staggerMs / speed))),
        once: normalized.galleryReveal.once,
      }
    : {
        type: 'none',
        durationMs: 360,
        staggerMs: 0,
        once: true,
      };

  // Hover effects respect enabled + reducedMotion (and CSS @media(hover:hover) restricts them to fine pointers)
  const hoverEffect: TileHoverEffect =
    normalized.enabled && !reducedMotion ? normalized.hoverEffect : 'none';

  return {
    mode: 'studio',
    enabled: normalized.enabled,
    decorativeActive,
    reducedMotion,
    paused: isTabHidden || userPausedCover,
    speedMultiplier: speed,
    globalIntensity: normalized.intensity,
    globalMetrics,
    cover: {
      type: effectiveCoverType,
      requestedType: requestedCoverType,
      cropProtected: !cropSafe && decorativeActive && requestedCoverType !== 'none',
      durationMs: coverDurationMs,
      delayMs: coverDelayMs,
      direction: normalized.cover.direction,
      playback: supportsCoverPlaybackRepeat(effectiveCoverType)
        ? normalized.cover.playback
        : 'once',
      metrics: coverMetrics,
      showPauseControl,
    },
    text: {
      title: titleText,
      subtitle: subtitleText,
      support: supportText,
    },
    galleryReveal,
    hoverEffect,
  };
}

/**
 * Limits scroll-reveal stagger delays to visible batches so galleries with
 * hundreds or thousands of photos never force guests to wait.
 */
export function computeBatchStaggerDelayMs(
  batchIndex: number,
  staggerMs: number,
  maxDelayMs = 420,
): number {
  if (staggerMs <= 0 || batchIndex <= 0) return 0;
  const boundedIndex = Math.max(0, batchIndex % 8);
  return Math.min(maxDelayMs, Math.round(boundedIndex * staggerMs));
}

export interface TextMotionToken {
  text: string;
  isSpace: boolean;
  index: number;
}

/**
 * Splits text into accessible word tokens (preserving spaces for exact wrapping)
 * or word-grouped character tokens (so letters never break mid-word).
 */
export function splitWordsForMotion(text: string): TextMotionToken[] {
  if (!text) return [];
  const parts = text.split(/(\s+)/);
  let animIndex = 0;
  return parts
    .filter((part) => part.length > 0)
    .map((part) => {
      const isSpace = /^\s+$/.test(part);
      const token: TextMotionToken = {
        text: part,
        isSpace,
        index: isSpace ? -1 : animIndex++,
      };
      return token;
    });
}

export interface LetterWordGroup {
  isSpace: boolean;
  spaceText?: string;
  letters: Array<{ char: string; index: number }>;
}

export function splitLettersByWordForMotion(text: string, maxAnimatedChars = 64): LetterWordGroup[] {
  if (!text) return [];
  const parts = text.split(/(\s+)/).filter((part) => part.length > 0);
  let charIndex = 0;
  return parts.map((part) => {
    if (/^\s+$/.test(part)) {
      return { isSpace: true, spaceText: part, letters: [] };
    }
    const chars = Array.from(part);
    const letters = chars.map((char) => {
      const idx = Math.min(charIndex, maxAnimatedChars);
      charIndex += 1;
      return { char, index: idx };
    });
    return { isSpace: false, letters };
  });
}

/**
 * Finds the nearest vertically scrollable ancestor (such as the Studio preview
 * stage) so parallax and IntersectionObserver work identically in the editor
 * and on live public gallery pages.
 */
export function findNearestScrollContainer(el: HTMLElement | null): HTMLElement | null {
  if (!el || typeof window === 'undefined') return null;
  let parent = el.parentElement;
  while (parent && parent !== document.body && parent !== document.documentElement) {
    const style = window.getComputedStyle(parent);
    const overflowY = style.overflowY;
    if (
      (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') &&
      parent.clientHeight > 0
    ) {
      return parent;
    }
    parent = parent.parentElement;
  }
  return null;
}
