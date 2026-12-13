import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Grid2x2,
  Grid3x3,
  Heart,
  LayoutGrid,
  Rows3,
  Send,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  DensityLevel,
  GallerySortOption,
  GalleryViewLayout,
  ResolvedGalleryTheme,
} from '../../utils/galleryGridUtils';

export interface GalleryChapterTab {
  id: string;
  name: string;
  count: number;
}

interface GalleryToolbarProps {
  theme: ResolvedGalleryTheme;
  totalCount: number;
  favoritesCount: number;
  highlightsTab: GalleryChapterTab | null;
  chapterTabs: GalleryChapterTab[];
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  showFavoritesTab: boolean;
  canSubmitFavorites: boolean;
  onOpenSubmitFavorites: () => void;
  activeLayout: GalleryViewLayout;
  onChangeLayout: (layout: GalleryViewLayout) => void;
  showPhotostripOption: boolean;
  density: DensityLevel;
  onChangeDensity: (density: DensityLevel) => void;
  sortBy: GallerySortOption;
  onChangeSort: (sort: GallerySortOption) => void;
  allowBulkDownload: boolean;
  selectionMode: boolean;
  selectedCount: number;
  onToggleSelectionMode: () => void;
}

const DENSITY_LABELS: Record<DensityLevel, string> = {
  [-1]: 'Compact thumbnails',
  0: 'Standard five-column grid',
  1: 'Large thumbnails',
  2: 'Extra large thumbnails',
};

const LAYOUT_OPTIONS: Array<{ id: GalleryViewLayout; label: string }> = [
  { id: 'grid', label: 'Grid' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'mosaic', label: 'Masonry' },
];

const SORT_OPTIONS: Array<{ id: GallerySortOption; label: string }> = [
  { id: 'order', label: 'Gallery order' },
  { id: 'newest', label: 'Newest first' },
  { id: 'oldest', label: 'Oldest first' },
  { id: 'filename', label: 'Filename (A–Z)' },
];

