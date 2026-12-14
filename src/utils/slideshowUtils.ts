export const DISPLAY_DURATION_PRESETS = [2, 3, 5, 7, 10, 15, 20, 30] as const;

export const FADE_DURATION_PRESETS = [
  { id: 'fast', label: 'Fast', shortLabel: '0.3s', ms: 300 },
  { id: 'normal', label: 'Normal', shortLabel: '0.8s', ms: 800 },
  { id: 'slow', label: 'Slow', shortLabel: '1.2s', ms: 1200 },
  { id: 'cinematic', label: 'Cinematic', shortLabel: '2.0s', ms: 2000 },
] as const;

export type FadeDurationMs = (typeof FADE_DURATION_PRESETS)[number]['ms'];

export interface SlideshowPreferences {
  displayDurationSec: number;
  fadeDurationMs: FadeDurationMs;
  loop: boolean;
  shuffle: boolean;
  showCounter: boolean;
  showProgress: boolean;
}

export const DEFAULT_SLIDESHOW_PREFERENCES: SlideshowPreferences = {
  displayDurationSec: 5,
  fadeDurationMs: 800,
  loop: true,
  shuffle: false,
  showCounter: true,
  showProgress: true,
};

export const SLIDESHOW_PREFS_STORAGE_KEY = 'piclaya_slideshow_prefs_v1';

const VALID_FADE_MS = new Set<number>(FADE_DURATION_PRESETS.map((p) => p.ms));

export function clampDisplayDurationSec(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return DEFAULT_SLIDESHOW_PREFERENCES.displayDurationSec;
  return Math.max(1, Math.min(120, Math.round(num)));
}

export function normalizeFadeDurationMs(value: unknown): FadeDurationMs {
  const num = typeof value === 'number' ? value : Number(value);
  if (VALID_FADE_MS.has(num)) return num as FadeDurationMs;
  return DEFAULT_SLIDESHOW_PREFERENCES.fadeDurationMs;
}

export function normalizeSlideshowPreferences(raw: unknown): SlideshowPreferences {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SLIDESHOW_PREFERENCES };
  }
  const obj = raw as Record<string, unknown>;
  return {
    displayDurationSec: clampDisplayDurationSec(obj.displayDurationSec),
    fadeDurationMs: normalizeFadeDurationMs(obj.fadeDurationMs),
    loop: typeof obj.loop === 'boolean' ? obj.loop : DEFAULT_SLIDESHOW_PREFERENCES.loop,
    shuffle: typeof obj.shuffle === 'boolean' ? obj.shuffle : DEFAULT_SLIDESHOW_PREFERENCES.shuffle,
    showCounter:
      typeof obj.showCounter === 'boolean'
        ? obj.showCounter
        : DEFAULT_SLIDESHOW_PREFERENCES.showCounter,
    showProgress:
      typeof obj.showProgress === 'boolean'
        ? obj.showProgress
        : DEFAULT_SLIDESHOW_PREFERENCES.showProgress,
  };
}

export function loadSlideshowPreferences(): SlideshowPreferences {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_SLIDESHOW_PREFERENCES };
  }
  try {
    const raw = window.localStorage.getItem(SLIDESHOW_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SLIDESHOW_PREFERENCES };
    return normalizeSlideshowPreferences(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SLIDESHOW_PREFERENCES };
  }
}

export function saveSlideshowPreferences(prefs: SlideshowPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      SLIDESHOW_PREFS_STORAGE_KEY,
      JSON.stringify(normalizeSlideshowPreferences(prefs)),
    );
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function createLinearOrder(total: number): number[] {
  if (total <= 0) return [];
  const order = new Array<number>(total);
  for (let i = 0; i < total; i += 1) {
    order[i] = i;
  }
  return order;
}

