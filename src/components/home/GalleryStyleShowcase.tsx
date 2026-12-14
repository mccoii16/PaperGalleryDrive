import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Heart, Maximize2, Play } from 'lucide-react';
import type { GalleryDesignConfig, PublicSampleGallerySummary } from '../../types/gallery';
import {
  PUBLIC_DEMO_GALLERY_SLUG,
  SHOWCASE_COVER_IMAGE,
  SHOWCASE_EVENT_SUBTITLE,
  SHOWCASE_EVENT_TITLE,
  SHOWCASE_PHOTOS,
  SHOWCASE_PUBLIC_ITEMS,
  SHOWCASE_STUDIO_NAME,
} from '../../data/showcaseDemoGallery';
import { distributeMasonryColumns } from '../../utils/masonryLayout';
import { resolveGalleryTheme } from '../../utils/galleryGridUtils';
import { useRevealOnce } from '../../hooks/useMotion';
import { PhotostripFrame, SafeImage } from '../SafeImage';
import { PiclayaMark } from '../PiclayaLogo';
import { GalleryLightbox } from '../gallery/GalleryLightbox';
import { GallerySlideshow } from '../gallery/GallerySlideshow';

const STUDIO_NAME = SHOWCASE_STUDIO_NAME;
const EVENT_TITLE = SHOWCASE_EVENT_TITLE;
const EVENT_SUBTITLE = SHOWCASE_EVENT_SUBTITLE;
const weddingCoverImg = SHOWCASE_COVER_IMAGE;

const SHOWCASE_THEME = resolveGalleryTheme({
  themePreset: 'modern_white',
  accentColor: '#7020F8',
  backgroundColor: '#FFFFFF',
  textColor: '#111114',
} as unknown as GalleryDesignConfig);

function getResponsiveColumnCount(viewportWidth: number): number {
  if (viewportWidth >= 1024) return 5;
  if (viewportWidth >= 640) return 3;
  return 2;
}

interface GalleryStyleShowcaseProps {
  reducedMotion: boolean;
  demoGalleryPath?: string;
  sampleGalleries?: PublicSampleGallerySummary[];
}

