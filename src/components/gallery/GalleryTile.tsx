import React, { useEffect, useRef, useState } from 'react';
import { Check, Download, Heart } from 'lucide-react';
import type { PublicGalleryMediaItem } from '../../types/gallery';
import {
  computeTileRevealDelayMs,
  getTileFraming,
  type ResolvedGalleryTheme,
} from '../../utils/galleryGridUtils';
import { getNormalizedAspectRatio } from '../../utils/masonryLayout';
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
}

export function GalleryTile({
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
}: GalleryTileProps) {
  const figureRef = useRef<HTMLElement | null>(null);
  const alreadyAnimated = animatedIdsRef.current.has(item.id);
  const [revealState, setRevealState] = useState<'idle' | 'animating' | 'done'>(() =>
    reducedMotion || alreadyAnimated ? 'done' : 'idle',
  );
  const [heartPopping, setHeartPopping] = useState(false);

  useEffect(() => {
    if (reducedMotion || animatedIdsRef.current.has(item.id)) {
      setRevealState('done');
      return;
    }

    const node = figureRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      animatedIdsRef.current.add(item.id);
      setRevealState('done');
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          animatedIdsRef.current.add(item.id);
          setRevealState('animating');
          observer.disconnect();
        }
      },
      { threshold: 0.02, rootMargin: '60px 0px' },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [item.id, reducedMotion, animatedIdsRef]);

  // Reset animating state to done after animation finishes so future state updates never re-trigger
  useEffect(() => {
    if (revealState !== 'animating') return;
    const delay = computeTileRevealDelayMs(index % 6, reducedMotion);
    const timer = window.setTimeout(() => setRevealState('done'), delay + 430);
    return () => window.clearTimeout(timer);
  }, [revealState, index, reducedMotion]);

  const isStrip = Boolean(item.isPhotostrip);
  const hasStripFrames = isStrip && Boolean(item.stripFrames && item.stripFrames.length > 0);
  const framing = getTileFraming(item);
  const naturalAspectRatio = getNormalizedAspectRatio(item.width, item.height, isStrip);
  const revealDelayMs = computeTileRevealDelayMs(index % 6, reducedMotion);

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
      window.setTimeout(() => setHeartPopping(false), 280);
    }
    onToggleFavorite(item.id);
  };

  const handleDownloadClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onDownloadSingle) return;
    void onDownloadSingle(item);
  };

  return (
    <figure
      ref={figureRef}
      data-photo-tile-id={item.id}
      data-testid="gallery-photo-tile"
      data-aspect-ratio={naturalAspectRatio.toFixed(3)}
      className={`pc-tile group relative rounded-[8px] overflow-hidden ${
        revealState === 'animating' ? 'pc-tile-reveal' : ''
      }`}
      style={{
        backgroundColor: hasStripFrames ? 'transparent' : theme.tilePlaceholderBg,
        opacity: revealState === 'idle' ? 0 : 1,
        animationDelay: revealState === 'animating' ? `${revealDelayMs}ms` : undefined,
        outline: isSelected ? `2px solid ${theme.accent}` : undefined,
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
        className="block w-full text-left cursor-pointer focus-visible:outline-offset-[-2px]"
      >
        {hasStripFrames && item.stripFrames ? (
          <div className="w-full overflow-hidden">
            <div className="pc-tile-img w-full">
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
            style={{ aspectRatio: String(naturalAspectRatio) }}
            className="w-full overflow-hidden"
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
                isStrip ? 'object-contain bg-white' : 'object-cover'
              }`}
              style={{
                objectPosition: framing.objectPosition,
              }}
            />
          </div>
        )}
      </button>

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
            color: '#FFFFFF',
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
}
