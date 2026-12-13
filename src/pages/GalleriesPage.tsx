import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpDown,
  ChevronDown,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { WorkspaceApiError, useApp } from '../context/AppContext';
import { QrShareModal } from '../components/QrShareModal';
import { UpgradeLimitModal } from '../components/UpgradeLimitModal';
import { GalleryDashboardCard } from '../components/dashboard/GalleryDashboardCard';
import { usePrefersReducedMotion } from '../hooks/useMotion';
import type { EventCategory, GalleryMediaItem, GalleryRecord, GalleryStatus } from '../types/gallery';
import { buildPublicGalleryUrl } from '../utils/galleryUtils';
import {
  distributeMasonryColumns,
  getDashboardCardHeightWeight,
  getDashboardMasonryColumns,
} from '../utils/masonryLayout';

const DEFAULT_CATEGORIES: EventCategory[] = [
  'Wedding',
  'Birthday',
  'Corporate event',
  'Photobooth',
  'Studio session',
  'Other',
];

const STATUS_OPTIONS: Array<{ value: 'all' | GalleryStatus; label: string }> = [
  { value: 'all', label: 'All statuses' },
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Draft' },
  { value: 'archived', label: 'Archived' },
  { value: 'expired', label: 'Expired' },
];

type SortOption = 'updated' | 'date' | 'visits' | 'name';

const SORT_OPTIONS: Array<{ value: SortOption; label: string }> = [
  { value: 'updated', label: 'Recently modified' },
  { value: 'date', label: 'Event date' },
  { value: 'visits', label: 'Most visited' },
  { value: 'name', label: 'Event name' },
];

