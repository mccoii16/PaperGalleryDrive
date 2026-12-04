import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Heart,
  MessageCircle,
  Package,
  Send,
  Share2,
  X,
} from 'lucide-react';
import type { GalleryDesignConfig, PublicGalleryMediaItem } from '../types/gallery';
import { PhotostripFrame, SafeImage } from './SafeImage';
import {
  formatBytes,
  formatEventDate,
  sanitizeExternalUrl,
  splitIntoZipBatches,
} from '../utils/galleryUtils';

interface GalleryRendererProps {
  eventName: string;
  eventDate: string;
  description?: string;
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

export function GalleryRenderer({
  eventName,
  eventDate,
  description,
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
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectionMode, setSelectionMode] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [showFavoritesModal, setShowFavoritesModal] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestNote, setGuestNote] = useState('');
  const [isPrintInquiry, setIsPrintInquiry] = useState(true);
  const [submittingFav, setSubmittingFav] = useState(false);
  const [favSubmittedSuccess, setFavSubmittedSuccess] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);

  const initialBatchSize = isPreview ? 15 : 24;
  const [visibleCount, setVisibleCount] = useState(initialBatchSize);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const touchStartX = useRef<number | null>(null);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const coverMedia = useMemo(() => {
    return media.find((m) => m.id === config.coverMediaId) || media[0] || null;
  }, [media, config.coverMediaId]);

  const visibleMedia = useMemo(() => {
    if (activeCollection === 'favorites') {
      return media.filter((m) => favoriteSet.has(m.id));
    }
    if (activeCollection !== 'all') {
      return media.filter((m) => m.collectionId === activeCollection);
    }
    return media;
  }, [media, activeCollection, favoriteSet]);

  useEffect(() => {
    setVisibleCount(initialBatchSize);
  }, [activeCollection, initialBatchSize]);

  const displayedMedia = useMemo(
    () => visibleMedia.slice(0, visibleCount),
    [visibleMedia, visibleCount],
  );

  const hasMoreMedia = displayedMedia.length < visibleMedia.length;

  useEffect(() => {
    if (!hasMoreMedia || !loadMoreRef.current) return;
    const el = loadMoreRef.current;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) => Math.min(visibleMedia.length, prev + 24));
        }
      },
      { rootMargin: '500px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMoreMedia, visibleMedia.length]);

  const currentLightboxItem =
    lightboxIndex !== null && visibleMedia[lightboxIndex] ? visibleMedia[lightboxIndex] : null;

  // Preload next & previous lightbox previews so swiping/arrowing is instantaneous
  useEffect(() => {
    if (lightboxIndex === null || visibleMedia.length <= 1) return;
    const neighborIndices = [
      (lightboxIndex + 1) % visibleMedia.length,
      (lightboxIndex - 1 + visibleMedia.length) % visibleMedia.length,
    ];
    const preloaded: HTMLImageElement[] = [];
    for (const idx of neighborIndices) {
      const item = visibleMedia[idx];
      if (!item || !item.previewUrl) continue;
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.src = item.previewUrl;
      preloaded.push(img);
    }
    return () => {
      preloaded.length = 0;
    };
  }, [lightboxIndex, visibleMedia]);

  // Keyboard navigation for Lightbox
  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % Math.max(1, visibleMedia.length),
        );
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + visibleMedia.length) % Math.max(1, visibleMedia.length),
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxIndex, visibleMedia.length]);

  const toggleSelect = (mediaId: string) => {
    setSelectedIds((prev) =>
      prev.includes(mediaId) ? prev.filter((id) => id !== mediaId) : [...prev, mediaId],
    );
  };

  const selectedItems = useMemo(
    () => media.filter((m) => selectedSet.has(m.id)),
    [media, selectedSet],
  );

  const zipBatches = useMemo(() => {
    const target = selectedItems.length > 0 ? selectedItems : visibleMedia;
    return splitIntoZipBatches(target, maxZipFiles, maxZipMb * 1024 * 1024);
  }, [selectedItems, visibleMedia, maxZipFiles, maxZipMb]);

  const isDark = config.theme === 'dark';
  const borderSubtle = isDark ? 'rgba(249,248,245,0.12)' : 'rgba(25,25,25,0.10)';
  const surfaceBg = isDark ? 'rgba(255,255,255,0.04)' : 'rgba(25,25,25,0.03)';

  const headingFontFamily =
    config.headingFont === 'Cormorant Garamond'
      ? 'var(--font-display)'
      : 'var(--font-sans)';
  const bodyFontFamily =
    config.bodyFont === 'Cormorant Garamond'
      ? 'var(--font-display)'
      : 'var(--font-sans)';

  const headingSizeClass =
    config.headingSize === 'sm'
      ? 'text-3xl sm:text-4xl'
      : config.headingSize === 'md'
        ? 'text-4xl sm:text-5xl'
        : 'text-5xl sm:text-6xl lg:text-[4.25rem]';

  const bodySizeClass = config.bodySize === 'sm' ? 'text-xs sm:text-sm' : 'text-sm sm:text-base';

  const coverHeightClass =
    config.coverHeight === 'compact'
      ? 'min-h-[46vh]'
      : config.coverHeight === 'standard'
        ? 'min-h-[64vh]'
        : 'min-h-[82vh]';

  const contentWidthClass =
    config.contentWidth === 'narrow'
      ? 'max-w-[960px]'
      : config.contentWidth === 'wide'
        ? 'max-w-[1440px]'
        : 'max-w-[1220px]';

  const gapClass =
    config.imageSpacing === 'tight'
      ? 'gap-2.5 sm:gap-3'
      : config.imageSpacing === 'airy'
        ? 'gap-6 sm:gap-9'
        : 'gap-4 sm:gap-6';

  const titleAlignClass =
    config.titleAlignment === 'left'
      ? 'items-start text-left'
      : config.titleAlignment === 'right'
        ? 'items-end text-right'
        : 'items-center text-center';

  const safeMessengerUrl = sanitizeExternalUrl(config.messengerUrl);
  const safeWebsiteUrl = sanitizeExternalUrl(config.websiteUrl);
  const safeFacebookUrl = sanitizeExternalUrl(config.facebookUrl);

  const handleBatchDownload = async (items: PublicGalleryMediaItem[], label?: string) => {
    if (!onDownloadZip || items.length === 0) return;
    setDownloadingZip(true);
    try {
      await onDownloadZip(items, label);
    } finally {
      setDownloadingZip(false);
    }
  };

  const handleFavoriteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSubmitFavorites || favoriteIds.length === 0) return;
    setSubmittingFav(true);
    try {
      await onSubmitFavorites({
        guestName: guestName.trim(),
        guestEmail: guestEmail.trim(),
        note: guestNote.trim(),
        isPrintInquiry,
      });
      setFavSubmittedSuccess(true);
    } finally {
      setSubmittingFav(false);
    }
  };

  const renderPhotoCard = (
    item: PublicGalleryMediaItem,
    index: number,
    aspectOverrideClass?: string,
  ) => {
    const isFav = favoriteSet.has(item.id);
    const isSelected = selectedSet.has(item.id);
    const isStrip = config.layout === 'photostrip' || item.isPhotostrip;

    return (
      <figure
        key={item.id}
        className={`group relative overflow-hidden ${isStrip ? '' : 'bg-black/5'}`}
        style={{
          outline: isSelected ? `2px solid ${config.accentColor}` : undefined,
          outlineOffset: isSelected ? '2px' : undefined,
        }}
      >
        <button
          type="button"
          onClick={() => {
            if (selectionMode) {
              toggleSelect(item.id);
            } else {
              setLightboxIndex(index);
            }
          }}
          aria-label={`View photograph ${item.filename}`}
          className="block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {isStrip && item.stripFrames && item.stripFrames.length > 0 ? (
            <PhotostripFrame
              frames={item.stripFrames}
              caption={item.stripCaption || eventName}
              alt={item.filename}
              brandName={config.businessName}
            />
          ) : (
            <div className={`w-full overflow-hidden ${aspectOverrideClass || ''}`}>
              <SafeImage
                src={item.thumbUrl}
                fallbackSrc={item.fallbackThumbUrl}
                alt={item.filename}
                loading={index < 6 ? 'eager' : 'lazy'}
                fetchPriority={index < 3 ? 'high' : 'auto'}
                className={`w-full ${
                  aspectOverrideClass ? 'h-full object-cover' : 'h-auto object-cover'
                } transition-transform duration-500 group-hover:scale-[1.02]`}
              />
            </div>
          )}
        </button>

        {/* Selection Checkmark Overlay */}
        {(selectionMode || isSelected) && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleSelect(item.id);
            }}
            aria-label={isSelected ? `Deselect ${item.filename}` : `Select ${item.filename}`}
            aria-pressed={isSelected}
            className="absolute top-3 left-3 z-10 w-7 h-7 rounded-full flex items-center justify-center border transition-colors"
            style={{
              backgroundColor: isSelected ? config.accentColor : 'rgba(25,25,25,0.55)',
              borderColor: isSelected ? config.accentColor : 'rgba(255,255,255,0.75)',
              color: '#FFFFFF',
            }}
          >
            {isSelected && <Check className="w-4 h-4" strokeWidth={2.5} />}
          </button>
        )}

        {/* Quiet Hover/Mobile Action Overlay */}
        <div className="absolute bottom-2.5 right-2.5 z-10 flex items-center gap-1.5 opacity-95 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-200">
          {onToggleFavorite && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(item.id);
              }}
              aria-label={isFav ? `Remove ${item.filename} from favorites` : `Favorite ${item.filename}`}
              aria-pressed={isFav}
              className="w-9 h-9 rounded-full bg-black/60 text-white backdrop-blur-sm flex items-center justify-center hover:bg-black/80 transition-colors"
            >
              <Heart
                className="w-4 h-4"
                fill={isFav ? config.accentColor : 'none'}
                stroke={isFav ? config.accentColor : 'currentColor'}
              />
            </button>
          )}

          {allowIndividualDownload && onDownloadSingle && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void onDownloadSingle(item);
              }}
              aria-label={`Download ${item.filename}`}
              className="w-9 h-9 rounded-full bg-black/60 text-white backdrop-blur-sm flex items-center justify-center hover:bg-black/80 transition-colors"
            >
              <Download className="w-4 h-4" />
            </button>
          )}
        </div>
      </figure>
    );
  };

  return (
    <div
      style={{
        backgroundColor: config.backgroundColor,
        color: config.headingColor,
        fontFamily: bodyFontFamily,
      }}
      className="min-h-full w-full transition-colors duration-200"
    >
      {/* Optional Minimal Branded Header */}
      {config.showHeader && (
        <header
          style={{ borderColor: borderSubtle }}
          className="w-full border-b px-4 sm:px-8 h-14 flex items-center justify-between gap-4"
        >
          <span
            style={{ fontFamily: headingFontFamily }}
            className="text-lg sm:text-xl font-medium tracking-tight truncate"
          >
            {config.showBranding ? config.businessName : eventName}
          </span>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {onToggleFavorite && (
              <button
                type="button"
                onClick={() => {
                  setActiveCollection('favorites');
                  if (favoriteIds.length > 0 && !isPreview) {
                    setShowFavoritesModal(true);
                  }
                }}
                aria-label={`View favorites (${favoriteIds.length})`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium transition-opacity hover:opacity-80 whitespace-nowrap"
              >
                <Heart
                  className="w-3.5 h-3.5"
                  fill={favoriteIds.length > 0 ? config.accentColor : 'none'}
                  stroke={favoriteIds.length > 0 ? config.accentColor : 'currentColor'}
                />
                <span className="tabular-nums">{favoriteIds.length}</span>
              </button>
            )}

            {onCopyLink && (
              <button
                type="button"
                onClick={onCopyLink}
                aria-label="Copy gallery link"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs hover:opacity-80 transition-opacity whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Copy link</span>
              </button>
            )}

            {onShareLink && (
              <button
                type="button"
                onClick={onShareLink}
                aria-label="Share gallery"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs hover:opacity-80 transition-opacity whitespace-nowrap"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Share</span>
              </button>
            )}
          </div>
        </header>
      )}

      {/* Cover Section (Fullscreen, Split, or Minimal) */}
      {config.coverStyle === 'fullscreen' && (
        <section
          className={`relative w-full ${coverHeightClass} flex flex-col justify-end overflow-hidden bg-[#191919]`}
        >
          {coverMedia && (
            <SafeImage
              src={coverMedia.previewUrl}
              fallbackSrc={coverMedia.fallbackPreviewUrl}
              alt={eventName}
              loading="eager"
              fetchPriority="high"
              className="absolute inset-0 w-full h-full object-cover"
              style={{ objectPosition: `${config.coverFocalX}% ${config.coverFocalY}%` }}
            />
          )}
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(to top, rgba(16,15,14,${Math.min(
                0.92,
                config.overlayOpacity / 100 + 0.32,
              )}) 0%, rgba(16,15,14,${config.overlayOpacity / 100}) 50%, rgba(16,15,14,${
                config.overlayOpacity / 180
              }) 100%)`,
            }}
          />
          <div
            className={`relative z-10 ${contentWidthClass} w-full mx-auto px-6 sm:px-10 py-14 sm:py-20 flex flex-col ${titleAlignClass} text-[#F9F8F5]`}
          >
            <p className="text-xs tracking-[0.22em] uppercase opacity-85 mb-3">
              {formatEventDate(eventDate)}
            </p>
            <h1
              style={{ fontFamily: headingFontFamily, fontWeight: config.headingWeight }}
              className={`${headingSizeClass} leading-[1.05] max-w-4xl`}
            >
              {eventName}
            </h1>
            {config.showBranding && (
              <p className="text-xs tracking-[0.16em] opacity-80 mt-5">
                {config.businessName}
              </p>
            )}
          </div>
        </section>
      )}

      {config.coverStyle === 'split' && (
        <section
          style={{ borderColor: borderSubtle }}
          className={`w-full border-b grid lg:grid-cols-2 items-stretch ${
            config.coverHeight === 'compact' ? 'min-h-[420px]' : 'min-h-[560px]'
          }`}
        >
          <div className="px-6 sm:px-12 lg:px-16 py-14 flex flex-col justify-center gap-5">
            <p
              style={{ color: config.bodyColor }}
              className="text-xs tracking-[0.2em] uppercase"
            >
              {formatEventDate(eventDate)}
            </p>
            <h1
              style={{
                fontFamily: headingFontFamily,
                fontWeight: config.headingWeight,
                color: config.headingColor,
              }}
              className={`${headingSizeClass} leading-[1.06]`}
            >
              {eventName}
            </h1>
            {(config.welcomeMessage || description) && (
              <p
                style={{ color: config.bodyColor }}
                className={`${bodySizeClass} leading-relaxed max-w-xl`}
              >
                {config.welcomeMessage || description}
              </p>
            )}
            {config.showBranding && (
              <p style={{ color: config.accentColor }} className="text-xs tracking-[0.16em] pt-2">
                {config.businessName}
              </p>
            )}
          </div>

          <div className="relative min-h-[320px] lg:h-full overflow-hidden bg-black/5">
            {coverMedia && (
              <SafeImage
                src={coverMedia.previewUrl}
                fallbackSrc={coverMedia.fallbackPreviewUrl}
                alt={eventName}
                loading="eager"
                fetchPriority="high"
                className="w-full h-full object-cover"
                style={{ objectPosition: `${config.coverFocalX}% ${config.coverFocalY}%` }}
              />
            )}
          </div>
        </section>
      )}

      {config.coverStyle === 'minimal' && (
        <section className={`${contentWidthClass} mx-auto px-6 sm:px-10 pt-14 pb-10 space-y-8`}>
          <div
            className={`space-y-3 flex flex-col ${
              config.textAlignment === 'center' ? 'items-center text-center' : 'items-start text-left'
            }`}
          >
            <p style={{ color: config.bodyColor }} className="text-xs tracking-[0.2em] uppercase">
              {formatEventDate(eventDate)}
            </p>
            <h1
              style={{
                fontFamily: headingFontFamily,
                fontWeight: config.headingWeight,
                color: config.headingColor,
              }}
              className={`${headingSizeClass} leading-[1.06] max-w-3xl`}
            >
              {eventName}
            </h1>
            {(config.welcomeMessage || description) && (
              <p
                style={{ color: config.bodyColor }}
                className={`${bodySizeClass} leading-relaxed max-w-2xl`}
              >
                {config.welcomeMessage || description}
              </p>
            )}
          </div>

          {coverMedia && (
            <div className="aspect-[16/9] max-h-[62vh] w-full overflow-hidden bg-black/5">
              <SafeImage
                src={coverMedia.previewUrl}
                fallbackSrc={coverMedia.fallbackPreviewUrl}
                alt={eventName}
                loading="eager"
                fetchPriority="high"
                className="w-full h-full object-cover"
                style={{ objectPosition: `${config.coverFocalX}% ${config.coverFocalY}%` }}
              />
            </div>
          )}
        </section>
      )}

      {/* Welcome Note (shown below fullscreen cover) */}
      {config.coverStyle === 'fullscreen' && (config.welcomeMessage || description) && (
        <div
          className={`${contentWidthClass} mx-auto px-6 sm:px-10 pt-12 pb-4 ${
            config.textAlignment === 'center' ? 'text-center' : 'text-left'
          }`}
        >
          <p
            style={{ color: config.bodyColor }}
            className={`${bodySizeClass} leading-relaxed max-w-2xl ${
              config.textAlignment === 'center' ? 'mx-auto' : ''
            }`}
          >
            {config.welcomeMessage || description}
          </p>
        </div>
      )}

      {/* Collection Navigation & Guest Action Bar */}
      <div
        style={{ borderColor: borderSubtle, backgroundColor: config.backgroundColor }}
        className="sticky top-0 z-20 border-b backdrop-blur-md"
      >
        <div
          className={`${contentWidthClass} mx-auto px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-3`}
        >
          {/* Chapters */}
          <div className="flex items-center gap-1 overflow-x-auto max-w-full pb-0.5">
            <button
              type="button"
              onClick={() => setActiveCollection('all')}
              className="px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              style={{
                color: activeCollection === 'all' ? config.headingColor : config.bodyColor,
                borderBottom:
                  activeCollection === 'all' ? `2px solid ${config.accentColor}` : '2px solid transparent',
              }}
            >
              All Photos ({media.length})
            </button>
            {collections.map((col) => (
              <button
                key={col.id}
                type="button"
                onClick={() => setActiveCollection(col.id)}
                className="px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                style={{
                  color: activeCollection === col.id ? config.headingColor : config.bodyColor,
                  borderBottom:
                    activeCollection === col.id
                      ? `2px solid ${config.accentColor}`
                      : '2px solid transparent',
                }}
              >
                {col.name}
              </button>
            ))}
            {onToggleFavorite && (
              <button
                type="button"
                onClick={() => setActiveCollection('favorites')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                style={{
                  color: activeCollection === 'favorites' ? config.headingColor : config.bodyColor,
                  borderBottom:
                    activeCollection === 'favorites'
                      ? `2px solid ${config.accentColor}`
                      : '2px solid transparent',
                }}
              >
                <Heart className="w-3 h-3" /> Favorites ({favoriteIds.length})
              </button>
            )}
          </div>

          {/* Selection & Download Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {allowBulkDownload && (
              <button
                type="button"
                onClick={() => {
                  if (selectionMode) {
                    setSelectionMode(false);
                    setSelectedIds([]);
                  } else {
                    setSelectionMode(true);
                  }
                }}
                style={{
                  borderColor: borderSubtle,
                  backgroundColor: selectionMode ? surfaceBg : 'transparent',
                }}
                className="px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap"
              >
                {selectionMode ? `Done (${selectedIds.length})` : 'Select'}
              </button>
            )}

            {allowBulkDownload && onDownloadZip && visibleMedia.length > 0 && (
              <button
                type="button"
                disabled={downloadingZip}
                onClick={() => void handleBatchDownload(zipBatches[0] || visibleMedia)}
                style={{
                  backgroundColor: config.headingColor,
                  color: config.backgroundColor,
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium hover:opacity-90 disabled:opacity-50 transition-opacity whitespace-nowrap"
              >
                <Package className="w-3.5 h-3.5" />
                {downloadingZip
                  ? 'Preparing ZIP…'
                  : selectedIds.length > 0
                    ? `Download Selected (${selectedIds.length})`
                    : 'Download All'}
              </button>
            )}

            {onSubmitFavorites && favoriteIds.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setFavSubmittedSuccess(false);
                  setShowFavoritesModal(true);
                }}
                style={{
                  borderColor: config.accentColor,
                  color: config.accentColor,
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border whitespace-nowrap"
              >
                <Send className="w-3 h-3" /> Submit Favorites
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Photo Gallery Canvas — 4 Distinct Layout Systems */}
      <section className={`${contentWidthClass} mx-auto px-4 sm:px-8 py-10 sm:py-14`}>
        {visibleMedia.length === 0 ? (
          <div
            style={{ borderColor: borderSubtle }}
            className="border p-14 text-center space-y-2"
          >
            <h2 style={{ fontFamily: headingFontFamily }} className="text-2xl">
              {activeCollection === 'favorites'
                ? 'No favorites yet'
                : 'No photographs in this collection'}
            </h2>
            <p style={{ color: config.bodyColor }} className="text-sm">
              {activeCollection === 'favorites'
                ? 'Tap the heart icon on any photograph to build your shortlist.'
                : 'Select another chapter above to continue browsing.'}
            </p>
          </div>
        ) : config.layout === 'editorial' ? (
          /* LAYOUT 1: EDITORIAL — rhythmic hero spread + alternating diptych & asymmetric sections */
          <div className={`space-y-6 sm:space-y-10`}>
            {displayedMedia.map((item, idx) => {
              // Group into repeating 5-item magazine cadence: 0=Full spread, 1+2=Balanced 2-up, 3+4=Asymmetric 7/5
              const mod = idx % 5;
              if (mod === 0) {
                return (
                  <div key={item.id} className="w-full">
                    {renderPhotoCard(item, idx, 'aspect-[16/10] sm:aspect-[16/9]')}
                  </div>
                );
              }
              if (mod === 1) {
                const pair = displayedMedia[idx + 1];
                return (
                  <div key={item.id} className={`grid sm:grid-cols-2 ${gapClass}`}>
                    {renderPhotoCard(item, idx, 'aspect-[3/4]')}
                    {pair && renderPhotoCard(pair, idx + 1, 'aspect-[3/4]')}
                  </div>
                );
              }
              if (mod === 2) return null;
              if (mod === 3) {
                const pair = displayedMedia[idx + 1];
                return (
                  <div key={item.id} className={`grid md:grid-cols-12 ${gapClass} items-stretch`}>
                    <div className="md:col-span-7">
                      {renderPhotoCard(item, idx, 'aspect-[4/3] md:h-full')}
                    </div>
                    {pair && (
                      <div className="md:col-span-5">
                        {renderPhotoCard(pair, idx + 1, 'aspect-[3/4] md:h-full')}
                      </div>
                    )}
                  </div>
                );
              }
              return null;
            })}
          </div>
        ) : config.layout === 'mosaic' ? (
          /* LAYOUT 2: MOSAIC — responsive natural-aspect masonry columns */
          <div className="columns-1 sm:columns-2 lg:columns-3 gap-5 space-y-5">
            {displayedMedia.map((item, idx) => (
              <div key={item.id} className="break-inside-avoid">
                {renderPhotoCard(item, idx)}
              </div>
            ))}
          </div>
        ) : config.layout === 'classic' ? (
          /* LAYOUT 3: CLASSIC — balanced uniform photography grid */
          <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 ${gapClass}`}>
            {displayedMedia.map((item, idx) => renderPhotoCard(item, idx, 'aspect-[4/3]'))}
          </div>
        ) : (
          /* LAYOUT 4: PHOTOSTRIP — vertical 2x6 photobooth strips with zero cropping */
          <div className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 ${gapClass}`}>
            {displayedMedia.map((item, idx) => renderPhotoCard(item, idx))}
          </div>
        )}

        {/* Progressive Infinite-Scroll Sentinel + Explicit Load More Control */}
        {hasMoreMedia && (
          <div ref={loadMoreRef} className="mt-10 flex flex-col items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => Math.min(visibleMedia.length, prev + 24))}
              style={{ borderColor: borderSubtle, color: config.headingColor }}
              className="px-6 py-2.5 text-xs font-medium tracking-wide border hover:opacity-80 transition-opacity"
            >
              Load more photographs ({visibleMedia.length - displayedMedia.length} remaining)
            </button>
          </div>
        )}

        {/* Batch Split Info (if selection exceeds single ZIP cap) */}
        {allowBulkDownload && zipBatches.length > 1 && onDownloadZip && (
          <div
            style={{ borderColor: borderSubtle, backgroundColor: surfaceBg }}
            className="mt-10 p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <p className="text-sm font-medium">
                Large download automatically split into {zipBatches.length} ZIP batches
              </p>
              <p style={{ color: config.bodyColor }} className="text-xs">
                Each ZIP stays under {maxZipFiles} files / {maxZipMb} MB for fast, reliable downloads.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {zipBatches.map((batch, bIdx) => (
                <button
                  key={bIdx}
                  type="button"
                  disabled={downloadingZip}
                  onClick={() => void handleBatchDownload(batch, `part-${bIdx + 1}`)}
                  style={{ borderColor: borderSubtle }}
                  className="px-3.5 py-2 text-xs font-medium border hover:opacity-80 whitespace-nowrap"
                >
                  Download Batch {bIdx + 1} ({batch.length})
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Branded Footer + Optional Messenger Booking CTA */}
      {config.showFooter && (
        <footer
          style={{ borderColor: borderSubtle }}
          className="border-t py-14 px-6 text-center space-y-5"
        >
          {config.bookingCtaEnabled && safeMessengerUrl && (
            <div className="space-y-3 pb-4">
              <p style={{ color: config.bodyColor }} className="text-xs">
                Planning an upcoming wedding, celebration, or event?
              </p>
              <a
                href={safeMessengerUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  backgroundColor: config.accentColor,
                  color: '#FFFFFF',
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4" />
                {config.bookingCtaLabel || 'Inquire Now'}
              </a>
            </div>
          )}

          <p
            style={{ fontFamily: headingFontFamily, color: config.headingColor }}
            className="text-xl sm:text-2xl italic"
          >
            {config.footerMessage || `Photographs delivered by ${config.businessName || 'PaperGallery'}.`}
          </p>

          <div
            style={{ color: config.bodyColor }}
            className="flex items-center justify-center gap-4 text-xs"
          >
            {safeWebsiteUrl && (
              <a href={safeWebsiteUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                Website
              </a>
            )}
            {safeFacebookUrl && (
              <a href={safeFacebookUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                Facebook
              </a>
            )}
            {safeMessengerUrl && (
              <a href={safeMessengerUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                Messenger
              </a>
            )}
          </div>

          {showPlatformAttribution && (
            <p
              style={{ color: config.bodyColor }}
              className="pt-4 text-[11px] tracking-[0.14em] uppercase opacity-60"
            >
              Powered by{' '}
              <a href="/" className="underline underline-offset-4 hover:opacity-100">
                PaperGallery
              </a>
            </p>
          )}
        </footer>
      )}

      {/* Fullscreen Lightbox — ZERO Cropping, Keyboard + Mobile Swipe */}
      {currentLightboxItem && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Fullscreen view of ${currentLightboxItem.filename}`}
          className="fixed inset-0 z-50 bg-[#0E0E0D]/96 text-[#F9F8F5] flex flex-col"
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
            const delta = endX - touchStartX.current;
            if (Math.abs(delta) > 48) {
              if (delta < 0) {
                setLightboxIndex((lightboxIndex + 1) % visibleMedia.length);
              } else {
                setLightboxIndex((lightboxIndex - 1 + visibleMedia.length) % visibleMedia.length);
              }
            }
            touchStartX.current = null;
          }}
        >
          {/* Lightbox Top Bar */}
          <div className="flex items-center justify-between px-4 sm:px-6 h-14 border-b border-white/10 shrink-0">
            <div className="min-w-0">
              <p className="text-xs font-mono truncate">{currentLightboxItem.filename}</p>
              <p className="text-[11px] text-white/60 tabular-nums">
                {lightboxIndex + 1} / {visibleMedia.length} · {formatBytes(currentLightboxItem.sizeBytes)}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {onToggleFavorite && (
                <button
                  type="button"
                  onClick={() => onToggleFavorite(currentLightboxItem.id)}
                  aria-label="Toggle favorite"
                  className="h-9 px-3 text-xs inline-flex items-center gap-1.5 border border-white/15 hover:bg-white/10 transition-colors"
                >
                  <Heart
                    className="w-4 h-4"
                    fill={favoriteSet.has(currentLightboxItem.id) ? config.accentColor : 'none'}
                    stroke={favoriteSet.has(currentLightboxItem.id) ? config.accentColor : 'currentColor'}
                  />
                  <span className="hidden sm:inline">
                    {favoriteSet.has(currentLightboxItem.id) ? 'Favorited' : 'Favorite'}
                  </span>
                </button>
              )}

              {allowIndividualDownload && onDownloadSingle && (
                <button
                  type="button"
                  onClick={() => void onDownloadSingle(currentLightboxItem)}
                  className="h-9 px-3.5 text-xs font-medium inline-flex items-center gap-1.5 bg-[#F9F8F5] text-[#191919] hover:opacity-90 transition-opacity"
                >
                  <Download className="w-3.5 h-3.5" /> Download Original
                </button>
              )}

              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Close fullscreen viewer"
                className="w-9 h-9 flex items-center justify-center hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Uncropped Image Stage */}
          <div className="flex-1 relative flex items-center justify-center p-4 sm:p-8 min-h-0">
            {visibleMedia.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex((lightboxIndex - 1 + visibleMedia.length) % visibleMedia.length)
                }
                aria-label="Previous photograph"
                className="absolute left-3 sm:left-6 z-10 w-11 h-11 rounded-full bg-black/50 border border-white/15 flex items-center justify-center hover:bg-black/80 transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            {currentLightboxItem.isPhotostrip && currentLightboxItem.stripFrames?.length ? (
              <div className="h-full max-h-[82vh] aspect-[1/3]">
                <PhotostripFrame
                  frames={currentLightboxItem.stripFrames}
                  caption={currentLightboxItem.stripCaption || eventName}
                  alt={currentLightboxItem.filename}
                  brandName={config.businessName}
                  className="h-full w-auto mx-auto"
                />
              </div>
            ) : (
              <div className="relative flex items-center justify-center max-h-[82vh] max-w-full">
                <SafeImage
                  key={currentLightboxItem.id}
                  src={currentLightboxItem.previewUrl}
                  fallbackSrc={currentLightboxItem.fallbackPreviewUrl || currentLightboxItem.thumbUrl}
                  alt={currentLightboxItem.filename}
                  loading="eager"
                  fetchPriority="high"
                  className="max-h-[82vh] max-w-full object-contain select-none"
                />
              </div>
            )}

            {visibleMedia.length > 1 && (
              <button
                type="button"
                onClick={() => setLightboxIndex((lightboxIndex + 1) % visibleMedia.length)}
                aria-label="Next photograph"
                className="absolute right-3 sm:right-6 z-10 w-11 h-11 rounded-full bg-black/50 border border-white/15 flex items-center justify-center hover:bg-black/80 transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Optional Named Favorites / Print Inquiry Modal */}
      {showFavoritesModal && onSubmitFavorites && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Submit favorites collection"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="max-w-md w-full bg-[#F9F8F5] text-[#191919] border border-[#191919]/15 p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-editorial text-3xl">Your Favorites ({favoriteIds.length})</h2>
                <p className="text-xs text-[#6E6A67] mt-1">
                  Share your curated list with {config.businessName} for album design or extra fine-art prints.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFavoritesModal(false)}
                aria-label="Close favorites modal"
                className="w-8 h-8 flex items-center justify-center text-[#6E6A67] hover:text-[#191919]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {favSubmittedSuccess ? (
              <div className="py-4 space-y-4 text-center">
                <p className="font-editorial text-2xl">Shortlist received</p>
                <p className="text-xs text-[#6E6A67]">
                  Your {favoriteIds.length} favorite photographs have been sent to {config.businessName}.
                </p>
                <button
                  type="button"
                  onClick={() => setShowFavoritesModal(false)}
                  className="px-5 py-2 text-xs font-medium bg-[#191919] text-[#F9F8F5]"
                >
                  Return to gallery
                </button>
              </div>
            ) : (
              <form onSubmit={handleFavoriteSubmit} className="space-y-4">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#6E6A67]">
                    Collection name or your name {isPrintInquiry ? '(recommended for prints)' : '(optional)'}
                  </span>
                  <input
                    type="text"
                    required={isPrintInquiry}
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="e.g., Isabella’s Album Picks"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#191919]/15"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#6E6A67]">Email (optional — only for print quotes)</span>
                  <input
                    type="email"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#191919]/15"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#6E6A67]">Print sizes or notes (optional)</span>
                  <textarea
                    rows={3}
                    value={guestNote}
                    onChange={(e) => setGuestNote(e.target.value)}
                    placeholder="e.g., 5R matte prints or 10x10 linen album"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#191919]/15"
                  />
                </label>

                <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPrintInquiry}
                    onChange={(e) => setIsPrintInquiry(e.target.checked)}
                    className="accent-[#191919]"
                  />
                  <span>Request additional print / album quote from {config.businessName || 'the studio'}</span>
                </label>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowFavoritesModal(false)}
                    className="px-4 py-2 text-xs border border-[#191919]/15"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingFav}
                    className="px-5 py-2 text-xs font-medium bg-[#191919] text-[#F9F8F5] disabled:opacity-50"
                  >
                    {submittingFav ? 'Sending…' : 'Send Favorites'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
