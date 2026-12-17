import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Heart,
  Pause,
  Play,
  Share2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { PublicGalleryMediaItem } from '../../types/gallery';
import {
  computeLightboxTargetRect,
  type ResolvedGalleryTheme,
} from '../../utils/galleryGridUtils';
import {
  clampLightboxPan,
  clampLightboxZoom,
  type ResolvedLightboxConfig,
} from '../../utils/viewerMotion';
import { PhotostripFrame } from '../SafeImage';

interface GalleryLightboxProps {
  items: PublicGalleryMediaItem[];
  activeIndex: number;
  originRect: DOMRect | null;
  initialSlideshow: boolean;
  eventName: string;
  businessName: string;
  theme: ResolvedGalleryTheme;
  favoriteSet: Set<string>;
  allowIndividualDownload: boolean;
  reducedMotion: boolean;
  viewerConfig?: ResolvedLightboxConfig;
  onChangeIndex: (nextIndex: number) => void;
  onLaunchSlideshow?: (startIndex: number) => void;
  onCloseComplete: (lastItemId: string) => void;
  onToggleFavorite?: (mediaId: string) => void;
  onDownloadSingle?: (item: PublicGalleryMediaItem) => Promise<void> | void;
  onShare?: () => void;
}

interface DecodedSlide {
  item: PublicGalleryMediaItem;
  src: string;
  key: string;
}

interface OutgoingSlide extends DecodedSlide {
  direction: 1 | -1;
}

const SLIDESHOW_INTERVAL_MS = 4000;
const EASE_OUT_QUART = 'cubic-bezier(0.22, 1, 0.36, 1)';
const MAX_DECODED_CACHE = 18;

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selectors = [
    'button:not([disabled])',
    'a[href]',
    'input:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(',');
  return Array.from(container.querySelectorAll<HTMLElement>(selectors)).filter(
    (el) => el.offsetParent !== null,
  );
}

function getBestDisplaySrc(item: PublicGalleryMediaItem): string {
  return item.previewUrl || item.fallbackPreviewUrl || item.thumbUrl || '';
}

function loadAndDecodeUrl(url: string, signal?: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    if (!url || signal?.aborted) {
      resolve(false);
      return;
    }
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.decoding = 'async';
    let settled = false;

    const cleanup = () => {
      window.clearTimeout(timeout);
      signal?.removeEventListener('abort', handleAbort);
      img.onload = null;
      img.onerror = null;
    };

    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(ok);
    };

    const handleAbort = () => {
      if (settled) return;
      // Release in-flight image decode/network slot when user navigates away rapidly
      img.src = '';
      finish(false);
    };

    signal?.addEventListener('abort', handleAbort, { once: true });

    const timeout = window.setTimeout(() => finish(true), 4500);
    img.onload = () => {
      if (signal?.aborted) {
        finish(false);
        return;
      }
      if (typeof img.decode === 'function') {
        img
          .decode()
          .then(() => finish(!signal?.aborted))
          .catch(() => finish(!signal?.aborted));
      } else {
        finish(true);
      }
    };
    img.onerror = () => {
      finish(false);
    };
    img.src = url;
    if (img.complete && img.naturalWidth > 0) {
      finish(true);
    }
  });
}

async function resolveDecodedSlideSrc(
  item: PublicGalleryMediaItem,
  cache: Map<string, string>,
  signal?: AbortSignal,
): Promise<string> {
  if (item.isPhotostrip) return getBestDisplaySrc(item);
  const cached = cache.get(item.id);
  if (cached) return cached;

  const candidates = Array.from(
    new Set(
      [item.previewUrl, item.fallbackPreviewUrl, item.thumbUrl].filter(
        (u): u is string => Boolean(u && u.trim()),
      ),
    ),
  );

  for (const url of candidates) {
    if (signal?.aborted) return getBestDisplaySrc(item);
    const ok = await loadAndDecodeUrl(url, signal);
    if (ok && !signal?.aborted) {
      cache.set(item.id, url);
      if (cache.size > MAX_DECODED_CACHE) {
        const oldest = cache.keys().next().value;
        if (oldest) cache.delete(oldest);
      }
      return url;
    }
  }
  return getBestDisplaySrc(item);
}

function getTouchDistance(t1: React.Touch, t2: React.Touch): number {
  return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
}

function computeNavDirection(prevIdx: number, nextIdx: number, total: number): 1 | -1 {
  if (total <= 1 || prevIdx === nextIdx) return 1;
  if (prevIdx === total - 1 && nextIdx === 0) return 1;
  if (prevIdx === 0 && nextIdx === total - 1) return -1;
  return nextIdx > prevIdx ? 1 : -1;
}

