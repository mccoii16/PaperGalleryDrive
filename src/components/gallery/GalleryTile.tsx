import React, { memo, useEffect, useRef, useState } from 'react';
import { Check, Download, Heart } from 'lucide-react';
import type { PublicGalleryMediaItem } from '../../types/gallery';
import {
  computeTileRevealDelayMs,
  getTileFraming,
  type ResolvedGalleryTheme,
} from '../../utils/galleryGridUtils';
import {
  computeBatchStaggerDelayMs,
  type ResolvedGalleryMotion,
} from '../../utils/galleryMotion';
import { getNormalizedAspectRatio } from '../../utils/masonryLayout';
import { sharedGalleryObserver } from '../../utils/sharedIntersectionObserver';
import { PhotostripFrame, SafeImage } from '../SafeImage';

interface GalleryTileProps {
  item: PublicGalleryMediaItem;
  index: number;
  eventName: string;
  businessName: string;
  theme: ResolvedGalleryTheme;
  isFavorite: boolean;
  isSelected: boolean;
  selectionMode: boolean;
  allowIndividualDownload: boolean;
  reducedMotion: boolean;
  animatedIdsRef: React.MutableRefObject<Set<string>>;
  onOpen: (index: number, originRect: DOMRect | null) => void;
  onToggleSelect: (mediaId: string) => void;
  onToggleFavorite?: (mediaId: string) => void;
  onDownloadSingle?: (item: PublicGalleryMediaItem) => Promise<void> | void;
  onNaturalDimensions?: (mediaId: string, width: number, height: number) => void;
  aspectRatioOverride?: string;
  forceContain?: boolean;
  imageFit?: 'fill' | 'fit';
  cornerRadiusPx?: number;
  borderWidthPx?: number;
  borderColor?: string;
  shadowCss?: string;
  exactDimensions?: { widthPx: number; heightPx: number };
  fillHeight?: boolean;
  motion?: ResolvedGalleryMotion;
  galleryReplayKey?: number;
  scrollRoot?: HTMLElement | null;
}

function resolveRevealAnimationClass(
  motion: ResolvedGalleryMotion | undefined,
  index: number,
): string {
  if (!motion || motion.mode !== 'studio') {
    return 'pc-tile-reveal';
  }
  switch (motion.galleryReveal.type) {
    case 'staggered-fade':
      return 'pc-gr-staggered-fade';
    case 'soft-rise':
      return 'pc-gr-soft-rise';
    case 'scale-reveal':
      return 'pc-gr-scale-reveal';
    case 'curtain-reveal':
      return 'pc-gr-curtain-reveal';
    case 'alternating-reveal':
      return index % 2 === 0 ? 'pc-gr-alternating-left' : 'pc-gr-alternating-right';
    default:
      return '';
  }
}

