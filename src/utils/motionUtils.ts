/**
 * Pure, deterministic motion calculations for parallax, cover drift, and entrance staggers.
 * Decoupled from DOM/React so bounds and reduced-motion guarantees can be unit-tested.
 */

export interface ParallaxInput {
  scrollY: number;
  maxScrollRange: number;
  speed: number;
  maxOffsetPx?: number;
  reducedMotion?: boolean;
  isCompactViewport?: boolean;
}

/**
 * Computes a clamped vertical parallax translation in pixels.
 * - Always returns 0 when reducedMotion is enabled.
 * - Simplifies movement by 60% on compact/phone viewports.
 * - Strictly bounds output to [-maxOffsetPx, +maxOffsetPx] (default 24px).
 */
export function computeParallaxOffset({
  scrollY,
  maxScrollRange,
  speed,
  maxOffsetPx = 24,
  reducedMotion = false,
  isCompactViewport = false,
}: ParallaxInput): number {
  if (reducedMotion || !Number.isFinite(scrollY) || maxScrollRange <= 0) {
    return 0;
  }
  const effectiveMax = isCompactViewport ? Math.min(maxOffsetPx, 8) : Math.max(0, maxOffsetPx);
  if (effectiveMax === 0) return 0;

  const progress = Math.max(0, Math.min(1, scrollY / maxScrollRange));
  const raw = progress * effectiveMax * speed;
  const clamped = Math.max(-effectiveMax, Math.min(effectiveMax, raw));
  return Math.round(clamped * 100) / 100;
}

export interface CoverDriftInput {
  scrollY: number;
  coverHeight: number;
  maxDriftPx?: number;
  reducedMotion?: boolean;
  isCompactViewport?: boolean;
}

/**
 * Computes a subtle vertical drift for the gallery cover photograph inside its frame
 * as a guest scrolls from the cover into the photo collection.
 */
export function computeCoverDrift({
  scrollY,
  coverHeight,
  maxDriftPx = 20,
  reducedMotion = false,
  isCompactViewport = false,
}: CoverDriftInput): number {
  if (reducedMotion || !Number.isFinite(scrollY) || coverHeight <= 0) {
    return 0;
  }
  const effectiveMax = isCompactViewport ? Math.min(maxDriftPx, 8) : Math.max(0, maxDriftPx);
  const progress = Math.max(0, Math.min(1, scrollY / coverHeight));
  const drift = progress * effectiveMax;
  return Math.round(drift * 100) / 100;
}

/**
 * Computes hero entrance stagger delay while guaranteeing the entire sequence completes
 * within maxSequenceMs (default 480ms < 500ms).
 */
export function computeStaggerDelayMs(
  index: number,
  options: {
    stepMs?: number;
    durationMs?: number;
    maxSequenceMs?: number;
    reducedMotion?: boolean;
  } = {},
): number {
  const { stepMs = 60, durationMs = 280, maxSequenceMs = 480, reducedMotion = false } = options;
  if (reducedMotion || index <= 0) return 0;
  const maxDelay = Math.max(0, maxSequenceMs - durationMs);
  return Math.min(maxDelay, Math.round(index * stepMs));
}

/**
 * Determines how many initial items belong to the "first visible row" of a gallery layout
 * so only the heading and first visible row animate gently while remaining photos render immediately.
 */
export function getFirstRowCount(
  layout: 'editorial' | 'mosaic' | 'classic' | 'photostrip',
  isCompactViewport = false,
): number {
  if (isCompactViewport) {
    return layout === 'photostrip' ? 2 : 1;
  }
  switch (layout) {
    case 'editorial':
      return 1; // Full-width opening editorial spread
    case 'mosaic':
      return 3; // First row across 3 columns
    case 'classic':
      return 3; // First 3-column grid row
    case 'photostrip':
      return 4; // First 4-column photostrip row
    default:
      return 3;
  }
}
