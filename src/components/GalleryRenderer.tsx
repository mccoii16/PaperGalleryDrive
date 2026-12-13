import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { MessageCircle } from 'lucide-react';
import type {
  AccessMode,
  GalleryDesignConfig,
  PublicGalleryMediaItem,
} from '../types/gallery';
import { usePrefersReducedMotion } from '../hooks/useMotion';
import { buildEditorialBlocks } from '../utils/editorialLayout';
import { sanitizeExternalUrl, splitIntoZipBatches } from '../utils/galleryUtils';
import {
  PICLAYA_MARK_ASSET,
  resolveGalleryTheme,
  resolveInitialGuestLayout,
  sortGalleryMedia,
  type DensityLevel,
  type GallerySortOption,
  type GalleryViewLayout,
} from '../utils/galleryGridUtils';
import { GalleryHeader } from './gallery/GalleryHeader';
import { GalleryCover } from './gallery/GalleryCover';
import { GalleryToolbar, type GalleryChapterTab } from './gallery/GalleryToolbar';
import { GalleryTile } from './gallery/GalleryTile';
import { GalleryLightbox } from './gallery/GalleryLightbox';
import { GalleryFavoritesModal, GalleryQrModal } from './gallery/GalleryModals';
import { PiclayaLogo } from './PiclayaLogo';

interface GalleryRendererProps {
  eventName: string;
  eventDate: string;
  description?: string;
  accessMode?: AccessMode;
  isSampleDemo?: boolean;
  config: GalleryDesignConfig;
  collections: Array<{ id: string; name: string; sortOrder: number }>;
  media: PublicGalleryMediaItem[];
  allowIndividualDownload: boolean;
  allowBulkDownload: boolean;
  maxZipFiles?: number;
  maxZipMb?: number;
  showPlatformAttribution?: boolean;
  isPreview?: boolean;
  favoriteIds?: string[];
  onToggleFavorite?: (mediaId: string) => void;
  onDownloadSingle?: (item: PublicGalleryMediaItem) => Promise<void> | void;
  onDownloadZip?: (items: PublicGalleryMediaItem[], batchLabel?: string) => Promise<void> | void;
  onCopyLink?: () => void;
  onShareLink?: () => void;
  onSubmitFavorites?: (payload: {
    guestName: string;
    guestEmail: string;
    note: string;
    isPrintInquiry: boolean;
  }) => Promise<void>;
}

const EASE_OUT_QUART = 'cubic-bezier(0.22, 1, 0.36, 1)';