export const GalleryTile = memo(function GalleryTile({
  item,
  index,
  eventName,
  businessName,
  theme,
  isFavorite,
  isSelected,
  selectionMode,
  allowIndividualDownload,
  reducedMotion,
  animatedIdsRef,
  onOpen,
  onToggleSelect,
  onToggleFavorite,
  onDownloadSingle,
  onNaturalDimensions,
  aspectRatioOverride,
  forceContain = false,
  imageFit = 'fill',
  cornerRadiusPx = 8,
  borderWidthPx = 0,
  borderColor,
  shadowCss,
  exactDimensions,
  fillHeight = false,
  motion,
  galleryReplayKey = 0,
  scrollRoot = null,
}: GalleryTileProps) {
  const figureRef = useRef<HTMLElement | null>(null);
  const lastReplayKeyRef = useRef<number>(galleryReplayKey);
  const heartTimerRef = useRef<number | null>(null);

  const isStudioMotion = motion?.mode === 'studio';
  const revealType = isStudioMotion ? motion.galleryReveal.type : 'legacy';
  const revealDisabled =
    reducedMotion ||
    (isStudioMotion && (!motion.decorativeActive || revealType === 'none'));
  const animateOnce = isStudioMotion ? motion.galleryReveal.once : true;

  const alreadyAnimated = animatedIdsRef.current.has(item.id);
  const [revealState, setRevealState] = useState<'idle' | 'animating' | 'done'>(() =>
    revealDisabled || alreadyAnimated ? 'done' : 'idle',
  );
  const [heartPopping, setHeartPopping] = useState(false);

  useEffect(() => {
    return () => {
      if (heartTimerRef.current !== null) {
        window.clearTimeout(heartTimerRef.current);
      }
    };
  }, []);

  const revealDurationMs = isStudioMotion ? motion.galleryReveal.durationMs : 400;
  const revealDelayMs = isStudioMotion
    ? computeBatchStaggerDelayMs(index, motion.galleryReveal.staggerMs, 420)
    : computeTileRevealDelayMs(index % 6, reducedMotion);

  // Explicit Studio replay: restart reveal on tiles without unmounting the <img>
  useEffect(() => {
    if (lastReplayKeyRef.current === galleryReplayKey) return;
    lastReplayKeyRef.current = galleryReplayKey;
    if (revealDisabled) {
      setRevealState('done');
      return;
    }
    setRevealState('idle');
    const node = figureRef.current;
    if (!node) return;
    const raf = window.requestAnimationFrame(() => {
      const rect = node.getBoundingClientRect();
      const rootRect = scrollRoot
        ? scrollRoot.getBoundingClientRect()
        : { top: 0, bottom: window.innerHeight || 900 };
      const inView = rect.bottom >= rootRect.top - 40 && rect.top <= rootRect.bottom + 80;
      if (inView) {
        animatedIdsRef.current.add(item.id);
        setRevealState('animating');
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [galleryReplayKey, revealDisabled, item.id, animatedIdsRef, scrollRoot]);

  // Pooled IntersectionObserver (1 shared observer per scrollRoot instead of 1 per tile)
  useEffect(() => {
    if (revealDisabled) {
      setRevealState('done');
      return;
    }

    if (animateOnce && animatedIdsRef.current.has(item.id) && revealState !== 'animating') {
      setRevealState('done');
      return;
    }

    const node = figureRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      animatedIdsRef.current.add(item.id);
      setRevealState('done');
      return;
    }

    if (animateOnce) {
      return sharedGalleryObserver.observeOnce(
        node,
        () => {
          animatedIdsRef.current.add(item.id);
          setRevealState('animating');
        },
        {
          root: scrollRoot,
          threshold: 0.02,
          rootMargin: '60px 0px',
          safetyTimeoutMs: 1800,
        },
      );
    }

    // Repeat-on-scroll mode (optional Studio setting)
    let settled = false;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            settled = true;
            animatedIdsRef.current.add(item.id);
            setRevealState('animating');
            return;
          } else if (settled) {
            setRevealState('idle');
          }
        }
      },
      {
        root: scrollRoot,
        threshold: 0.02,
        rootMargin: '60px 0px',
      },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [item.id, revealDisabled, animateOnce, animatedIdsRef, scrollRoot, galleryReplayKey]);

  // Settle animating state to done after animation completes so future state updates never re-trigger
  useEffect(() => {
    if (revealState !== 'animating') return;
    const timer = window.setTimeout(
      () => setRevealState('done'),
      revealDelayMs + revealDurationMs + 80,
    );
    return () => window.clearTimeout(timer);
  }, [revealState, revealDelayMs, revealDurationMs]);

  const isStrip = Boolean(item.isPhotostrip);
  const hasStripFrames = isStrip && Boolean(item.stripFrames && item.stripFrames.length > 0);
  const framing = getTileFraming(item);
  const naturalAspectRatio = getNormalizedAspectRatio(item.width, item.height, isStrip);
  const revealAnimClass =
    revealState === 'animating' ? resolveRevealAnimationClass(motion, index) : '';

  const handleOpenClick = () => {
    if (selectionMode) {
      onToggleSelect(item.id);
      return;
    }
    const rect = figureRef.current?.getBoundingClientRect() ?? null;
    onOpen(index, rect);
  };

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onToggleFavorite) return;
    if (!isFavorite && !reducedMotion) {
      setHeartPopping(true);
      if (heartTimerRef.current !== null) {
        window.clearTimeout(heartTimerRef.current);
      }
      heartTimerRef.current = window.setTimeout(() => {
        heartTimerRef.current = null;
        setHeartPopping(false);
      }, 280);
    }
    onToggleFavorite(item.id);
  };

  const handleDownloadClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onDownloadSingle) return;
    void onDownloadSingle(item);
  };

  const useContain = isStrip || forceContain || imageFit === 'fit';
  const stretchToContainer = Boolean(exactDimensions) || fillHeight;

  return (
    <figure
      ref={figureRef}
      data-photo-tile-id={item.id}
      data-testid="gallery-photo-tile"
      data-aspect-ratio={naturalAspectRatio.toFixed(3)}
      data-image-fit={useContain ? 'fit' : 'fill'}
      data-reveal-type={isStudioMotion ? revealType : 'legacy'}
      data-reveal-state={revealState}
      className={`pc-tile group relative overflow-hidden ${stretchToContainer ? 'h-full' : ''} ${revealAnimClass}`}
      style={{
        width: exactDimensions ? `${exactDimensions.widthPx}px` : undefined,
        height: exactDimensions ? `${exactDimensions.heightPx}px` : undefined,
        flex: exactDimensions ? '0 0 auto' : undefined,
        borderRadius: `${cornerRadiusPx}px`,
        backgroundColor: hasStripFrames
          ? 'transparent'
          : imageFit === 'fit'
            ? theme.surfaceBg
            : theme.tilePlaceholderBg,
        border:
          borderWidthPx > 0
            ? `${borderWidthPx}px solid ${borderColor || theme.borderSubtle}`
            : undefined,
        boxShadow: shadowCss || undefined,
        opacity: revealState === 'idle' ? 0 : undefined,
        animationDuration: revealState === 'animating' ? `${revealDurationMs}ms` : undefined,
        animationDelay: revealState === 'animating' ? `${revealDelayMs}ms` : undefined,
        outline: isSelected ? `2px solid ${theme.selectedAccent || theme.accent}` : undefined,
        outlineOffset: isSelected ? '2px' : undefined,
      }}
    >
      {/* Primary clickable trigger opens the lightbox (or toggles selection in selectionMode) */}
      <button
        type="button"
        data-tile-trigger="true"
        onClick={handleOpenClick}
        aria-label={
          selectionMode
            ? isSelected
              ? `Deselect ${item.filename}`
              : `Select ${item.filename}`
            : `View photograph ${item.filename}`
        }
        className={`block w-full ${stretchToContainer ? 'h-full' : ''} text-left cursor-pointer focus-visible:outline-offset-[-2px]`}
      >
        {hasStripFrames && item.stripFrames ? (
          <div className={`w-full ${stretchToContainer ? 'h-full' : ''} overflow-hidden`}>
            <div className="pc-tile-img w-full h-full">
              <PhotostripFrame
                frames={item.stripFrames}
                caption={item.stripCaption || eventName}
                alt={item.filename}
                brandName={businessName}
              />
            </div>
          </div>
        ) : (
          <div
            style={
              stretchToContainer
                ? undefined
                : { aspectRatio: aspectRatioOverride || String(naturalAspectRatio) }
            }
            className={`w-full ${stretchToContainer ? 'h-full' : ''} overflow-hidden`}
          >
            <SafeImage
              src={item.thumbUrl}
              fallbackSrc={item.fallbackThumbUrl}
              alt={item.filename}
              loading={index < 12 ? 'eager' : 'lazy'}
              fetchPriority={index < 5 ? 'high' : 'auto'}
              onLoad={(e) => {
                const img = e.currentTarget;
                if (
                  onNaturalDimensions &&
                  img.naturalWidth > 0 &&
                  img.naturalHeight > 0 &&
                  (!item.width || !item.height)
                ) {
                  onNaturalDimensions(item.id, img.naturalWidth, img.naturalHeight);
                }
              }}
              className={`pc-tile-img block w-full h-full ${
                useContain
                  ? isStrip || forceContain
                    ? 'object-contain bg-white'
                    : 'object-contain'
                  : 'object-cover'
              }`}
              style={{
                objectPosition: framing.objectPosition,
              }}
            />
          </div>
        )}
      </button>

      {/* Optional subtle dark hover overlay (Studio Hover Effects) */}
      {isStudioMotion && motion.hoverEffect === 'subtle-dark-overlay' && (
        <div
          aria-hidden="true"
          className="pc-tile-dark-veil absolute inset-0 z-[4]"
        />
      )}

      {/* Subtle top hover scrim so stationary action buttons remain clear on bright photographs */}
      <div
        aria-hidden="true"
        className="pc-tile-scrim absolute inset-0 z-[5] pointer-events-none"
      />

      {/* Multi-select checkbox overlay (top-left) when active */}
      {(selectionMode || isSelected) && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSelect(item.id);
          }}
          aria-label={isSelected ? `Deselect ${item.filename}` : `Select ${item.filename}`}
          aria-pressed={isSelected}
          style={{
            backgroundColor: isSelected ? theme.accent : 'rgba(17, 17, 20, 0.68)',
            borderColor: isSelected ? theme.accent : 'rgba(255, 255, 255, 0.9)',
            color: isSelected ? theme.accentText || theme.primaryBtnText : '#FFFFFF',
          }}
          className="absolute top-2.5 left-2.5 z-10 w-8 h-8 rounded-full border flex items-center justify-center transition-colors cursor-pointer"
        >
          {isSelected && <Check className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />}
        </button>
      )}

      {/* Top-right white circular Favorite & Download buttons */}
      {(onToggleFavorite || (allowIndividualDownload && onDownloadSingle)) && (
        <div
          data-pinned={isFavorite ? 'true' : 'false'}
          className="pc-tile-actions absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5"
        >
          {onToggleFavorite && (
            <button
              type="button"
              onClick={handleFavoriteClick}
              aria-label={
                isFavorite
                  ? `Remove ${item.filename} from favorites`
                  : `Favorite ${item.filename}`
              }
              aria-pressed={isFavorite}
              className="w-9 h-9 sm:w-8 sm:h-8 rounded-full bg-white/95 text-[#111114] shadow-[0_2px_8px_rgba(17,17,20,0.18)] flex items-center justify-center hover:bg-white transition-colors duration-150 cursor-pointer"
            >
              <Heart
                className={`w-4 h-4 ${heartPopping ? 'pc-heart-pop' : ''}`}
                strokeWidth={1.75}
                fill={isFavorite ? theme.accent : 'none'}
                stroke={isFavorite ? theme.accent : '#111114'}
                aria-hidden="true"
              />
            </button>
          )}

          {allowIndividualDownload && onDownloadSingle && (
            <button
              type="button"
              onClick={handleDownloadClick}
              aria-label={`Download ${item.filename}`}
              className="w-9 h-9 sm:w-8 sm:h-8 rounded-full bg-white/95 text-[#111114] shadow-[0_2px_8px_rgba(17,17,20,0.18)] flex items-center justify-center hover:bg-white transition-colors duration-150 cursor-pointer"
            >
              <Download className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </figure>
  );
});