export function GalleryLightbox({
  items,
  activeIndex,
  originRect,
  initialSlideshow,
  eventName,
  businessName,
  theme,
  favoriteSet,
  allowIndividualDownload,
  reducedMotion,
  viewerConfig,
  onChangeIndex,
  onLaunchSlideshow,
  onCloseComplete,
  onToggleFavorite,
  onDownloadSingle,
  onShare,
}: GalleryLightboxProps) {
  const safeIndex = Math.max(0, Math.min(items.length - 1, activeIndex));
  const currentItem = items[safeIndex] || null;
  const total = items.length;

  const effectiveConfig: ResolvedLightboxConfig = useMemo(() => {
    if (viewerConfig) return viewerConfig;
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
        blurIntensityPx: 28,
        backdropDarknessOpacity: 0.58,
      },
      autoHideControls: false,
      autoHideDelayMs: 3000,
      motionSuppressed: reducedMotion,
    };
  }, [viewerConfig, reducedMotion, theme.lightboxBg]);

  const isLightSurface = effectiveConfig.backdrop.isLightSurface;
  const isStudioMode = effectiveConfig.mode === 'studio';

  const [slideshowPlaying, setSlideshowPlaying] = useState(initialSlideshow);
  const [closing, setClosing] = useState(false);
  const [heartPopping, setHeartPopping] = useState(false);

  // Double-buffered stage state so previous photo stays crisp until next photo decodes
  const [displayedSlide, setDisplayedSlide] = useState<DecodedSlide | null>(() =>
    currentItem
      ? {
          item: currentItem,
          src: getBestDisplaySrc(currentItem),
          key: `${currentItem.id}-init`,
        }
      : null,
  );
  const [outgoingSlide, setOutgoingSlide] = useState<OutgoingSlide | null>(null);
  const [incomingDirection, setIncomingDirection] = useState<1 | -1>(1);
  const [enteringSettled, setEnteringSettled] = useState(true);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [previewReadyId, setPreviewReadyId] = useState<string | null>(null);

  // Controls visibility (for optional 3-second auto-hide)
  const [controlsVisible, setControlsVisible] = useState(true);

  // Zoom & Pan state
  const [zoomScale, setZoomScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDraggingPan, setIsDraggingPan] = useState(false);
  const [isCompactMobile, setIsCompactMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 480 : false,
  );

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const chromeTopRef = useRef<HTMLDivElement | null>(null);
  const mediaFrameRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const hasPlayedOpenAnim = useRef(false);
  const closingRef = useRef(false);
  const decodedCacheRef = useRef<Map<string, string>>(new Map());
  const loadRequestIdRef = useRef(0);
  const slideSeqRef = useRef(0);
  const prevIndexRef = useRef(safeIndex);
  const explicitDirectionRef = useRef<1 | -1 | null>(null);
  const transitionCleanupTimerRef = useRef<number | null>(null);
  const heartTimerRef = useRef<number | null>(null);

  // Auto-hide refs
  const autoHideTimerRef = useRef<number | null>(null);
  const chromeHoveredRef = useRef(false);
  const keyboardFocusActiveRef = useRef(false);

  // Touch & pointer gesture refs
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const pinchStartRef = useRef<{ dist: number; scale: number } | null>(null);
  const panStartRef = useRef<{ clientX: number; clientY: number; panX: number; panY: number } | null>(null);
  const lastTapTimeRef = useRef(0);
  const zoomScaleRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    zoomScaleRef.current = zoomScale;
  }, [zoomScale]);

  useEffect(() => {
    panRef.current = pan;
  }, [pan]);

  // Track compact mobile width & re-clamp pan cleanly on orientation/viewport resize
  useEffect(() => {
    const handleViewportResize = () => {
      setIsCompactMobile(window.innerWidth < 480);
      if (zoomScaleRef.current > 1) {
        const stageRect = stageRef.current?.getBoundingClientRect();
        const w = stageRect?.width || window.innerWidth;
        const h = stageRect?.height || window.innerHeight;
        setPan((prev) => ({
          x: clampLightboxPan(prev.x, w, zoomScaleRef.current),
          y: clampLightboxPan(prev.y, h, zoomScaleRef.current),
        }));
      }
    };
    window.addEventListener('resize', handleViewportResize);
    window.addEventListener('orientationchange', handleViewportResize);
    return () => {
      window.removeEventListener('resize', handleViewportResize);
      window.removeEventListener('orientationchange', handleViewportResize);
    };
  }, []);

  const clearAutoHideTimer = useCallback(() => {
    if (autoHideTimerRef.current !== null) {
      window.clearTimeout(autoHideTimerRef.current);
      autoHideTimerRef.current = null;
    }
  }, []);

  const scheduleAutoHide = useCallback(() => {
    clearAutoHideTimer();
    if (!effectiveConfig.autoHideControls || closingRef.current) return;
    if (chromeHoveredRef.current || keyboardFocusActiveRef.current || zoomScaleRef.current > 1) {
      return;
    }
    autoHideTimerRef.current = window.setTimeout(() => {
      if (!chromeHoveredRef.current && !keyboardFocusActiveRef.current && zoomScaleRef.current <= 1) {
        setControlsVisible(false);
      }
    }, effectiveConfig.autoHideDelayMs);
  }, [clearAutoHideTimer, effectiveConfig.autoHideControls, effectiveConfig.autoHideDelayMs]);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    scheduleAutoHide();
  }, [scheduleAutoHide]);

  // Keep controls visible when autoHideControls is off; otherwise start countdown
  useEffect(() => {
    if (!effectiveConfig.autoHideControls) {
      clearAutoHideTimer();
      setControlsVisible(true);
      return;
    }
    scheduleAutoHide();
    return clearAutoHideTimer;
  }, [effectiveConfig.autoHideControls, scheduleAutoHide, clearAutoHideTimer]);

  // Preserve exact scroll position & lock background scroll cleanly while lightbox is mounted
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
    };
  }, []);

  // Move initial focus inside dialog (programmatic focus does not lock auto-hide)
  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  // Preload ONLY adjacent photographs (prev & next) with abort support on rapid navigation
  useEffect(() => {
    if (total <= 1) return;
    const neighbors = Array.from(
      new Set([(safeIndex + 1) % total, (safeIndex - 1 + total) % total]),
    );
    const controller = new AbortController();
    neighbors.forEach((idx) => {
      const target = items[idx];
      if (!target || target.isPhotostrip) return;
      void resolveDecodedSlideSrc(target, decodedCacheRef.current, controller.signal);
    });
    return () => {
      controller.abort();
    };
  }, [safeIndex, items, total]);

  // Commit slide transitions ONLY after target image is decoded (zero flash)
  useEffect(() => {
    if (!currentItem) return;

    const controller = new AbortController();
    const currentDisplayed = displayedSlide;
    if (currentDisplayed && currentDisplayed.item.id === currentItem.id) {
      prevIndexRef.current = safeIndex;
      // Ensure initial image caches cleanly
      if (!currentItem.isPhotostrip) {
        void resolveDecodedSlideSrc(currentItem, decodedCacheRef.current, controller.signal).then(
          (resolvedSrc) => {
            if (controller.signal.aborted) return;
            setPreviewReadyId(currentItem.id);
            setDisplayedSlide((prev) =>
              prev && prev.item.id === currentItem.id && prev.src !== resolvedSrc
                ? { ...prev, src: resolvedSrc }
                : prev,
            );
          },
        );
      }
      return () => {
        controller.abort();
      };
    }

    const reqId = ++loadRequestIdRef.current;
    const direction =
      explicitDirectionRef.current ?? computeNavDirection(prevIndexRef.current, safeIndex, total);
    explicitDirectionRef.current = null;
    prevIndexRef.current = safeIndex;

    // Reset zoom/pan when changing photos
    setZoomScale(1);
    setPan({ x: 0, y: 0 });
    setIsDraggingPan(false);

    void resolveDecodedSlideSrc(currentItem, decodedCacheRef.current, controller.signal).then(
      (resolvedSrc) => {
        if (controller.signal.aborted || reqId !== loadRequestIdRef.current) return;

        const nextKey = `${currentItem.id}-${++slideSeqRef.current}`;
        const nextSlide: DecodedSlide = {
          item: currentItem,
          src: resolvedSrc,
          key: nextKey,
        };
        setPreviewReadyId(currentItem.id);

        const useTransition =
          effectiveConfig.photoTransition !== 'none' &&
          effectiveConfig.transitionDurationMs > 0 &&
          !reducedMotion &&
          Boolean(currentDisplayed);

        if (transitionCleanupTimerRef.current !== null) {
          window.clearTimeout(transitionCleanupTimerRef.current);
          transitionCleanupTimerRef.current = null;
        }

        if (useTransition && currentDisplayed) {
          setOutgoingSlide({ ...currentDisplayed, direction });
          setIncomingDirection(direction);
          setEnteringSettled(false);
          setIsTransitioning(true);
          setDisplayedSlide(nextSlide);

          window.requestAnimationFrame(() => {
            window.requestAnimationFrame(() => {
              if (reqId !== loadRequestIdRef.current) return;
              setEnteringSettled(true);
            });
          });

          transitionCleanupTimerRef.current = window.setTimeout(() => {
            if (reqId !== loadRequestIdRef.current) return;
            setOutgoingSlide(null);
            setIsTransitioning(false);
          }, effectiveConfig.transitionDurationMs + 48);
        } else {
          setOutgoingSlide(null);
          setIsTransitioning(false);
          setEnteringSettled(true);
          setDisplayedSlide(nextSlide);
        }
      },
    );

    return () => {
      controller.abort();
    };
  }, [
    currentItem,
    safeIndex,
    total,
    effectiveConfig.photoTransition,
    effectiveConfig.transitionDurationMs,
    reducedMotion,
  ]);

  useEffect(() => {
    return () => {
      if (transitionCleanupTimerRef.current !== null) {
        window.clearTimeout(transitionCleanupTimerRef.current);
      }
      if (heartTimerRef.current !== null) {
        window.clearTimeout(heartTimerRef.current);
      }
      decodedCacheRef.current.clear();
    };
  }, []);

  // Opening animation: None | Soft Fade | Expand from Thumbnail
  useLayoutEffect(() => {
    if (hasPlayedOpenAnim.current || !currentItem) return;
    hasPlayedOpenAnim.current = true;

    const openAnim = effectiveConfig.openAnimation;
    if (openAnim === 'none' || reducedMotion) return;

    const frame = mediaFrameRef.current;
    const backdrop = backdropRef.current;
    const chrome = chromeTopRef.current;

    if (backdrop && typeof backdrop.animate === 'function') {
      backdrop.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: openAnim === 'soft-fade' ? 240 : 280,
        easing: EASE_OUT_QUART,
        fill: 'both',
      });
    }

    if (chrome && typeof chrome.animate === 'function') {
      chrome.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 240,
        delay: openAnim === 'soft-fade' ? 50 : 100,
        easing: EASE_OUT_QUART,
        fill: 'both',
      });
    }

    if (openAnim === 'expand-thumbnail' && frame && originRect && typeof frame.animate === 'function') {
      const targetRect =
        frame.getBoundingClientRect().width > 0
          ? frame.getBoundingClientRect()
          : computeLightboxTargetRect(
              window.innerWidth,
              window.innerHeight,
              currentItem.width,
              currentItem.height,
            );

      const scaleX = Math.max(0.08, originRect.width / Math.max(1, targetRect.width));
      const scaleY = Math.max(0.08, originRect.height / Math.max(1, targetRect.height));
      const originCenterX = originRect.left + originRect.width / 2;
      const originCenterY = originRect.top + originRect.height / 2;
      const targetCenterX = targetRect.left + targetRect.width / 2;
      const targetCenterY = targetRect.top + targetRect.height / 2;
      const dx = originCenterX - targetCenterX;
      const dy = originCenterY - targetCenterY;

      frame.animate(
        [
          {
            transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scaleX}, ${scaleY})`,
            borderRadius: '10px',
            opacity: 0.92,
          },
          {
            transform: 'translate3d(0, 0, 0) scale(1, 1)',
            borderRadius: '0px',
            opacity: 1,
          },
        ],
        {
          duration: 420,
          easing: EASE_OUT_QUART,
          fill: 'both',
        },
      );
      return;
    }

    // Soft Fade (or Expand fallback when opened without a grid originRect, e.g., Studio Preview)
    if (frame && typeof frame.animate === 'function') {
      frame.animate(
        [
          { opacity: 0, transform: 'scale(0.982)' },
          { opacity: 1, transform: 'scale(1)' },
        ],
        {
          duration: 280,
          easing: EASE_OUT_QUART,
          fill: 'both',
        },
      );
    }
  }, [originRect, reducedMotion, currentItem, effectiveConfig.openAnimation]);

  const handleRequestClose = useCallback(() => {
    if (closingRef.current || !currentItem) return;
    closingRef.current = true;
    clearAutoHideTimer();
    setSlideshowPlaying(false);
    setClosing(true);

    const lastId = currentItem.id;
    const openAnim = effectiveConfig.openAnimation;
    if (reducedMotion || openAnim === 'none') {
      onCloseComplete(lastId);
      return;
    }

    const frame = mediaFrameRef.current;
    const backdrop = backdropRef.current;
    const chrome = chromeTopRef.current;

    if (chrome && typeof chrome.animate === 'function') {
      chrome.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 150,
        easing: EASE_OUT_QUART,
        fill: 'forwards',
      });
    }

    if (backdrop && typeof backdrop.animate === 'function') {
      backdrop.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: openAnim === 'soft-fade' ? 210 : 280,
        easing: EASE_OUT_QUART,
        fill: 'forwards',
      });
    }

    if (openAnim === 'expand-thumbnail') {
      const tileEl = document.querySelector<HTMLElement>(
        `[data-photo-tile-id="${CSS.escape(lastId)}"]`,
      );
      const tileRect = tileEl ? tileEl.getBoundingClientRect() : null;
      const isTileOnScreen =
        tileRect !== null &&
        tileRect.width > 0 &&
        tileRect.height > 0 &&
        tileRect.bottom > 0 &&
        tileRect.top < window.innerHeight;

      if (frame && isTileOnScreen && tileRect && typeof frame.animate === 'function') {
        const currentRect = frame.getBoundingClientRect();
        const scaleX = Math.max(0.08, tileRect.width / Math.max(1, currentRect.width));
        const scaleY = Math.max(0.08, tileRect.height / Math.max(1, currentRect.height));
        const dx = tileRect.left + tileRect.width / 2 - (currentRect.left + currentRect.width / 2);
        const dy = tileRect.top + tileRect.height / 2 - (currentRect.top + currentRect.height / 2);

        const anim = frame.animate(
          [
            {
              transform: 'translate3d(0, 0, 0) scale(1, 1)',
              opacity: 1,
            },
            {
              transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scaleX}, ${scaleY})`,
              opacity: 0.85,
            },
          ],
          {
            duration: 300,
            easing: EASE_OUT_QUART,
            fill: 'forwards',
          },
        );
        anim.onfinish = () => onCloseComplete(lastId);
        anim.oncancel = () => onCloseComplete(lastId);
        return;
      }
    }

    if (frame && typeof frame.animate === 'function') {
      const anim = frame.animate(
        [
          { opacity: 1, transform: 'scale(1)' },
          { opacity: 0, transform: 'scale(0.985)' },
        ],
        {
          duration: 210,
          easing: EASE_OUT_QUART,
          fill: 'forwards',
        },
      );
      anim.onfinish = () => onCloseComplete(lastId);
      anim.oncancel = () => onCloseComplete(lastId);
      return;
    }

    window.setTimeout(() => onCloseComplete(lastId), 210);
  }, [clearAutoHideTimer, currentItem, effectiveConfig.openAnimation, onCloseComplete, reducedMotion]);

  const goPrev = useCallback(() => {
    if (total <= 1) return;
    explicitDirectionRef.current = -1;
    onChangeIndex((safeIndex - 1 + total) % total);
    if (effectiveConfig.autoHideControls) scheduleAutoHide();
  }, [effectiveConfig.autoHideControls, onChangeIndex, safeIndex, scheduleAutoHide, total]);

  const goNext = useCallback(() => {
    if (total <= 1) return;
    explicitDirectionRef.current = 1;
    onChangeIndex((safeIndex + 1) % total);
    if (effectiveConfig.autoHideControls) scheduleAutoHide();
  }, [effectiveConfig.autoHideControls, onChangeIndex, safeIndex, scheduleAutoHide, total]);

  const toggleZoom = useCallback(() => {
    if (displayedSlide?.item.isPhotostrip) return;
    setZoomScale((prev) => {
      const next = prev > 1 ? 1 : 2;
      if (next === 1) {
        setPan({ x: 0, y: 0 });
      }
      return next;
    });
    revealControls();
  }, [displayedSlide?.item.isPhotostrip, revealControls]);

  const adjustZoomBy = useCallback(
    (delta: number) => {
      if (displayedSlide?.item.isPhotostrip) return;
      setZoomScale((prev) => {
        const next = clampLightboxZoom(prev + delta);
        if (next === 1) {
          setPan({ x: 0, y: 0 });
        }
        return next;
      });
      revealControls();
    },
    [displayedSlide?.item.isPhotostrip, revealControls],
  );

  // Fallback internal slideshow interval (only used when onLaunchSlideshow is not provided)
  useEffect(() => {
    if (!slideshowPlaying || closing || total <= 1) return;

    let timerId: number | null = null;
    const stopTimer = () => {
      if (timerId !== null) {
        window.clearInterval(timerId);
        timerId = null;
      }
    };
    const startTimer = () => {
      stopTimer();
      if (document.visibilityState === 'visible') {
        timerId = window.setInterval(() => {
          explicitDirectionRef.current = 1;
          onChangeIndex((safeIndex + 1) % total);
        }, SLIDESHOW_INTERVAL_MS);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') stopTimer();
      else startTimer();
    };

    startTimer();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      stopTimer();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [slideshowPlaying, closing, safeIndex, total, onChangeIndex]);

  // Keyboard navigation + Escape + strict Tab focus trap + keyboard zoom
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleRequestClose();
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
        return;
      }
      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        adjustZoomBy(0.5);
        return;
      }
      if (e.key === '-') {
        e.preventDefault();
        adjustZoomBy(-0.5);
        return;
      }
      if (e.key === '0') {
        e.preventDefault();
        setZoomScale(1);
        setPan({ x: 0, y: 0 });
        revealControls();
        return;
      }
      if (e.key === ' ' && total > 1) {
        const activeTag = (document.activeElement?.tagName || '').toLowerCase();
        if (activeTag !== 'button' && activeTag !== 'a') {
          e.preventDefault();
          if (onLaunchSlideshow) {
            onLaunchSlideshow(safeIndex);
          } else {
            setSlideshowPlaying((p) => !p);
          }
        }
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        keyboardFocusActiveRef.current = true;
        setControlsVisible(true);
        clearAutoHideTimer();

        const focusables = getFocusableElements(dialogRef.current);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey) {
          if (
            document.activeElement === first ||
            !dialogRef.current.contains(document.activeElement)
          ) {
            e.preventDefault();
            last.focus();
          }
        } else if (
          document.activeElement === last ||
          !dialogRef.current.contains(document.activeElement)
        ) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    adjustZoomBy,
    clearAutoHideTimer,
    goNext,
    goPrev,
    handleRequestClose,
    onLaunchSlideshow,
    revealControls,
    safeIndex,
    total,
  ]);

  if (!currentItem || !displayedSlide) return null;

  const activePhotoItem = displayedSlide.item;
  const isFav = favoriteSet.has(currentItem.id);
  const canZoom = !activePhotoItem.isPhotostrip;
  const showThumbUnderlay =
    !activePhotoItem.isPhotostrip &&
    activePhotoItem.thumbUrl &&
    activePhotoItem.thumbUrl !== displayedSlide.src &&
    previewReadyId !== activePhotoItem.id;

  // Transition transform/opacity styles for outgoing & incoming slide layers
  const transitionMs = effectiveConfig.transitionDurationMs;
  const transitionMode = effectiveConfig.photoTransition;
  const layerTransitionCss =
    isTransitioning && transitionMs > 0
      ? `opacity ${transitionMs}ms ${EASE_OUT_QUART}, transform ${transitionMs}ms ${EASE_OUT_QUART}`
      : 'none';

  const getIncomingLayerStyle = (): React.CSSProperties => {
    if (!isTransitioning || transitionMode === 'none' || transitionMs === 0) {
      return { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' };
    }
    if (!enteringSettled) {
      if (transitionMode === 'slide') {
        return {
          opacity: 0,
          transform: `translate3d(${incomingDirection * 6}%, 0, 0)`,
          transition: 'none',
        };
      }
      if (transitionMode === 'fade-scale') {
        return {
          opacity: 0,
          transform: 'scale(0.965)',
          transition: 'none',
        };
      }
      // crossfade
      return { opacity: 0, transform: 'translate3d(0, 0, 0)', transition: 'none' };
    }
    return {
      opacity: 1,
      transform: 'translate3d(0, 0, 0) scale(1)',
      transition: layerTransitionCss,
    };
  };

  const getOutgoingLayerStyle = (dir: 1 | -1): React.CSSProperties => {
    if (!enteringSettled) {
      return { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)', transition: 'none' };
    }
    if (transitionMode === 'slide') {
      return {
        opacity: 0,
        transform: `translate3d(${dir * -6}%, 0, 0)`,
        transition: layerTransitionCss,
      };
    }
    if (transitionMode === 'fade-scale') {
      return {
        opacity: 0,
        transform: 'scale(0.985)',
        transition: layerTransitionCss,
      };
    }
    return {
      opacity: 0,
      transform: 'translate3d(0, 0, 0)',
      transition: layerTransitionCss,
    };
  };

  // Adaptive surface styling for light vs dark backgrounds
  const controlPillClass = isLightSurface
    ? 'bg-white/78 hover:bg-white/95 border border-black/12 text-[#111114] backdrop-blur-md shadow-[0_6px_22px_rgba(17,17,20,0.08)]'
    : 'bg-black/48 hover:bg-black/70 border border-white/15 text-white backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.28)]';

  const counterSurfaceClass = isLightSurface
    ? 'bg-white/78 border border-black/10 text-[#111114] backdrop-blur-md shadow-[0_6px_22px_rgba(17,17,20,0.07)]'
    : 'bg-black/48 border border-white/14 text-white backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.28)]';

  const mutedTextClass = isLightSurface ? 'text-[#111114]/65' : 'text-white/72';
  const dividerClass = isLightSurface ? 'text-[#111114]/25' : 'text-white/25';

  const downloadBtnStyle: React.CSSProperties | undefined =
    !isLightSurface &&
    theme.isDark &&
    theme.lightboxBg &&
    (effectiveConfig.mode === 'legacy' || effectiveConfig.backdrop.style === 'match-theme')
      ? {
          backgroundColor: theme.accent,
          color: theme.accentText || theme.primaryBtnText,
        }
      : undefined;

  const downloadBtnClass = isLightSurface
    ? 'bg-[#111114] text-white hover:bg-[#111114]/88 shadow-[0_6px_20px_rgba(17,17,20,0.16)]'
    : downloadBtnStyle
      ? 'hover:opacity-92 shadow-[0_8px_24px_rgba(0,0,0,0.28)]'
      : 'bg-white text-[#111114] hover:bg-white/90 shadow-[0_8px_24px_rgba(0,0,0,0.28)]';

  const chromeVisibilityClass = controlsVisible
    ? 'opacity-100 translate-y-0'
    : 'opacity-0 pointer-events-none';

  const handleChromeMouseEnter = () => {
    chromeHoveredRef.current = true;
    clearAutoHideTimer();
    setControlsVisible(true);
  };

  const handleChromeMouseLeave = () => {
    chromeHoveredRef.current = false;
    scheduleAutoHide();
  };

  const handleChromeFocusCapture = () => {
    setControlsVisible(true);
    if (keyboardFocusActiveRef.current) {
      clearAutoHideTimer();
    }
  };

  const handleChromeBlurCapture = (e: React.FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      keyboardFocusActiveRef.current = false;
      scheduleAutoHide();
    }
  };

  const handleStageMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (zoomScale <= 1 || e.button !== 0) return;
    e.preventDefault();
    setIsDraggingPan(true);
    panStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };

  const handleStageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isDraggingPan && panStartRef.current && zoomScale > 1) {
      const stageRect = stageRef.current?.getBoundingClientRect();
      const dx = e.clientX - panStartRef.current.clientX;
      const dy = e.clientY - panStartRef.current.clientY;
      setPan({
        x: clampLightboxPan(panStartRef.current.panX + dx, stageRect?.width || window.innerWidth, zoomScale),
        y: clampLightboxPan(panStartRef.current.panY + dy, stageRect?.height || window.innerHeight, zoomScale),
      });
      return;
    }

    if (effectiveConfig.autoHideControls) {
      keyboardFocusActiveRef.current = false;
      revealControls();
    }
  };

  const handleStageMouseUp = () => {
    if (isDraggingPan) {
      setIsDraggingPan(false);
      panStartRef.current = null;
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && canZoom) {
      const dist = getTouchDistance(e.touches[0], e.touches[1]);
      pinchStartRef.current = { dist: Math.max(1, dist), scale: zoomScaleRef.current };
      touchStartRef.current = null;
      panStartRef.current = null;
      return;
    }
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      if (zoomScaleRef.current > 1) {
        panStartRef.current = {
          clientX: touch.clientX,
          clientY: touch.clientY,
          panX: panRef.current.x,
          panY: panRef.current.y,
        };
        touchStartRef.current = null;
      } else {
        touchStartRef.current = {
          x: touch.clientX,
          y: touch.clientY,
          time: Date.now(),
        };
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartRef.current && canZoom) {
      const dist = getTouchDistance(e.touches[0], e.touches[1]);
      const nextScale = clampLightboxZoom(
        pinchStartRef.current.scale * (dist / pinchStartRef.current.dist),
      );
      setZoomScale(nextScale);
      if (nextScale === 1) {
        setPan({ x: 0, y: 0 });
      }
      return;
    }
    if (e.touches.length === 1 && zoomScaleRef.current > 1 && panStartRef.current) {
      const touch = e.touches[0];
      const stageRect = stageRef.current?.getBoundingClientRect();
      const dx = touch.clientX - panStartRef.current.clientX;
      const dy = touch.clientY - panStartRef.current.clientY;
      setPan({
        x: clampLightboxPan(
          panStartRef.current.panX + dx,
          stageRect?.width || window.innerWidth,
          zoomScaleRef.current,
        ),
        y: clampLightboxPan(
          panStartRef.current.panY + dy,
          stageRect?.height || window.innerHeight,
          zoomScaleRef.current,
        ),
      });
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchStartRef.current = null;
    }
    if (e.touches.length === 0) {
      panStartRef.current = null;
    }

    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || zoomScaleRef.current > 1) return;

    const changed = e.changedTouches[0];
    if (!changed) return;
    const dx = changed.clientX - start.x;
    const dy = changed.clientY - start.y;

    // Horizontal swipe navigation when not zoomed
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      if (dx < 0) goNext();
      else goPrev();
      return;
    }

    // Ignore taps on buttons
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('button, a')) return;

    // Double-tap to zoom / single tap to restore or toggle controls
    if (Math.abs(dx) < 12 && Math.abs(dy) < 12 && Date.now() - start.time < 320) {
      const now = Date.now();
      if (canZoom && now - lastTapTimeRef.current < 280) {
        lastTapTimeRef.current = 0;
        toggleZoom();
        return;
      }
      lastTapTimeRef.current = now;
      if (effectiveConfig.autoHideControls) {
        if (!controlsVisible) {
          revealControls();
        } else {
          setControlsVisible(false);
          clearAutoHideTimer();
        }
      }
    }
  };

  const blurredBgUrl =
    !activePhotoItem.isPhotostrip
      ? displayedSlide.src || activePhotoItem.thumbUrl || ''
      : activePhotoItem.stripFrames?.[0] || '';

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Viewing ${currentItem.filename}`}
      data-testid="gallery-lightbox"
      data-viewer-mode={effectiveConfig.mode}
      data-viewer-bg={effectiveConfig.backdrop.style}
      data-viewer-surface={isLightSurface ? 'light' : 'dark'}
      data-viewer-transition={effectiveConfig.photoTransition}
      data-controls-visible={controlsVisible ? 'true' : 'false'}
      data-zoom={zoomScale > 1 ? String(Number(zoomScale.toFixed(2))) : '1'}
      className={`${isLightSurface ? 'text-[#111114]' : 'pc-surface-dark text-white'} fixed inset-0 z-[70] flex flex-col select-none overflow-hidden overscroll-contain touch-none`}
      onMouseMove={handleStageMouseMove}
      onMouseUp={handleStageMouseUp}
      onMouseLeave={handleStageMouseUp}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Backdrop layer (Solid Theme / Pure Black / Pure White / Blurred Current Photo) */}
      <div
        ref={backdropRef}
        onClick={handleRequestClose}
        style={{ backgroundColor: effectiveConfig.backdrop.backgroundColor }}
        className="absolute inset-0 overflow-hidden"
        aria-hidden="true"
      >
        {effectiveConfig.backdrop.useBlurredPhoto && blurredBgUrl && (
          <>
            {outgoingSlide && !outgoingSlide.item.isPhotostrip && (
              <img
                src={outgoingSlide.src || outgoingSlide.item.thumbUrl}
                alt=""
                referrerPolicy="no-referrer"
                style={{
                  filter: `blur(${effectiveConfig.backdrop.blurIntensityPx}px)`,
                  transform: 'scale(1.16)',
                  opacity: enteringSettled ? 0 : 1,
                  transition:
                    transitionMs > 0 ? `opacity ${transitionMs}ms ${EASE_OUT_QUART}` : 'none',
                }}
                className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
              />
            )}
            <img
              data-testid="lightbox-blurred-backdrop"
              src={blurredBgUrl}
              alt=""
              referrerPolicy="no-referrer"
              style={{
                filter: `blur(${effectiveConfig.backdrop.blurIntensityPx}px)`,
                transform: 'scale(1.16)',
                opacity: enteringSettled ? 1 : 0,
                transition:
                  transitionMs > 0 ? `opacity ${transitionMs}ms ${EASE_OUT_QUART}` : 'none',
              }}
              className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
            />
            <div
              style={{
                backgroundColor: `rgba(8, 8, 12, ${effectiveConfig.backdrop.backdropDarknessOpacity})`,
              }}
              className="absolute inset-0 pointer-events-none"
            />
          </>
        )}
      </div>

      {/* Minimal Floating Top Controls */}
      <div
        ref={chromeTopRef}
        data-lightbox-chrome="true"
        onMouseEnter={handleChromeMouseEnter}
        onMouseLeave={handleChromeMouseLeave}
        onFocusCapture={handleChromeFocusCapture}
        onBlurCapture={handleChromeBlurCapture}
        style={{
          paddingLeft: 'max(0.75rem, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(0.75rem, env(safe-area-inset-right, 0px))',
          paddingTop: 'max(0.75rem, env(safe-area-inset-top, 0px))',
        }}
        className={`absolute top-0 inset-x-0 z-30 flex items-center justify-between gap-2 sm:gap-3 sm:px-6 pb-3 pointer-events-none transition-opacity duration-300 ${chromeVisibilityClass}`}
      >
        {/* Clean Counter & Subtle Filename Pill */}
        <div
          className={`pointer-events-auto inline-flex items-center gap-2.5 min-w-0 max-w-[44vw] sm:max-w-[38vw] h-11 sm:h-10 px-3 sm:px-3.5 rounded-full ${counterSurfaceClass}`}
        >
          <span
            data-testid="lightbox-counter"
            className="text-[12.5px] font-medium tabular-nums shrink-0 tracking-[0.02em]"
          >
            {safeIndex + 1} / {total}
          </span>
          <span className={`hidden sm:inline ${dividerClass}`} aria-hidden="true">
            ·
          </span>
          <p className={`hidden sm:block text-[12.5px] truncate ${mutedTextClass}`}>
            {currentItem.filename}
          </p>
        </div>

        {/* Right Floating Action Bar (Secondary actions move to bottom dock below 480px to prevent 320px crowding) */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          {!isCompactMobile && canZoom && (
            <button
              type="button"
              onClick={toggleZoom}
              aria-label={zoomScale > 1 ? 'Reset zoom' : 'Zoom in photograph'}
              aria-pressed={zoomScale > 1}
              data-testid="lightbox-zoom-toggle"
              className={`h-10 ${zoomScale > 1 ? 'px-3 gap-1.5' : 'w-10'} rounded-full inline-flex items-center justify-center text-[12px] font-medium transition-colors cursor-pointer ${controlPillClass}`}
            >
              {zoomScale > 1 ? (
                <>
                  <ZoomOut className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  <span className="tabular-nums hidden sm:inline">{zoomScale.toFixed(1)}×</span>
                </>
              ) : (
                <ZoomIn className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          )}

          {!isCompactMobile && total > 1 && (
            <button
              type="button"
              onClick={() => {
                if (onLaunchSlideshow) {
                  onLaunchSlideshow(safeIndex);
                } else {
                  setSlideshowPlaying((p) => !p);
                }
              }}
              aria-label={
                onLaunchSlideshow
                  ? 'Start fullscreen slideshow from this photo'
                  : slideshowPlaying
                    ? 'Pause slideshow'
                    : 'Play slideshow'
              }
              aria-pressed={onLaunchSlideshow ? undefined : slideshowPlaying}
              data-testid="lightbox-slideshow-toggle"
              className={`h-10 px-3 sm:px-3.5 rounded-full text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${controlPillClass}`}
            >
              {!onLaunchSlideshow && slideshowPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden md:inline">Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden md:inline">Slideshow</span>
                </>
              )}
            </button>
          )}

          {!isCompactMobile && onShare && (
            <button
              type="button"
              onClick={onShare}
              aria-label="Share gallery"
              data-testid="lightbox-share-btn"
              className={`h-10 w-10 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${controlPillClass}`}
            >
              <Share2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}

          {onToggleFavorite && (
            <button
              type="button"
              onClick={() => {
                if (!isFav && !reducedMotion) {
                  setHeartPopping(true);
                  if (heartTimerRef.current !== null) {
                    window.clearTimeout(heartTimerRef.current);
                  }
                  heartTimerRef.current = window.setTimeout(() => {
                    heartTimerRef.current = null;
                    setHeartPopping(false);
                  }, 280);
                }
                onToggleFavorite(currentItem.id);
              }}
              aria-label={
                isFav
                  ? `Remove ${currentItem.filename} from favorites`
                  : `Favorite ${currentItem.filename}`
              }
              aria-pressed={isFav}
              data-testid="lightbox-favorite-btn"
              className={`h-11 w-11 sm:h-10 sm:w-auto sm:px-3 rounded-full text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${controlPillClass}`}
            >
              <Heart
                className={`w-4 h-4 ${heartPopping ? 'pc-heart-pop' : ''}`}
                strokeWidth={1.75}
                fill={isFav ? theme.accent : 'none'}
                stroke={isFav ? theme.accent : isLightSurface ? '#111114' : '#FFFFFF'}
                aria-hidden="true"
              />
              <span className="hidden lg:inline">{isFav ? 'Favorited' : 'Favorite'}</span>
            </button>
          )}

          {allowIndividualDownload && onDownloadSingle && (
            <button
              type="button"
              onClick={() => void onDownloadSingle(currentItem)}
              aria-label={`Download original ${currentItem.filename}`}
              data-testid="lightbox-download-btn"
              style={downloadBtnStyle}
              className={`h-11 w-11 sm:h-10 sm:w-auto sm:px-3.5 rounded-full text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${downloadBtnClass}`}
            >
              <Download className="w-4 h-4 sm:w-3.5 sm:h-3.5" strokeWidth={1.8} aria-hidden="true" />
              <span className="hidden sm:inline">Download</span>
            </button>
          )}

          <button
            ref={closeBtnRef}
            type="button"
            onClick={handleRequestClose}
            aria-label="Close photo viewer"
            data-testid="lightbox-close-btn"
            className={`w-11 h-11 sm:w-10 sm:h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${controlPillClass}`}
          >
            <X className="w-4.5 h-4.5" strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Compact Mobile Bottom Action Pill (< 480px) — keeps 320px–430px top bar uncluttered with 44px targets */}
      {isCompactMobile && (canZoom || total > 1 || onShare) && (
        <div
          data-lightbox-chrome="true"
          style={{
            bottom: 'max(0.875rem, env(safe-area-inset-bottom, 0px))',
          }}
          className={`absolute left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 transition-opacity duration-300 ${chromeVisibilityClass}`}
        >
          {canZoom && (
            <button
              type="button"
              onClick={toggleZoom}
              aria-label={zoomScale > 1 ? 'Reset zoom' : 'Zoom in photograph'}
              aria-pressed={zoomScale > 1}
              data-testid="lightbox-zoom-toggle"
              className={`h-11 ${zoomScale > 1 ? 'px-3.5 gap-1.5' : 'w-11'} rounded-full inline-flex items-center justify-center text-[12px] font-medium transition-colors cursor-pointer ${controlPillClass}`}
            >
              {zoomScale > 1 ? (
                <>
                  <ZoomOut className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  <span className="tabular-nums">{zoomScale.toFixed(1)}×</span>
                </>
              ) : (
                <ZoomIn className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          )}

          {total > 1 && (
            <button
              type="button"
              onClick={() => {
                if (onLaunchSlideshow) {
                  onLaunchSlideshow(safeIndex);
                } else {
                  setSlideshowPlaying((p) => !p);
                }
              }}
              aria-label={
                onLaunchSlideshow
                  ? 'Start fullscreen slideshow from this photo'
                  : slideshowPlaying
                    ? 'Pause slideshow'
                    : 'Play slideshow'
              }
              aria-pressed={onLaunchSlideshow ? undefined : slideshowPlaying}
              data-testid="lightbox-slideshow-toggle"
              className={`h-11 px-4 rounded-full text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${controlPillClass}`}
            >
              {!onLaunchSlideshow && slideshowPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Slideshow</span>
                </>
              )}
            </button>
          )}

          {onShare && (
            <button
              type="button"
              onClick={onShare}
              aria-label="Share gallery"
              data-testid="lightbox-share-btn"
              className={`h-11 w-11 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${controlPillClass}`}
            >
              <Share2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Main Uncropped Photo Stage */}
      <div
        ref={stageRef}
        className={`relative z-10 flex-1 flex items-center justify-center px-3 sm:px-16 pt-16 ${
          isCompactMobile
            ? 'pb-[max(4.5rem,calc(env(safe-area-inset-bottom,0px)+4rem))]'
            : 'pb-[max(1.25rem,env(safe-area-inset-bottom,0px))]'
        } min-h-0`}
        onClick={(e) => {
          if (e.target === e.currentTarget && zoomScale <= 1) {
            handleRequestClose();
          }
        }}
      >
        {/* Minimal Floating Previous Arrow */}
        {total > 1 && (
          <button
            type="button"
            onClick={goPrev}
            onMouseEnter={handleChromeMouseEnter}
            onMouseLeave={handleChromeMouseLeave}
            onFocus={handleChromeFocusCapture}
            aria-label="Previous photograph"
            data-testid="lightbox-prev-btn"
            className={`absolute left-[max(0.75rem,env(safe-area-inset-left,0px))] sm:left-6 z-30 w-11 h-11 rounded-full flex items-center justify-center transition-all duration-300 cursor-pointer ${controlPillClass} ${
              controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            <ChevronLeft className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}

        {/* Double-Buffered Media Frame */}
        <div
          ref={mediaFrameRef}
          onMouseDown={handleStageMouseDown}
          onDoubleClick={(e) => {
            e.stopPropagation();
            toggleZoom();
          }}
          style={{
            cursor: zoomScale > 1 ? (isDraggingPan ? 'grabbing' : 'grab') : canZoom ? 'zoom-in' : 'default',
          }}
          className="relative flex items-center justify-center w-full h-full max-h-[calc(100svh-112px)] max-w-[calc(100vw-24px)] sm:max-w-[calc(100vw-156px)]"
        >
          {/* Outgoing Photograph Layer (during smooth double-buffered transitions) */}
          {outgoingSlide && (
            <div
              key={`out-${outgoingSlide.key}`}
              style={getOutgoingLayerStyle(outgoingSlide.direction)}
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center pointer-events-none"
            >
              {outgoingSlide.item.isPhotostrip && outgoingSlide.item.stripFrames?.length ? (
                <div className="h-[78svh] max-h-[calc(100svh-112px)] aspect-[1/3]">
                  <PhotostripFrame
                    frames={outgoingSlide.item.stripFrames}
                    caption={outgoingSlide.item.stripCaption || eventName}
                    alt=""
                    brandName={businessName}
                    className="h-full w-auto mx-auto"
                  />
                </div>
              ) : (
                <img
                  src={outgoingSlide.src}
                  alt=""
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="max-h-[calc(100svh-112px)] max-w-full w-auto h-auto object-contain select-none"
                />
              )}
            </div>
          )}

          {/* Active Sharp Foreground Photograph Layer */}
          <div
            key={displayedSlide.key}
            style={getIncomingLayerStyle()}
            className="relative flex items-center justify-center max-h-full max-w-full"
          >
            <div
              style={{
                transform:
                  zoomScale > 1
                    ? `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoomScale})`
                    : 'translate3d(0, 0, 0) scale(1)',
                transition: isDraggingPan
                  ? 'none'
                  : reducedMotion
                    ? 'none'
                    : `transform 240ms ${EASE_OUT_QUART}`,
              }}
              className="relative flex items-center justify-center max-h-[calc(100svh-112px)] max-w-full will-change-transform"
            >
              {activePhotoItem.isPhotostrip && activePhotoItem.stripFrames?.length ? (
                <div className="h-[78svh] max-h-[calc(100svh-112px)] aspect-[1/3]">
                  <PhotostripFrame
                    frames={activePhotoItem.stripFrames}
                    caption={activePhotoItem.stripCaption || eventName}
                    alt={activePhotoItem.filename}
                    brandName={businessName}
                    className="h-full w-auto mx-auto"
                  />
                </div>
              ) : (
                <>
                  {showThumbUnderlay && (
                    <img
                      src={activePhotoItem.thumbUrl}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none"
                    />
                  )}
                  <img
                    data-testid="lightbox-active-image"
                    src={displayedSlide.src}
                    alt={activePhotoItem.filename}
                    referrerPolicy="no-referrer"
                    decoding="async"
                    fetchPriority="high"
                    draggable={false}
                    onLoad={() => setPreviewReadyId(activePhotoItem.id)}
                    onError={(e) => {
                      const img = e.currentTarget;
                      const fallback =
                        activePhotoItem.fallbackPreviewUrl || activePhotoItem.thumbUrl || '';
                      if (fallback && img.src !== fallback) {
                        img.src = fallback;
                      }
                    }}
                    className={`max-h-[calc(100svh-112px)] max-w-[calc(100vw-24px)] sm:max-w-[calc(100vw-156px)] w-auto h-auto object-contain select-none ${
                      isStudioMode && isLightSurface
                        ? 'shadow-[0_18px_54px_rgba(17,17,20,0.12)]'
                        : ''
                    }`}
                  />
                </>
              )}
            </div>
          </div>
        </div>

        {/* Minimal Floating Next Arrow */}
        {total > 1 && (
          <button
            type="button"
            onClick={goNext}
            onMouseEnter={handleChromeMouseEnter}
            onMouseLeave={handleChromeMouseLeave}
            onFocus={handleChromeFocusCapture}
            aria-label="Next photograph"
            data-testid="lightbox-next-btn"
            className={`absolute right-[max(0.75rem,env(safe-area-inset-right,0px))] sm:right-6 z-30 w-11 h-11 rounded-full flex items-center justify-center transition-all duration-300 cursor-pointer ${controlPillClass} ${
              controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            <ChevronRight className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Subtle Internal Slideshow Status Indicator (only if internal fallback slideshow is active) */}
      {slideshowPlaying && total > 1 && (
        <div
          aria-live="polite"
          className={`relative z-20 pb-[max(1rem,env(safe-area-inset-bottom))] flex items-center justify-center text-[12px] ${mutedTextClass}`}
        >
          <span>Slideshow playing · Advances every 4 seconds</span>
        </div>
      )}
    </div>
  );
}