function fisherYatesShuffle(arr: number[], rng: () => number): number[] {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Generates a non-repeating Fisher-Yates shuffle order starting cleanly at `startIndex`
 * so launching or toggling shuffle never jumps away from the currently viewed photograph.
 */
export function createShuffleOrder(
  total: number,
  startIndex: number,
  rng: () => number = Math.random,
): number[] {
  if (total <= 0) return [];
  if (total === 1) return [0];
  const safeStart = Math.max(0, Math.min(total - 1, Math.floor(startIndex)));
  const rest: number[] = [];
  for (let i = 0; i < total; i += 1) {
    if (i !== safeStart) rest.push(i);
  }
  fisherYatesShuffle(rest, rng);
  return [safeStart, ...rest];
}

/**
 * Generates a fresh shuffle pass when looping back around, avoiding repeating
 * `lastPhotoIndex` immediately across the loop boundary whenever `total > 1`.
 */
export function createNextLoopShuffleOrder(
  total: number,
  lastPhotoIndex: number,
  rng: () => number = Math.random,
): number[] {
  if (total <= 0) return [];
  if (total === 1) return [0];
  const order = fisherYatesShuffle(createLinearOrder(total), rng);
  if (order[0] === lastPhotoIndex) {
    const swapIdx = 1 + Math.floor(rng() * (total - 1));
    const tmp = order[0];
    order[0] = order[swapIdx];
    order[swapIdx] = tmp;
  }
  return order;
}

export interface SequenceStepResult {
  nextPos: number;
  wrapped: boolean;
  reachedEnd: boolean;
}

export function stepSequencePosition(
  currentPos: number,
  total: number,
  direction: 1 | -1,
  loop: boolean,
): SequenceStepResult {
  if (total <= 0) {
    return { nextPos: 0, wrapped: false, reachedEnd: true };
  }
  if (total === 1) {
    return { nextPos: 0, wrapped: false, reachedEnd: !loop };
  }
  const safePos = Math.max(0, Math.min(total - 1, Math.floor(currentPos)));
  const candidate = safePos + direction;

  if (candidate >= total) {
    if (loop) {
      return { nextPos: 0, wrapped: true, reachedEnd: false };
    }
    return { nextPos: total - 1, wrapped: false, reachedEnd: true };
  }

  if (candidate < 0) {
    if (loop) {
      return { nextPos: total - 1, wrapped: true, reachedEnd: false };
    }
    return { nextPos: 0, wrapped: false, reachedEnd: false };
  }

  return { nextPos: candidate, wrapped: false, reachedEnd: false };
}

/**
 * Computes deduplicated photo indices to preload around the current playback position
 * (current, next, previous, and optional +2 lookahead on fast connections).
 */
export function getSlideshowPreloadIndices(
  order: readonly number[],
  currentPos: number,
  loop: boolean,
  includeLookahead: boolean,
): number[] {
  const total = order.length;
  if (total === 0) return [];

  const safePos = Math.max(0, Math.min(total - 1, Math.floor(currentPos)));
  const seen = new Set<number>();
  const result: number[] = [];

  const pushPos = (pos: number) => {
    let resolved = pos;
    if (resolved < 0 || resolved >= total) {
      if (!loop) return;
      resolved = ((resolved % total) + total) % total;
    }
    const photoIdx = order[resolved];
    if (photoIdx !== undefined && !seen.has(photoIdx)) {
      seen.add(photoIdx);
      result.push(photoIdx);
    }
  };

  pushPos(safePos);
  if (total > 1) {
    pushPos(safePos + 1);
    pushPos(safePos - 1);
    if (includeLookahead && total > 2) {
      pushPos(safePos + 2);
    }
  }

  return result;
}

export function computeProgressRatio(remainingMs: number, totalDurationMs: number): number {
  if (!Number.isFinite(totalDurationMs) || totalDurationMs <= 0) return 0;
  if (!Number.isFinite(remainingMs)) return 0;
  const elapsed = totalDurationMs - remainingMs;
  return Math.max(0, Math.min(1, elapsed / totalDurationMs));
}

export function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  if (el.isContentEditable) return true;
  const tag = (el.tagName || '').toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}
