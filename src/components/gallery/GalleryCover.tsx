import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { GalleryDesignConfig, PublicGalleryMediaItem } from '../../types/gallery';
import { formatEventDate } from '../../utils/galleryUtils';
import { hasValidEventDate } from '../../utils/galleryGridUtils';
import { SafeImage } from '../SafeImage';

interface GalleryCoverProps {
  eventName: string;
  eventDate: string;
  description?: string;
  config: GalleryDesignConfig;
  coverImages: PublicGalleryMediaItem[];
  reducedMotion: boolean;
}

export function GalleryCover({
  eventName,
  eventDate,
  description,
  config,
  coverImages,
  reducedMotion,
}: GalleryCoverProps) {
  const [coverIndex, setCoverIndex] = useState(0);
  const totalCovers = coverImages.length;
  const safeIndex = totalCovers > 0 ? coverIndex % totalCovers : 0;
  const activeCover = totalCovers > 0 ? coverImages[safeIndex] : null;

  const formattedDate = hasValidEventDate(eventDate) ? formatEventDate(eventDate) : null;
  const subtitleText = (config.welcomeMessage || description || '').trim();

  // Compute left-side scrim opacity gently informed by owner overlay setting while guaranteeing AA legibility
  const extraScrim = Math.max(0, Math.min(0.22, ((config.overlayOpacity || 32) - 30) / 250));
  const scrimStart = Math.min(0.88, 0.72 + extraScrim);
  const scrimMid = Math.min(0.62, 0.42 + extraScrim * 0.8);

  return (
    <section
      data-testid="gallery-cover"
      className="relative w-full min-h-[clamp(240px,22vw,360px)] overflow-hidden bg-[#141418] flex items-end"
    >
      {/* Reserved-height cover photograph with 650ms clipped wipe reveal */}
      {activeCover && (
        <div
          key={activeCover.id}
          className={`absolute inset-0 ${reducedMotion ? '' : 'pc-cover-wipe'}`}
        >
          <SafeImage
            src={activeCover.previewUrl}
            fallbackSrc={activeCover.fallbackPreviewUrl || activeCover.thumbUrl}
            alt={eventName}
            loading="eager"
            fetchPriority="high"
            className="w-full h-full object-cover"
            style={{
              objectPosition: `${config.coverFocalX ?? 50}% ${config.coverFocalY ?? 42}%`,
            }}
          />
        </div>
      )}

      {/* Dark left-side scrim for crisp typography contrast across any cover exposure */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none bg-black/28 sm:bg-transparent"
        style={{
          backgroundImage: `linear-gradient(90deg, rgba(12,12,16,${scrimStart}) 0%, rgba(12,12,16,${scrimMid}) 44%, rgba(12,12,16,0.14) 80%, rgba(12,12,16,0.06) 100%), linear-gradient(180deg, rgba(12,12,16,0.08) 0%, rgba(12,12,16,0.34) 100%)`,
        }}
      />

      {/* Left-aligned title, date & configured welcome/location copy */}
      <div className="relative z-10 w-full px-[3vw] py-7 sm:py-9 flex items-end justify-between gap-6">
        <div
          className={`max-w-[780px] min-w-0 space-y-2 ${
            reducedMotion ? '' : 'pc-cover-title-rise'
          }`}
        >
          <h1 className="font-sans text-[clamp(1.75rem,3.75vw,3.375rem)] font-bold tracking-[-0.03em] leading-[1.06] text-white break-words">
            {eventName}
          </h1>

          {(formattedDate || subtitleText) && (
            <div className="space-y-1 pt-0.5">
              {formattedDate && (
                <p className="text-[13px] sm:text-[14px] font-medium text-white/85">
                  {formattedDate}
                </p>
              )}
              {subtitleText && (
                <p className="text-[13px] sm:text-[14px] text-white/75 leading-relaxed max-w-[600px] line-clamp-2 sm:line-clamp-3">
                  {subtitleText}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Bottom-right cover arrows & live counter ONLY when multiple cover images exist (no auto-cycling) */}
        {totalCovers > 1 && (
          <div
            data-testid="cover-carousel-controls"
            className="flex items-center gap-2 shrink-0 text-white"
          >
            <span className="text-[12px] font-medium tabular-nums text-white/85 pr-1">
              {safeIndex + 1} / {totalCovers}
            </span>
            <button
              type="button"
              onClick={() => setCoverIndex((prev) => (prev - 1 + totalCovers) % totalCovers)}
              aria-label="Previous cover photograph"
              className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/65 border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setCoverIndex((prev) => (prev + 1) % totalCovers)}
              aria-label="Next cover photograph"
              className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/65 border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
