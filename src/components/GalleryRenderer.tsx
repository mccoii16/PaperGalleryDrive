import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Grid2x2,
  Heart,
  LayoutGrid,
  MessageCircle,
  Package,
  QrCode,
  Rows3,
  Send,
  Share2,
  X,
} from 'lucide-react';
import type {
  GalleryDesignConfig,
  GalleryLayoutMode,
  PublicGalleryMediaItem,
} from '../types/gallery';
import { PhotostripFrame, SafeImage } from './SafeImage';
import {
  useCoverDriftVar,
  useIsCompactViewport,
  usePrefersReducedMotion,
  useRevealOnce,
} from '../hooks/useMotion';
import { getFirstRowCount } from '../utils/motionUtils';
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

const LEGACY_LIGHT_BG = new Set(['#f9f8f5', '#f7f6f2']);
const LEGACY_LIGHT_HEADING = new Set(['#191919', '#171717']);
const LEGACY_LIGHT_BODY = new Set(['#57534e', '#6e6a67', '#4e4842']);
const LEGACY_ACCENT = new Set(['#b98094', '#f3d5de', '#d9b7c0']);

const GUEST_LAYOUT_OPTIONS: Array<{
  id: Exclude<GalleryLayoutMode, 'photostrip'>;
  label: string;
  icon: typeof Rows3;
}> = [
  { id: 'editorial', label: 'Editorial', icon: Rows3 },
  { id: 'mosaic', label: 'Mosaic', icon: LayoutGrid },
  { id: 'classic', label: 'Classic', icon: Grid2x2 },
];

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
  const [activeLayout, setActiveLayout] = useState<GalleryLayoutMode>(config.layout);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectionMode, setSelectionMode] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [lightboxClosing, setLightboxClosing] = useState(false);
  const [showFavoritesModal, setShowFavoritesModal] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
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
  const coverRef = useRef<HTMLElement | null>(null);
  const collectionHeadingRef = useRef<HTMLDivElement | null>(null);
  const touchStartX = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const reducedMotion = usePrefersReducedMotion();
  const isCompactViewport = useIsCompactViewport();

  useCoverDriftVar(coverRef, reducedMotion, isCompactViewport);
  const headingRevealed = useRevealOnce(collectionHeadingRef, reducedMotion);

  // Sync layout when photographer updates layout in editor preview
  useEffect(() => {
    setActiveLayout(config.layout);
  }, [config.layout]);

  // Generate QR code on demand when guest opens QR share dialog
  useEffect(() => {
    if (!showQrModal || typeof window === 'undefined') return;
    let active = true;
    QRCode.toDataURL(window.location.href, {
      width: 480,
      margin: 2,
      color: { dark: '#142D2B', light: '#FFFAF6' },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [showQrModal]);

  // Cleanup close timer on unmount
  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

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

  const activeCollectionLabel = useMemo(() => {
    if (activeCollection === 'all') return 'All Photographs';
    if (activeCollection === 'favorites') return 'Your Favorites';
    return collections.find((c) => c.id === activeCollection)?.name || 'Collection';
  }, [activeCollection, collections]);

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

  const openLightbox = useCallback((index: number) => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setLightboxClosing(false);
    setLightboxIndex(index);
  }, []);

  const closeLightbox = useCallback(() => {
    if (reducedMotion) {
      setLightboxIndex(null);
      setLightboxClosing(false);
      return;
    }
    setLightboxClosing(true);
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      setLightboxIndex(null);
      setLightboxClosing(false);
      closeTimerRef.current = null;
    }, 155);
  }, [reducedMotion]);

  const currentLightboxItem =
    lightboxIndex !== null && visibleMedia[lightboxIndex] ? visibleMedia[lightboxIndex] : null;

  // Preload next & previous lightbox previews so rapid photo navigation is immediate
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
      if (e.key === 'Escape') closeLightbox();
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
  }, [lightboxIndex, visibleMedia.length, closeLightbox]);

  const handleSelectChapter = (chapterId: string) => {
    setActiveCollection(chapterId);
    if (!isPreview && collectionHeadingRef.current) {
      const rect = collectionHeadingRef.current.getBoundingClientRect();
      // Only scroll back up to chapter heading if the guest was scrolled past it
      if (rect.top < 56) {
        const targetTop = window.scrollY + rect.top - 78;
        window.scrollTo({
          top: Math.max(0, targetTop),
          behavior: reducedMotion ? 'auto' : 'smooth',
        });
      }
    }
  };

  const scrollToCollection = () => {
    if (!collectionHeadingRef.current) return;
    const top = window.scrollY + collectionHeadingRef.current.getBoundingClientRect().top - 76;
    window.scrollTo({
      top: Math.max(0, top),
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  };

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

  // Resolve palette while preserving every studio's custom branding colors
  const isDark = config.theme === 'dark';
  const resolvedBg = isDark
    ? config.backgroundColor || '#101F1E'
    : LEGACY_LIGHT_BG.has((config.backgroundColor || '').toLowerCase())
      ? '#F3ECDF'
      : config.backgroundColor || '#F3ECDF';

  const resolvedHeadingColor = isDark
    ? config.headingColor || '#FFFAF6'
    : LEGACY_LIGHT_HEADING.has((config.headingColor || '').toLowerCase())
      ? '#142D2B'
      : config.headingColor || '#142D2B';

  const resolvedBodyColor = isDark
    ? config.bodyColor || '#D5CFC5'
    : LEGACY_LIGHT_BODY.has((config.bodyColor || '').toLowerCase())
      ? '#3B5754'
      : config.bodyColor || '#3B5754';

  const resolvedAccentColor = LEGACY_ACCENT.has((config.accentColor || '').toLowerCase())
    ? '#B84634'
    : config.accentColor || '#B84634';

  const tealBandBg = isDark ? '#123A38' : '#195451';
  const tealText = '#FFFAF6';
  const borderSubtle = isDark ? 'rgba(255,250,246,0.14)' : 'rgba(20,45,43,0.13)';
  const surfaceSoft = isDark ? 'rgba(255,250,246,0.06)' : '#FAF6EE';

  const headingFontFamily =
    config.headingFont === 'Cormorant Garamond' ? 'var(--font-display)' : 'var(--font-sans)';
  const bodyFontFamily =
    config.bodyFont === 'Cormorant Garamond' ? 'var(--font-display)' : 'var(--font-sans)';

  const headingSizeClass =
    config.headingSize === 'sm'
      ? 'text-3xl sm:text-4xl'
      : config.headingSize === 'md'
        ? 'text-4xl sm:text-5xl'
        : 'text-[40px] sm:text-5xl lg:text-[3.75rem]';

  const bodySizeClass = config.bodySize === 'sm' ? 'text-xs sm:text-sm' : 'text-sm sm:text-[15px]';

  const coverHeightClass =
    config.coverHeight === 'compact'
      ? 'min-h-[46vh]'
      : config.coverHeight === 'standard'
        ? 'min-h-[62vh]'
        : 'min-h-[76vh]';

  const contentWidthClass =
    config.contentWidth === 'narrow'
      ? 'max-w-[960px]'
      : config.contentWidth === 'wide'
        ? 'max-w-[1400px]'
        : 'max-w-[1220px]';

  const gapClass =
    config.imageSpacing === 'tight'
      ? 'gap-2.5 sm:gap-3.5'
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

  const firstRowCount = getFirstRowCount(activeLayout, isCompactViewport);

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

  const coverDriftStyle: React.CSSProperties = {
    objectPosition: `${config.coverFocalX}% ${config.coverFocalY}%`,
    transform: reducedMotion
      ? undefined
      : 'translate3d(0, var(--pg-cover-drift, 0px), 0) scale(1.045)',
    willChange: reducedMotion ? undefined : 'transform',
  };

  const renderPhotoCard = (
    item: PublicGalleryMediaItem,
    index: number,
    aspectOverrideClass?: string,
  ) => {
    const isFav = favoriteSet.has(item.id);
    const isSelected = selectedSet.has(item.id);
    const isStrip = activeLayout === 'photostrip' || item.isPhotostrip;
    const shouldAnimateRow = !reducedMotion && headingRevealed && index < firstRowCount;

    return (
      <figure
        key={item.id}
        className={`group relative overflow-hidden ${isStrip ? '' : 'rounded-lg bg-[#142D2B]/5'} ${
          shouldAnimateRow ? 'pg-row-reveal' : ''
        }`}
        style={{
          outline: isSelected ? `2px solid ${resolvedAccentColor}` : undefined,
          outlineOffset: isSelected ? '2px' : undefined,
          animationDelay: shouldAnimateRow ? `${index * 45}ms` : undefined,
        }}
      >
        <button
          type="button"
          onClick={() => {
            if (selectionMode) {
              toggleSelect(item.id);
            } else {
              openLightbox(index);
            }
          }}
          aria-label={`View photograph ${item.filename}`}
          className="block w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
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
                } transition-transform duration-300 ease-out group-hover:scale-[1.018]`}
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
            className="absolute top-3 left-3 z-10 w-8 h-8 rounded-full flex items-center justify-center border transition-colors duration-200 cursor-pointer"
            style={{
              backgroundColor: isSelected ? resolvedAccentColor : 'rgba(20,45,43,0.65)',
              borderColor: isSelected ? resolvedAccentColor : 'rgba(255,250,246,0.8)',
              color: '#FFFAF6',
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
              className="w-10 h-10 sm:w-9 sm:h-9 rounded-full bg-[#142D2B]/72 text-[#FFFAF6] backdrop-blur-xs flex items-center justify-center hover:bg-[#195451] transition-[background-color,transform] duration-200 active:scale-95 cursor-pointer"
            >
              <Heart
                className="w-4 h-4 transition-transform duration-200"
                fill={isFav ? resolvedAccentColor : 'none'}
                stroke={isFav ? resolvedAccentColor : 'currentColor'}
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
              className="w-10 h-10 sm:w-9 sm:h-9 rounded-full bg-[#142D2B]/72 text-[#FFFAF6] backdrop-blur-xs flex items-center justify-center hover:bg-[#195451] transition-colors duration-200 cursor-pointer"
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
        backgroundColor: resolvedBg,
        color: resolvedHeadingColor,
        fontFamily: bodyFontFamily,
      }}
      className="min-h-full w-full overflow-x-clip transition-colors duration-200"
    >
      {/* Branded Top Bar — Deep Teal Structural Navigation */}
      {config.showHeader && (
        <header
          style={{ backgroundColor: tealBandBg, color: tealText }}
          className="w-full border-b border-[#FFFAF6]/14 px-4 sm:px-8 h-15 flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3 min-w-0">
            {config.showBranding && config.logoUrl && (
              <img
                src={config.logoUrl}
                alt={config.businessName}
                referrerPolicy="no-referrer"
                className="h-7 w-auto object-contain shrink-0"
              />
            )}
            <span
              style={{ fontFamily: headingFontFamily }}
              className="text-lg sm:text-xl font-medium tracking-tight truncate text-[#FFFAF6]"
            >
              {config.showBranding ? config.businessName : eventName}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {onToggleFavorite && (
              <button
                type="button"
                onClick={() => {
                  handleSelectChapter('favorites');
                  if (favoriteIds.length > 0 && !isPreview) {
                    setShowFavoritesModal(true);
                  }
                }}
                aria-label={`View favorites (${favoriteIds.length})`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium text-[#FFFAF6] hover:bg-[#FFFAF6]/12 transition-colors duration-200 whitespace-nowrap cursor-pointer focus-visible:outline-[#FFFAF6]"
              >
                <Heart
                  className="w-3.5 h-3.5"
                  fill={favoriteIds.length > 0 ? resolvedAccentColor : 'none'}
                  stroke={favoriteIds.length > 0 ? resolvedAccentColor : 'currentColor'}
                />
                <span className="tabular-nums">{favoriteIds.length}</span>
              </button>
            )}

            {onCopyLink && (
              <button
                type="button"
                onClick={onCopyLink}
                aria-label="Copy gallery link"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium text-[#FFFAF6]/90 hover:text-[#FFFAF6] hover:bg-[#FFFAF6]/12 transition-colors duration-200 whitespace-nowrap cursor-pointer focus-visible:outline-[#FFFAF6]"
              >
                <Copy className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Copy link</span>
              </button>
            )}

            {!isPreview && (
              <button
                type="button"
                onClick={() => setShowQrModal(true)}
                aria-label="Show gallery QR code"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium text-[#FFFAF6]/90 hover:text-[#FFFAF6] hover:bg-[#FFFAF6]/12 transition-colors duration-200 whitespace-nowrap cursor-pointer focus-visible:outline-[#FFFAF6]"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">QR Code</span>
              </button>
            )}

            {onShareLink && (
              <button
                type="button"
                onClick={onShareLink}
                aria-label="Share gallery"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium text-[#FFFAF6]/90 hover:text-[#FFFAF6] hover:bg-[#FFFAF6]/12 transition-colors duration-200 whitespace-nowrap cursor-pointer focus-visible:outline-[#FFFAF6]"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Share</span>
              </button>
            )}
          </div>
        </header>
      )}

      {/* Cover Section — Split, Fullscreen, or Minimal with Subtle Frame-Bound Image Drift */}
      {config.coverStyle === 'split' && (
        <section
          ref={coverRef}
          data-testid="gallery-cover"
          style={{ borderColor: borderSubtle }}
          className={`w-full border-b grid lg:grid-cols-12 items-stretch ${
            config.coverHeight === 'compact' ? 'min-h-[420px]' : 'min-h-[540px] lg:min-h-[600px]'
          }`}
        >
          <div className="lg:col-span-5 px-6 sm:px-10 lg:px-14 py-12 sm:py-16 flex flex-col justify-center gap-5">
            <div className="flex flex-wrap items-center gap-2 text-[13px]" style={{ color: resolvedBodyColor }}>
              <span>{formatEventDate(eventDate)}</span>
              {config.showBranding && config.businessName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{config.businessName}</span>
                </>
              )}
            </div>

            <h1
              style={{
                fontFamily: headingFontFamily,
                fontWeight: config.headingWeight,
                color: resolvedHeadingColor,
              }}
              className={`${headingSizeClass} italic leading-[1.04] tracking-[-0.015em]`}
            >
              {eventName}
            </h1>

            {(config.welcomeMessage || description) && (
              <p
                style={{ color: resolvedBodyColor }}
                className={`${bodySizeClass} leading-[1.7] max-w-md`}
              >
                {config.welcomeMessage || description}
              </p>
            )}

            <div className="pt-2 flex flex-wrap items-center gap-3">
              {allowBulkDownload && onDownloadZip && visibleMedia.length > 0 ? (
                <button
                  type="button"
                  disabled={downloadingZip}
                  onClick={() => void handleBatchDownload(zipBatches[0] || visibleMedia)}
                  style={{
                    backgroundColor: resolvedAccentColor,
                    color: '#FFFAF6',
                  }}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-[13px] font-medium hover:brightness-90 disabled:opacity-50 transition-[filter,opacity] duration-200 whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  {downloadingZip ? 'Preparing ZIP…' : 'Download collection'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={scrollToCollection}
                  style={{
                    backgroundColor: resolvedAccentColor,
                    color: '#FFFAF6',
                  }}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-[13px] font-medium hover:brightness-90 transition-[filter] duration-200 whitespace-nowrap cursor-pointer"
                >
                  Browse collection
                </button>
              )}

              <button
                type="button"
                onClick={scrollToCollection}
                style={{
                  borderColor: borderSubtle,
                  color: resolvedHeadingColor,
                }}
                className="inline-flex items-center gap-1.5 px-5 py-3 rounded-full text-[13px] font-medium border hover:bg-[#195451]/8 transition-colors duration-200 whitespace-nowrap cursor-pointer"
              >
                View {media.length} photos
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 relative min-h-[320px] sm:min-h-[400px] lg:h-full overflow-hidden bg-[#142D2B]/10">
            {coverMedia && (
              <SafeImage
                src={coverMedia.previewUrl}
                fallbackSrc={coverMedia.fallbackPreviewUrl}
                alt={eventName}
                loading="eager"
                fetchPriority="high"
                className="w-full h-full object-cover"
                style={coverDriftStyle}
              />
            )}
          </div>
        </section>
      )}

      {config.coverStyle === 'fullscreen' && (
        <section
          ref={coverRef}
          data-testid="gallery-cover"
          className={`relative w-full ${coverHeightClass} flex flex-col justify-end overflow-hidden bg-[#142D2B]`}
        >
          {coverMedia && (
            <SafeImage
              src={coverMedia.previewUrl}
              fallbackSrc={coverMedia.fallbackPreviewUrl}
              alt={eventName}
              loading="eager"
              fetchPriority="high"
              className="absolute inset-0 w-full h-full object-cover"
              style={coverDriftStyle}
            />
          )}
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(to top, rgba(16,32,31,${Math.min(
                0.92,
                config.overlayOpacity / 100 + 0.34,
              )}) 0%, rgba(16,32,31,${config.overlayOpacity / 100}) 50%, rgba(16,32,31,${
                config.overlayOpacity / 180
              }) 100%)`,
            }}
          />
          <div
            className={`relative z-10 ${contentWidthClass} w-full mx-auto px-6 sm:px-10 py-14 sm:py-20 flex flex-col ${titleAlignClass} text-[#FFFAF6]`}
          >
            <p className="text-[13px] tracking-[0.04em] text-[#E3DDD3] mb-3">
              {formatEventDate(eventDate)}
              {config.showBranding && config.businessName ? ` · ${config.businessName}` : ''}
            </p>
            <h1
              style={{ fontFamily: headingFontFamily, fontWeight: config.headingWeight }}
              className={`${headingSizeClass} italic leading-[1.04] max-w-4xl`}
            >
              {eventName}
            </h1>
            {allowBulkDownload && onDownloadZip && visibleMedia.length > 0 && (
              <div className="mt-7">
                <button
                  type="button"
                  disabled={downloadingZip}
                  onClick={() => void handleBatchDownload(zipBatches[0] || visibleMedia)}
                  style={{ backgroundColor: resolvedAccentColor, color: '#FFFAF6' }}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-[13px] font-medium hover:brightness-90 disabled:opacity-50 transition-[filter,opacity] duration-200 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  {downloadingZip ? 'Preparing ZIP…' : 'Download collection'}
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {config.coverStyle === 'minimal' && (
        <section
          ref={coverRef}
          data-testid="gallery-cover"
          className={`${contentWidthClass} mx-auto px-6 sm:px-10 pt-12 pb-8 space-y-8`}
        >
          <div
            className={`space-y-3 flex flex-col ${
              config.textAlignment === 'center' ? 'items-center text-center' : 'items-start text-left'
            }`}
          >
            <p style={{ color: resolvedBodyColor }} className="text-[13px]">
              {formatEventDate(eventDate)}
              {config.showBranding && config.businessName ? ` · ${config.businessName}` : ''}
            </p>
            <h1
              style={{
                fontFamily: headingFontFamily,
                fontWeight: config.headingWeight,
                color: resolvedHeadingColor,
              }}
              className={`${headingSizeClass} italic leading-[1.05] max-w-3xl`}
            >
              {eventName}
            </h1>
            {(config.welcomeMessage || description) && (
              <p
                style={{ color: resolvedBodyColor }}
                className={`${bodySizeClass} leading-relaxed max-w-2xl`}
              >
                {config.welcomeMessage || description}
              </p>
            )}
          </div>

          {coverMedia && (
            <div className="aspect-[16/9] max-h-[60vh] w-full overflow-hidden rounded-xl bg-[#142D2B]/10">
              <SafeImage
                src={coverMedia.previewUrl}
                fallbackSrc={coverMedia.fallbackPreviewUrl}
                alt={eventName}
                loading="eager"
                fetchPriority="high"
                className="w-full h-full object-cover"
                style={coverDriftStyle}
              />
            </div>
          )}
        </section>
      )}

      {/* Welcome Note (shown below fullscreen cover) */}
      {config.coverStyle === 'fullscreen' && (config.welcomeMessage || description) && (
        <div
          className={`${contentWidthClass} mx-auto px-6 sm:px-10 pt-10 pb-3 ${
            config.textAlignment === 'center' ? 'text-center' : 'text-left'
          }`}
        >
          <p
            style={{ color: resolvedBodyColor }}
            className={`${bodySizeClass} leading-relaxed max-w-2xl ${
              config.textAlignment === 'center' ? 'mx-auto' : ''
            }`}
          >
            {config.welcomeMessage || description}
          </p>
        </div>
      )}

      {/* Sticky Chapter Navigation, Layout Controls & Download Bar */}
      <div
        style={{
          borderColor: borderSubtle,
          backgroundColor: isDark ? 'rgba(16,31,30,0.94)' : 'rgba(243,236,223,0.95)',
        }}
        className="sticky top-0 z-20 border-b backdrop-blur-md"
      >
        <div
          className={`${contentWidthClass} mx-auto px-3 sm:px-8 py-2.5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2`}
        >
          {/* Chapters — Deep Teal Selected Control */}
          <nav
            aria-label="Gallery chapters"
            className="flex items-center gap-1.5 overflow-x-auto min-w-0 w-full sm:w-auto sm:flex-1 py-0.5"
          >
            <button
              type="button"
              onClick={() => handleSelectChapter('all')}
              aria-pressed={activeCollection === 'all'}
              className="px-3.5 py-2 sm:py-1.5 rounded-full text-xs font-medium transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer"
              style={
                activeCollection === 'all'
                  ? { backgroundColor: tealBandBg, color: tealText }
                  : { color: resolvedBodyColor, backgroundColor: 'transparent' }
              }
            >
              All Photos ({media.length})
            </button>
            {collections.map((col) => {
              const isSelected = activeCollection === col.id;
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => handleSelectChapter(col.id)}
                  aria-pressed={isSelected}
                  className="px-3.5 py-2 sm:py-1.5 rounded-full text-xs font-medium transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer"
                  style={
                    isSelected
                      ? { backgroundColor: tealBandBg, color: tealText }
                      : { color: resolvedBodyColor, backgroundColor: 'transparent' }
                  }
                >
                  {col.name}
                </button>
              );
            })}
            {onToggleFavorite && (
              <button
                type="button"
                onClick={() => handleSelectChapter('favorites')}
                aria-pressed={activeCollection === 'favorites'}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 sm:py-1.5 rounded-full text-xs font-medium transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer"
                style={
                  activeCollection === 'favorites'
                    ? { backgroundColor: tealBandBg, color: tealText }
                    : { color: resolvedBodyColor, backgroundColor: 'transparent' }
                }
              >
                <Heart className="w-3 h-3" /> Favorites ({favoriteIds.length})
              </button>
            )}
          </nav>

          {/* Layout Switcher, Selection & Coral Download Collection Control */}
          <div className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2 min-w-0 w-full sm:w-auto flex-wrap">
            {config.layout !== 'photostrip' && (
              <div
                role="group"
                aria-label="Gallery layout"
                style={{ borderColor: borderSubtle, backgroundColor: surfaceSoft }}
                className="inline-flex items-center p-0.5 rounded-full border"
              >
                {GUEST_LAYOUT_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = activeLayout === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setActiveLayout(opt.id)}
                      aria-label={`${opt.label} layout`}
                      aria-pressed={active}
                      title={`${opt.label} layout`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-medium transition-colors duration-200 cursor-pointer whitespace-nowrap"
                      style={
                        active
                          ? { backgroundColor: tealBandBg, color: tealText }
                          : { color: resolvedBodyColor }
                      }
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span className="hidden md:inline">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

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
                  backgroundColor: selectionMode ? tealBandBg : 'transparent',
                  color: selectionMode ? tealText : resolvedHeadingColor,
                }}
                className="px-3.5 py-2 sm:py-1.5 rounded-full text-xs font-medium border transition-colors duration-200 whitespace-nowrap cursor-pointer"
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
                  backgroundColor: resolvedAccentColor,
                  color: '#FFFAF6',
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 sm:py-1.5 rounded-full text-xs font-medium hover:brightness-90 disabled:opacity-50 transition-[filter,opacity] duration-200 whitespace-nowrap cursor-pointer"
              >
                <Package className="w-3.5 h-3.5" />
                {downloadingZip
                  ? 'Preparing ZIP…'
                  : selectedIds.length > 0
                    ? `Download Selected (${selectedIds.length})`
                    : 'Download collection'}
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
                  borderColor: resolvedAccentColor,
                  color: resolvedAccentColor,
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 sm:py-1.5 rounded-full text-xs font-medium border hover:opacity-85 transition-opacity duration-200 whitespace-nowrap cursor-pointer"
              >
                <Send className="w-3 h-3" /> Submit Favorites
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Photo Gallery Canvas — Chapter Heading + 4 Distinct Layout Systems */}
      <section className={`${contentWidthClass} mx-auto px-4 sm:px-8 py-10 sm:py-14`}>
        {/* Chapter Heading with Gentle Reveal */}
        <div
          ref={collectionHeadingRef}
          data-testid="chapter-heading"
          className={`flex items-baseline justify-between gap-4 pb-6 mb-7 border-b transition-[opacity,transform] duration-250 ease-out`}
          style={{
            borderColor: borderSubtle,
            opacity: reducedMotion || headingRevealed ? 1 : 0,
            transform:
              reducedMotion || headingRevealed
                ? 'translate3d(0, 0, 0)'
                : 'translate3d(0, 9px, 0)',
          }}
        >
          <h2
            style={{ fontFamily: headingFontFamily, color: resolvedHeadingColor }}
            className="text-2xl sm:text-3xl italic font-normal"
          >
            {activeCollectionLabel}
          </h2>
          <p
            style={{ color: resolvedBodyColor }}
            className="text-xs sm:text-[13px] tabular-nums shrink-0"
          >
            {visibleMedia.length} photograph{visibleMedia.length === 1 ? '' : 's'}
          </p>
        </div>

        {visibleMedia.length === 0 ? (
          <div
            style={{ borderColor: borderSubtle, backgroundColor: surfaceSoft }}
            className="border rounded-2xl p-12 sm:p-16 text-center space-y-3"
          >
            <h3
              style={{ fontFamily: headingFontFamily, color: resolvedHeadingColor }}
              className="text-2xl sm:text-3xl italic"
            >
              {activeCollection === 'favorites'
                ? 'No favorites selected yet'
                : 'No photographs in this chapter'}
            </h3>
            <p style={{ color: resolvedBodyColor }} className="text-sm max-w-md mx-auto">
              {activeCollection === 'favorites'
                ? 'Tap the heart icon on any photograph to build your shortlist for album picks or prints.'
                : 'Select another chapter above to continue browsing the gallery.'}
            </p>
            {activeCollection !== 'all' && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => handleSelectChapter('all')}
                  style={{ backgroundColor: tealBandBg, color: tealText }}
                  className="px-5 py-2.5 rounded-full text-xs font-medium hover:opacity-90 transition-opacity duration-200 cursor-pointer"
                >
                  View all photographs
                </button>
              </div>
            )}
          </div>
        ) : (
          <div
            key={`${activeCollection}-${activeLayout}`}
            data-testid="gallery-grid"
            className={reducedMotion ? '' : 'pg-grid-switch'}
          >
            {activeLayout === 'editorial' ? (
              /* LAYOUT 1: EDITORIAL — rhythmic hero spread + alternating diptych & asymmetric sections */
              <div className="space-y-5 sm:space-y-9">
                {displayedMedia.map((item, idx) => {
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
            ) : activeLayout === 'mosaic' ? (
              /* LAYOUT 2: MOSAIC — responsive natural-aspect masonry columns */
              <div className="columns-1 sm:columns-2 lg:columns-3 gap-5 space-y-5">
                {displayedMedia.map((item, idx) => (
                  <div key={item.id} className="break-inside-avoid">
                    {renderPhotoCard(item, idx)}
                  </div>
                ))}
              </div>
            ) : activeLayout === 'classic' ? (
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
          </div>
        )}

        {/* Progressive Infinite-Scroll Sentinel + Explicit Load More Control */}
        {hasMoreMedia && (
          <div ref={loadMoreRef} className="mt-10 flex flex-col items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => Math.min(visibleMedia.length, prev + 24))}
              style={{ borderColor: borderSubtle, color: resolvedHeadingColor }}
              className="px-6 py-2.5 rounded-full text-xs font-medium tracking-wide border hover:bg-[#195451]/8 transition-colors duration-200 cursor-pointer"
            >
              Load more photographs ({visibleMedia.length - displayedMedia.length} remaining)
            </button>
          </div>
        )}

        {/* Batch Split Info (if selection exceeds single ZIP cap) */}
        {allowBulkDownload && zipBatches.length > 1 && onDownloadZip && (
          <div
            style={{ borderColor: borderSubtle, backgroundColor: surfaceSoft }}
            className="mt-10 p-5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <p className="text-sm font-medium">
                Large download automatically split into {zipBatches.length} ZIP batches
              </p>
              <p style={{ color: resolvedBodyColor }} className="text-xs">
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
                  className="px-4 py-2 rounded-full text-xs font-medium border hover:bg-[#195451]/10 transition-colors duration-200 whitespace-nowrap cursor-pointer"
                >
                  Download Batch {bIdx + 1} ({batch.length})
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Branded Footer — Deep Teal Band with Optional Messenger Booking CTA */}
      {config.showFooter && (
        <footer
          style={{ backgroundColor: tealBandBg, color: tealText }}
          className="border-t border-[#FFFAF6]/14 py-14 px-6 text-center space-y-5"
        >
          {config.bookingCtaEnabled && safeMessengerUrl && (
            <div className="space-y-3 pb-3">
              <p className="text-xs text-[#E3DDD3]">
                Planning an upcoming wedding, celebration, or event?
              </p>
              <a
                href={safeMessengerUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  backgroundColor: resolvedAccentColor,
                  color: '#FFFAF6',
                }}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-xs font-medium hover:brightness-90 transition-[filter] duration-200 whitespace-nowrap focus-visible:outline-[#FFFAF6]"
              >
                <MessageCircle className="w-4 h-4" />
                {config.bookingCtaLabel || 'Inquire Now'}
              </a>
            </div>
          )}

          <p
            style={{ fontFamily: headingFontFamily }}
            className="text-2xl sm:text-3xl italic text-[#FFFAF6]"
          >
            {config.footerMessage || `Photographs delivered by ${config.businessName || 'PaperGallery'}.`}
          </p>

          <div className="flex items-center justify-center gap-5 text-xs text-[#E3DDD3]">
            {safeWebsiteUrl && (
              <a
                href={safeWebsiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#FFFAF6] hover:underline underline-offset-4 transition-colors duration-150 focus-visible:outline-[#FFFAF6]"
              >
                Website
              </a>
            )}
            {safeFacebookUrl && (
              <a
                href={safeFacebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#FFFAF6] hover:underline underline-offset-4 transition-colors duration-150 focus-visible:outline-[#FFFAF6]"
              >
                Facebook
              </a>
            )}
            {safeMessengerUrl && (
              <a
                href={safeMessengerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#FFFAF6] hover:underline underline-offset-4 transition-colors duration-150 focus-visible:outline-[#FFFAF6]"
              >
                Messenger
              </a>
            )}
          </div>

          {showPlatformAttribution && (
            <p className="pt-4 text-[12px] text-[#E3DDD3]/75">
              Delivered with{' '}
              <a
                href="/"
                className="underline underline-offset-4 text-[#FFFAF6] hover:opacity-90 focus-visible:outline-[#FFFAF6]"
              >
                PaperGallery
              </a>
            </p>
          )}
        </footer>
      )}

      {/* Fullscreen Photo Viewer (Lightbox) — Fade & Slight Scale Open/Close, Rapid Navigation */}
      {currentLightboxItem && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Fullscreen view of ${currentLightboxItem.filename}`}
          data-testid="gallery-lightbox"
          className={`fixed inset-0 z-50 bg-[#0E201F]/96 text-[#FFFAF6] flex flex-col ${
            reducedMotion
              ? ''
              : lightboxClosing
                ? 'pg-lightbox-backdrop-out'
                : 'pg-lightbox-backdrop-in'
          }`}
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
          <div className="flex items-center justify-between px-4 sm:px-6 h-15 border-b border-[#FFFAF6]/14 shrink-0">
            <div className="min-w-0">
              <p className="text-xs font-mono truncate text-[#FFFAF6]">
                {currentLightboxItem.filename}
              </p>
              <p className="text-[11px] text-[#E3DDD3]/80 tabular-nums">
                {lightboxIndex + 1} / {visibleMedia.length} · {formatBytes(currentLightboxItem.sizeBytes)}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {onToggleFavorite && (
                <button
                  type="button"
                  onClick={() => onToggleFavorite(currentLightboxItem.id)}
                  aria-label="Toggle favorite"
                  aria-pressed={favoriteSet.has(currentLightboxItem.id)}
                  className="h-9 px-3.5 rounded-full text-xs inline-flex items-center gap-1.5 border border-[#FFFAF6]/20 hover:bg-[#FFFAF6]/12 transition-colors duration-150 cursor-pointer focus-visible:outline-[#FFFAF6]"
                >
                  <Heart
                    className="w-4 h-4"
                    fill={favoriteSet.has(currentLightboxItem.id) ? resolvedAccentColor : 'none'}
                    stroke={favoriteSet.has(currentLightboxItem.id) ? resolvedAccentColor : 'currentColor'}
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
                  style={{ backgroundColor: resolvedAccentColor, color: '#FFFAF6' }}
                  className="h-9 px-4 rounded-full text-xs font-medium inline-flex items-center gap-1.5 hover:brightness-90 transition-[filter] duration-150 cursor-pointer focus-visible:outline-[#FFFAF6]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Download Original</span>
                  <span className="sm:hidden">Download</span>
                </button>
              )}

              <button
                type="button"
                onClick={closeLightbox}
                aria-label="Close fullscreen viewer"
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#FFFAF6]/12 transition-colors duration-150 cursor-pointer focus-visible:outline-[#FFFAF6]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Uncropped Image Stage */}
          <div
            className={`flex-1 relative flex items-center justify-center p-4 sm:p-8 min-h-0 ${
              reducedMotion
                ? ''
                : lightboxClosing
                  ? 'pg-lightbox-stage-out'
                  : 'pg-lightbox-stage-in'
            }`}
          >
            {visibleMedia.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex((lightboxIndex - 1 + visibleMedia.length) % visibleMedia.length)
                }
                aria-label="Previous photograph"
                className="absolute left-3 sm:left-6 z-10 w-11 h-11 rounded-full bg-[#195451]/75 border border-[#FFFAF6]/20 flex items-center justify-center hover:bg-[#195451] transition-colors duration-150 cursor-pointer focus-visible:outline-[#FFFAF6]"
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
                  className="max-h-[82vh] max-w-full object-contain select-none rounded-md"
                />
              </div>
            )}

            {visibleMedia.length > 1 && (
              <button
                type="button"
                onClick={() => setLightboxIndex((lightboxIndex + 1) % visibleMedia.length)}
                aria-label="Next photograph"
                className="absolute right-3 sm:right-6 z-10 w-11 h-11 rounded-full bg-[#195451]/75 border border-[#FFFAF6]/20 flex items-center justify-center hover:bg-[#195451] transition-colors duration-150 cursor-pointer focus-visible:outline-[#FFFAF6]"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Guest QR Share Modal */}
      {showQrModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Share gallery QR code"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#142D2B]/65 backdrop-blur-xs p-4"
        >
          <div className="max-w-sm w-full bg-[#F3ECDF] text-[#142D2B] border border-[#142D2B]/16 rounded-2xl p-6 space-y-5 shadow-xl text-center">
            <div className="flex items-start justify-between gap-4 text-left">
              <div>
                <p className="text-[12px] font-medium text-[#195451]">Share Gallery</p>
                <h2 className="font-editorial italic text-3xl text-[#142D2B] mt-0.5 leading-tight">
                  {eventName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                aria-label="Close QR dialog"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#3B5754] hover:text-[#142D2B] hover:bg-[#142D2B]/8 transition-colors duration-150 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#FFFAF6] p-4 rounded-xl border border-[#142D2B]/12 inline-flex flex-col items-center gap-2 mx-auto">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR code for ${eventName}`}
                  className="w-44 h-44 object-contain"
                />
              ) : (
                <div className="w-44 h-44 bg-[#E8DFCE] rounded-lg" />
              )}
              <span className="text-[11px] text-[#3B5754]">Scan with any phone camera</span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {onCopyLink && (
                <button
                  type="button"
                  onClick={onCopyLink}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-medium bg-[#195451] text-[#FFFAF6] hover:bg-[#13413E] transition-colors duration-150 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy link
                </button>
              )}
              {qrDataUrl && (
                <a
                  href={qrDataUrl}
                  download={`${eventName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-qr.png`}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-medium border border-[#142D2B]/20 text-[#142D2B] hover:bg-[#142D2B]/6 transition-colors duration-150"
                >
                  <Download className="w-3.5 h-3.5" /> Save QR PNG
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Optional Named Favorites / Print Inquiry Modal */}
      {showFavoritesModal && onSubmitFavorites && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Submit favorites collection"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#142D2B]/65 backdrop-blur-xs p-4"
        >
          <div className="max-w-md w-full bg-[#F3ECDF] text-[#142D2B] border border-[#142D2B]/16 rounded-2xl p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-editorial italic text-3xl text-[#142D2B]">
                  Your Favorites ({favoriteIds.length})
                </h2>
                <p className="text-xs text-[#3B5754] mt-1">
                  Share your curated list with {config.businessName} for album design or extra fine-art prints.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFavoritesModal(false)}
                aria-label="Close favorites modal"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#3B5754] hover:text-[#142D2B] hover:bg-[#142D2B]/8 transition-colors duration-150 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {favSubmittedSuccess ? (
              <div className="py-4 space-y-4 text-center">
                <p className="font-editorial italic text-3xl text-[#195451]">Shortlist received</p>
                <p className="text-xs text-[#3B5754]">
                  Your {favoriteIds.length} favorite photographs have been sent to {config.businessName}.
                </p>
                <button
                  type="button"
                  onClick={() => setShowFavoritesModal(false)}
                  className="px-6 py-2.5 rounded-full text-xs font-medium bg-[#195451] text-[#FFFAF6] hover:bg-[#13413E] transition-colors duration-150 cursor-pointer"
                >
                  Return to gallery
                </button>
              </div>
            ) : (
              <form onSubmit={handleFavoriteSubmit} className="space-y-4">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#3B5754]">
                    Collection name or your name {isPrintInquiry ? '(recommended for prints)' : '(optional)'}
                  </span>
                  <input
                    type="text"
                    required={isPrintInquiry}
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="e.g., Isabella’s Album Picks"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FFFAF6] border border-[#142D2B]/18 text-[#142D2B]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#3B5754]">
                    Email (optional — only for print quotes)
                  </span>
                  <input
                    type="email"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FFFAF6] border border-[#142D2B]/18 text-[#142D2B]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#3B5754]">Print sizes or notes (optional)</span>
                  <textarea
                    rows={3}
                    value={guestNote}
                    onChange={(e) => setGuestNote(e.target.value)}
                    placeholder="e.g., 5R matte prints or 10x10 linen album"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FFFAF6] border border-[#142D2B]/18 text-[#142D2B]"
                  />
                </label>

                <label className="inline-flex items-center gap-2 text-xs text-[#142D2B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPrintInquiry}
                    onChange={(e) => setIsPrintInquiry(e.target.checked)}
                    className="accent-[#195451]"
                  />
                  <span>Request additional print / album quote from {config.businessName || 'the studio'}</span>
                </label>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowFavoritesModal(false)}
                    className="px-4 py-2 rounded-full text-xs border border-[#142D2B]/20 text-[#142D2B] hover:bg-[#142D2B]/6 transition-colors duration-150 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingFav}
                    style={{ backgroundColor: resolvedAccentColor, color: '#FFFAF6' }}
                    className="px-5 py-2 rounded-full text-xs font-medium hover:brightness-90 disabled:opacity-50 transition-[filter,opacity] duration-150 cursor-pointer"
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
