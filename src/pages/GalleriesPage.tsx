import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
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

const FILTER_STORAGE_KEY = 'piclaya_galleries_filters_v1';

interface StoredFilters {
  q: string;
  category: 'All' | EventCategory;
  status: 'all' | GalleryStatus;
  sort: SortOption;
}

function readInitialFilters(searchParams: URLSearchParams): StoredFilters {
  const hasUrlParams =
    searchParams.has('q') ||
    searchParams.has('category') ||
    searchParams.has('status') ||
    searchParams.has('sort');

  if (hasUrlParams) {
    const q = searchParams.get('q') || '';
    const cat = searchParams.get('category') || 'All';
    const st = searchParams.get('status') || 'all';
    const sort = searchParams.get('sort') || 'updated';
    return {
      q,
      category: DEFAULT_CATEGORIES.includes(cat as EventCategory) ? (cat as EventCategory) : 'All',
      status: ['published', 'draft', 'archived', 'expired'].includes(st)
        ? (st as GalleryStatus)
        : 'all',
      sort: ['updated', 'date', 'visits', 'name'].includes(sort) ? (sort as SortOption) : 'updated',
    };
  }

  try {
    const raw = window.sessionStorage.getItem(FILTER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredFilters>;
      return {
        q: typeof parsed.q === 'string' ? parsed.q : '',
        category:
          parsed.category && DEFAULT_CATEGORIES.includes(parsed.category as EventCategory)
            ? (parsed.category as EventCategory)
            : 'All',
        status:
          parsed.status && ['published', 'draft', 'archived', 'expired'].includes(parsed.status)
            ? (parsed.status as GalleryStatus)
            : 'all',
        sort:
          parsed.sort && ['updated', 'date', 'visits', 'name'].includes(parsed.sort)
            ? (parsed.sort as SortOption)
            : 'updated',
      };
    }
  } catch {
    // Ignore storage read errors
  }

  return { q: '', category: 'All', status: 'all', sort: 'updated' };
}