export function GalleriesPage() {
  const {
    loading,
    error,
    galleries,
    media,
    settings,
    refreshBootstrap,
    publishGallery,
    updateGallery,
    duplicateGallery,
    archiveGallery,
    deleteGallery,
    pushToast,
  } = useApp();

  const reducedMotion = usePrefersReducedMotion();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | EventCategory>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | GalleryStatus>('all');
  const [sortBy, setSortBy] = useState<SortOption>('updated');

  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [shareGallery, setShareGallery] = useState<GalleryRecord | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<GalleryRecord | null>(null);
  const [limitGallery, setLimitGallery] = useState<GalleryRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Cached natural cover dimensions for covers whose metadata lacked explicit width/height
  const [coverDimCache, setCoverDimCache] = useState<Record<string, { w: number; h: number }>>({});

  // Measure masonry container width for exact 3 / 2 / 1 responsive columns
  const masonryContainerRef = useRef<HTMLDivElement | null>(null);
  const [columnCount, setColumnCount] = useState<number>(() =>
    typeof window !== 'undefined' ? getDashboardMasonryColumns(window.innerWidth) : 3,
  );

  // FLIP animation snapshot for smooth filtering/sorting rearrangements
  const pendingFlipRef = useRef<Map<string, DOMRect> | null>(null);

  useEffect(() => {
    document.title = 'Galleries · Piclaya';
  }, []);

  useEffect(() => {
    const updateCols = () => {
      const width = masonryContainerRef.current?.clientWidth || window.innerWidth;
      setColumnCount(getDashboardMasonryColumns(width));
    };
    updateCols();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateCols);
      return () => window.removeEventListener('resize', updateCols);
    }

    const observer = new ResizeObserver(() => updateCols());
    if (masonryContainerRef.current) {
      observer.observe(masonryContainerRef.current);
    }
    window.addEventListener('resize', updateCols);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateCols);
    };
  }, []);

  // Build available category options from actual galleries while preserving canonical categories
  const availableCategories = useMemo(() => {
    const existing = new Set<EventCategory>();
    for (const g of galleries) {
      existing.add(g.category);
    }
    if (existing.size === 0) return DEFAULT_CATEGORIES;
    return DEFAULT_CATEGORIES.filter((c) => existing.has(c));
  }, [galleries]);

  // Index cover media per gallery once
  const coverByGalleryId = useMemo(() => {
    const map = new Map<string, GalleryMediaItem | null>();
    const byGallery = new Map<string, GalleryMediaItem[]>();
    for (const item of media) {
      const list = byGallery.get(item.galleryId);
      if (list) list.push(item);
      else byGallery.set(item.galleryId, [item]);
    }
    for (const g of galleries) {
      const items = byGallery.get(g.id) || [];
      const cover = items.find((m) => m.id === g.draftConfig.coverMediaId) || items[0] || null;
      map.set(g.id, cover);
    }
    return map;
  }, [galleries, media]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return galleries
      .filter((g) => {
        if (categoryFilter !== 'All' && g.category !== categoryFilter) return false;
        if (statusFilter !== 'all' && g.status !== statusFilter) return false;
        if (!q) return true;
        return (
          g.eventName.toLowerCase().includes(q) ||
          g.clientName.toLowerCase().includes(q) ||
          g.slug.toLowerCase().includes(q) ||
          g.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.eventName.localeCompare(b.eventName);
        if (sortBy === 'date') return b.eventDate.localeCompare(a.eventDate);
        if (sortBy === 'visits') return b.visitsCount - a.visitsCount;
        return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
      });
  }, [galleries, search, categoryFilter, statusFilter, sortBy]);

  const captureCardRects = useCallback(() => {
    if (reducedMotion) return;
    const container = masonryContainerRef.current;
    if (!container) return;
    const cards = container.querySelectorAll<HTMLElement>('[data-gallery-card-id]');
    const rects = new Map<string, DOMRect>();
    cards.forEach((el) => {
      const id = el.dataset.galleryCardId;
      if (id) rects.set(id, el.getBoundingClientRect());
    });
    pendingFlipRef.current = rects;
  }, [reducedMotion]);

  // Smooth FLIP rearrangement when search, category, status, or sort updates
  useLayoutEffect(() => {
    const prevRects = pendingFlipRef.current;
    if (!prevRects) return;
    pendingFlipRef.current = null;
    if (reducedMotion) return;

    const container = masonryContainerRef.current;
    if (!container) return;

    const cards = container.querySelectorAll<HTMLElement>('[data-gallery-card-id]');
    cards.forEach((el) => {
      const id = el.dataset.galleryCardId;
      if (!id || typeof el.animate !== 'function') return;
      const prev = prevRects.get(id);
      const next = el.getBoundingClientRect();
      if (prev) {
        const dx = prev.left - next.left;
        const dy = prev.top - next.top;
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
          el.animate(
            [
              { transform: `translate3d(${dx}px, ${dy}px, 0)` },
              { transform: 'translate3d(0, 0, 0)' },
            ],
            {
              duration: 280,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            },
          );
        }
      }
    });
  }, [filtered, columnCount, reducedMotion]);

  // Distribute filtered galleries into balanced shortest-column masonry
  const masonryDistribution = useMemo(() => {
    return distributeMasonryColumns(filtered, columnCount, (g) => {
      const cover = coverByGalleryId.get(g.id);
      const cached = coverDimCache[g.id];
      const w = cover?.width || cached?.w || null;
      const h = cover?.height || cached?.h || null;
      return getDashboardCardHeightWeight(w, h, Boolean(cover?.isPhotostrip));
    });
  }, [filtered, columnCount, coverByGalleryId, coverDimCache]);

  const handleCoverDimensionLoaded = useCallback((galleryId: string, w: number, h: number) => {
    setCoverDimCache((prev) => {
      const existing = prev[galleryId];
      if (existing && existing.w === w && existing.h === h) return prev;
      return { ...prev, [galleryId]: { w, h } };
    });
  }, []);

  const handleCopyLink = useCallback(
    async (gallery: GalleryRecord, url: string): Promise<boolean> => {
      try {
        await navigator.clipboard.writeText(url);
        pushToast(`Copied link for ${gallery.eventName}.`, 'success');
        return true;
      } catch {
        pushToast('Unable to copy automatically — open QR code modal to copy the link.', 'info');
        return false;
      }
    },
    [pushToast],
  );

  const handleTogglePublish = useCallback(
    async (gallery: GalleryRecord) => {
      try {
        if (gallery.status === 'published') {
          await updateGallery(gallery.id, { status: 'draft' });
          pushToast(`${gallery.eventName} unpublished to draft.`, 'info');
        } else {
          await publishGallery(gallery.id);
        }
      } catch (err) {
        if (
          err instanceof WorkspaceApiError &&
          err.code === 'ACTIVE_GALLERY_LIMIT_REACHED'
        ) {
          setLimitGallery(gallery);
        } else {
          pushToast(
            err instanceof Error ? err.message : 'Unable to update publication status.',
            'error',
          );
        }
      }
    },
    [publishGallery, updateGallery, pushToast],
  );

  const handleResetFilters = () => {
    captureCardRects();
    setSearch('');
    setCategoryFilter('All');
    setStatusFilter('all');
  };

  const hasActiveFilters =
    search.trim().length > 0 || categoryFilter !== 'All' || statusFilter !== 'all';
  const activeFilterCount =
    (categoryFilter !== 'All' ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0) +
    (sortBy !== 'updated' ? 1 : 0);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <div className="w-full px-4 sm:px-[3.5vw] pt-7 sm:pt-10 pb-16 space-y-6 sm:space-y-7">
      {/* Page Header: Galleries + Live Count + Primary Purple CTA */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-baseline gap-3.5 min-w-0">
          <h1 className="text-[36px] sm:text-[46px] font-bold tracking-[-0.045em] leading-[1.04] text-[#111114]">
            Galleries
          </h1>
          <span
            data-testid="galleries-count"
            aria-label={`${filtered.length} galleries`}
            className="text-[22px] sm:text-[26px] font-normal text-[#858591] tabular-nums leading-none"
          >
            {filtered.length}
          </span>
        </div>

        <Link
          to="/galleries/new"
          data-testid="new-gallery-cta"
          className="h-[46px] px-5 rounded-[10px] bg-[#7020F8] hover:bg-[#5814D4] active:scale-[0.98] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-[0_2px_10px_rgba(112,32,248,0.22)] transition-all duration-150 whitespace-nowrap shrink-0"
        >
          <Plus className="w-[17px] h-[17px]" strokeWidth={2.25} aria-hidden="true" />
          <span>New gallery</span>
        </Link>
      </div>

      {/* Single Horizontal Search & Filter Toolbar */}
      <div
        data-testid="galleries-toolbar"
        className="flex items-center gap-2.5 sm:gap-3"
      >
        {/* Search Input (largest width) */}
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-[17px] h-[17px] text-[#858591] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.8}
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              captureCardRects();
              setSearch(e.target.value);
            }}
            placeholder="Search galleries, clients or links"
            aria-label="Search galleries, clients or links"
            data-testid="galleries-search-input"
            className="w-full h-[46px] pl-10 pr-9 rounded-[10px] bg-white border border-[#E5E5EC] text-[14px] text-[#111114] placeholder:text-[#858591] focus:outline-none focus:border-[#7020F8] focus:ring-2 focus:ring-[#7020F8]/15 transition-all"
          />
          {search.length > 0 && (
            <button
              type="button"
              onClick={() => {
                captureCardRects();
                setSearch('');
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center text-[#858591] hover:text-[#111114] hover:bg-[#F4F4F8] transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" strokeWidth={2} />
            </button>
          )}
        </div>

        {/* Desktop Filter & Sort Controls */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          {/* Category Select */}
          <div className="relative w-[178px] lg:w-[196px]">
            <select
              value={categoryFilter}
              onChange={(e) => {
                captureCardRects();
                setCategoryFilter(e.target.value as 'All' | EventCategory);
              }}
              aria-label="Filter by category"
              data-testid="galleries-category-filter"
              className="w-full h-[46px] pl-3.5 pr-9 rounded-[10px] bg-white border border-[#E5E5EC] text-[14px] text-[#111114] appearance-none focus:outline-none focus:border-[#7020F8] focus:ring-2 focus:ring-[#7020F8]/15 transition-all cursor-pointer"
            >
              <option value="All">All categories</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-4 h-4 text-[#60606F] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>

          {/* Status Select */}
          <div className="relative w-[156px] lg:w-[172px]">
            <select
              value={statusFilter}
              onChange={(e) => {
                captureCardRects();
                setStatusFilter(e.target.value as 'all' | GalleryStatus);
              }}
              aria-label="Filter by status"
              data-testid="galleries-status-filter"
              className="w-full h-[46px] pl-3.5 pr-9 rounded-[10px] bg-white border border-[#E5E5EC] text-[14px] text-[#111114] appearance-none focus:outline-none focus:border-[#7020F8] focus:ring-2 focus:ring-[#7020F8]/15 transition-all cursor-pointer"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-4 h-4 text-[#60606F] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>

          {/* Sort Select */}
          <div className="relative w-[204px] lg:w-[220px]">
            <ArrowUpDown
              className="w-[15px] h-[15px] text-[#111114]/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <select
              value={sortBy}
              onChange={(e) => {
                captureCardRects();
                setSortBy(e.target.value as SortOption);
              }}
              aria-label="Sort galleries"
              data-testid="galleries-sort-select"
              className="w-full h-[46px] pl-10 pr-9 rounded-[10px] bg-white border border-[#E5E5EC] text-[14px] text-[#111114] appearance-none focus:outline-none focus:border-[#7020F8] focus:ring-2 focus:ring-[#7020F8]/15 transition-all cursor-pointer"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-4 h-4 text-[#60606F] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Mobile Filter & Sort Trigger */}
        <button
          type="button"
          onClick={() => setMobileFilterOpen(true)}
          aria-label="Open filters and sort options"
          className="md:hidden h-[46px] px-3.5 rounded-[10px] bg-white border border-[#E5E5EC] text-[13.5px] font-medium text-[#111114] inline-flex items-center gap-2 shrink-0 hover:bg-[#F7F7FA] transition-colors cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4 text-[#60606F]" strokeWidth={1.75} aria-hidden="true" />
          <span>Filter</span>
          {activeFilterCount > 0 && (
            <span className="w-5 h-5 rounded-full bg-[#7020F8] text-white text-[11px] font-semibold flex items-center justify-center tabular-nums">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* Main Content Area: Error / Loading / Empty / Responsive Masonry Grid */}
      <div ref={masonryContainerRef} data-testid="galleries-masonry-container">
        {error && galleries.length === 0 ? (
          <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2]/60 px-6 py-12 text-center space-y-4 max-w-lg mx-auto my-8">
            <div className="w-10 h-10 rounded-full bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center mx-auto">
              <AlertCircle className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div className="space-y-1">
              <h2 className="text-[18px] font-semibold text-[#111114]">Unable to load galleries</h2>
              <p className="text-[13.5px] text-[#60606F]">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => void refreshBootstrap()}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-[10px] bg-[#111114] text-white text-[13.5px] font-semibold hover:bg-[#27272E] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retry</span>
            </button>
          </div>
        ) : loading && galleries.length === 0 ? (
          /* Masonry Skeleton Loading State */
          <div
            aria-label="Loading galleries"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-[22px] items-start"
          >
            {[
              { aspect: 'aspect-[3/4]' },
              { aspect: 'aspect-[4/3]' },
              { aspect: 'aspect-[16/10]' },
            ].map((skel, idx) => (
              <div
                key={idx}
                className="rounded-[16px] border border-[#E5E5EC] bg-white overflow-hidden animate-pulse"
              >
                <div className={`${skel.aspect} w-full bg-[#F2F2F7]`} />
                <div className="p-5 space-y-3">
                  <div className="h-5 w-2/3 rounded bg-[#EFEFF5]" />
                  <div className="h-3.5 w-1/2 rounded bg-[#F4F4F8]" />
                  <div className="flex gap-4 pt-2">
                    <div className="h-3.5 w-20 rounded bg-[#F4F4F8]" />
                    <div className="h-3.5 w-16 rounded bg-[#F4F4F8]" />
                    <div className="h-3.5 w-20 rounded bg-[#F4F4F8]" />
                  </div>
                </div>
                <div className="px-5 py-3.5 border-t border-[#E5E5EC]/80 flex justify-between">
                  <div className="flex gap-4">
                    <div className="h-4 w-20 rounded bg-[#EFEFF5]" />
                    <div className="h-4 w-12 rounded bg-[#F4F4F8]" />
                  </div>
                  <div className="flex gap-2">
                    <div className="h-6 w-6 rounded bg-[#F4F4F8]" />
                    <div className="h-6 w-6 rounded bg-[#F4F4F8]" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : galleries.length === 0 ? (
          /* Empty Workspace State (No Galleries Yet) */
          <div className="rounded-2xl border border-[#E5E5EC] bg-[#FAF9FF]/50 px-6 py-16 text-center space-y-4 my-4">
            <h2 className="text-[26px] font-bold tracking-[-0.03em] text-[#111114]">
              Create your first gallery.
            </h2>
            <p className="text-[14.5px] text-[#60606F] max-w-md mx-auto leading-relaxed">
              Connect a Google Drive folder and turn your photographs into a clean, shareable client
              gallery in minutes.
            </p>
            <div className="pt-2">
              <Link
                to="/galleries/new"
                className="h-[46px] px-6 rounded-[10px] bg-[#7020F8] hover:bg-[#5814D4] active:scale-[0.98] text-white text-[14.5px] font-semibold inline-flex items-center gap-2 shadow-[0_2px_10px_rgba(112,32,248,0.22)] transition-all"
              >
                <Plus className="w-4 h-4" strokeWidth={2.25} />
                <span>New gallery</span>
              </Link>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          /* Empty Filter / Search State */
          <div className="rounded-2xl border border-[#E5E5EC] bg-[#FAF9FF]/45 px-6 py-16 text-center space-y-4 my-4">
            <h2 className="text-[24px] font-bold tracking-[-0.03em] text-[#111114]">
              No galleries found.
            </h2>
            <p className="text-[14px] text-[#60606F] max-w-md mx-auto">
              No galleries match your current search or filter selection.
            </p>
            {hasActiveFilters && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="h-10 px-5 rounded-[10px] border border-[#E5E5EC] bg-white text-[13.5px] font-semibold text-[#111114] hover:border-[#7020F8]/50 hover:text-[#7020F8] transition-colors cursor-pointer"
                >
                  Clear filters
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Responsive 3 / 2 / 1 True Shortest-Column Masonry Layout */
          <div
            data-testid="galleries-masonry-grid"
            data-columns={columnCount}
            style={{
              gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
            }}
            className="grid gap-4 sm:gap-5 lg:gap-[22px] items-start"
          >
            {masonryDistribution.columns.map((colItems, colIdx) => (
              <div
                key={`masonry-col-${colIdx}`}
                data-testid={`galleries-masonry-col-${colIdx}`}
                className="flex flex-col gap-4 sm:gap-5 lg:gap-[22px] min-w-0"
              >
                {colItems.map(({ item: gallery, index: sortIdx }) => {
                  const coverMedia = coverByGalleryId.get(gallery.id) || null;
                  const cachedDims = coverDimCache[gallery.id];
                  const effectiveCover =
                    coverMedia && cachedDims && (!coverMedia.width || !coverMedia.height)
                      ? { ...coverMedia, width: cachedDims.w, height: cachedDims.h }
                      : coverMedia;
                  const publicUrl = buildPublicGalleryUrl(
                    settings.publicBaseUrl,
                    gallery.slug,
                    origin,
                  );

                  return (
                    <GalleryDashboardCard
                      key={gallery.id}
                      gallery={gallery}
                      coverMedia={effectiveCover}
                      publicUrl={publicUrl}
                      staggerIndex={sortIdx}
                      reducedMotion={reducedMotion}
                      onCopyLink={handleCopyLink}
                      onOpenQr={setShareGallery}
                      onDuplicate={(g) => void duplicateGallery(g.id)}
                      onTogglePublish={(g) => void handleTogglePublish(g)}
                      onToggleArchive={(g) => void archiveGallery(g.id)}
                      onRequestDelete={setConfirmDelete}
                      onCoverDimensionLoaded={handleCoverDimensionLoaded}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Mobile Combined Filter & Sort Bottom Sheet */}
      {mobileFilterOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex items-end bg-[#111114]/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Filter and sort galleries"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileFilterOpen(false);
          }}
        >
          <div className="w-full rounded-t-3xl bg-white border-t border-[#E5E5EC] p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-bold tracking-[-0.02em] text-[#111114]">
                Filter &amp; Sort
              </h2>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                aria-label="Close filter sheet"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#60606F] hover:bg-[#F7F7FA]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-[12.5px] font-semibold text-[#60606F]">Category</span>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as 'All' | EventCategory)}
                  className="w-full h-11 px-3.5 rounded-[10px] bg-white border border-[#E5E5EC] text-[14px] text-[#111114]"
                >
                  <option value="All">All categories</option>
                  {availableCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-[12.5px] font-semibold text-[#60606F]">Status</span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | GalleryStatus)}
                  className="w-full h-11 px-3.5 rounded-[10px] bg-white border border-[#E5E5EC] text-[14px] text-[#111114]"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-[12.5px] font-semibold text-[#60606F]">Sort by</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="w-full h-11 px-3.5 rounded-[10px] bg-white border border-[#E5E5EC] text-[14px] text-[#111114]"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  handleResetFilters();
                  setSortBy('updated');
                }}
                className="flex-1 h-11 rounded-[10px] border border-[#E5E5EC] text-[14px] font-semibold text-[#111114]"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="flex-1 h-11 rounded-[10px] bg-[#7020F8] text-white text-[14px] font-semibold"
              >
                Show {filtered.length}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Share / QR Modal */}
      {shareGallery && (
        <QrShareModal
          gallery={shareGallery}
          settings={settings}
          onClose={() => setShareGallery(null)}
          onCopySuccess={(msg) => pushToast(msg, 'success')}
        />
      )}

      {/* Active Gallery Limit Upgrade Modal (when publishing from menu hits plan limit) */}
      {limitGallery && (
        <UpgradeLimitModal
          open={Boolean(limitGallery)}
          targetGalleryId={limitGallery.id}
          targetGalleryName={limitGallery.eventName}
          returnPath="/galleries"
          onRetryPublish={async () => {
            await publishGallery(limitGallery.id);
          }}
          onClose={() => setLimitGallery(null)}
        />
      )}

      {/* Non-Destructive Delete Confirmation Dialog */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111114]/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm gallery deletion"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) setConfirmDelete(null);
          }}
        >
          <div className="pc-menu-pop max-w-md w-full rounded-2xl bg-white border border-[#E5E5EC] shadow-[0_24px_60px_rgba(17,17,20,0.18)] p-6 space-y-4">
            <h2 className="text-[20px] font-bold tracking-[-0.025em] text-[#111114]">
              Delete gallery?
            </h2>
            <p className="text-[14px] text-[#60606F] leading-relaxed">
              This removes <strong className="text-[#111114]">{confirmDelete.eventName}</strong>{' '}
              from Piclaya and deactivates its link.{' '}
              <strong className="text-[#111114]">
                Your original photographs inside Google Drive will never be deleted or modified.
              </strong>
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDelete(null)}
                className="h-10 px-4 rounded-[10px] text-[13.5px] font-semibold border border-[#E5E5EC] text-[#111114] hover:bg-[#F7F7FA] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={async () => {
                  const targetId = confirmDelete.id;
                  setDeleting(true);
                  try {
                    await deleteGallery(targetId);
                    setConfirmDelete(null);
                  } finally {
                    setDeleting(false);
                  }
                }}
                className="h-10 px-4 rounded-[10px] text-[13.5px] font-semibold bg-[#DC2626] text-white hover:bg-[#B91C1C] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {deleting ? 'Deleting…' : 'Delete gallery'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
