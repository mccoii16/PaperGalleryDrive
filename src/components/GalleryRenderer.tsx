import React, {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  AccessMode,
  GalleryDesignConfig,
  PublicGalleryMediaItem,
} from '../types/gallery';
import { useDocumentHidden, usePrefersReducedMotion } from '../hooks/useMotion';
import { sanitizeExternalUrl, splitIntoZipBatches } from '../utils/galleryUtils';
import {
  sortGalleryMedia,
  type DensityLevel,
  type GallerySortOption,
} from '../utils/galleryGridUtils';
import {
  distributeMasonryColumns,
  getNormalizedAspectRatio,
} from '../utils/masonryLayout';
import {
  isStudioDesignActive,
  resolveActiveGalleryLayout,
  resolveContentWidth,
  resolveGalleryFontFamily,
  resolveStudioGalleryTheme,
} from '../utils/galleryDesignStudio';
import {
  computeJustifiedRows,
  resolveEffectiveLayoutSettings,
} from '../utils/galleryLayoutEngine';
import {
  resolveCoverImageFit,
  resolveCoverTemplate,
} from '../utils/coverDesigner';
import {
  findNearestScrollContainer,
  resolveEffectiveGalleryMotion,
} from '../utils/galleryMotion';
import {
  resolveEffectiveLightboxConfig,
  resolveEffectiveSlideshowConfig,
} from '../utils/viewerMotion';
import {
  ensureGalleryFontsLoaded,
  extractActiveGalleryFonts,
  getFontSpec,
} from '../utils/galleryFonts';
import { GalleryHeader } from './gallery/GalleryHeader';
import { GalleryCover } from './gallery/GalleryCover';
import { GalleryToolbar, type GalleryChapterTab } from './gallery/GalleryToolbar';
import { GalleryTile } from './gallery/GalleryTile';
import {
  EditorialGalleryView,
  SpotlightGalleryView,
  type SharedGalleryTileContext,
} from './gallery/EditorialSpotlightLayouts';
import { StorytellingGalleryStream } from './gallery/StorytellingGalleryStream';
import {
  buildStoryGalleryStream,
  normalizeStorytellingConfig,
  shouldRenderStorytelling,
} from '../utils/storytellingEngine';
import {
  normalizeBrandingConfig,
  resolvePhotographerCredit,
} from '../utils/brandingEngine';
import { PhotographerCreditLine } from './gallery/GalleryBrandMark';
import { GalleryFooter } from './gallery/GalleryFooter';

const GalleryLightbox = lazy(() =>
  import('./gallery/GalleryLightbox').then((m) => ({ default: m.GalleryLightbox })),
);
const GallerySlideshow = lazy(() =>
  import('./gallery/GallerySlideshow').then((m) => ({ default: m.GallerySlideshow })),
);
const GalleryFavoritesModal = lazy(() =>
  import('./gallery/GalleryModals').then((m) => ({ default: m.GalleryFavoritesModal })),
);
const GalleryQrModal = lazy(() =>
  import('./gallery/GalleryModals').then((m) => ({ default: m.GalleryQrModal })),
);

export interface MotionReplayTokens {
  cover: number;
  text: number;
  gallery: number;
}

