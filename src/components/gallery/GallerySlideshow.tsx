import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Settings,
  X,
} from 'lucide-react';
import type {
  PublicGalleryMediaItem,
  SlideshowTransitionStyle,
} from '../../types/gallery';
import type { ResolvedGalleryTheme } from '../../utils/galleryGridUtils';
import {
  SLIDESHOW_TRANSITION_OPTIONS,
  type ResolvedSlideshowConfig,
} from '../../utils/viewerMotion';
import {
  clampDisplayDurationSec,
  computeProgressRatio,
  createLinearOrder,
  createNextLoopShuffleOrder,
  createShuffleOrder,
  DISPLAY_DURATION_PRESETS,
  FADE_DURATION_PRESETS,
  getSlideshowPreloadIndices,
  isEditableKeyboardTarget,
  loadSlideshowPreferences,
  saveSlideshowPreferences,
  stepSequencePosition,
  type FadeDurationMs,
  type SlideshowPreferences,
} from '../../utils/slideshowUtils';
import { PhotostripFrame } from '../SafeImage';

interface GallerySlideshowProps {
  items: PublicGalleryMediaItem[];
  initialIndex?: number;
  eventName: string;
  businessName: string;
  reducedMotion: boolean;
  studioSlideshow?: ResolvedSlideshowConfig;
  theme?: ResolvedGalleryTheme;
  onClose: (lastItemId: string) => void;
}

interface SlideLayer {
  key: string;
  item: PublicGalleryMediaItem;
  src: string;
  direction?: 1 | -1;
}

interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  webkitFullscreenEnabled?: boolean;
}

interface FullscreenElement extends HTMLDivElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

const AUTO_HIDE_DELAY_MS = 2500;
const MAX_PRELOAD_CACHE = 12;

function getFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as FullscreenDocument;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

function isFullscreenSupported(el: HTMLDivElement | null): boolean {
  if (typeof document === 'undefined' || !el) return false;
  const doc = document as FullscreenDocument;
  const target = el as FullscreenElement;
  const enabled = doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled ?? true;
  return Boolean(enabled && (target.requestFullscreen || target.webkitRequestFullscreen));
}

function shouldUseExtraLookahead(): boolean {
  if (typeof navigator === 'undefined') return true;
  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  if (nav.connection?.saveData) return false;
  const eff = nav.connection?.effectiveType;
  if (eff === 'slow-2g' || eff === '2g') return false;
  return true;
}

function loadAndDecodeImageUrl(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    let settled = false;

    const finishOk = () => {
      if (settled) return;
      settled = true;
      resolve(url);
    };

    const finishErr = () => {
      if (settled) return;
      settled = true;
      reject(new Error('Image failed to load'));
    };

    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(finishOk).catch(finishOk);
      } else {
        finishOk();
      }
    };
    img.onerror = finishErr;
    img.src = url;

    if (img.complete && img.naturalWidth > 0) {
      if (typeof img.decode === 'function') {
        img.decode().then(finishOk).catch(finishOk);
      } else {
        finishOk();
      }
    }
  });
}

async function resolveReadyImageForItem(item: PublicGalleryMediaItem): Promise<string> {
  if (item.isPhotostrip && item.stripFrames && item.stripFrames.length > 0) {
    return item.previewUrl || item.thumbUrl;
  }

  const candidates = [item.previewUrl, item.fallbackPreviewUrl, item.thumbUrl, item.fallbackThumbUrl]
    .filter((u): u is string => Boolean(u && u.trim()))
    .filter((u, idx, arr) => arr.indexOf(u) === idx);

  for (const url of candidates) {
    try {
      return await loadAndDecodeImageUrl(url);
    } catch {
      // Try next fallback URL
    }
  }

  throw new Error(`Unable to load slideshow media: ${item.filename}`);
}

const EASE_OUT_QUART = 'cubic-bezier(0.22, 1, 0.36, 1)';

