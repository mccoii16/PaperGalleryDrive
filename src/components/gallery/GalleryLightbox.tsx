import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Heart,
  Pause,
  Play,
  X,
} from 'lucide-react';
import type { PublicGalleryMediaItem } from '../../types/gallery';
import {
  computeLightboxTargetRect,
  type ResolvedGalleryTheme,
} from '../../utils/galleryGridUtils';
import { PhotostripFrame, SafeImage } from '../SafeImage';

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
  onChangeIndex: (nextIndex: number) => void;
  onLaunchSlideshow?: (startIndex: number) => void;
  onCloseComplete: (lastItemId: string) => void;
  onToggleFavorite?: (mediaId: string) => void;
  onDownloadSingle?: (item: PublicGalleryMediaItem) => Promise<void> | void;
}

const SLIDESHOW_INTERVAL_MS = 4000;
const EASE_OUT_QUART = 'cubic-bezier(0.22, 1, 0.36, 1)';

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
  onChangeIndex,
  onLaunchSlideshow,
  onCloseComplete,
  onToggleFavorite,
  onDownloadSingle,
}: GalleryLightboxProps) {
  const safeIndex = Math.max(0, Math.min(items.length - 1, activeIndex));
  const currentItem = items[safeIndex] || null;

  const [slideshowPlaying, setSlideshowPlaying] = useState(initialSlideshow);
  const [closing, setClosing] = useState(false);
  const [previewLoadedId, setPreviewLoadedId] = useState<string | null>(null);
  const [heartPopping, setHeartPopping] = useState(false);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const chromeRef = useRef<HTMLDivElement | null>(null);
  const mediaFrameRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const touchStartX = useRef<number | null>(null);
  const hasPlayedOpenAnim = useRef(false);
  const closingRef = useRef(false);

  const total = items.length;

  // Lock background scroll while lightbox is mounted
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Move initial focus inside dialog
  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  // Preload neighbor images for smooth navigation & slideshow crossfade
  useEffect(() => {
    if (total <= 1) return;
    const neighbors = [(safeIndex + 1) % total, (safeIndex - 1 + total) % total];
    const imgs: HTMLImageElement[] = [];
    for (const idx of neighbors) {
      const target = items[idx];
      if (!target?.previewUrl) continue;
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.src = target.previewUrl;
      imgs.push(img);
    }
    return () => {
      imgs.length = 0;
    };
  }, [safeIndex, items, total]);

  // Expand from clicked tile's real screen bounds over 420ms via Web Animations API
  useLayoutEffect(() => {
    if (hasPlayedOpenAnim.current || reducedMotion || !currentItem) return;
    hasPlayedOpenAnim.current = true;

    const frame = mediaFrameRef.current;
    const backdrop = backdropRef.current;
    const chrome = chromeRef.current;

    if (backdrop && typeof backdrop.animate === 'function') {
      backdrop.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 280,
        easing: EASE_OUT_QUART,
        fill: 'both',
      });
    }

    if (chrome && typeof chrome.animate === 'function') {
      chrome.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 260,
        delay: 110,
        easing: EASE_OUT_QUART,
        fill: 'both',
      });
    }

    if (frame && originRect && typeof frame.animate === 'function') {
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
    }
  }, [originRect, reducedMotion, currentItem]);

  const handleRequestClose = useCallback(() => {
    if (closingRef.current || !currentItem) return;
    closingRef.current = true;
    setSlideshowPlaying(false);
    setClosing(true);

    const lastId = currentItem.id;
    if (reducedMotion) {
      onCloseComplete(lastId);
      return;
    }

    const frame = mediaFrameRef.current;
    const backdrop = backdropRef.current;
    const chrome = chromeRef.current;

    // Look up the live DOM tile for the currently viewed photo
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

    if (chrome && typeof chrome.animate === 'function') {
      chrome.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 160,
        easing: EASE_OUT_QUART,
        fill: 'forwards',
      });
    }

    if (backdrop && typeof backdrop.animate === 'function') {
      backdrop.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 300,
        easing: EASE_OUT_QUART,
        fill: 'forwards',
      });
    }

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
          duration: 320,
          easing: EASE_OUT_QUART,
          fill: 'forwards',
        },
      );
      anim.onfinish = () => onCloseComplete(lastId);
      anim.oncancel = () => onCloseComplete(lastId);
      return;
    }

    // Fallback fade if tile has unmounted or scrolled out of view
    if (frame && typeof frame.animate === 'function') {
      const anim = frame.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 240,
        easing: EASE_OUT_QUART,
        fill: 'forwards',
      });
      anim.onfinish = () => onCloseComplete(lastId);
      anim.oncancel = () => onCloseComplete(lastId);
      return;
    }

    window.setTimeout(() => onCloseComplete(lastId), 240);
  }, [currentItem, onCloseComplete, reducedMotion]);

  const goPrev = useCallback(() => {
    if (total <= 1) return;
    onChangeIndex((safeIndex - 1 + total) % total);
  }, [onChangeIndex, safeIndex, total]);

  const goNext = useCallback(() => {
    if (total <= 1) return;
    onChangeIndex((safeIndex + 1) % total);
  }, [onChangeIndex, safeIndex, total]);

  // Slideshow 4-second interval with automatic pause when tab becomes hidden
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
          onChangeIndex((safeIndex + 1) % total);
        }, SLIDESHOW_INTERVAL_MS);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        stopTimer();
      } else {
        startTimer();
      }
    };

    startTimer();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      stopTimer();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [slideshowPlaying, closing, safeIndex, total, onChangeIndex]);

  // Keyboard navigation + Escape + strict Tab focus trap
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
      if (e.key === ' ' && total > 1) {
        const activeTag = (document.activeElement?.tagName || '').toLowerCase();
        if (activeTag !== 'button' && activeTag !== 'a') {
          e.preventDefault();
          setSlideshowPlaying((p) => !p);
        }
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = getFocusableElements(dialogRef.current);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || !dialogRef.current.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !dialogRef.current.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [goNext, goPrev, handleRequestClose, total]);

  if (!currentItem) return null;

  const isFav = favoriteSet.has(currentItem.id);
  const showThumbUnderlay =
    !currentItem.isPhotostrip &&
    currentItem.thumbUrl &&
    currentItem.thumbUrl !== currentItem.previewUrl &&
    previewLoadedId !== currentItem.id;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Viewing ${currentItem.filename}`}
      data-testid="gallery-lightbox"
      className="pc-surface-dark fixed inset-0 z-[70] flex flex-col select-none text-white"
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
        const delta = endX - touchStartX.current;
        if (Math.abs(delta) > 44) {
          if (delta < 0) goNext();
          else goPrev();
        }
        touchStartX.current = null;
      }}
    >
      {/* Solid dark backdrop */}
      <div
        ref={backdropRef}
        onClick={handleRequestClose}
        className="absolute inset-0 bg-[#0B0B0F]"
        aria-hidden="true"
      />

      {/* Top Chrome Bar */}
      <div
        ref={chromeRef}
        className="relative z-20 flex items-center justify-between gap-4 px-4 sm:px-6 h-16 border-b border-white/10 shrink-0"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span
            data-testid="lightbox-counter"
            className="text-[13px] font-medium tabular-nums text-white/90 shrink-0"
          >
            {safeIndex + 1} / {total}
          </span>
          <span className="text-white/25" aria-hidden="true">
            ·
          </span>
          <p className="text-[13px] text-white/75 truncate">{currentItem.filename}</p>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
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
              className="h-9 px-3 rounded-lg border border-white/18 bg-white/6 hover:bg-white/14 text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {!onLaunchSlideshow && slideshowPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden sm:inline">Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden sm:inline">Slideshow</span>
                </>
              )}
            </button>
          )}

          {onToggleFavorite && (
            <button
              type="button"
              onClick={() => {
                if (!isFav && !reducedMotion) {
                  setHeartPopping(true);
                  window.setTimeout(() => setHeartPopping(false), 280);
                }
                onToggleFavorite(currentItem.id);
              }}
              aria-label={
                isFav
                  ? `Remove ${currentItem.filename} from favorites`
                  : `Favorite ${currentItem.filename}`
              }
              aria-pressed={isFav}
              className="h-9 px-3 rounded-lg border border-white/18 bg-white/6 hover:bg-white/14 text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Heart
                className={`w-4 h-4 ${heartPopping ? 'pc-heart-pop' : ''}`}
                strokeWidth={1.75}
                fill={isFav ? theme.accent : 'none'}
                stroke={isFav ? theme.accent : '#FFFFFF'}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">{isFav ? 'Favorited' : 'Favorite'}</span>
            </button>
          )}

          {allowIndividualDownload && onDownloadSingle && (
            <button
              type="button"
              onClick={() => void onDownloadSingle(currentItem)}
              aria-label={`Download original ${currentItem.filename}`}
              className="h-9 px-3.5 rounded-lg bg-white text-[#111114] hover:bg-white/90 text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden sm:inline">Download</span>
            </button>
          )}

          <button
            ref={closeBtnRef}
            type="button"
            onClick={handleRequestClose}
            aria-label="Close photo viewer"
            className="w-10 h-10 rounded-lg hover:bg-white/12 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Main Uncropped Photo Stage */}
      <div
        className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-16 py-6 min-h-0"
        onClick={(e) => {
          if (e.target === e.currentTarget) handleRequestClose();
        }}
      >
        {total > 1 && (
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous photograph"
            className="absolute left-3 sm:left-6 z-20 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 border border-white/16 flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}

        <div
          ref={mediaFrameRef}
          key={currentItem.id}
          className={`relative flex items-center justify-center max-h-[calc(100vh-120px)] max-w-[calc(100vw-32px)] sm:max-w-[calc(100vw-144px)] ${
            !reducedMotion && hasPlayedOpenAnim.current && !closing ? 'pg-lightbox-backdrop-in' : ''
          }`}
        >
          {currentItem.isPhotostrip && currentItem.stripFrames?.length ? (
            <div className="h-[78vh] max-h-[calc(100vh-120px)] aspect-[1/3]">
              <PhotostripFrame
                frames={currentItem.stripFrames}
                caption={currentItem.stripCaption || eventName}
                alt={currentItem.filename}
                brandName={businessName}
                className="h-full w-auto mx-auto"
              />
            </div>
          ) : (
            <div className="relative flex items-center justify-center max-h-[calc(100vh-120px)] max-w-full">
              {showThumbUnderlay && (
                <img
                  src={currentItem.thumbUrl}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                />
              )}
              <SafeImage
                src={currentItem.previewUrl}
                fallbackSrc={currentItem.fallbackPreviewUrl || currentItem.thumbUrl}
                alt={currentItem.filename}
                loading="eager"
                fetchPriority="high"
                onLoad={() => setPreviewLoadedId(currentItem.id)}
                className="max-h-[calc(100vh-120px)] max-w-[calc(100vw-32px)] sm:max-w-[calc(100vw-144px)] w-auto h-auto object-contain select-none"
              />
            </div>
          )}
        </div>

        {total > 1 && (
          <button
            type="button"
            onClick={goNext}
            aria-label="Next photograph"
            className="absolute right-3 sm:right-6 z-20 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 border border-white/16 flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Subtle Slideshow Status Indicator (only while slideshow is playing) */}
      {slideshowPlaying && total > 1 && (
        <div
          aria-live="polite"
          className="relative z-20 pb-4 flex items-center justify-center text-[12px] text-white/70"
        >
          <span>Slideshow playing · Advances every 4 seconds</span>
        </div>
      )}
    </div>
  );
}