export interface ViewerPreviewRequest {
  type: 'lightbox' | 'slideshow';
  nonce: number;
}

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
  interactiveCoverDrag?: boolean;
  onCoverFocalDrag?: (x: number, y: number, target: 'desktop' | 'mobile') => void;
  motionReplayTokens?: MotionReplayTokens;
  viewerPreviewRequest?: ViewerPreviewRequest | null;
  selectedStoryBlockId?: string | null;
  storyScrollRequest?: { blockId: string; nonce: number } | null;
  footerScrollRequest?: number;
  onEditorPreviewLinkClick?: (label: string, href: string) => void;
  onSelectStoryBlock?: (blockId: string) => void;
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
  interactiveCoverDrag = false,
  onCoverFocalDrag,
  motionReplayTokens,
  viewerPreviewRequest = null,
  selectedStoryBlockId = null,
  storyScrollRequest = null,
  footerScrollRequest = 0,
  onEditorPreviewLinkClick,
  onSelectStoryBlock,
  favoriteIds = [],
  onToggleFavorite,
  onDownloadSingle,
  onDownloadZip,
  onCopyLink,
  onShareLink,
  onSubmitFavorites,
}: GalleryRendererProps) {
  // Version-aware layout resolution: v1 preserves canonical 'masonry'; v2 honors all 5 existing GalleryLayoutMode options
  const isStudio = isStudioDesignActive(config);
  const activeLayout = resolveActiveGalleryLayout(config);

  const [activeCollection, setActiveCollection] = useState<string>('all');
  const [density, setDensity] = useState<DensityLevel>(0);
  const [sortBy, setSortBy] = useState<GallerySortOption>('order');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectionMode, setSelectionMode] = useState(false);

  const [lightboxState, setLightboxState] = useState<{
    index: number;
    originRect: DOMRect | null;
    slideshow: boolean;
  } | null>(null);
  const [slideshowStartIndex, setSlideshowStartIndex] = useState<number | null>(null);

  const [showFavoritesModal, setShowFavoritesModal] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);

  // Cache natural dimensions for any images whose metadata omitted width/height
  const [dimCache, setDimCache] = useState<Record<string, { w: number; h: number }>>({});

  const initialBatchSize = isPreview ? 15 : 30;
  const [visibleCount, setVisibleCount] = useState(initialBatchSize);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const galleryAnchorRef = useRef<HTMLDivElement | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const gridContainerRef = useRef<HTMLDivElement | null>(null);
  const animatedIdsRef = useRef<Set<string>>(new Set());

  // Dynamically load ONLY the Google Fonts actually required by this gallery
  const activeFontKey = useMemo(
    () => extractActiveGalleryFonts(config).join('|'),
    [
      config.headingFont,
      config.bodyFont,
      config.coverTitleTypography?.fontFamily,
      config.coverSubtitleTypography?.fontFamily,
      config.coverSupportTypography?.fontFamily,
    ],
  );

  useEffect(() => {
    if (!isStudio) return;
    ensureGalleryFontsLoaded(extractActiveGalleryFonts(config));
  }, [isStudio, activeFontKey]);

  // Track gallery root width so both live full-page and editor responsive preview compute exact 5 / 3 / 2 masonry columns
  const [containerWidth, setContainerWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440,
  );

  useEffect(() => {
    const el = rootRef.current;
    let rafId: number | null = null;
    const applyMeasure = () => {
      rafId = null;
      const measured = el?.clientWidth || window.innerWidth;
      if (measured > 0) {
        setContainerWidth((prev) => (Math.abs(prev - measured) >= 2 ? measured : prev));
      }
    };
    const scheduleMeasure = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(applyMeasure);
    };
    applyMeasure();

    if (typeof ResizeObserver === 'undefined' || !el) {
      window.addEventListener('resize', scheduleMeasure);
      return () => {
        if (rafId !== null) window.cancelAnimationFrame(rafId);
        window.removeEventListener('resize', scheduleMeasure);
      };
    }

    const observer = new ResizeObserver(scheduleMeasure);
    observer.observe(el);
    window.addEventListener('resize', scheduleMeasure);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
    };
  }, []);

  // FLIP & visible scroll-anchor snapshot for smooth 240ms density / filter / sort transitions
  const pendingFlipRef = useRef<{
    rects: Map<string, DOMRect>;
    anchorId: string | null;
    anchorTop: number;
  } | null>(null);

  const reducedMotion = usePrefersReducedMotion();
  const isTabHidden = useDocumentHidden();
  const [userPausedCover, setUserPausedCover] = useState(false);
  const [scrollRoot, setScrollRoot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setScrollRoot(findNearestScrollContainer(rootRef.current));
  }, [isPreview]);

  const galleryReplayKey = motionReplayTokens?.gallery ?? 0;
  const coverReplayKey = motionReplayTokens?.cover ?? 0;
  const textReplayKey = motionReplayTokens?.text ?? 0;

  const prevGalleryReplayRef = useRef<number>(galleryReplayKey);
  if (prevGalleryReplayRef.current !== galleryReplayKey) {
    prevGalleryReplayRef.current = galleryReplayKey;
    animatedIdsRef.current.clear();
  }

  const coverFitMode = useMemo(
    () => resolveCoverImageFit(config, resolveCoverTemplate(config)),
    [config],
  );

  const resolvedMotion = useMemo(
    () =>
      resolveEffectiveGalleryMotion(config, {
        reducedMotion,
        isCompactViewport: containerWidth < 720,
        coverFitMode,
        isTabHidden,
        userPausedCover,
      }),
    [config, reducedMotion, containerWidth, coverFitMode, isTabHidden, userPausedCover],
  );

  const theme = useMemo(() => resolveStudioGalleryTheme(config), [config]);
  const contentWidth = useMemo(() => resolveContentWidth(config), [config]);
  const layoutSettings = useMemo(
    () => resolveEffectiveLayoutSettings(config, theme, containerWidth, density),
    [config, theme, containerWidth, density],
  );

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const coverImages = useMemo(() => {
    const primary = media.find((m) => m.id === config.coverMediaId) || media[0] || null;
    return primary ? [primary] : [];
  }, [media, config.coverMediaId]);

  const mobileCoverMedia = useMemo(() => {
    if (!config.coverMobileMediaId) return null;
    return media.find((m) => m.id === config.coverMobileMediaId) || null;
  }, [media, config.coverMobileMediaId]);

  const handleViewGalleryScroll = useCallback(() => {
    galleryAnchorRef.current?.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  }, [reducedMotion]);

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

  // Only depend on favoriteSet when viewing the Favorites tab so tapping Heart in
  // All Photos or a chapter never re-sorts or recalculates layouts for 2,000+ items.
  const activeFavoriteFilter = activeCollection === 'favorites' ? favoriteSet : null;

  const filteredAndSortedMedia = useMemo(() => {
    let list: PublicGalleryMediaItem[];
    if (activeCollection === 'favorites' && activeFavoriteFilter) {
      list = media.filter((m) => activeFavoriteFilter.has(m.id));
    } else if (activeCollection !== 'all') {
      list = media.filter((m) => m.collectionId === activeCollection);
    } else {
      list = media;
    }
    return sortGalleryMedia(list, sortBy);
  }, [media, activeCollection, activeFavoriteFilter, sortBy]);

  useEffect(() => {
    setVisibleCount(initialBatchSize);
  }, [activeCollection, initialBatchSize]);

  const displayedMedia = useMemo(
    () => filteredAndSortedMedia.slice(0, visibleCount),
    [filteredAndSortedMedia, visibleCount],
  );

  const hasMoreMedia = displayedMedia.length < filteredAndSortedMedia.length;

  const availableMediaIdSet = useMemo(() => new Set(media.map((m) => m.id)), [media]);

  const storytellingActive = useMemo(
    () =>
      shouldRenderStorytelling({
        config,
        activeCollection,
        sortBy,
      }),
    [config, activeCollection, sortBy],
  );

  const storyNodes = useMemo(() => {
    if (!storytellingActive) return null;
    return buildStoryGalleryStream(
      displayedMedia,
      availableMediaIdSet,
      hasMoreMedia,
      config.storytelling,
    );
  }, [storytellingActive, displayedMedia, availableMediaIdSet, hasMoreMedia, config.storytelling]);

  const activeColumnCount = layoutSettings.columns;

  const getItemAspectRatio = useCallback(
    (item: PublicGalleryMediaItem) => {
      const cached = dimCache[item.id];
      const w = item.width || cached?.w || null;
      const h = item.height || cached?.h || null;
      return getNormalizedAspectRatio(w, h, Boolean(item.isPhotostrip));
    },
    [dimCache],
  );

  const masonryDistribution = useMemo(() => {
    if (activeLayout !== 'masonry' && activeLayout !== 'photostrip') {
      return { columns: [] as Array<Array<{ item: PublicGalleryMediaItem; index: number }>> };
    }
    return distributeMasonryColumns(displayedMedia, activeColumnCount, (item) => {
      const ratio = getItemAspectRatio(item);
      // Height weight = 1 / (width / height) = height / width
      return 1 / ratio;
    });
  }, [activeLayout, displayedMedia, activeColumnCount, getItemAspectRatio]);

  const justifiedRows = useMemo(() => {
    if (activeLayout !== 'justified') return [];
    return computeJustifiedRows(
      displayedMedia,
      layoutSettings.innerWidthPx,
      layoutSettings.justifiedRowHeightPx,
      layoutSettings.gapPx,
      (item) => getItemAspectRatio(item),
    );
  }, [
    activeLayout,
    displayedMedia,
    layoutSettings.innerWidthPx,
    layoutSettings.justifiedRowHeightPx,
    layoutSettings.gapPx,
    getItemAspectRatio,
  ]);

  const handleNaturalDimensions = useCallback((mediaId: string, w: number, h: number) => {
    setDimCache((prev) => {
      const existing = prev[mediaId];
      if (existing && existing.w === w && existing.h === h) return prev;
      return { ...prev, [mediaId]: { w, h } };
    });
  }, []);

  useEffect(() => {
    if (!hasMoreMedia || !loadMoreRef.current) return;
    const el = loadMoreRef.current;
    const batchIncrement = isPreview ? 25 : 40;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) => Math.min(filteredAndSortedMedia.length, prev + batchIncrement));
        }
      },
      { root: scrollRoot, rootMargin: '500px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMoreMedia, filteredAndSortedMedia.length, isPreview, scrollRoot]);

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
  }, [density, activeCollection, sortBy, activeColumnCount, activeLayout, isPreview, reducedMotion]);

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
    setLightboxState(null);
    setSlideshowStartIndex(0);
  }, [filteredAndSortedMedia.length]);

  const handleLaunchSlideshowFromLightbox = useCallback((startIndex: number) => {
    setLightboxState(null);
    setSlideshowStartIndex(startIndex);
  }, []);

  const handleSlideshowClose = useCallback((lastItemId: string) => {
    setSlideshowStartIndex(null);
    if (!lastItemId) return;
    window.requestAnimationFrame(() => {
      const btn = document.querySelector<HTMLButtonElement>(
        `[data-photo-tile-id="${CSS.escape(lastItemId)}"] button[data-tile-trigger="true"]`,
      );
      if (btn && btn.isConnected) {
        btn.focus({ preventScroll: true });
      }
    });
  }, []);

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

  const resolvedLightbox = useMemo(
    () => resolveEffectiveLightboxConfig(config, theme, { reducedMotion }),
    [config, theme, reducedMotion],
  );

  const resolvedSlideshow = useMemo(
    () => resolveEffectiveSlideshowConfig(config, { reducedMotion }),
    [config, reducedMotion],
  );

  // Allow Gallery Design Studio sidebar to preview real Lightbox or Slideshow without altering config
  const lastPreviewNonceRef = useRef<number>(0);
  useEffect(() => {
    if (!viewerPreviewRequest || viewerPreviewRequest.nonce === lastPreviewNonceRef.current) return;
    lastPreviewNonceRef.current = viewerPreviewRequest.nonce;
    if (filteredAndSortedMedia.length === 0) return;

    if (viewerPreviewRequest.type === 'lightbox') {
      setSlideshowStartIndex(null);
      setLightboxState({ index: 0, originRect: null, slideshow: false });
    } else if (viewerPreviewRequest.type === 'slideshow') {
      setLightboxState(null);
      setSlideshowStartIndex(0);
    }
  }, [viewerPreviewRequest, filteredAndSortedMedia.length]);

  // Editor-triggered smooth scroll to a specific story block (expanding pagination if needed)
  const lastStoryScrollNonceRef = useRef<number>(0);
  const pendingScrollBlockIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!storyScrollRequest || storyScrollRequest.nonce === lastStoryScrollNonceRef.current) return;
    lastStoryScrollNonceRef.current = storyScrollRequest.nonce;

    const { blockId } = storyScrollRequest;
    const normalized = normalizeStorytellingConfig(config.storytelling);
    const targetBlock = normalized.blocks.find((b) => b.id === blockId);
    if (!targetBlock) return;

    if (activeCollection !== 'all') setActiveCollection('all');
    if (sortBy !== 'order') setSortBy('order');

    if (targetBlock.placement === 'end' && targetBlock.type !== 'featured-photo') {
      if (visibleCount < media.length) {
        setVisibleCount(media.length);
      }
    } else if (targetBlock.targetMediaId) {
      const targetIdx = media.findIndex((m) => m.id === targetBlock.targetMediaId);
      if (targetIdx >= 0 && targetIdx + 1 > visibleCount) {
        setVisibleCount(Math.min(media.length, targetIdx + 6));
      }
    }

    pendingScrollBlockIdRef.current = blockId;
  }, [storyScrollRequest, config.storytelling, activeCollection, sortBy, visibleCount, media]);

  useEffect(() => {
    const blockId = pendingScrollBlockIdRef.current;
    if (!blockId || !rootRef.current) return;
    const selector = `[data-story-block-id="${CSS.escape(blockId)}"]`;
    const raf = window.requestAnimationFrame(() => {
      const el = rootRef.current?.querySelector<HTMLElement>(selector);
      if (el) {
        pendingScrollBlockIdRef.current = null;
        el.scrollIntoView({
          behavior: reducedMotion ? 'auto' : 'smooth',
          block: 'center',
        });
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [storyNodes, storyScrollRequest, reducedMotion]);

  // On-demand editor "Preview Footer" scroll (only triggers on explicit click, never while typing)
  const lastFooterScrollNonceRef = useRef<number>(0);
  useEffect(() => {
    if (!footerScrollRequest || footerScrollRequest === lastFooterScrollNonceRef.current) return;
    lastFooterScrollNonceRef.current = footerScrollRequest;
    const raf = window.requestAnimationFrame(() => {
      const footerEl = rootRef.current?.querySelector<HTMLElement>('[data-testid="gallery-footer"]');
      footerEl?.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'end',
      });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [footerScrollRequest, reducedMotion]);

  const safeMessengerUrl = sanitizeExternalUrl(config.messengerUrl);
  const safeWebsiteUrl = sanitizeExternalUrl(config.websiteUrl);
  const safeFacebookUrl = sanitizeExternalUrl(config.facebookUrl);

  const GalleryMainTag = isPreview ? 'div' : 'main';

  const gapPx = layoutSettings.gapPx;
  const cornerRadiusPx = layoutSettings.cornerRadiusPx;
  const customContainerStyle: React.CSSProperties | undefined = layoutSettings.usesCustomContainerMetrics
    ? {
        maxWidth: layoutSettings.maxWidthPx ? `${layoutSettings.maxWidthPx}px` : undefined,
        paddingLeft: `${layoutSettings.outerMarginPx}px`,
        paddingRight: `${layoutSettings.outerMarginPx}px`,
      }
    : undefined;
  const bodyFontFamily = isStudio ? resolveGalleryFontFamily(config.bodyFont) : undefined;
  const headingFontFamily = isStudio ? resolveGalleryFontFamily(config.headingFont) : undefined;
  const studioBodyFontSize = isStudio ? (config.bodySize === 'sm' ? '13px' : '15px') : undefined;
  const footerAlignClass =
    isStudio && config.textAlignment === 'left' ? 'text-left' : 'text-center';

  const getEffectiveMediaItem = useCallback(
    (item: PublicGalleryMediaItem): PublicGalleryMediaItem => {
      const cached = dimCache[item.id];
      return cached && (!item.width || !item.height)
        ? { ...item, width: cached.w, height: cached.h }
        : item;
    },
    [dimCache],
  );

  const sharedTileContext: SharedGalleryTileContext = useMemo(
    () => ({
      eventName,
      businessName: config.businessName || 'Piclaya',
      theme,
      favoriteSet,
      selectedSet,
      selectionMode,
      allowIndividualDownload,
      reducedMotion,
      animatedIdsRef,
      motion: resolvedMotion,
      galleryReplayKey,
      scrollRoot,
      layoutSettings,
      containerWidth,
      getEffectiveMediaItem,
      getItemAspectRatio,
      onOpenTile: handleOpenTile,
      onToggleSelect: toggleSelect,
      onToggleFavorite,
      onDownloadSingle,
      onNaturalDimensions: handleNaturalDimensions,
    }),
    [
      eventName,
      config.businessName,
      theme,
      favoriteSet,
      selectedSet,
      selectionMode,
      allowIndividualDownload,
      reducedMotion,
      resolvedMotion,
      galleryReplayKey,
      scrollRoot,
      layoutSettings,
      containerWidth,
      getEffectiveMediaItem,
      getItemAspectRatio,
      handleOpenTile,
      toggleSelect,
      onToggleFavorite,
      onDownloadSingle,
      handleNaturalDimensions,
    ],
  );

  return (
    <div
      ref={rootRef}
      data-design-version={isStudio ? '2' : '1'}
      data-theme-preset={isStudio && config.themePresetId ? config.themePresetId : undefined}
      data-motion-mode={resolvedMotion.mode}
      data-motion-preset={resolvedMotion.mode === 'studio' ? config.motion?.presetId : undefined}
      data-hover-effect={resolvedMotion.mode === 'studio' ? resolvedMotion.hoverEffect : undefined}
      style={
        {
          backgroundColor: theme.pageBg,
          color: theme.textPrimary,
          fontFamily: bodyFontFamily,
          '--pc-theme-bg': theme.pageBg,
          '--pc-theme-surface': theme.surfaceBg,
          '--pc-theme-heading': theme.textPrimary,
          '--pc-theme-body': theme.textMuted,
          '--pc-theme-accent': theme.accent,
          '--pc-theme-accent-ink': theme.accentText || theme.primaryBtnText,
          '--pc-theme-border': theme.borderSubtle,
          '--pc-theme-radius': `${cornerRadiusPx}px`,
          '--pc-hover-zoom': String(resolvedMotion.globalMetrics.hoverZoomScale),
          '--pc-hover-lift': `${resolvedMotion.globalMetrics.hoverLiftPx}px`,
          '--pc-hover-focus-dim': String(resolvedMotion.globalMetrics.focusModeDimOpacity),
          '--pc-gr-dist': `${resolvedMotion.globalMetrics.revealDistancePx}px`,
          '--pc-gr-scale': String(resolvedMotion.globalMetrics.revealStartScale),
        } as React.CSSProperties
      }
      className={`pc-gallery-root min-h-full w-full overflow-x-clip ${
        isStudio ? '' : 'font-sans'
      } ${theme.isDark ? 'pc-surface-dark' : ''}`}
    >
      {/* 1. Gallery Header */}
      {config.showHeader && (
        <GalleryHeader
          eventName={eventName}
          config={config}
          theme={theme}
          containerWidth={containerWidth}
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
        {/* 2. Gallery Cover */}
        <GalleryCover
          eventName={eventName}
          eventDate={eventDate}
          description={description}
          config={config}
          theme={theme}
          containerWidth={containerWidth}
          coverImages={coverImages}
          mobileCoverMedia={mobileCoverMedia}
          reducedMotion={reducedMotion}
          isPreview={isPreview}
          interactiveDragEnabled={interactiveCoverDrag}
          onDragFocalChange={onCoverFocalDrag}
          onViewGallery={handleViewGalleryScroll}
          motion={resolvedMotion}
          coverReplayKey={coverReplayKey}
          textReplayKey={textReplayKey}
          userPausedCover={userPausedCover}
          onTogglePauseCover={() => setUserPausedCover((prev) => !prev)}
        />

        {/* Optional Below-Cover Welcome Message */}
        {isStudio &&
          config.coverWelcomePlacement === 'below' &&
          config.coverShowWelcome !== false &&
          (config.welcomeMessage || description || '').trim().length > 0 && (
            <section
              data-testid="cover-welcome-below"
              style={{
                backgroundColor: theme.pageBg,
                borderColor: theme.borderSubtle,
              }}
              className="w-full border-b py-7 sm:py-9"
            >
              <div
                className={`${contentWidth.className} ${
                  (config.coverTextAlign || config.textAlignment) === 'left'
                    ? 'text-left'
                    : (config.coverTextAlign || config.textAlignment) === 'right'
                      ? 'text-right'
                      : 'text-center'
                }`}
              >
                <p
                  style={{
                    color: theme.textMuted,
                    fontFamily: resolveGalleryFontFamily(
                      config.coverSubtitleTypography?.fontFamily || config.bodyFont,
                    ),
                    fontSize: studioBodyFontSize || '15px',
                  }}
                  className={`leading-relaxed max-w-[680px] break-words ${
                    (config.coverTextAlign || config.textAlignment) === 'left'
                      ? 'mr-auto'
                      : (config.coverTextAlign || config.textAlignment) === 'right'
                        ? 'ml-auto'
                        : 'mx-auto'
                  }`}
                >
                  {(config.welcomeMessage || description || '').trim()}
                </p>
              </div>
            </section>
          )}

        {/* 3. Sticky Toolbar — Chapters, Favorites, Density Slider & Sort */}
        <div ref={galleryAnchorRef}>
          <GalleryToolbar
            theme={theme}
            containerWidth={containerWidth}
            contentWidthClass={isStudio && !customContainerStyle ? contentWidth.className : undefined}
            contentWidthStyle={isStudio ? customContainerStyle : undefined}
            totalCount={media.length}
            favoritesCount={favoriteIds.length}
            highlightsTab={highlightsTab}
            chapterTabs={chapterTabs}
            activeTab={activeCollection}
            onSelectTab={handleSelectTab}
            showFavoritesTab={Boolean(onToggleFavorite)}
            canSubmitFavorites={Boolean(onSubmitFavorites)}
            onOpenSubmitFavorites={() => setShowFavoritesModal(true)}
            density={density}
            onChangeDensity={handleChangeDensity}
            sortBy={sortBy}
            onChangeSort={handleChangeSort}
            allowBulkDownload={allowBulkDownload}
            selectionMode={selectionMode}
            selectedCount={selectedIds.length}
            onToggleSelectionMode={handleToggleSelectionMode}
          />
        </div>

        {/* 4. Responsive Gallery Photos Grid */}
        <section
          aria-label="Gallery photographs"
          style={customContainerStyle}
          className={`${customContainerStyle ? 'w-full mx-auto' : contentWidth.className} pt-5 sm:pt-6 pb-16`}
        >
          {(() => {
            if (!config.branding) return null;
            const aboveBranding = normalizeBrandingConfig(config);
            const aboveCredit = resolvePhotographerCredit(aboveBranding, {
              surface: 'above-gallery',
              surfaceShowsIdenticalName: false,
            });
            if (!aboveCredit.visible) return null;
            return (
              <div className="pb-4 sm:pb-5">
                <PhotographerCreditLine
                  credit={aboveCredit}
                  config={config}
                  theme={theme}
                  surfaceIsDark={theme.isDark}
                  alignment={isStudio && config.textAlignment === 'left' ? 'left' : 'center'}
                />
              </div>
            );
          })()}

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
              data-columns={activeColumnCount}
              data-spacing={gapPx}
              data-margin={layoutSettings.outerMarginPx}
              data-radius={cornerRadiusPx}
              data-border={layoutSettings.normalizedConfig.borderThickness}
              data-shadow={layoutSettings.normalizedConfig.shadow}
              data-grid-aspect={activeLayout === 'grid' ? layoutSettings.gridAspectRatio : undefined}
              data-grid-fit={activeLayout === 'grid' ? layoutSettings.gridImageFit : undefined}
              data-justified-rows={activeLayout === 'justified' ? justifiedRows.length : undefined}
              data-minimal-width={activeLayout === 'minimal' ? layoutSettings.minimalMaxWidthPx : undefined}
              data-storytelling-active={storytellingActive ? 'true' : 'false'}
              className="pc-gallery-grid-hover-scope"
            >
              {storytellingActive && storyNodes ? (
                <StorytellingGalleryStream
                  nodes={storyNodes}
                  activeLayout={activeLayout}
                  config={config}
                  ctx={sharedTileContext}
                  isEditorInteractive={Boolean(isPreview && onSelectStoryBlock)}
                  selectedStoryBlockId={selectedStoryBlockId}
                  onSelectStoryBlock={onSelectStoryBlock}
                />
              ) : activeLayout === 'masonry' || activeLayout === 'photostrip' ? (
                <div
                  data-testid="masonry-gallery-columns"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${activeColumnCount}, minmax(0, 1fr))`,
                    gap: `${gapPx}px`,
                    alignItems: 'start',
                  }}
                >
                  {masonryDistribution.columns.map((colItems, colIdx) => (
                    <div
                      key={`gallery-masonry-col-${colIdx}`}
                      data-testid={`gallery-masonry-col-${colIdx}`}
                      style={{ gap: `${gapPx}px` }}
                      className="flex flex-col min-w-0"
                    >
                      {colItems.map(({ item, index }) => {
                        const effectiveItem = getEffectiveMediaItem(item);
                        return (
                          <GalleryTile
                            key={item.id}
                            item={effectiveItem}
                            index={index}
                            eventName={eventName}
                            businessName={config.businessName || 'Piclaya'}
                            theme={theme}
                            isFavorite={favoriteSet.has(item.id)}
                            isSelected={selectedSet.has(item.id)}
                            selectionMode={selectionMode}
                            allowIndividualDownload={allowIndividualDownload}
                            reducedMotion={reducedMotion}
                            animatedIdsRef={animatedIdsRef}
                            forceContain={activeLayout === 'photostrip' && Boolean(item.isPhotostrip)}
                            cornerRadiusPx={cornerRadiusPx}
                            borderWidthPx={layoutSettings.borderWidthPx}
                            borderColor={layoutSettings.borderColor}
                            shadowCss={layoutSettings.shadowCss}
                            motion={resolvedMotion}
                            galleryReplayKey={galleryReplayKey}
                            scrollRoot={scrollRoot}
                            onOpen={handleOpenTile}
                            onToggleSelect={toggleSelect}
                            onToggleFavorite={onToggleFavorite}
                            onDownloadSingle={onDownloadSingle}
                            onNaturalDimensions={handleNaturalDimensions}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              ) : activeLayout === 'grid' ? (
                <div
                  data-testid="uniform-gallery-grid"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${activeColumnCount}, minmax(0, 1fr))`,
                    gap: `${gapPx}px`,
                  }}
                >
                  {displayedMedia.map((item, index) => (
                    <GalleryTile
                      key={item.id}
                      item={getEffectiveMediaItem(item)}
                      index={index}
                      eventName={eventName}
                      businessName={config.businessName || 'Piclaya'}
                      theme={theme}
                      isFavorite={favoriteSet.has(item.id)}
                      isSelected={selectedSet.has(item.id)}
                      selectionMode={selectionMode}
                      allowIndividualDownload={allowIndividualDownload}
                      reducedMotion={reducedMotion}
                      animatedIdsRef={animatedIdsRef}
                      aspectRatioOverride={layoutSettings.gridAspectRatioCss}
                      imageFit={layoutSettings.gridImageFit}
                      cornerRadiusPx={cornerRadiusPx}
                      borderWidthPx={layoutSettings.borderWidthPx}
                      borderColor={layoutSettings.borderColor}
                      shadowCss={layoutSettings.shadowCss}
                      motion={resolvedMotion}
                      galleryReplayKey={galleryReplayKey}
                      scrollRoot={scrollRoot}
                      onOpen={handleOpenTile}
                      onToggleSelect={toggleSelect}
                      onToggleFavorite={onToggleFavorite}
                      onDownloadSingle={onDownloadSingle}
                      onNaturalDimensions={handleNaturalDimensions}
                    />
                  ))}
                </div>
              ) : activeLayout === 'justified' ? (
                <div
                  data-testid="justified-gallery-grid"
                  style={{ gap: `${gapPx}px` }}
                  className="flex flex-col w-full"
                >
                  {justifiedRows.map((row, rowIdx) => (
                    <div
                      key={`justified-row-${rowIdx}-${row.items[0]?.item.id ?? rowIdx}`}
                      data-testid="justified-gallery-row"
                      data-incomplete-row={row.isIncompleteFinalRow ? 'true' : 'false'}
                      data-row-height={row.heightPx}
                      style={{ gap: `${gapPx}px` }}
                      className={`flex flex-nowrap items-stretch ${
                        justifiedRows.length === 1 && row.items.length === 1
                          ? 'justify-center'
                          : 'justify-start'
                      }`}
                    >
                      {row.items.map(({ item, index, widthPx, heightPx }) => (
                        <GalleryTile
                          key={item.id}
                          item={getEffectiveMediaItem(item)}
                          index={index}
                          eventName={eventName}
                          businessName={config.businessName || 'Piclaya'}
                          theme={theme}
                          isFavorite={favoriteSet.has(item.id)}
                          isSelected={selectedSet.has(item.id)}
                          selectionMode={selectionMode}
                          allowIndividualDownload={allowIndividualDownload}
                          reducedMotion={reducedMotion}
                          animatedIdsRef={animatedIdsRef}
                          exactDimensions={{ widthPx, heightPx }}
                          cornerRadiusPx={cornerRadiusPx}
                          borderWidthPx={layoutSettings.borderWidthPx}
                          borderColor={layoutSettings.borderColor}
                          shadowCss={layoutSettings.shadowCss}
                          motion={resolvedMotion}
                          galleryReplayKey={galleryReplayKey}
                          scrollRoot={scrollRoot}
                          onOpen={handleOpenTile}
                          onToggleSelect={toggleSelect}
                          onToggleFavorite={onToggleFavorite}
                          onDownloadSingle={onDownloadSingle}
                          onNaturalDimensions={handleNaturalDimensions}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              ) : activeLayout === 'minimal' ? (
                <div
                  data-testid="minimal-gallery-stream"
                  style={{
                    maxWidth: `${layoutSettings.minimalMaxWidthPx}px`,
                    gap: `${layoutSettings.minimalGapPx}px`,
                  }}
                  className="w-full mx-auto flex flex-col"
                >
                  {displayedMedia.map((item, index) => (
                    <GalleryTile
                      key={item.id}
                      item={getEffectiveMediaItem(item)}
                      index={index}
                      eventName={eventName}
                      businessName={config.businessName || 'Piclaya'}
                      theme={theme}
                      isFavorite={favoriteSet.has(item.id)}
                      isSelected={selectedSet.has(item.id)}
                      selectionMode={selectionMode}
                      allowIndividualDownload={allowIndividualDownload}
                      reducedMotion={reducedMotion}
                      animatedIdsRef={animatedIdsRef}
                      cornerRadiusPx={cornerRadiusPx}
                      borderWidthPx={layoutSettings.borderWidthPx}
                      borderColor={layoutSettings.borderColor}
                      shadowCss={layoutSettings.shadowCss}
                      motion={resolvedMotion}
                      galleryReplayKey={galleryReplayKey}
                      scrollRoot={scrollRoot}
                      onOpen={handleOpenTile}
                      onToggleSelect={toggleSelect}
                      onToggleFavorite={onToggleFavorite}
                      onDownloadSingle={onDownloadSingle}
                      onNaturalDimensions={handleNaturalDimensions}
                    />
                  ))}
                </div>
              ) : activeLayout === 'classic' ? (
                <div
                  data-testid="classic-gallery-grid"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${activeColumnCount}, minmax(0, 1fr))`,
                    gap: `${gapPx}px`,
                  }}
                >
                  {displayedMedia.map((item, index) => (
                    <GalleryTile
                      key={item.id}
                      item={getEffectiveMediaItem(item)}
                      index={index}
                      eventName={eventName}
                      businessName={config.businessName || 'Piclaya'}
                      theme={theme}
                      isFavorite={favoriteSet.has(item.id)}
                      isSelected={selectedSet.has(item.id)}
                      selectionMode={selectionMode}
                      allowIndividualDownload={allowIndividualDownload}
                      reducedMotion={reducedMotion}
                      animatedIdsRef={animatedIdsRef}
                      aspectRatioOverride="4 / 3"
                      cornerRadiusPx={cornerRadiusPx}
                      borderWidthPx={layoutSettings.borderWidthPx}
                      borderColor={layoutSettings.borderColor}
                      shadowCss={layoutSettings.shadowCss}
                      motion={resolvedMotion}
                      galleryReplayKey={galleryReplayKey}
                      scrollRoot={scrollRoot}
                      onOpen={handleOpenTile}
                      onToggleSelect={toggleSelect}
                      onToggleFavorite={onToggleFavorite}
                      onDownloadSingle={onDownloadSingle}
                      onNaturalDimensions={handleNaturalDimensions}
                    />
                  ))}
                </div>
              ) : activeLayout === 'editorial' ? (
                <EditorialGalleryView
                  items={displayedMedia}
                  ctx={sharedTileContext}
                />
              ) : activeLayout === 'spotlight' ? (
                <SpotlightGalleryView
                  items={displayedMedia}
                  ctx={sharedTileContext}
                />
              ) : (
                /* Mosaic architectural bento rhythm */
                <div
                  data-testid="mosaic-gallery-grid"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${activeColumnCount}, minmax(0, 1fr))`,
                    gridAutoFlow: 'dense',
                    gap: `${gapPx}px`,
                  }}
                >
                  {displayedMedia.map((item, index) => {
                    const isFeaturedSpan = activeColumnCount >= 3 && index % 5 === 0;
                    return (
                      <div
                        key={item.id}
                        style={
                          isFeaturedSpan
                            ? { gridColumn: 'span 2 / span 2' }
                            : undefined
                        }
                        className="min-w-0"
                      >
                        <GalleryTile
                          item={getEffectiveMediaItem(item)}
                          index={index}
                          eventName={eventName}
                          businessName={config.businessName || 'Piclaya'}
                          theme={theme}
                          isFavorite={favoriteSet.has(item.id)}
                          isSelected={selectedSet.has(item.id)}
                          selectionMode={selectionMode}
                          allowIndividualDownload={allowIndividualDownload}
                          reducedMotion={reducedMotion}
                          animatedIdsRef={animatedIdsRef}
                          aspectRatioOverride={isFeaturedSpan ? '8 / 5' : '4 / 5'}
                          cornerRadiusPx={cornerRadiusPx}
                          borderWidthPx={layoutSettings.borderWidthPx}
                          borderColor={layoutSettings.borderColor}
                          shadowCss={layoutSettings.shadowCss}
                          motion={resolvedMotion}
                          galleryReplayKey={galleryReplayKey}
                          scrollRoot={scrollRoot}
                          onOpen={handleOpenTile}
                          onToggleSelect={toggleSelect}
                          onToggleFavorite={onToggleFavorite}
                          onDownloadSingle={onDownloadSingle}
                          onNaturalDimensions={handleNaturalDimensions}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Progressive pagination sentinel + explicit Load More button */}
          {hasMoreMedia && (
            <div ref={loadMoreRef} className="mt-10 flex justify-center">
              <button
                type="button"
                data-testid="gallery-load-more-btn"
                onClick={() =>
                  setVisibleCount((prev) =>
                    Math.min(filteredAndSortedMedia.length, prev + (isPreview ? 25 : 40)),
                  )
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

      {/* Studio & Legacy Gallery Footer */}
      <GalleryFooter
        config={config}
        theme={theme}
        isStudio={isStudio}
        contentWidthClass={contentWidth.className}
        headingFontFamily={headingFontFamily}
        bodyFontFamily={bodyFontFamily}
        studioBodyFontSize={studioBodyFontSize}
        containerWidth={containerWidth}
        safeWebsiteUrl={safeWebsiteUrl}
        safeFacebookUrl={safeFacebookUrl}
        safeMessengerUrl={safeMessengerUrl}
        showPlatformAttribution={showPlatformAttribution}
        isPreview={isPreview}
        reducedMotion={reducedMotion}
        scrollRoot={scrollRoot}
        rootRef={rootRef}
        isViewerOverlayOpen={lightboxState !== null || slideshowStartIndex !== null}
        hasFloatingSelectionBar={selectionMode && selectedIds.length > 0}
        onEditorPreviewLinkClick={onEditorPreviewLinkClick}
      />

      {/* Fullscreen Lightbox Viewer (lazy-loaded on first photo tap) */}
      {lightboxState !== null && filteredAndSortedMedia.length > 0 && (
        <Suspense fallback={null}>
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
            viewerConfig={resolvedLightbox}
            onChangeIndex={(nextIdx) =>
              setLightboxState((prev) => (prev ? { ...prev, index: nextIdx } : null))
            }
            onLaunchSlideshow={handleLaunchSlideshowFromLightbox}
            onCloseComplete={handleLightboxCloseComplete}
            onToggleFavorite={onToggleFavorite}
            onDownloadSingle={onDownloadSingle}
            onShare={onShareLink || onCopyLink || (() => setShowQrModal(true))}
          />
        </Suspense>
      )}

      {/* Fullscreen Cinematic Slideshow (lazy-loaded on demand) */}
      {slideshowStartIndex !== null && (
        <Suspense fallback={null}>
          <GallerySlideshow
            items={filteredAndSortedMedia}
            initialIndex={slideshowStartIndex}
            eventName={eventName}
            businessName={config.businessName || 'Piclaya'}
            reducedMotion={reducedMotion}
            studioSlideshow={resolvedSlideshow}
            theme={theme}
            onClose={handleSlideshowClose}
          />
        </Suspense>
      )}

      {/* Real-URL QR Share Modal (lazy-loaded only when opened) */}
      {showQrModal && (
        <Suspense fallback={null}>
          <GalleryQrModal
            open={showQrModal}
            eventName={eventName}
            theme={theme}
            onClose={() => setShowQrModal(false)}
            onCopyLink={onCopyLink}
            onShareLink={onShareLink}
          />
        </Suspense>
      )}

      {/* Named Favorites / Shortlist Modal (lazy-loaded only when opened) */}
      {showFavoritesModal && onSubmitFavorites && (
        <Suspense fallback={null}>
          <GalleryFavoritesModal
            open={showFavoritesModal}
            favoriteCount={favoriteIds.length}
            businessName={config.businessName || 'the studio'}
            theme={theme}
            onClose={() => setShowFavoritesModal(false)}
            onSubmit={onSubmitFavorites}
          />
        </Suspense>
      )}
    </div>
  );
}