export function GallerySlideshow({
  items,
  initialIndex = 0,
  eventName,
  businessName,
  reducedMotion,
  studioSlideshow,
  theme,
  onClose,
}: GallerySlideshowProps) {
  const total = items.length;
  const clampedInitialIndex = total > 0 ? Math.max(0, Math.min(total - 1, initialIndex)) : 0;
  const isStudioMode = studioSlideshow?.mode === 'studio';
  const motionSuppressed = reducedMotion || Boolean(studioSlideshow?.motionSuppressed);

  const [prefs, setPrefs] = useState<SlideshowPreferences>(() => {
    const stored = loadSlideshowPreferences();
    if (studioSlideshow?.mode === 'studio') {
      return {
        ...stored,
        displayDurationSec: studioSlideshow.durationSec,
        loop: studioSlideshow.loop,
      };
    }
    return stored;
  });
  const [customSecondsInput, setCustomSecondsInput] = useState<string>(() =>
    String(
      studioSlideshow?.mode === 'studio'
        ? studioSlideshow.durationSec
        : loadSlideshowPreferences().displayDurationSec,
    ),
  );
  const [transitionStyle, setTransitionStyle] = useState<SlideshowTransitionStyle>(() =>
    studioSlideshow?.mode === 'studio' ? studioSlideshow.transition : 'crossfade',
  );
  const [autoHideEnabled, setAutoHideEnabled] = useState<boolean>(() =>
    studioSlideshow?.mode === 'studio' ? studioSlideshow.autoHideControls : true,
  );
  const autoHideDelayMs = studioSlideshow?.autoHideDelayMs ?? AUTO_HIDE_DELAY_MS;

  // Keep studio slideshow settings live-synced when adjusted inside the Editor
  useEffect(() => {
    if (studioSlideshow?.mode !== 'studio') return;
    setPrefs((prev) => ({
      ...prev,
      displayDurationSec: studioSlideshow.durationSec,
      loop: studioSlideshow.loop,
    }));
    setCustomSecondsInput(String(studioSlideshow.durationSec));
    setTransitionStyle(studioSlideshow.transition);
    setAutoHideEnabled(studioSlideshow.autoHideControls);
    remainingMsRef.current = studioSlideshow.durationSec * 1000;
  }, [
    studioSlideshow?.mode,
    studioSlideshow?.durationSec,
    studioSlideshow?.loop,
    studioSlideshow?.transition,
    studioSlideshow?.autoHideControls,
  ]);

  // Playback sequence order (array of indices into `items`)
  const [order, setOrder] = useState<number[]>(() =>
    prefs.shuffle
      ? createShuffleOrder(total, clampedInitialIndex)
      : createLinearOrder(total),
  );
  const [sequencePos, setSequencePos] = useState<number>(() =>
    prefs.shuffle ? 0 : clampedInitialIndex,
  );

  const currentPhotoIndex = order[sequencePos] ?? 0;
  const currentItem = items[currentPhotoIndex] ?? items[0] ?? null;

  const [isPlaying, setIsPlaying] = useState<boolean>(total > 1);
  const [isTabHidden, setIsTabHidden] = useState<boolean>(false);
  const [initialSlideReady, setInitialSlideReady] = useState<boolean>(() =>
    Boolean(!currentItem || currentItem.isPhotostrip),
  );
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [controlsVisible, setControlsVisible] = useState<boolean>(true);
  const [controlsFocused, setControlsFocused] = useState<boolean>(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState<boolean>(() =>
    Boolean(getFullscreenElement()),
  );
  const [allFailed, setAllFailed] = useState<boolean>(false);

  // Double-buffered transition layers (zero flash / zero blank frame between slides)
  const [activeLayer, setActiveLayer] = useState<SlideLayer | null>(() =>
    currentItem
      ? {
          key: `${currentItem.id}-init`,
          item: currentItem,
          src: currentItem.previewUrl || currentItem.fallbackPreviewUrl || currentItem.thumbUrl,
          direction: 1,
        }
      : null,
  );
  const [outgoingLayer, setOutgoingLayer] = useState<SlideLayer | null>(null);
  const [incomingReady, setIncomingReady] = useState<boolean>(true);
  const [isCrossfading, setIsCrossfading] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const playPauseBtnRef = useRef<HTMLButtonElement | null>(null);
  const settingsBtnRef = useRef<HTMLButtonElement | null>(null);
  const progressFillRef = useRef<HTMLDivElement | null>(null);

  const activeLayerRef = useRef<SlideLayer | null>(activeLayer);
  activeLayerRef.current = activeLayer;

  const orderRef = useRef<number[]>(order);
  orderRef.current = order;

  const sequencePosRef = useRef<number>(sequencePos);
  sequencePosRef.current = sequencePos;

  const prefsRef = useRef<SlideshowPreferences>(prefs);
  prefsRef.current = prefs;

  const transitionStyleRef = useRef<SlideshowTransitionStyle>(transitionStyle);
  transitionStyleRef.current = transitionStyle;

  const autoHideEnabledRef = useRef<boolean>(autoHideEnabled);
  autoHideEnabledRef.current = autoHideEnabled;

  const isPlayingRef = useRef<boolean>(isPlaying);
  isPlayingRef.current = isPlaying;

  const settingsOpenRef = useRef<boolean>(settingsOpen);
  settingsOpenRef.current = settingsOpen;

  const transitionIdRef = useRef<number>(0);
  const fadeCleanupTimerRef = useRef<number | null>(null);
  const autoHideTimerRef = useRef<number | null>(null);
  const failedIndicesRef = useRef<Set<number>>(new Set());
  const preloadCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const remainingMsRef = useRef<number>(prefs.displayDurationSec * 1000);
  const wasPlayingBeforeHiddenRef = useRef<boolean>(false);
  const lastFullscreenExitAtRef = useRef<number>(0);
  const keyboardFocusActiveRef = useRef<boolean>(false);

  // Touch swipe & tap detection refs
  const touchStartRef = useRef<{ x: number; y: number; time: number; onControl: boolean } | null>(
    null,
  );

  // Decode initial slide before starting playback countdown so timing begins only after image readiness
  useEffect(() => {
    if (!currentItem || initialSlideReady) return;
    let active = true;
    void resolveReadyImageForItem(currentItem)
      .then((resolvedUrl) => {
        if (!active) return;
        setActiveLayer((prev) =>
          prev && prev.item.id === currentItem.id && prev.src !== resolvedUrl
            ? { ...prev, src: resolvedUrl }
            : prev,
        );
        setInitialSlideReady(true);
      })
      .catch(() => {
        if (!active) return;
        setInitialSlideReady(true);
      });
    return () => {
      active = false;
    };
  }, [currentItem, initialSlideReady]);

  // Persist visitor overrides in legacy mode without mutating gallery configuration
  const updatePrefs = useCallback(
    (updater: (prev: SlideshowPreferences) => SlideshowPreferences) => {
      setPrefs((prev) => {
        const next = updater(prev);
        if (!isStudioMode) {
          saveSlideshowPreferences(next);
        }
        return next;
      });
    },
    [isStudioMode],
  );

  // Preserve exact page scroll position & lock document scroll cleanly while Theater Mode is open
  useEffect(() => {
    const savedScrollY = window.scrollY;
    const prevOverflow = document.body.style.overflow;
    const prevPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPaddingRight;
      window.scrollTo({ top: savedScrollY, behavior: 'auto' });

      if (fadeCleanupTimerRef.current !== null) {
        window.clearTimeout(fadeCleanupTimerRef.current);
      }
      if (autoHideTimerRef.current !== null) {
        window.clearTimeout(autoHideTimerRef.current);
      }
      // Release preloaded Image references cleanly on exit
      preloadCacheRef.current.forEach((img) => {
        img.src = '';
      });
      preloadCacheRef.current.clear();
      if (getFullscreenElement()) {
        const doc = document as FullscreenDocument;
        try {
          void (doc.exitFullscreen?.() ?? doc.webkitExitFullscreen?.());
        } catch {
          // Ignore exit errors during teardown
        }
      }
    };
  }, []);

  // Focus Play/Pause (or container) cleanly on mount for keyboard accessibility
  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      playPauseBtnRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  // Track native Fullscreen API state accurately
  useEffect(() => {
    const handleFsChange = () => {
      const active = Boolean(getFullscreenElement());
      setIsNativeFullscreen((prev) => {
        if (prev && !active) {
          lastFullscreenExitAtRef.current = Date.now();
        }
        return active;
      });
    };

    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange as EventListener);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange as EventListener);
    };
  }, []);

  // Reset progress bar visual helper
  const syncProgressBarDom = useCallback((ratio: number) => {
    if (progressFillRef.current) {
      progressFillRef.current.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio))})`;
    }
  }, []);

  // Auto-hide controls after inactivity during active playback (when enabled)
  const resetAutoHideTimer = useCallback(() => {
    if (autoHideTimerRef.current !== null) {
      window.clearTimeout(autoHideTimerRef.current);
      autoHideTimerRef.current = null;
    }
    setControlsVisible(true);

    if (
      autoHideEnabledRef.current &&
      isPlayingRef.current &&
      !settingsOpenRef.current &&
      !controlsFocused
    ) {
      autoHideTimerRef.current = window.setTimeout(() => {
        if (
          autoHideEnabledRef.current &&
          isPlayingRef.current &&
          !settingsOpenRef.current
        ) {
          setControlsVisible(false);
        }
      }, autoHideDelayMs);
    }
  }, [autoHideDelayMs, controlsFocused]);

  useEffect(() => {
    if (!autoHideEnabled || !isPlaying || settingsOpen || controlsFocused) {
      if (autoHideTimerRef.current !== null) {
        window.clearTimeout(autoHideTimerRef.current);
        autoHideTimerRef.current = null;
      }
      setControlsVisible(true);
      return;
    }
    resetAutoHideTimer();
    return () => {
      if (autoHideTimerRef.current !== null) {
        window.clearTimeout(autoHideTimerRef.current);
        autoHideTimerRef.current = null;
      }
    };
  }, [autoHideEnabled, isPlaying, settingsOpen, controlsFocused, resetAutoHideTimer]);

  // Bounded LRU preloader strictly using preview URLs (never downloads/analytics)
  useEffect(() => {
    if (total <= 1) return;
    const indices = getSlideshowPreloadIndices(
      order,
      sequencePos,
      prefs.loop,
      shouldUseExtraLookahead(),
    );

    const cache = preloadCacheRef.current;
    for (const idx of indices) {
      const target = items[idx];
      if (!target || target.isPhotostrip) continue;
      const url = target.previewUrl || target.fallbackPreviewUrl || target.thumbUrl;
      if (!url) continue;

      if (cache.has(url)) {
        const existing = cache.get(url)!;
        cache.delete(url);
        cache.set(url, existing);
        continue;
      }

      const img = new Image();
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      img.src = url;
      cache.set(url, img);

      while (cache.size > MAX_PRELOAD_CACHE) {
        const oldestKey = cache.keys().next().value;
        if (oldestKey === undefined) break;
        cache.delete(oldestKey);
      }
    }
  }, [items, order, sequencePos, prefs.loop, total]);

  // Core double-buffered crossfade transition into a target sequence position
  const commitTransitionToPosition = useCallback(
    async (
      nextPos: number,
      nextOrder: number[],
      direction: 1 | -1,
      skipAttempts = 0,
    ) => {
      if (total === 0) return;

      const myId = ++transitionIdRef.current;
      const targetPhotoIdx = nextOrder[nextPos] ?? 0;
      const targetItem = items[targetPhotoIdx];
      if (!targetItem) return;

      try {
        const resolvedUrl = await resolveReadyImageForItem(targetItem);
        if (transitionIdRef.current !== myId) return;

        failedIndicesRef.current.delete(targetPhotoIdx);
        setAllFailed(false);

        const prevLayer = activeLayerRef.current;
        const activeStyle = transitionStyleRef.current;
        const fadeMs = motionSuppressed
          ? 0
          : isStudioMode
            ? activeStyle === 'cinematic'
              ? 1100
              : activeStyle === 'smooth-slide'
                ? 520
                : studioSlideshow?.transitionDurationMs ?? 680
            : prefsRef.current.fadeDurationMs;

        if (fadeCleanupTimerRef.current !== null) {
          window.clearTimeout(fadeCleanupTimerRef.current);
          fadeCleanupTimerRef.current = null;
        }

        const nextLayer: SlideLayer = {
          key: `${targetItem.id}-${myId}`,
          item: targetItem,
          src: resolvedUrl,
          direction,
        };

        setOrder(nextOrder);
        setSequencePos(nextPos);
        remainingMsRef.current = prefsRef.current.displayDurationSec * 1000;
        syncProgressBarDom(0);

        if (!prevLayer || fadeMs === 0) {
          setOutgoingLayer(null);
          setActiveLayer(nextLayer);
          setIncomingReady(true);
          setIsCrossfading(false);
          return;
        }

        // Mount incoming at initial state over outgoing, then animate on next frame
        setOutgoingLayer({ ...prevLayer, direction });
        setActiveLayer(nextLayer);
        setIncomingReady(false);
        setIsCrossfading(true);

        window.requestAnimationFrame(() => {
          if (transitionIdRef.current !== myId) return;
          window.requestAnimationFrame(() => {
            if (transitionIdRef.current !== myId) return;
            setIncomingReady(true);
          });
        });

        fadeCleanupTimerRef.current = window.setTimeout(() => {
          if (transitionIdRef.current !== myId) return;
          setOutgoingLayer(null);
          setIsCrossfading(false);
          fadeCleanupTimerRef.current = null;
        }, fadeMs + 40);
      } catch {
        if (transitionIdRef.current !== myId) return;

        failedIndicesRef.current.add(targetPhotoIdx);
        if (failedIndicesRef.current.size >= total || skipAttempts >= total - 1) {
          setAllFailed(true);
          setIsPlaying(false);
          setIsCrossfading(false);
          return;
        }

        // Skip gracefully to next available photo without looping infinitely
        const stepped = stepSequencePosition(nextPos, total, direction, true);
        void commitTransitionToPosition(stepped.nextPos, nextOrder, direction, skipAttempts + 1);
      }
    },
    [
      isStudioMode,
      items,
      motionSuppressed,
      studioSlideshow?.transitionDurationMs,
      syncProgressBarDom,
      total,
    ],
  );

  // Advance forward or backward by one slide
  const stepSlide = useCallback(
    (direction: 1 | -1, manual: boolean) => {
      if (total <= 1) {
        if (!manual) setIsPlaying(false);
        return;
      }

      const curOrder = orderRef.current;
      const curPos = sequencePosRef.current;
      const curPrefs = prefsRef.current;

      const stepped = stepSequencePosition(curPos, total, direction, curPrefs.loop);
      if (stepped.reachedEnd) {
        setIsPlaying(false);
        remainingMsRef.current = 0;
        syncProgressBarDom(1);
        return;
      }

      if (!manual && stepped.nextPos === curPos && !stepped.wrapped) {
        setIsPlaying(false);
        return;
      }

      let targetOrder = curOrder;
      if (stepped.wrapped && curPrefs.shuffle && direction === 1) {
        const lastPhotoIdx = curOrder[curPos] ?? 0;
        targetOrder = createNextLoopShuffleOrder(total, lastPhotoIdx);
      }

      if (manual) {
        resetAutoHideTimer();
      }

      void commitTransitionToPosition(stepped.nextPos, targetOrder, direction);
    },
    [commitTransitionToPosition, resetAutoHideTimer, syncProgressBarDom, total],
  );

  // Single rAF playback clock with exact remaining-time preservation on pause/resume
  // Strictly starts only once the initial image is decoded & ready
  useEffect(() => {
    if (!isPlaying || !initialSlideReady || isCrossfading || allFailed || total <= 1) return;

    let rafId: number | null = null;
    let lastTs = performance.now();

    const tick = (now: number) => {
      if (document.visibilityState === 'hidden') {
        lastTs = now;
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      const delta = Math.max(0, Math.min(250, now - lastTs));
      lastTs = now;

      const totalDurationMs = prefsRef.current.displayDurationSec * 1000;
      remainingMsRef.current = Math.max(0, remainingMsRef.current - delta);
      syncProgressBarDom(computeProgressRatio(remainingMsRef.current, totalDurationMs));

      if (remainingMsRef.current <= 0) {
        stepSlide(1, false);
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [isPlaying, initialSlideReady, isCrossfading, allFailed, total, stepSlide, syncProgressBarDom]);

  // Pause automatically when tab is hidden; resume ONLY if it was playing beforehand
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        setIsTabHidden(true);
        wasPlayingBeforeHiddenRef.current = isPlayingRef.current;
        if (isPlayingRef.current) {
          setIsPlaying(false);
        }
      } else {
        setIsTabHidden(false);
        if (wasPlayingBeforeHiddenRef.current) {
          wasPlayingBeforeHiddenRef.current = false;
          setIsPlaying(true);
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const togglePlayPause = useCallback(() => {
    if (total <= 1 || allFailed) return;
    setIsPlaying((prev) => {
      if (!prev && remainingMsRef.current <= 0) {
        // Restart cleanly if paused at the end of a non-looping gallery
        remainingMsRef.current = prefsRef.current.displayDurationSec * 1000;
        syncProgressBarDom(0);
        if (!prefsRef.current.loop && sequencePosRef.current >= total - 1) {
          const nextOrder = prefsRef.current.shuffle
            ? createNextLoopShuffleOrder(total, orderRef.current[sequencePosRef.current] ?? 0)
            : createLinearOrder(total);
          void commitTransitionToPosition(0, nextOrder, 1);
        }
      }
      return !prev;
    });
    resetAutoHideTimer();
  }, [allFailed, commitTransitionToPosition, resetAutoHideTimer, syncProgressBarDom, total]);

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current as FullscreenElement | null;
    if (!el || !isFullscreenSupported(el)) return;

    const doc = document as FullscreenDocument;
    try {
      if (getFullscreenElement()) {
        await (doc.exitFullscreen?.() ?? doc.webkitExitFullscreen?.());
      } else {
        await (el.requestFullscreen?.() ?? el.webkitRequestFullscreen?.());
      }
    } catch {
      // Silently stay in Theater Mode if fullscreen is denied or unsupported
    }
    resetAutoHideTimer();
  }, [resetAutoHideTimer]);

  const handleClose = useCallback(() => {
    const lastId = activeLayerRef.current?.item.id || currentItem?.id || '';
    onClose(lastId);
  }, [currentItem?.id, onClose]);

  const handleChangeDuration = useCallback(
    (seconds: number) => {
      const clamped = clampDisplayDurationSec(seconds);
      setCustomSecondsInput(String(clamped));
      updatePrefs((prev) => ({ ...prev, displayDurationSec: clamped }));
      remainingMsRef.current = clamped * 1000;
      syncProgressBarDom(0);
    },
    [syncProgressBarDom, updatePrefs],
  );

  const handleChangeFade = useCallback(
    (fadeMs: FadeDurationMs) => {
      updatePrefs((prev) => ({ ...prev, fadeDurationMs: fadeMs }));
    },
    [updatePrefs],
  );

  const handleToggleShuffle = useCallback(() => {
    const currentIdx = orderRef.current[sequencePosRef.current] ?? 0;
    const nextShuffle = !prefsRef.current.shuffle;
    updatePrefs((prev) => ({ ...prev, shuffle: nextShuffle }));

    if (nextShuffle) {
      setOrder(createShuffleOrder(total, currentIdx));
      setSequencePos(0);
    } else {
      setOrder(createLinearOrder(total));
      setSequencePos(currentIdx);
    }
  }, [total, updatePrefs]);

  // Scoped keyboard shortcuts while slideshow is open
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        keyboardFocusActiveRef.current = true;
        setControlsVisible(true);
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        if (settingsOpenRef.current) {
          setSettingsOpen(false);
          settingsBtnRef.current?.focus({ preventScroll: true });
          return;
        }
        if (getFullscreenElement()) {
          const doc = document as FullscreenDocument;
          try {
            void (doc.exitFullscreen?.() ?? doc.webkitExitFullscreen?.());
          } catch {
            // Fall through cleanly
          }
          return;
        }
        // If browser just exited native fullscreen via Escape, keep slideshow open in Theater Mode
        if (Date.now() - lastFullscreenExitAtRef.current < 260) {
          return;
        }
        handleClose();
        return;
      }

      if (isEditableKeyboardTarget(e.target)) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepSlide(1, true);
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepSlide(-1, true);
        return;
      }

      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        void toggleFullscreen();
        return;
      }

      if (e.key === ' ' || e.code === 'Space') {
        if (e.repeat) {
          e.preventDefault();
          return;
        }
        const activeEl = document.activeElement;
        const isOtherButton =
          activeEl instanceof HTMLButtonElement && activeEl !== playPauseBtnRef.current;
        if (isOtherButton) {
          return;
        }
        e.preventDefault();
        togglePlayPause();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleClose, stepSlide, toggleFullscreen, togglePlayPause]);

  // Retry handler if every photo failed due to transient network loss
  const handleRetryFailed = useCallback(() => {
    failedIndicesRef.current.clear();
    setAllFailed(false);
    void commitTransitionToPosition(sequencePosRef.current, orderRef.current, 1);
  }, [commitTransitionToPosition]);

  const fullscreenAvailable = useMemo(() => {
    if (typeof document === 'undefined' || typeof HTMLElement === 'undefined') return false;
    const proto = HTMLElement.prototype as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
    const hasRequestFn =
      typeof proto.requestFullscreen === 'function' ||
      typeof proto.webkitRequestFullscreen === 'function';
    if (!hasRequestFn) return false;
    return Boolean(
      document.fullscreenEnabled ??
        (document as Document & { webkitFullscreenEnabled?: boolean }).webkitFullscreenEnabled ??
        false,
    );
  }, []);

  const effectiveTransition: SlideshowTransitionStyle = motionSuppressed
    ? 'crossfade'
    : transitionStyle;

  const effectiveFadeMs = motionSuppressed
    ? 0
    : isStudioMode
      ? effectiveTransition === 'cinematic'
        ? 1100
        : effectiveTransition === 'smooth-slide'
          ? 520
          : studioSlideshow?.transitionDurationMs ?? 680
      : prefs.fadeDurationMs;

  const cinematicZoomActive = !motionSuppressed && effectiveTransition === 'cinematic';
  const cinematicZoomDurationMs = prefs.displayDurationSec * 1000 + effectiveFadeMs;

  const renderLayerMedia = (layer: SlideLayer, isActiveLayer: boolean) => {
    if (layer.item.isPhotostrip && layer.item.stripFrames?.length) {
      return (
        <div className="h-[88dvh] max-h-full aspect-[1/3] flex items-center justify-center">
          <PhotostripFrame
            frames={layer.item.stripFrames}
            caption={layer.item.stripCaption || eventName}
            alt={layer.item.filename}
            brandName={businessName}
            className="h-full w-auto mx-auto"
          />
        </div>
      );
    }

    const useCinematicZoom = cinematicZoomActive && isActiveLayer;
    return (
      <div
        data-cinematic-zoom={useCinematicZoom ? 'true' : 'false'}
        data-motion-paused={!isPlaying || isTabHidden ? 'true' : 'false'}
        style={
          useCinematicZoom
            ? ({
                '--pc-sl-zoom-dur': `${cinematicZoomDurationMs}ms`,
              } as React.CSSProperties)
            : undefined
        }
        className={`w-full h-full flex items-center justify-center ${
          useCinematicZoom ? 'pc-sl-cinematic-zoom' : ''
        }`}
      >
        <img
          src={layer.src}
          alt={layer.item.filename}
          referrerPolicy="no-referrer"
          draggable={false}
          className="w-full h-full object-contain select-none"
        />
      </div>
    );
  };

  const getOutgoingLayerStyle = (layer: SlideLayer): React.CSSProperties => {
    const dir = layer.direction ?? 1;
    if (effectiveTransition === 'smooth-slide' && effectiveFadeMs > 0) {
      return {
        opacity: incomingReady ? 0 : 1,
        transform: incomingReady ? `translate3d(${dir * -6}%, 0, 0)` : 'translate3d(0, 0, 0)',
        transition: `opacity ${effectiveFadeMs}ms ${EASE_OUT_QUART}, transform ${effectiveFadeMs}ms ${EASE_OUT_QUART}`,
      };
    }
    return {
      opacity: incomingReady ? 0 : 1,
      transition: effectiveFadeMs > 0 ? `opacity ${effectiveFadeMs}ms ease-in-out` : 'none',
    };
  };

  const getActiveLayerStyle = (layer: SlideLayer): React.CSSProperties => {
    const dir = layer.direction ?? 1;
    if (effectiveTransition === 'smooth-slide' && effectiveFadeMs > 0) {
      return {
        opacity: incomingReady ? 1 : 0,
        transform: incomingReady ? 'translate3d(0, 0, 0)' : `translate3d(${dir * 6}%, 0, 0)`,
        transition: incomingReady
          ? `opacity ${effectiveFadeMs}ms ${EASE_OUT_QUART}, transform ${effectiveFadeMs}ms ${EASE_OUT_QUART}`
          : 'none',
      };
    }
    return {
      opacity: incomingReady ? 1 : 0,
      transition: effectiveFadeMs > 0 ? `opacity ${effectiveFadeMs}ms ease-in-out` : 'none',
    };
  };

  if (total === 0) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Gallery slideshow"
        data-testid="gallery-slideshow"
        className="fixed inset-0 z-[80] bg-[#080808] text-white flex flex-col items-center justify-center p-6 text-center select-none"
      >
        <p className="text-[16px] font-medium text-white/90">No photos available for slideshow.</p>
        <button
          type="button"
          onClick={() => onClose('')}
          className="mt-5 min-h-[44px] px-5 rounded-full bg-white text-[#111114] text-[14px] font-medium hover:bg-white/90 transition-colors cursor-pointer"
        >
          Return to gallery
        </button>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Fullscreen slideshow — ${eventName}`}
      data-testid="gallery-slideshow"
      data-slideshow-mode={isStudioMode ? 'studio' : 'legacy'}
      data-slideshow-transition={effectiveTransition}
      data-cinematic-zoom={cinematicZoomActive ? 'true' : 'false'}
      data-loop={prefs.loop ? 'true' : 'false'}
      data-playing={isPlaying ? 'true' : 'false'}
      data-fullscreen={isNativeFullscreen ? 'true' : 'false'}
      data-controls-visible={controlsVisible ? 'true' : 'false'}
      className={`pc-surface-dark fixed inset-0 z-[80] bg-[#080808] text-white select-none overflow-hidden overscroll-contain touch-none ${
        !controlsVisible && isPlaying ? 'cursor-none' : 'cursor-default'
      }`}
      onMouseMove={() => {
        keyboardFocusActiveRef.current = false;
        setControlsFocused(false);
        resetAutoHideTimer();
      }}
      onTouchStart={(e) => {
        const touch = e.touches[0];
        if (!touch) return;
        const target = e.target as HTMLElement | null;
        const onControl = Boolean(
          target?.closest('[data-slideshow-chrome="true"]'),
        );
        touchStartRef.current = {
          x: touch.clientX,
          y: touch.clientY,
          time: Date.now(),
          onControl,
        };
      }}
      onTouchEnd={(e) => {
        const start = touchStartRef.current;
        touchStartRef.current = null;
        if (!start || start.onControl) return;
        const touch = e.changedTouches[0];
        if (!touch) return;
        const dx = touch.clientX - start.x;
        const dy = touch.clientY - start.y;

        if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          if (dx < 0) stepSlide(1, true);
          else stepSlide(-1, true);
          return;
        }

        // Clean single tap toggles controls visibility on mobile
        if (Math.abs(dx) < 12 && Math.abs(dy) < 12 && Date.now() - start.time < 320) {
          if (settingsOpen) {
            setSettingsOpen(false);
          } else {
            setControlsVisible((v) => !v);
          }
        }
      }}
    >
      {/* Pure #080808 Photographic Stage — Double-Buffered Zero-Flash Crossfade */}
      <div
        className="absolute inset-0 flex items-center justify-center bg-[#080808]"
        onClick={(e) => {
          if (e.target !== e.currentTarget && settingsOpen) {
            setSettingsOpen(false);
          }
        }}
      >
        {allFailed ? (
          <div className="relative z-10 max-w-sm px-6 text-center space-y-4">
            <p className="text-[16px] font-medium text-white/92">
              Photos could not be loaded right now.
            </p>
            <p className="text-[13.5px] text-white/60 leading-relaxed">
              Check your connection and retry, or return to the gallery.
            </p>
            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleRetryFailed}
                className="min-h-[44px] px-5 rounded-full bg-white text-[#111114] text-[13.5px] font-semibold inline-flex items-center gap-2 hover:bg-white/90 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                Retry
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[44px] px-5 rounded-full bg-white/10 text-white text-[13.5px] font-medium hover:bg-white/18 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Outgoing layer animates smoothly out while incoming animates smoothly in */}
            {outgoingLayer && (
              <div
                key={outgoingLayer.key}
                aria-hidden="true"
                style={getOutgoingLayerStyle(outgoingLayer)}
                className="absolute inset-0 flex items-center justify-center pointer-events-none"
              >
                {renderLayerMedia(outgoingLayer, false)}
              </div>
            )}

            {/* Incoming / Active layer */}
            {activeLayer && (
              <div
                key={activeLayer.key}
                data-testid="slideshow-active-slide"
                style={getActiveLayerStyle(activeLayer)}
                className="absolute inset-0 flex items-center justify-center"
              >
                {renderLayerMedia(activeLayer, true)}
              </div>
            )}
          </>
        )}
      </div>

      {/* Floating Settings Panel (Compact Popover on Desktop / Bottom Sheet on Mobile) */}
      {settingsOpen && (
        <div
          data-slideshow-chrome="true"
          data-testid="slideshow-settings-panel"
          role="region"
          aria-label="Slideshow settings"
          className="fixed inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] z-30 w-auto sm:w-[390px] max-h-[72dvh] overflow-y-auto rounded-[16px] bg-[#141418]/94 backdrop-blur-xl border border-white/14 shadow-[0_24px_64px_rgba(0,0,0,0.65)] p-4 sm:p-5 text-white"
        >
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
            <h2 className="text-[14.5px] font-semibold tracking-[-0.01em]">
              Slideshow settings
            </h2>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              aria-label="Close slideshow settings"
              className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-white/75 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          <div className="pt-4 space-y-5">
            {/* Display Duration Presets + Custom Seconds */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-medium text-white/85">
                  Show each photo for
                </span>
                <span className="text-[12px] text-white/55 tabular-nums">
                  {prefs.displayDurationSec}s
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {DISPLAY_DURATION_PRESETS.map((sec) => {
                  const active = prefs.displayDurationSec === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => handleChangeDuration(sec)}
                      aria-pressed={active}
                      className={`min-h-[38px] rounded-[9px] text-[12.5px] font-medium tabular-nums border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#7020F8] border-[#7020F8] text-white'
                          : 'bg-white/5 border-white/10 text-white/82 hover:bg-white/12'
                      }`}
                    >
                      {sec}s
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <label
                  htmlFor="slideshow-custom-duration"
                  className="text-[12px] text-white/65 shrink-0"
                >
                  Custom (1–120s)
                </label>
                <input
                  id="slideshow-custom-duration"
                  data-testid="slideshow-custom-duration"
                  type="number"
                  min={1}
                  max={120}
                  inputMode="numeric"
                  value={customSecondsInput}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setCustomSecondsInput(nextVal);
                    const parsed = Number(nextVal);
                    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 120) {
                      updatePrefs((prev) => ({
                        ...prev,
                        displayDurationSec: Math.round(parsed),
                      }));
                      remainingMsRef.current = Math.round(parsed) * 1000;
                      syncProgressBarDom(0);
                    }
                  }}
                  onBlur={() => {
                    handleChangeDuration(Number(customSecondsInput));
                  }}
                  className="w-20 h-9 px-2.5 rounded-[8px] bg-white/8 border border-white/14 text-[13px] text-white tabular-nums focus:outline-none focus:border-[#A78BFA]"
                />
                <span className="text-[12px] text-white/55">seconds</span>
              </div>
            </div>

            {/* Transition Style */}
            <div className="space-y-2">
              <span className="block text-[12.5px] font-medium text-white/85">
                Transition style
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {SLIDESHOW_TRANSITION_OPTIONS.map((option) => {
                  const active = transitionStyle === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setTransitionStyle(option.id)}
                      aria-pressed={active}
                      className={`min-h-[38px] px-2 rounded-[9px] text-[12px] font-medium border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#7020F8] border-[#7020F8] text-white'
                          : 'bg-white/5 border-white/10 text-white/82 hover:bg-white/12'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Transition Speed (legacy mode fine tuning) */}
            {!isStudioMode && (
              <div className="space-y-2">
                <span className="block text-[12.5px] font-medium text-white/85">
                  Transition speed
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {FADE_DURATION_PRESETS.map((preset) => {
                    const active = prefs.fadeDurationMs === preset.ms;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleChangeFade(preset.ms)}
                        aria-pressed={active}
                        className={`min-h-[38px] px-3 rounded-[9px] text-[12.5px] font-medium border flex items-center justify-between transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#7020F8] border-[#7020F8] text-white'
                            : 'bg-white/5 border-white/10 text-white/82 hover:bg-white/12'
                        }`}
                      >
                        <span>{preset.label}</span>
                        <span className={active ? 'text-white/85' : 'text-white/50'}>
                          {preset.shortLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Playback & Display Toggles */}
            <div className="space-y-2.5 pt-1 border-t border-white/10">
              <SettingsSwitchRow
                label="Loop slideshow"
                checked={prefs.loop}
                onToggle={() => updatePrefs((prev) => ({ ...prev, loop: !prev.loop }))}
              />
              <SettingsSwitchRow
                label="Auto-hide controls"
                checked={autoHideEnabled}
                onToggle={() => setAutoHideEnabled((prev) => !prev)}
              />
              <SettingsSwitchRow
                label="Shuffle photos"
                checked={prefs.shuffle}
                onToggle={handleToggleShuffle}
              />
              <SettingsSwitchRow
                label="Show photo counter"
                checked={prefs.showCounter}
                onToggle={() =>
                  updatePrefs((prev) => ({ ...prev, showCounter: !prev.showCounter }))
                }
              />
              <SettingsSwitchRow
                label="Show progress bar"
                checked={prefs.showProgress}
                onToggle={() =>
                  updatePrefs((prev) => ({ ...prev, showProgress: !prev.showProgress }))
                }
              />
            </div>
          </div>
        </div>
      )}

      {/* Minimal Translucent Floating Bottom Control Bar */}
      <div
        data-slideshow-chrome="true"
        onFocus={() => {
          if (keyboardFocusActiveRef.current) {
            setControlsFocused(true);
          }
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            keyboardFocusActiveRef.current = false;
            setControlsFocused(false);
          }
        }}
        className={`fixed inset-x-0 bottom-0 z-20 flex justify-center px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-6 pointer-events-none transition-opacity duration-300 ${
          controlsVisible ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div
          className={`inline-flex items-center gap-0.5 sm:gap-1 px-2 py-1.5 rounded-full bg-[#111114]/80 backdrop-blur-md border border-white/12 shadow-[0_12px_36px_rgba(0,0,0,0.55)] ${
            controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          {total > 1 && (
            <button
              type="button"
              onClick={() => stepSlide(-1, true)}
              aria-label="Previous photo"
              title="Previous photo (Left arrow)"
              className="w-11 h-11 rounded-full hover:bg-white/12 flex items-center justify-center text-white/90 hover:text-white transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}

          {total > 1 && (
            <button
              ref={playPauseBtnRef}
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Pause slideshow' : 'Play slideshow'}
              aria-pressed={isPlaying}
              title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
              data-testid="slideshow-play-pause"
              className="w-11 h-11 rounded-full bg-white text-[#111114] hover:bg-white/90 flex items-center justify-center transition-colors cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-current" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Play
                  className="w-4 h-4 fill-current translate-x-[0.5px]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              )}
            </button>
          )}

          {total > 1 && (
            <button
              type="button"
              onClick={() => stepSlide(1, true)}
              aria-label="Next photo"
              title="Next photo (Right arrow)"
              className="w-11 h-11 rounded-full hover:bg-white/12 flex items-center justify-center text-white/90 hover:text-white transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}

          {prefs.showCounter && (
            <span
              data-testid="slideshow-counter"
              aria-live="polite"
              className="px-2.5 sm:px-3 text-[13px] font-medium tabular-nums text-white/88 whitespace-nowrap"
            >
              {sequencePos + 1} / {total}
            </span>
          )}

          <span className="h-5 w-px bg-white/14 mx-0.5" aria-hidden="true" />

          <button
            ref={settingsBtnRef}
            type="button"
            onClick={() => {
              setSettingsOpen((open) => !open);
              resetAutoHideTimer();
            }}
            aria-label="Slideshow settings"
            aria-expanded={settingsOpen}
            title="Slideshow settings"
            data-testid="slideshow-settings-btn"
            className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              settingsOpen
                ? 'bg-white/20 text-white'
                : 'hover:bg-white/12 text-white/85 hover:text-white'
            }`}
          >
            <Settings className="w-[18px] h-[18px]" strokeWidth={1.75} aria-hidden="true" />
          </button>

          {fullscreenAvailable && (
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-label={isNativeFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              aria-pressed={isNativeFullscreen}
              title={isNativeFullscreen ? 'Exit fullscreen (F)' : 'Fullscreen (F)'}
              data-testid="slideshow-fullscreen-btn"
              className="w-11 h-11 rounded-full hover:bg-white/12 flex items-center justify-center text-white/85 hover:text-white transition-colors cursor-pointer"
            >
              {isNativeFullscreen ? (
                <Minimize2 className="w-[18px] h-[18px]" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Maximize2 className="w-[18px] h-[18px]" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close slideshow"
            title="Close slideshow (Esc)"
            data-testid="slideshow-close-btn"
            className="w-11 h-11 rounded-full hover:bg-white/12 flex items-center justify-center text-white/85 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Subtle 2px Bottom Progress Bar */}
      {prefs.showProgress && total > 1 && !allFailed && (
        <div
          data-testid="slideshow-progress-bar"
          aria-hidden="true"
          className="fixed inset-x-0 bottom-0 z-30 h-[2px] bg-white/14 pointer-events-none"
        >
          <div
            ref={progressFillRef}
            style={{
              transform: 'scaleX(0)',
              transformOrigin: 'left center',
              backgroundColor: theme?.accent || '#A78BFA',
            }}
            className="h-full w-full will-change-transform"
          />
        </div>
      )}
    </div>
  );
}

function SettingsSwitchRow({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-0.5">
      <span className="text-[13px] text-white/85">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={onToggle}
        className={`relative w-10 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
          checked ? 'bg-[#7020F8]' : 'bg-white/20'
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}