export function GalleriesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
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

  const initial = useMemo(() => readInitialFilters(searchParams), []);
  const [search, setSearch] = useState(initial.q);
  const [categoryFilter, setCategoryFilter] = useState<'All' | EventCategory>(initial.category);
  const [statusFilter, setStatusFilter] = useState<'all' | GalleryStatus>(initial.status);
  const [sortBy, setSortBy] = useState<SortOption>(initial.sort);

  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [shareGallery, setShareGallery] = useState<GalleryRecord | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<GalleryRecord | null>(null);
  const [limitGallery, setLimitGallery] = useState<GalleryRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [coverDimCache, setCoverDimCache] = useState<Record<string, { w: number; h: number }>>({});

  const masonryContainerRef = useRef<HTMLDivElement | null>(null);
  const [columnCount, setColumnCount] = useState<number>(() =>
    typeof window !== 'undefined' ? getDashboardMasonryColumns(window.innerWidth) : 3,
  );
  const pendingFlipRef = useRef<Map<string, DOMRect> | null>(null);

  useEffect(() => {
    document.title = 'Galleries · Piclaya';
  }, []);

  // Persist filters across navigation (URL search params + sessionStorage)
  useEffect(() => {
    const nextParams = new URLSearchParams();
    if (search.trim()) nextParams.set('q', search.trim());
    if (categoryFilter !== 'All') nextParams.set('category', categoryFilter);
    if (statusFilter !== 'all') nextParams.set('status', statusFilter);
    if (sortBy !== 'updated') nextParams.set('sort', sortBy);

    const nextString = nextParams.toString();
    if (nextString !== searchParams.toString()) {
      setSearchParams(nextParams, { replace: true });
    }

    try {
      window.sessionStorage.setItem(
        FILTER_STORAGE_KEY,
        JSON.stringify({ q: search, category: categoryFilter, status: statusFilter, sort: sortBy }),
      );
    } catch {
      // Ignore storage write failures
    }
  }, [search, categoryFilter, statusFilter, sortBy, searchParams, setSearchParams]);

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

  const availableCategories = useMemo(() => {
    const existing = new Set<EventCategory>();
    for (const g of galleries) {
      if (g.category) existing.add(g.category);
    }
    if (existing.size === 0) return DEFAULT_CATEGORIES;
    return DEFAULT_CATEGORIES.filter((c) => existing.has(c));
  }, [galleries]);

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
        if (sortBy === 'date') return (b.eventDate || '').localeCompare(a.eventDate || '');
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
              duration: 240,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            },
          );
        }
      }
    });
  }, [filtered, columnCount, reducedMotion]);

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
    <div className="w-full px-4 sm:px-[4.5vw] pt-8 sm:pt-10 pb-12 space-y-6 sm:space-y-7">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-baseline gap-3 min-w-0">
          <h1 className="text-[38px] sm:text-[44px] font-semibold tracking-[-0.035em] leading-[1.06] text-[#111114] dark:text-[#F4F4F8]">
            Galleries
          </h1>
          <span
            data-testid="galleries-count"
            aria-label={`${filtered.length} galleries`}
            className="text-[22px] sm:text-[26px] font-normal text-[#626270] dark:text-[#8E8E9E] tabular-nums leading-none"
          >
            {filtered.length}
          </span>
        </div>

        <Link
          to="/galleries/new"
          data-testid="new-gallery-cta"
          className="h-[46px] px-5 rounded-[10px] bg-[#7020F8] hover:bg-[#5814D4] active:scale-[0.98] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 transition-all duration-150 whitespace-nowrap shrink-0"
        >
          <Plus className="w-[17px] h-[17px]" strokeWidth={2.25} aria-hidden="true" />
          <span>New gallery</span>
        </Link>
      </div>

      {/* Horizontal Search & Filter Toolbar */}
      <div
        data-testid="galleries-toolbar"
        className="flex items-center gap-2.5 sm:gap-3"
      >
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-[17px] h-[17px] text-[#626270] dark:text-[#8E8E9E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
            className="w-full h-[46px] pl-10 pr-9 rounded-[10px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] text-[14.5px] text-[#111114] dark:text-[#F4F4F8] placeholder:text-[#8E8E9E] focus:outline-none focus:border-[#7020F8] transition-colors"
          />
          {search.length > 0 && (
            <button
              type="button"
              onClick={() => {
                captureCardRects();
                setSearch('');
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center text-[#626270] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" strokeWidth={2} />
            </button>
          )}
        </div>

        {/* Desktop Filter & Sort Controls */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          <div className="relative w-[178px] lg:w-[194px]">
            <select
              value={categoryFilter}
              onChange={(e) => {
                captureCardRects();
                setCategoryFilter(e.target.value as 'All' | EventCategory);
              }}
              aria-label="Filter by category"
              data-testid="galleries-category-filter"
              className="w-full h-[46px] pl-3.5 pr-9 rounded-[10px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] text-[14px] text-[#111114] dark:text-[#F4F4F8] appearance-none focus:outline-none focus:border-[#7020F8] transition-colors cursor-pointer"
            >
              <option value="All">All categories</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-4 h-4 text-[#626270] dark:text-[#A1A1B2] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>

          <div className="relative w-[156px] lg:w-[168px]">
            <select
              value={statusFilter}
              onChange={(e) => {
                captureCardRects();
                setStatusFilter(e.target.value as 'all' | GalleryStatus);
              }}
              aria-label="Filter by status"
              data-testid="galleries-status-filter"
              className="w-full h-[46px] pl-3.5 pr-9 rounded-[10px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] text-[14px] text-[#111114] dark:text-[#F4F4F8] appearance-none focus:outline-none focus:border-[#7020F8] transition-colors cursor-pointer"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-4 h-4 text-[#626270] dark:text-[#A1A1B2] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>

          <div className="relative w-[198px] lg:w-[214px]">
            <ArrowUpDown
              className="w-[15px] h-[15px] text-[#626270] dark:text-[#A1A1B2] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
              className="w-full h-[46px] pl-10 pr-9 rounded-[10px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] text-[14px] text-[#111114] dark:text-[#F4F4F8] appearance-none focus:outline-none focus:border-[#7020F8] transition-colors cursor-pointer"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-4 h-4 text-[#626270] dark:text-[#A1A1B2] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Mobile Filter Trigger */}
        <button
          type="button"
          onClick={() => setMobileFilterOpen(true)}
          aria-label="Open filters and sort options"
          className="md:hidden h-[46px] px-3.5 rounded-[10px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] text-[13.5px] font-medium text-[#111114] dark:text-[#F4F4F8] inline-flex items-center gap-2 shrink-0 hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] transition-colors cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4 text-[#626270] dark:text-[#A1A1B2]" strokeWidth={1.75} aria-hidden="true" />
          <span>Filter</span>
          {activeFilterCount > 0 && (
            <span className="w-5 h-5 rounded-full bg-[#7020F8] text-white text-[11px] font-semibold flex items-center justify-center tabular-nums">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* Main Content Area */}
      <div ref={masonryContainerRef} data-testid="galleries-masonry-container">
        {error && galleries.length === 0 ? (
          <div className="rounded-[14px] border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2]/60 dark:bg-[#3A161A]/40 px-6 py-12 text-center space-y-4 max-w-lg mx-auto my-8">
            <div className="w-10 h-10 rounded-full bg-[#FEE2E2] dark:bg-[#7F1D1D]/50 text-[#DC2626] dark:text-[#FCA5A5] flex items-center justify-center mx-auto">
              <AlertCircle className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div className="space-y-1">
              <h2 className="text-[18px] font-semibold">Unable to load galleries</h2>
              <p className="text-[14px] text-[#626270] dark:text-[#A1A1B2]">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => void refreshBootstrap()}
              className="inline-flex items-center gap-2 h-11 px-5 rounded-[10px] bg-[#111114] dark:bg-white text-white dark:text-[#111114] text-[14px] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retry</span>
            </button>
          </div>
        ) : loading && galleries.length === 0 ? (
          <div
            aria-label="Loading galleries"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 items-start"
          >
            {['aspect-[3/4]', 'aspect-[4/3]', 'aspect-[16/10]'].map((aspect, idx) => (
              <div
                key={idx}
                className="rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] overflow-hidden animate-pulse"
              >
                <div className={`${aspect} w-full bg-[#F2F2F7] dark:bg-[#22232D]`} />
                <div className="p-5 space-y-3">
                  <div className="h-5 w-2/3 rounded bg-[#EFEFF5] dark:bg-[#262730]" />
                  <div className="h-3.5 w-1/2 rounded bg-[#F4F4F8] dark:bg-[#22232D]" />
                </div>
              </div>
            ))}
          </div>
        ) : galleries.length === 0 ? (
          <div className="rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-[#FAFAFC] dark:bg-[#17181E] px-6 py-16 text-center space-y-4 my-4">
            <h2 className="text-[24px] font-semibold tracking-[-0.025em]">
              Create your first gallery
            </h2>
            <p className="text-[15px] text-[#626270] dark:text-[#A1A1B2] max-w-md mx-auto leading-relaxed">
              Connect a Google Drive folder and turn your photographs into a clean, shareable client gallery.
            </p>
            <div className="pt-1">
              <Link
                to="/galleries/new"
                className="h-[46px] px-6 rounded-[10px] bg-[#7020F8] hover:bg-[#5814D4] text-white text-[14.5px] font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <Plus className="w-4 h-4" strokeWidth={2.25} />
                <span>New gallery</span>
              </Link>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-[#FAFAFC] dark:bg-[#17181E] px-6 py-16 text-center space-y-4 my-4">
            <h2 className="text-[22px] font-semibold tracking-[-0.025em]">
              No matching galleries
            </h2>
            <p className="text-[14.5px] text-[#626270] dark:text-[#A1A1B2] max-w-md mx-auto">
              No galleries match your current search or filter selection.
            </p>
            {hasActiveFilters && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="h-11 px-5 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#1E1F27] text-[14px] font-semibold hover:border-[#7020F8] hover:text-[#7020F8] transition-colors cursor-pointer"
                >
                  Clear filters
                </button>
              </div>
            )}
          </div>
        ) : (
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
                      showStats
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

      {/* Mobile Combined Filter & Sort Sheet */}
      {mobileFilterOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex items-end bg-[#111114]/45 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Filter and sort galleries"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileFilterOpen(false);
          }}
        >
          <div className="w-full rounded-t-[20px] bg-white dark:bg-[#17181E] border-t border-[#E5E5EC] dark:border-[#2A2B35] p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-semibold tracking-[-0.02em]">Filter &amp; sort</h2>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                aria-label="Close filter sheet"
                className="w-10 h-10 rounded-[10px] flex items-center justify-center text-[#626270] dark:text-[#A1A1B2] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-[13px] font-semibold text-[#626270] dark:text-[#A1A1B2]">Category</span>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as 'All' | EventCategory)}
                  className="w-full h-11 px-3.5 rounded-[10px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] text-[14.5px]"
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
                <span className="text-[13px] font-semibold text-[#626270] dark:text-[#A1A1B2]">Status</span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | GalleryStatus)}
                  className="w-full h-11 px-3.5 rounded-[10px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] text-[14.5px]"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-[13px] font-semibold text-[#626270] dark:text-[#A1A1B2]">Sort by</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="w-full h-11 px-3.5 rounded-[10px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] text-[14.5px]"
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
                className="flex-1 h-11 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] text-[14px] font-semibold"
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

      {shareGallery && (
        <QrShareModal
          gallery={shareGallery}
          settings={settings}
          onClose={() => setShareGallery(null)}
          onCopySuccess={(msg) => pushToast(msg, 'success')}
        />
      )}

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

      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111114]/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm gallery deletion"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) setConfirmDelete(null);
          }}
        >
          <div className="pc-menu-pop max-w-md w-full rounded-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] shadow-2xl p-6 space-y-4">
            <h2 className="text-[20px] font-semibold tracking-[-0.02em]">Delete gallery?</h2>
            <p className="text-[14.5px] text-[#626270] dark:text-[#A1A1B2] leading-relaxed">
              This removes <strong className="text-[#111114] dark:text-white">{confirmDelete.eventName}</strong> from Piclaya and deactivates its link.{' '}
              <strong className="text-[#111114] dark:text-white">
                Your original photographs inside Google Drive will never be deleted or modified.
              </strong>
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDelete(null)}
                className="h-10 px-4 rounded-[10px] text-[14px] font-semibold border border-[#E5E5EC] dark:border-[#2A2B35] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] transition-colors cursor-pointer"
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
                className="h-10 px-4 rounded-[10px] text-[14px] font-semibold bg-[#DC2626] text-white hover:bg-[#B91C1C] disabled:opacity-60 transition-colors cursor-pointer"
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