export function GalleryStyleShowcase({
  reducedMotion,
  demoGalleryPath = `/g/${PUBLIC_DEMO_GALLERY_SLUG}`,
  sampleGalleries = [],
}: GalleryStyleShowcaseProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const revealed = useRevealOnce(sectionRef, reducedMotion);

  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440,
  );
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [heartPopId, setHeartPopId] = useState<string | null>(null);

  const [lightboxState, setLightboxState] = useState<{
    index: number;
    originRect: DOMRect | null;
  } | null>(null);
  const [slideshowStartIndex, setSlideshowStartIndex] = useState<number | null>(null);

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    onResize();
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const columnCount = getResponsiveColumnCount(viewportWidth);
  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const masonryDistribution = useMemo(
    () =>
      distributeMasonryColumns(SHOWCASE_PHOTOS, columnCount, (photo) => 1 / photo.aspectRatio),
    [columnCount],
  );

  const handleToggleFavorite = useCallback(
    (mediaId: string) => {
      setFavoriteIds((prev) => {
        const exists = prev.includes(mediaId);
        if (!exists && !reducedMotion) {
          setHeartPopId(mediaId);
          window.setTimeout(() => setHeartPopId((cur) => (cur === mediaId ? null : cur)), 280);
        }
        return exists ? prev.filter((id) => id !== mediaId) : [...prev, mediaId];
      });
    },
    [reducedMotion],
  );

  const handleOpenPhoto = useCallback((index: number, originEl: HTMLElement | null) => {
    setLightboxState({
      index,
      originRect: originEl?.getBoundingClientRect() ?? null,
    });
  }, []);

  const handleLightboxClose = useCallback((lastItemId: string) => {
    setLightboxState(null);
    window.requestAnimationFrame(() => {
      const btn = document.querySelector<HTMLButtonElement>(
        `[data-showcase-tile-id="${CSS.escape(lastItemId)}"] button[data-tile-trigger="true"]`,
      );
      if (btn && btn.isConnected) {
        btn.focus({ preventScroll: true });
      }
    });
  }, []);

  const handleLaunchSlideshowFromLightbox = useCallback((startIndex: number) => {
    setLightboxState(null);
    setSlideshowStartIndex(startIndex);
  }, []);

  const handleSlideshowClose = useCallback((lastItemId: string) => {
    setSlideshowStartIndex(null);
    if (!lastItemId) return;
    window.requestAnimationFrame(() => {
      const btn = document.querySelector<HTMLButtonElement>(
        `[data-showcase-tile-id="${CSS.escape(lastItemId)}"] button[data-tile-trigger="true"]`,
      );
      if (btn && btn.isConnected) {
        btn.focus({ preventScroll: true });
      }
    });
  }, []);

  const isVisible = reducedMotion || revealed;

  return (
    <section
      id="gallery-styles"
      ref={sectionRef}
      data-testid="gallery-styles-section"
      aria-labelledby="gallery-showcase-heading"
      className="scroll-mt-24 bg-[#FAF9FF] py-20 sm:py-28 px-4 sm:px-6 lg:px-8 border-t border-[#E7E5EF]"
    >
      <div className="max-w-[1260px] mx-auto">
        {/* Centered Editorial Headline & Supporting Copy */}
        <div
          style={{
            opacity: isVisible ? 1 : 0,
            transform: isVisible ? 'translate3d(0, 0, 0)' : 'translate3d(0, 20px, 0)',
            transition: reducedMotion
              ? 'none'
              : 'opacity 550ms cubic-bezier(0.22, 1, 0.36, 1), transform 550ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          className="max-w-[740px] mx-auto text-center"
        >
          <h2
            id="gallery-showcase-heading"
            className="text-[clamp(2.125rem,4.2vw,3.5rem)] font-bold leading-[1.06] tracking-[-0.045em] text-[#111114] text-balance"
          >
            Your photos.{' '}
            <span className="text-[#7020F8]">Beautifully arranged.</span>
          </h2>
          <p className="mt-4 sm:mt-5 text-[16.5px] sm:text-[18.5px] leading-[1.6] text-[#53535F] max-w-[650px] mx-auto">
            From weddings and portraits to photobooth strips, Piclaya automatically arranges every
            photo in a seamless gallery while preserving its original proportions.
          </p>
        </div>

        {/* Interactive Client Gallery Preview */}
        <div
          style={{
            opacity: isVisible ? 1 : 0,
            transform: isVisible ? 'translate3d(0, 0, 0)' : 'translate3d(0, 20px, 0)',
            transition: reducedMotion
              ? 'none'
              : 'opacity 580ms cubic-bezier(0.22, 1, 0.36, 1) 80ms, transform 580ms cubic-bezier(0.22, 1, 0.36, 1) 80ms',
          }}
          className="relative mt-11 sm:mt-14"
        >
          <div
            data-testid="gallery-style-stage"
            className="relative rounded-t-[20px] bg-white border-x border-t border-[#E7E5EF] shadow-[0_-6px_32px_rgba(17,17,20,0.03)] overflow-hidden"
          >
          {/* Minimal Published Gallery Header Bar */}
          <div className="px-4 sm:px-7 h-[60px] border-b border-[#EFEFF5] bg-white flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <PiclayaMark size={20} tone="light" decorative />
              <span className="text-[14px] font-semibold tracking-[-0.015em] text-[#111114] truncate">
                {STUDIO_NAME}
              </span>
            </div>

            <div className="flex items-center gap-3 sm:gap-4 shrink-0">
              <span
                aria-live="polite"
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#53535F] tabular-nums"
              >
                <Heart
                  className={`w-3.5 h-3.5 transition-colors ${
                    favoriteIds.length > 0
                      ? 'text-[#7020F8] fill-[#7020F8]'
                      : 'text-[#747480]'
                  }`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>
                  {favoriteIds.length > 0 ? `${favoriteIds.length} saved` : 'Favorites'}
                </span>
              </span>

              <button
                type="button"
                onClick={() => setSlideshowStartIndex(0)}
                aria-label="Play showcase slideshow"
                data-testid="showcase-slideshow-btn"
                className="min-h-[38px] px-3 sm:px-3.5 rounded-lg border border-[#E7E5EF] text-[13px] font-medium text-[#111114] hover:bg-[#FAF9FF] hover:border-[#7020F8]/35 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Slideshow</span>
              </button>
            </div>
          </div>

          {/* Cinematic Gallery Cover */}
          <div className="relative h-[220px] sm:h-[290px] lg:h-[340px] w-full overflow-hidden bg-[#111114]">
            <SafeImage
              src={weddingCoverImg}
              alt="Isabella and Mateo walking beneath warm garden string lights"
              loading="lazy"
              className="w-full h-full object-cover object-[50%_26%]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#0D0D11]/78 via-[#0D0D11]/22 to-transparent"
            />
            <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8 lg:p-10 text-white">
              <p className="text-[11.5px] sm:text-[12px] font-medium tracking-[0.06em] text-white/80">
                {STUDIO_NAME} · November 18, 2026
              </p>
              <h3 className="mt-1.5 text-[28px] sm:text-[38px] lg:text-[44px] font-bold tracking-[-0.035em] leading-[1.04]">
                {EVENT_TITLE}
              </h3>
              <p className="mt-1 text-[14px] sm:text-[16px] text-white/85">
                {EVENT_SUBTITLE}
              </p>
            </div>
          </div>

          {/* Responsive 5 / 3 / 2 Column Masonry Showcase */}
          <div className="relative px-3 sm:px-5 pt-4 sm:pt-5 pb-3 sm:pb-4 bg-white">
            <div
              data-testid="homepage-masonry-grid"
              data-columns={columnCount}
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
                gap: '10px',
                alignItems: 'start',
              }}
            >
              {masonryDistribution.columns.map((colItems, colIdx) => (
                <div
                  key={`showcase-col-${colIdx}`}
                  className="flex flex-col gap-[10px] min-w-0"
                >
                  {colItems.map(({ item, index }) => {
                    const isFavorite = favoriteSet.has(item.id);
                    const staggerMs = Math.min(index * 50, 300);

                    return (
                      <figure
                        key={item.id}
                        data-showcase-tile-id={item.id}
                        data-testid="showcase-photo-tile"
                        style={{
                          opacity: isVisible ? 1 : 0,
                          transform: isVisible
                            ? 'translate3d(0, 0, 0)'
                            : 'translate3d(0, 20px, 0)',
                          transition: reducedMotion
                            ? 'none'
                            : `opacity 520ms cubic-bezier(0.22, 1, 0.36, 1) ${staggerMs}ms, transform 520ms cubic-bezier(0.22, 1, 0.36, 1) ${staggerMs}ms`,
                        }}
                        className="pc-tile group relative rounded-[10px] overflow-hidden bg-[#F2F2F7]"
                      >
                        <button
                          type="button"
                          data-tile-trigger="true"
                          onClick={(e) =>
                            handleOpenPhoto(index, e.currentTarget.closest('figure'))
                          }
                          aria-label={`View ${item.alt}`}
                          className="block w-full text-left cursor-pointer focus-visible:outline-offset-[-2px]"
                        >
                          {item.isPhotostrip && item.stripFrames ? (
                            <div className="w-full overflow-hidden">
                              <div className="pc-tile-img w-full">
                                <PhotostripFrame
                                  frames={item.stripFrames}
                                  caption={item.stripCaption}
                                  alt={item.alt}
                                  brandName={STUDIO_NAME}
                                  compact
                                />
                              </div>
                            </div>
                          ) : (
                            <div
                              style={{ aspectRatio: String(item.aspectRatio) }}
                              className="w-full overflow-hidden"
                            >
                              <SafeImage
                                src={item.src}
                                alt={item.alt}
                                loading="lazy"
                                className="pc-tile-img block w-full h-full object-cover"
                                style={{
                                  objectPosition: item.objectPosition || '50% 40%',
                                }}
                              />
                            </div>
                          )}
                        </button>

                        {/* Subtle top hover scrim so stationary action icons remain crisp */}
                        <div
                          aria-hidden="true"
                          className="pc-tile-scrim absolute inset-0 z-[5] pointer-events-none"
                        />

                        {/* Stationary Favorite & Expand Hover Icons */}
                        <div
                          data-pinned={isFavorite ? 'true' : 'false'}
                          className="pc-tile-actions absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5"
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleFavorite(item.id);
                            }}
                            aria-label={
                              isFavorite
                                ? `Remove ${item.filename} from favorites`
                                : `Favorite ${item.filename}`
                            }
                            aria-pressed={isFavorite}
                            className="w-9 h-9 sm:w-8 sm:h-8 rounded-full bg-white/95 text-[#111114] shadow-[0_2px_8px_rgba(17,17,20,0.18)] flex items-center justify-center hover:bg-white transition-colors duration-150 cursor-pointer"
                          >
                            <Heart
                              className={`w-4 h-4 ${heartPopId === item.id ? 'pc-heart-pop' : ''}`}
                              strokeWidth={1.75}
                              fill={isFavorite ? '#7020F8' : 'none'}
                              stroke={isFavorite ? '#7020F8' : '#111114'}
                              aria-hidden="true"
                            />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenPhoto(index, e.currentTarget.closest('figure'));
                            }}
                            aria-label={`Expand ${item.filename}`}
                            className="w-9 h-9 sm:w-8 sm:h-8 rounded-full bg-white/95 text-[#111114] shadow-[0_2px_8px_rgba(17,17,20,0.18)] flex items-center justify-center hover:bg-white transition-colors duration-150 cursor-pointer"
                          >
                            <Maximize2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        </div>
                      </figure>
                    );
                  })}
                </div>
              ))}
            </div>

          </div>
          </div>

          {/* Subtle Bottom Fade Blending Card Borders & Bottom Row Into Page Background */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-3 -bottom-2 h-28 sm:h-36 bg-[linear-gradient(to_top,#FAF9FF_0%,#FAF9FF_18%,rgba(250,249,255,0.88)_50%,rgba(250,249,255,0)_100%)] z-20"
          />
        </div>

        {/* Centered Primary Call to Action */}
        <div className="relative z-30 mt-7 sm:mt-9 flex flex-col items-center gap-3.5">
          <a
            href={demoGalleryPath}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="showcase-explore-live-cta"
            className="min-h-[50px] px-7 py-3 rounded-[12px] bg-[#7020F8] hover:bg-[#5B14DB] text-white text-[15px] font-semibold inline-flex items-center gap-2 shadow-[0_10px_28px_rgba(112,32,248,0.28)] transition-colors duration-150 whitespace-nowrap"
          >
            <span>Explore live gallery</span>
            <ArrowRight className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
          </a>

          {sampleGalleries.length > 1 && (
            <div
              data-testid="showcase-additional-samples"
              className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[13px] text-[#64646E]"
            >
              <span>More samples:</span>
              {sampleGalleries
                .filter((s) => `/g/${encodeURIComponent(s.slug)}` !== demoGalleryPath)
                .map((sample) => (
                  <a
                    key={sample.id}
                    href={`/g/${encodeURIComponent(sample.slug)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-[#111114] hover:text-[#7020F8] underline underline-offset-4 decoration-[#DCDCE4] hover:decoration-[#7020F8] transition-colors"
                  >
                    {sample.eventName}
                  </a>
                ))}
            </div>
          )}
        </div>
      </div>

      {/* Existing Fullscreen Photo Lightbox */}
      {lightboxState !== null && (
        <GalleryLightbox
          items={SHOWCASE_PUBLIC_ITEMS}
          activeIndex={lightboxState.index}
          originRect={lightboxState.originRect}
          initialSlideshow={false}
          eventName={`${EVENT_TITLE} — ${EVENT_SUBTITLE}`}
          businessName={STUDIO_NAME}
          theme={SHOWCASE_THEME}
          favoriteSet={favoriteSet}
          allowIndividualDownload={false}
          reducedMotion={reducedMotion}
          onChangeIndex={(nextIdx) =>
            setLightboxState((prev) => (prev ? { ...prev, index: nextIdx } : null))
          }
          onLaunchSlideshow={handleLaunchSlideshowFromLightbox}
          onCloseComplete={handleLightboxClose}
          onToggleFavorite={handleToggleFavorite}
        />
      )}

      {/* Existing Fullscreen Cinematic Slideshow */}
      {slideshowStartIndex !== null && (
        <GallerySlideshow
          items={SHOWCASE_PUBLIC_ITEMS}
          initialIndex={slideshowStartIndex}
          eventName={`${EVENT_TITLE} — ${EVENT_SUBTITLE}`}
          businessName={STUDIO_NAME}
          reducedMotion={reducedMotion}
          onClose={handleSlideshowClose}
        />
      )}
    </section>
  );
}