export function GalleryRenderer({
  eventName,
  eventDate,
  description,
  isSampleDemo = false,
  config,
  collections,
  media,
  allowIndividualDownload,
  allowBulkDownload,
  maxZipFiles = 50,
  maxZipMb = 250,
  showPlatformAttribution = true,
  isPreview = false,
  favoriteIds = [],
  onToggleFavorite,
  onDownloadSingle,
  onDownloadZip,
  onCopyLink,
  onShareLink,
  onSubmitFavorites,
}: GalleryRendererProps) {
  const [activeCollection, setActiveCollection] = useState<string>('all');
  const [activeLayout, setActiveLayout] = useState<GalleryViewLayout>(() =>
    resolveInitialGuestLayout(config.layout, isPreview),
  );
  const [density, setDensity] = useState<DensityLevel>(0);
  const [sortBy, setSortBy] = useState<GallerySortOption>('order');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectionMode, setSelectionMode] = useState(false);

  const [lightboxState, setLightboxState] = useState<{
    index: number;
    originRect: DOMRect | null;
    slideshow: boolean;
  } | null>(null);

  const [showFavoritesModal, setShowFavoritesModal] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [footerMarkError, setFooterMarkError] = useState(false);

  const initialBatchSize = isPreview ? 15 : 30;
  const [visibleCount, setVisibleCount] = useState(initialBatchSize);

  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const gridContainerRef = useRef<HTMLDivElement | null>(null);
  const animatedIdsRef = useRef<Set<string>>(new Set());
  const prevLayoutPropRef = useRef(config.layout);

  // FLIP & visible scroll-anchor snapshot for smooth 240ms density / filter transitions
  const pendingFlipRef = useRef<{
    rects: Map<string, DOMRect>;
    anchorId: string | null;
    anchorTop: number;
  } | null>(null);

  const reducedMotion = usePrefersReducedMotion();
  const theme = useMemo(() => resolveGalleryTheme(config), [config]);

  // Sync layout when photographer actively changes layout inside the editor live preview
  useEffect(() => {
    if (prevLayoutPropRef.current !== config.layout) {
      prevLayoutPropRef.current = config.layout;
      setActiveLayout(resolveInitialGuestLayout(config.layout, isPreview));
    }
  }, [config.layout, isPreview]);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const coverImages = useMemo(() => {
    const primary = media.find((m) => m.id === config.coverMediaId) || media[0] || null;
    return primary ? [primary] : [];
  }, [media, config.coverMediaId]);

  // Separate optional "Highlights" chapter (only if actually configured in this gallery) from other chapters
  const { highlightsTab, chapterTabs } = useMemo(() => {
    const countsByCollection = new Map<string, number>();
    for (const item of media) {
      countsByCollection.set(item.collectionId, (countsByCollection.get(item.collectionId) || 0) + 1);
    }

    let foundHighlights: GalleryChapterTab | null = null;
    const regular: GalleryChapterTab[] = [];

    for (const col of collections) {
      const count = countsByCollection.get(col.id) || 0;
      const tab: GalleryChapterTab = { id: col.id, name: col.name, count };
      if (!foundHighlights && col.name.trim().toLowerCase() === 'highlights') {
        foundHighlights = tab;
      } else {
        regular.push(tab);
      }
    }

    return { highlightsTab: foundHighlights, chapterTabs: regular };
  }, [collections, media]);

  const filteredAndSortedMedia = useMemo(() => {
    let list: PublicGalleryMediaItem[];
    if (activeCollection === 'favorites') {
      list = media.filter((m) => favoriteSet.has(m.id));
    } else if (activeCollection !== 'all') {
      list = media.filter((m) => m.collectionId === activeCollection);
    } else {
      list = media;
    }
    return sortGalleryMedia(list, sortBy);
  }, [media, activeCollection, favoriteSet, sortBy]);

  useEffect(() => {
    setVisibleCount(initialBatchSize);
  }, [activeCollection, initialBatchSize]);

  const displayedMedia = useMemo(
    () => filteredAndSortedMedia.slice(0, visibleCount),
    [filteredAndSortedMedia, visibleCount],
  );

  const editorialBlocks = useMemo(() => buildEditorialBlocks(displayedMedia), [displayedMedia]);
  const hasMoreMedia = displayedMedia.length < filteredAndSortedMedia.length;

  useEffect(() => {
    if (!hasMoreMedia || !loadMoreRef.current) return;
    const el = loadMoreRef.current;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) => Math.min(filteredAndSortedMedia.length, prev + 25));
        }
      },
      { rootMargin: '500px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMoreMedia, filteredAndSortedMedia.length]);

  // Capture current tile bounds & first visible anchor before density, filter, or sort updates
  const captureGridSnapshot = useCallback(() => {
    const container = gridContainerRef.current;
    if (!container) return;
    const tiles = container.querySelectorAll<HTMLElement>('[data-photo-tile-id]');
    const rects = new Map<string, DOMRect>();
    let anchorId: string | null = null;
    let anchorTop = 0;

    tiles.forEach((el) => {
      const id = el.dataset.photoTileId;
      if (!id) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      rects.set(id, rect);
      if (anchorId === null && rect.bottom > 96 && rect.top < window.innerHeight) {
        anchorId = id;
        anchorTop = rect.top;
      }
    });

    pendingFlipRef.current = { rects, anchorId, anchorTop };
  }, []);

  // Restore visible scroll anchor and play 240ms FLIP animation after density/filter/sort change
  useLayoutEffect(() => {
    const snapshot = pendingFlipRef.current;
    if (!snapshot) return;
    pendingFlipRef.current = null;

    const container = gridContainerRef.current;
    if (!container) return;

    // 1. Preserve visible anchor scroll position on full-page views
    if (!isPreview && snapshot.anchorId) {
      const anchorEl = container.querySelector<HTMLElement>(
        `[data-photo-tile-id="${CSS.escape(snapshot.anchorId)}"]`,
      );
      if (anchorEl) {
        const nextTop = anchorEl.getBoundingClientRect().top;
        const deltaY = nextTop - snapshot.anchorTop;
        if (Math.abs(deltaY) > 4) {
          window.scrollBy({ top: deltaY, behavior: 'auto' });
        }
      }
    }

    if (reducedMotion) return;

    // 2. Smooth 240ms FLIP transition for surviving tiles (compositor-only transform/opacity)
    const tiles = container.querySelectorAll<HTMLElement>('[data-photo-tile-id]');
    tiles.forEach((el) => {
      const id = el.dataset.photoTileId;
      if (!id || typeof el.animate !== 'function') return;
      const prevRect = snapshot.rects.get(id);
      const nextRect = el.getBoundingClientRect();
      if (nextRect.bottom < -120 || nextRect.top > window.innerHeight + 120) return;

      if (prevRect) {
        const dx = prevRect.left - nextRect.left;
        const dy = prevRect.top - nextRect.top;
        const sx = prevRect.width / Math.max(1, nextRect.width);
        const sy = prevRect.height / Math.max(1, nextRect.height);
        if (
          Math.abs(dx) > 1 ||
          Math.abs(dy) > 1 ||
          Math.abs(sx - 1) > 0.01 ||
          Math.abs(sy - 1) > 0.01
        ) {
          el.animate(
            [
              {
                transformOrigin: 'top left',
                transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`,
              },
              {
                transformOrigin: 'top left',
                transform: 'translate3d(0, 0, 0) scale(1, 1)',
              },
            ],
            {
              duration: 240,
              easing: EASE_OUT_QUART,
            },
          );
        }
      } else {
        el.animate(
          [
            { opacity: 0, transform: 'scale(0.97)' },
            { opacity: 1, transform: 'scale(1)' },
          ],
          {
            duration: 240,
            easing: EASE_OUT_QUART,
          },
        );
      }
    });
  }, [density, activeCollection, activeLayout, sortBy, isPreview, reducedMotion]);

  const handleSelectTab = useCallback(
    (tabId: string) => {
      if (tabId === activeCollection) return;
      captureGridSnapshot();
      setActiveCollection(tabId);
    },
    [activeCollection, captureGridSnapshot],
  );

  const handleChangeDensity = useCallback(
    (nextDensity: DensityLevel) => {
      if (nextDensity === density) return;
      captureGridSnapshot();
      setDensity(nextDensity);
    },
    [density, captureGridSnapshot],
  );

  const handleChangeLayout = useCallback(
    (nextLayout: GalleryViewLayout) => {
      if (nextLayout === activeLayout) return;
      captureGridSnapshot();
      setActiveLayout(nextLayout);
    },
    [activeLayout, captureGridSnapshot],
  );

  const handleChangeSort = useCallback(
    (nextSort: GallerySortOption) => {
      if (nextSort === sortBy) return;
      captureGridSnapshot();
      setSortBy(nextSort);
    },
    [sortBy, captureGridSnapshot],
  );

  const toggleSelect = useCallback((mediaId: string) => {
    setSelectedIds((prev) =>
      prev.includes(mediaId) ? prev.filter((id) => id !== mediaId) : [...prev, mediaId],
    );
  }, []);

  const handleToggleSelectionMode = useCallback(() => {
    setSelectionMode((prev) => {
      if (prev) setSelectedIds([]);
      return !prev;
    });
  }, []);

  const selectedItems = useMemo(
    () => media.filter((m) => selectedSet.has(m.id)),
    [media, selectedSet],
  );

  const zipBatches = useMemo(() => {
    const target = selectedItems.length > 0 ? selectedItems : filteredAndSortedMedia;
    return splitIntoZipBatches(target, maxZipFiles, maxZipMb * 1024 * 1024);
  }, [selectedItems, filteredAndSortedMedia, maxZipFiles, maxZipMb]);

  const handleBatchDownload = useCallback(
    async (items: PublicGalleryMediaItem[], label?: string) => {
      if (!onDownloadZip || items.length === 0) return;
      setDownloadingZip(true);
      try {
        await onDownloadZip(items, label);
      } finally {
        setDownloadingZip(false);
      }
    },
    [onDownloadZip],
  );

  const handleOpenTile = useCallback((index: number, originRect: DOMRect | null) => {
    setLightboxState({ index, originRect, slideshow: false });
  }, []);

  const handleStartSlideshow = useCallback(() => {
    if (filteredAndSortedMedia.length === 0) return;
    const firstId = filteredAndSortedMedia[0]?.id;
    const tileEl = firstId
      ? document.querySelector<HTMLElement>(`[data-photo-tile-id="${CSS.escape(firstId)}"]`)
      : null;
    setLightboxState({
      index: 0,
      originRect: tileEl?.getBoundingClientRect() ?? null,
      slideshow: true,
    });
  }, [filteredAndSortedMedia]);

  const handleLightboxCloseComplete = useCallback((lastItemId: string) => {
    setLightboxState(null);
    window.requestAnimationFrame(() => {
      const btn = document.querySelector<HTMLButtonElement>(
        `[data-photo-tile-id="${CSS.escape(lastItemId)}"] button[data-tile-trigger="true"]`,
      );
      if (btn && btn.isConnected) {
        btn.focus({ preventScroll: true });
      }
    });
  }, []);

  const safeMessengerUrl = sanitizeExternalUrl(config.messengerUrl);
  const safeWebsiteUrl = sanitizeExternalUrl(config.websiteUrl);
  const safeFacebookUrl = sanitizeExternalUrl(config.facebookUrl);

  const showPhotostripOption =
    config.layout === 'photostrip' || media.some((m) => m.isPhotostrip);

  const GalleryMainTag = isPreview ? 'div' : 'main';

  const renderTile = (
    item: PublicGalleryMediaItem,
    index: number,
    options: { isUniformGrid: boolean; aspectOverrideClass?: string },
  ) => (
    <GalleryTile
      key={item.id}
      item={item}
      index={index}
      eventName={eventName}
      businessName={config.businessName || 'Piclaya'}
      theme={theme}
      isUniformGrid={options.isUniformGrid}
      aspectOverrideClass={options.aspectOverrideClass}
      isPhotostripLayout={activeLayout === 'photostrip'}
      isFavorite={favoriteSet.has(item.id)}
      isSelected={selectedSet.has(item.id)}
      selectionMode={selectionMode}
      allowIndividualDownload={allowIndividualDownload}
      reducedMotion={reducedMotion}
      animatedIdsRef={animatedIdsRef}
      onOpen={handleOpenTile}
      onToggleSelect={toggleSelect}
      onToggleFavorite={onToggleFavorite}
      onDownloadSingle={onDownloadSingle}
    />
  );

  return (
    <div
      style={{
        backgroundColor: theme.pageBg,
        color: theme.textPrimary,
      }}
      className={`pc-gallery-root min-h-full w-full overflow-x-clip font-sans ${
        theme.isDark ? 'pc-surface-dark' : ''
      }`}
    >
      {/* 1. White / Dark 68px Gallery Header */}
      {config.showHeader && (
        <GalleryHeader
          eventName={eventName}
          config={config}
          theme={theme}
          isPreview={isPreview}
          isSampleDemo={isSampleDemo}
          hasPhotos={filteredAndSortedMedia.length > 0}
          allowBulkDownload={allowBulkDownload}
          downloadingZip={downloadingZip}
          selectedCount={selectedIds.length}
          onStartSlideshow={handleStartSlideshow}
          onOpenQr={() => setShowQrModal(true)}
          onCopyLink={onCopyLink}
          onShareLink={onShareLink}
          onDownloadAll={
            onDownloadZip
              ? () => void handleBatchDownload(zipBatches[0] || filteredAndSortedMedia)
              : undefined
          }
        />
      )}

      <GalleryMainTag>
        {/* 2. Full-Width Cover — clamp(240px, 22vw, 360px), 650ms clipped wipe, left-side scrim */}
        <GalleryCover
          eventName={eventName}
          eventDate={eventDate}
          description={description}
          config={config}
          coverImages={coverImages}
          reducedMotion={reducedMotion}
        />

        {/* 3. Single Sticky Toolbar — 76-88px desktop, purple active underline, density slider & view menu */}
        <GalleryToolbar
          theme={theme}
          totalCount={media.length}
          favoritesCount={favoriteIds.length}
          highlightsTab={highlightsTab}
          chapterTabs={chapterTabs}
          activeTab={activeCollection}
          onSelectTab={handleSelectTab}
          showFavoritesTab={Boolean(onToggleFavorite)}
          canSubmitFavorites={Boolean(onSubmitFavorites)}
          onOpenSubmitFavorites={() => setShowFavoritesModal(true)}
          activeLayout={activeLayout}
          onChangeLayout={handleChangeLayout}
          showPhotostripOption={showPhotostripOption}
          density={density}
          onChangeDensity={handleChangeDensity}
          sortBy={sortBy}
          onChangeSort={handleChangeSort}
          allowBulkDownload={allowBulkDownload}
          selectionMode={selectionMode}
          selectedCount={selectedIds.length}
          onToggleSelectionMode={handleToggleSelectionMode}
        />

        {/* 4. Full-Bleed Five-Column Gallery Grid (2vw horizontal padding, 10px gap, 8px radius, ~0.92 aspect) */}
        <section
          aria-label="Gallery photographs"
          className="w-full px-[2vw] pt-5 sm:pt-6 pb-16"
        >
          {filteredAndSortedMedia.length === 0 ? (
            <div
              style={{
                borderColor: theme.borderSubtle,
                backgroundColor: theme.surfaceBg,
              }}
              className="max-w-xl mx-auto my-10 border rounded-xl px-8 py-12 text-center space-y-3"
            >
              <h2 className="text-lg font-semibold tracking-[-0.02em]">
                {activeCollection === 'favorites'
                  ? 'No favorites selected yet'
                  : media.length === 0
                    ? 'No photographs in this gallery yet'
                    : 'No photographs in this section'}
              </h2>
              <p style={{ color: theme.textMuted }} className="text-[14px] leading-relaxed">
                {activeCollection === 'favorites'
                  ? 'Select the heart button on any photograph to collect your favorites here.'
                  : media.length === 0
                    ? 'Photographs synced to this event will appear here automatically.'
                    : 'Choose another section in the toolbar above to keep browsing.'}
              </p>
              {activeCollection !== 'all' && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => handleSelectTab('all')}
                    style={{
                      backgroundColor: theme.primaryBtnBg,
                      color: theme.primaryBtnText,
                    }}
                    className="min-h-[40px] px-5 py-2 rounded-lg text-[13px] font-medium hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    View all photos
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div
              ref={gridContainerRef}
              data-testid="gallery-grid"
              data-layout={activeLayout}
              data-density={density}
            >
              {activeLayout === 'grid' ? (
                <div
                  className="pc-gallery-grid"
                  data-density={density}
                  data-testid="five-column-grid"
                >
                  {displayedMedia.map((item, idx) =>
                    renderTile(item, idx, { isUniformGrid: true }),
                  )}
                </div>
              ) : activeLayout === 'editorial' ? (
                <div className="space-y-4 sm:space-y-5">
                  {editorialBlocks.map((block, blockIdx) => {
                    if (block.kind === 'feature') {
                      const entry = block.items[0];
                      return (
                        <div key={`ed-feat-${entry.item.id}`} className="w-full">
                          {renderTile(entry.item, entry.index, {
                            isUniformGrid: false,
                            aspectOverrideClass: 'aspect-[16/10] sm:aspect-[16/9]',
                          })}
                        </div>
                      );
                    }
                    if (block.kind === 'diptych') {
                      return (
                        <div
                          key={`ed-dip-${blockIdx}-${block.items[0].item.id}`}
                          className="grid sm:grid-cols-2 gap-[10px]"
                        >
                          {block.items.map((entry) =>
                            renderTile(entry.item, entry.index, {
                              isUniformGrid: false,
                              aspectOverrideClass: 'aspect-[4/5]',
                            }),
                          )}
                        </div>
                      );
                    }
                    const [first, second] = block.items;
                    const firstWide = !block.flip;
                    return (
                      <div
                        key={`ed-asym-${blockIdx}-${first.item.id}`}
                        className="grid md:grid-cols-12 gap-[10px] items-stretch"
                      >
                        <div className={firstWide ? 'md:col-span-7' : 'md:col-span-5'}>
                          {renderTile(first.item, first.index, {
                            isUniformGrid: false,
                            aspectOverrideClass: firstWide
                              ? 'aspect-[4/3] md:h-full'
                              : 'aspect-[3/4] md:h-full',
                          })}
                        </div>
                        <div className={firstWide ? 'md:col-span-5' : 'md:col-span-7'}>
                          {renderTile(second.item, second.index, {
                            isUniformGrid: false,
                            aspectOverrideClass: firstWide
                              ? 'aspect-[3/4] md:h-full'
                              : 'aspect-[4/3] md:h-full',
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : activeLayout === 'mosaic' ? (
                <div className="columns-2 md:columns-3 lg:columns-4 gap-[10px] space-y-[10px]">
                  {displayedMedia.map((item, idx) => (
                    <div key={item.id} className="break-inside-avoid">
                      {renderTile(item, idx, { isUniformGrid: false })}
                    </div>
                  ))}
                </div>
              ) : (
                /* Uncut vertical 2x6 photostrips */
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-[14px]">
                  {displayedMedia.map((item, idx) =>
                    renderTile(item, idx, { isUniformGrid: false }),
                  )}
                </div>
              )}
            </div>
          )}

          {/* Progressive pagination sentinel + explicit Load More button */}
          {hasMoreMedia && (
            <div ref={loadMoreRef} className="mt-10 flex justify-center">
              <button
                type="button"
                onClick={() =>
                  setVisibleCount((prev) => Math.min(filteredAndSortedMedia.length, prev + 25))
                }
                style={{
                  borderColor: theme.borderSubtle,
                  color: theme.textPrimary,
                }}
                className="min-h-[44px] px-6 py-2.5 rounded-lg text-[13px] font-medium border hover:bg-current/5 transition-colors cursor-pointer"
              >
                Load more photos ({filteredAndSortedMedia.length - displayedMedia.length} remaining)
              </button>
            </div>
          )}

          {/* Multi-batch ZIP notice when selection exceeds single ZIP cap */}
          {allowBulkDownload && zipBatches.length > 1 && onDownloadZip && (
            <div
              style={{
                borderColor: theme.borderSubtle,
                backgroundColor: theme.surfaceBg,
              }}
              className="mt-10 p-5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <p className="text-[14px] font-semibold">
                  Download split into {zipBatches.length} ZIP parts
                </p>
                <p style={{ color: theme.textMuted }} className="text-[12.5px]">
                  Each ZIP stays under {maxZipFiles} files / {maxZipMb} MB to keep original files
                  reliable on every device.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {zipBatches.map((batch, bIdx) => (
                  <button
                    key={bIdx}
                    type="button"
                    disabled={downloadingZip}
                    onClick={() => void handleBatchDownload(batch, `part-${bIdx + 1}`)}
                    style={{
                      borderColor: theme.borderSubtle,
                      color: theme.textPrimary,
                    }}
                    className="min-h-[40px] px-4 py-2 rounded-lg text-[12.5px] font-medium border hover:bg-current/6 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Download Part {bIdx + 1} ({batch.length})
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </GalleryMainTag>

      {/* Understated Studio Footer */}
      {config.showFooter && (
        <footer
          style={{
            borderColor: theme.borderSubtle,
            backgroundColor: theme.pageBg,
            color: theme.textMuted,
          }}
          className="w-full border-t px-[3vw] py-10 text-center space-y-4"
        >
          {config.bookingCtaEnabled && safeMessengerUrl && (
            <div className="pb-1">
              <a
                href={safeMessengerUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  backgroundColor: theme.primaryBtnBg,
                  color: theme.primaryBtnText,
                }}
                className="min-h-[40px] inline-flex items-center gap-2 px-5 py-2 rounded-lg text-[13px] font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                {config.bookingCtaLabel || 'Inquire now'}
              </a>
            </div>
          )}

          {(config.footerMessage || config.businessName) && (
            <p style={{ color: theme.textPrimary }} className="text-[14px] font-medium">
              {config.footerMessage || `Photographs by ${config.businessName || 'Piclaya'}`}
            </p>
          )}

          {(safeWebsiteUrl || safeFacebookUrl || safeMessengerUrl) && (
            <div className="flex items-center justify-center gap-5 text-[13px]">
              {safeWebsiteUrl && (
                <a
                  href={safeWebsiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline underline-offset-4 transition-colors"
                >
                  Website
                </a>
              )}
              {safeFacebookUrl && (
                <a
                  href={safeFacebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline underline-offset-4 transition-colors"
                >
                  Facebook
                </a>
              )}
              {safeMessengerUrl && (
                <a
                  href={safeMessengerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline underline-offset-4 transition-colors"
                >
                  Messenger
                </a>
              )}
            </div>
          )}

          {showPlatformAttribution && (
            <div className="pt-2 flex items-center justify-center gap-1.5 text-[12px]">
              <span>Delivered with</span>
              <a
                href="/"
                style={{ color: theme.textPrimary }}
                className="inline-flex items-center gap-1 font-semibold hover:underline underline-offset-4"
              >
                {!footerMarkError ? (
                  <img
                    src={PICLAYA_MARK_ASSET}
                    alt=""
                    aria-hidden="true"
                    onError={() => setFooterMarkError(true)}
                    className="w-3.5 h-3.5 object-contain"
                  />
                ) : (
                  <PiclayaLogo
                    variant="symbol"
                    size="sm"
                    tone={theme.isDark ? 'purple-on-dark' : 'light'}
                    className="scale-75"
                  />
                )}
                <span>Piclaya</span>
              </a>
            </div>
          )}
        </footer>
      )}

      {/* Fullscreen Lightbox & 4s Slideshow Viewer */}
      {lightboxState !== null && filteredAndSortedMedia.length > 0 && (
        <GalleryLightbox
          items={filteredAndSortedMedia}
          activeIndex={lightboxState.index}
          originRect={lightboxState.originRect}
          initialSlideshow={lightboxState.slideshow}
          eventName={eventName}
          businessName={config.businessName || 'Piclaya'}
          theme={theme}
          favoriteSet={favoriteSet}
          allowIndividualDownload={allowIndividualDownload}
          reducedMotion={reducedMotion}
          onChangeIndex={(nextIdx) =>
            setLightboxState((prev) => (prev ? { ...prev, index: nextIdx } : null))
          }
          onCloseComplete={handleLightboxCloseComplete}
          onToggleFavorite={onToggleFavorite}
          onDownloadSingle={onDownloadSingle}
        />
      )}

      {/* Real-URL QR Share Modal */}
      <GalleryQrModal
        open={showQrModal}
        eventName={eventName}
        theme={theme}
        onClose={() => setShowQrModal(false)}
        onCopyLink={onCopyLink}
        onShareLink={onShareLink}
      />

      {/* Named Favorites / Shortlist Modal */}
      {onSubmitFavorites && (
        <GalleryFavoritesModal
          open={showFavoritesModal}
          favoriteCount={favoriteIds.length}
          businessName={config.businessName || 'the studio'}
          theme={theme}
          onClose={() => setShowFavoritesModal(false)}
          onSubmit={onSubmitFavorites}
        />
      )}
    </div>
  );
}