export function GalleryToolbar({
  theme,
  totalCount,
  favoritesCount,
  highlightsTab,
  chapterTabs,
  activeTab,
  onSelectTab,
  showFavoritesTab,
  canSubmitFavorites,
  onOpenSubmitFavorites,
  activeLayout,
  onChangeLayout,
  showPhotostripOption,
  density,
  onChangeDensity,
  sortBy,
  onChangeSort,
  allowBulkDownload,
  selectionMode,
  selectedCount,
  onToggleSelectionMode,
}: GalleryToolbarProps) {
  const [viewMenuOpen, setViewMenuOpen] = useState(false);
  const viewMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!viewMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (viewMenuRef.current && !viewMenuRef.current.contains(e.target as Node)) {
        setViewMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setViewMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [viewMenuOpen]);

  const tabClass =
    'relative h-[60px] sm:h-[80px] inline-flex items-center gap-1.5 text-[13.5px] sm:text-[14px] whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer';

  const renderUnderline = (active: boolean) =>
    active ? (
      <span
        aria-hidden="true"
        style={{ backgroundColor: theme.accent }}
        className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full"
      />
    ) : null;

  return (
    <div
      data-testid="gallery-controls-bar"
      style={{
        backgroundColor: theme.toolbarBg,
        borderColor: theme.borderSubtle,
        color: theme.textPrimary,
      }}
      className="sticky top-0 z-20 w-full border-b backdrop-blur-md"
    >
      <div className="w-full px-[3vw] min-h-[60px] sm:h-[80px] flex items-center justify-between gap-4">
        {/* Left: Horizontally scrollable clean typographic tabs with thin purple active underline */}
        <nav
          aria-label="Gallery sections"
          role="tablist"
          style={{
            maskImage: 'linear-gradient(90deg, #000 0%, #000 92%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(90deg, #000 0%, #000 92%, transparent 100%)',
          }}
          className="flex items-center gap-5 sm:gap-7 overflow-x-auto pc-no-scrollbar min-w-0 flex-1 pr-5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'all'}
            onClick={() => onSelectTab('all')}
            style={{
              color: activeTab === 'all' ? theme.textPrimary : theme.textMuted,
            }}
            className={`${tabClass} ${activeTab === 'all' ? 'font-semibold' : 'font-medium hover:opacity-85'}`}
          >
            <span>All photos</span>
            <span
              style={{ color: theme.textMuted }}
              className="text-[12px] font-normal tabular-nums"
            >
              {totalCount}
            </span>
            {renderUnderline(activeTab === 'all')}
          </button>

          {highlightsTab && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === highlightsTab.id}
              onClick={() => onSelectTab(highlightsTab.id)}
              style={{
                color: activeTab === highlightsTab.id ? theme.textPrimary : theme.textMuted,
              }}
              className={`${tabClass} ${
                activeTab === highlightsTab.id ? 'font-semibold' : 'font-medium hover:opacity-85'
              }`}
            >
              <span>{highlightsTab.name}</span>
              <span
                style={{ color: theme.textMuted }}
                className="text-[12px] font-normal tabular-nums"
              >
                {highlightsTab.count}
              </span>
              {renderUnderline(activeTab === highlightsTab.id)}
            </button>
          )}

          {showFavoritesTab && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'favorites'}
              onClick={() => onSelectTab('favorites')}
              style={{
                color: activeTab === 'favorites' ? theme.textPrimary : theme.textMuted,
              }}
              className={`${tabClass} ${
                activeTab === 'favorites' ? 'font-semibold' : 'font-medium hover:opacity-85'
              }`}
            >
              <Heart
                className="w-3.5 h-3.5 shrink-0"
                strokeWidth={1.75}
                fill={favoritesCount > 0 ? theme.accent : 'none'}
                stroke={favoritesCount > 0 ? theme.accent : 'currentColor'}
                aria-hidden="true"
              />
              <span>Favorites</span>
              <span
                style={{ color: theme.textMuted }}
                className="text-[12px] font-normal tabular-nums"
              >
                {favoritesCount}
              </span>
              {renderUnderline(activeTab === 'favorites')}
            </button>
          )}

          {chapterTabs.map((chapter) => {
            const active = activeTab === chapter.id;
            return (
              <button
                key={chapter.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectTab(chapter.id)}
                style={{
                  color: active ? theme.textPrimary : theme.textMuted,
                }}
                className={`${tabClass} ${active ? 'font-semibold' : 'font-medium hover:opacity-85'}`}
              >
                <span>{chapter.name}</span>
                <span
                  style={{ color: theme.textMuted }}
                  className="text-[12px] font-normal tabular-nums"
                >
                  {chapter.count}
                </span>
                {renderUnderline(active)}
              </button>
            );
          })}
        </nav>

        {/* Right: Thumbnail size range control (grid mode) + Compact View menu */}
        <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
          {activeTab === 'favorites' && favoritesCount > 0 && canSubmitFavorites && (
            <button
              type="button"
              onClick={onOpenSubmitFavorites}
              style={{ color: theme.accent, borderColor: theme.borderSubtle }}
              className="min-h-[38px] px-3 rounded-lg border inline-flex items-center gap-1.5 text-[12.5px] font-medium hover:bg-current/5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden md:inline">Send shortlist</span>
            </button>
          )}

          {selectionMode && allowBulkDownload && (
            <button
              type="button"
              onClick={onToggleSelectionMode}
              style={{
                backgroundColor: theme.accent,
                color: '#FFFFFF',
              }}
              className="min-h-[36px] px-3 rounded-lg text-[12.5px] font-medium whitespace-nowrap cursor-pointer hover:opacity-90 transition-opacity"
            >
              Done ({selectedCount})
            </button>
          )}

          {/* Thumbnail size range control between grid icons */}
          {activeLayout === 'grid' && (
            <div
              className="hidden sm:flex items-center gap-2"
              aria-label="Thumbnail size"
              style={
                {
                  '--pc-slider-accent': theme.accent,
                  '--pc-slider-track': theme.isDark ? 'rgba(255,255,255,0.22)' : '#DCDCE4',
                  '--pc-slider-thumb-ring': theme.pageBg,
                } as React.CSSProperties
              }
            >
              <button
                type="button"
                onClick={() => onChangeDensity(Math.max(-1, density - 1) as DensityLevel)}
                disabled={density <= -1}
                aria-label="Smaller thumbnails"
                style={{ color: theme.textMuted }}
                className="w-8 h-8 rounded-md flex items-center justify-center hover:bg-current/6 disabled:opacity-35 transition-colors cursor-pointer"
              >
                <Grid3x3 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </button>

              <input
                type="range"
                min={-1}
                max={2}
                step={1}
                value={density}
                onChange={(e) => onChangeDensity(Number(e.target.value) as DensityLevel)}
                aria-label="Thumbnail size"
                aria-valuetext={DENSITY_LABELS[density]}
                data-testid="thumbnail-size-slider"
                className="pc-density-range w-[92px] md:w-[108px] h-6"
              />

              <button
                type="button"
                onClick={() => onChangeDensity(Math.min(2, density + 1) as DensityLevel)}
                disabled={density >= 2}
                aria-label="Larger thumbnails"
                style={{ color: theme.textMuted }}
                className="w-8 h-8 rounded-md flex items-center justify-center hover:bg-current/6 disabled:opacity-35 transition-colors cursor-pointer"
              >
                <Grid2x2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Compact View Menu: Layout options, Sorting & Multi-select */}
          <div ref={viewMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setViewMenuOpen((open) => !open)}
              aria-label="View and sort options"
              aria-haspopup="menu"
              aria-expanded={viewMenuOpen}
              style={{
                color: theme.textPrimary,
                borderColor: theme.borderSubtle,
              }}
              className="min-h-[40px] sm:min-h-[36px] px-2.5 sm:px-3 rounded-lg border inline-flex items-center gap-1.5 text-[12.5px] font-medium hover:bg-current/5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 opacity-80" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden md:inline">View</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-65" strokeWidth={1.75} aria-hidden="true" />
            </button>

            {viewMenuOpen && (
              <div
                role="menu"
                aria-label="Gallery view options"
                style={{
                  backgroundColor: theme.isDark ? '#1B1B21' : '#FFFFFF',
                  borderColor: theme.borderSubtle,
                  color: theme.textPrimary,
                }}
                className="absolute right-0 mt-2 w-56 rounded-xl border py-2 shadow-[0_12px_32px_rgba(17,17,20,0.14)] z-40"
              >
                <p
                  style={{ color: theme.textMuted }}
                  className="px-3.5 pb-1 text-[11px] font-medium"
                >
                  Layout
                </p>
                {[
                  ...LAYOUT_OPTIONS,
                  ...(showPhotostripOption
                    ? [{ id: 'photostrip' as const, label: 'Photostrips' }]
                    : []),
                ].map((opt) => {
                  const active = activeLayout === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => {
                        onChangeLayout(opt.id);
                        setViewMenuOpen(false);
                      }}
                      className="w-full min-h-[40px] px-3.5 py-2 text-left text-[13px] font-medium flex items-center justify-between gap-2 hover:bg-current/6 cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        {opt.id === 'grid' ? (
                          <Grid2x2 className="w-3.5 h-3.5 opacity-70" strokeWidth={1.75} aria-hidden="true" />
                        ) : opt.id === 'editorial' ? (
                          <Rows3 className="w-3.5 h-3.5 opacity-70" strokeWidth={1.75} aria-hidden="true" />
                        ) : (
                          <LayoutGrid className="w-3.5 h-3.5 opacity-70" strokeWidth={1.75} aria-hidden="true" />
                        )}
                        {opt.label}
                      </span>
                      {active && (
                        <Check className="w-3.5 h-3.5" style={{ color: theme.accent }} strokeWidth={2} aria-hidden="true" />
                      )}
                    </button>
                  );
                })}

                <div
                  style={{ borderColor: theme.borderSubtle }}
                  className="my-1.5 border-t"
                />

                <p
                  style={{ color: theme.textMuted }}
                  className="px-3.5 pb-1 text-[11px] font-medium"
                >
                  Sort by
                </p>
                {SORT_OPTIONS.map((opt) => {
                  const active = sortBy === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => {
                        onChangeSort(opt.id);
                        setViewMenuOpen(false);
                      }}
                      className="w-full min-h-[38px] px-3.5 py-1.5 text-left text-[13px] font-medium flex items-center justify-between gap-2 hover:bg-current/6 cursor-pointer"
                    >
                      <span>{opt.label}</span>
                      {active && (
                        <Check className="w-3.5 h-3.5" style={{ color: theme.accent }} strokeWidth={2} aria-hidden="true" />
                      )}
                    </button>
                  );
                })}

                {activeLayout === 'grid' && (
                  <div className="sm:hidden">
                    <div
                      style={{ borderColor: theme.borderSubtle }}
                      className="my-1.5 border-t"
                    />
                    <div className="px-3.5 py-2 space-y-1.5">
                      <span
                        style={{ color: theme.textMuted }}
                        className="block text-[11px] font-medium"
                      >
                        Thumbnail size
                      </span>
                      <input
                        type="range"
                        min={-1}
                        max={2}
                        step={1}
                        value={density}
                        onChange={(e) => onChangeDensity(Number(e.target.value) as DensityLevel)}
                        aria-label="Thumbnail size"
                        className="pc-density-range w-full h-6"
                        style={
                          {
                            '--pc-slider-accent': theme.accent,
                            '--pc-slider-track': theme.isDark ? 'rgba(255,255,255,0.22)' : '#DCDCE4',
                            '--pc-slider-thumb-ring': theme.isDark ? '#1B1B21' : '#FFFFFF',
                          } as React.CSSProperties
                        }
                      />
                    </div>
                  </div>
                )}

                {allowBulkDownload && (
                  <>
                    <div
                      style={{ borderColor: theme.borderSubtle }}
                      className="my-1.5 border-t"
                    />
                    <button
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={selectionMode}
                      onClick={() => {
                        onToggleSelectionMode();
                        setViewMenuOpen(false);
                      }}
                      className="w-full min-h-[40px] px-3.5 py-2 text-left text-[13px] font-medium flex items-center justify-between gap-2 hover:bg-current/6 cursor-pointer"
                    >
                      <span>{selectionMode ? 'Exit selection mode' : 'Select photos for ZIP'}</span>
                      {selectionMode && (
                        <Check className="w-3.5 h-3.5" style={{ color: theme.accent }} strokeWidth={2} aria-hidden="true" />
                      )}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
