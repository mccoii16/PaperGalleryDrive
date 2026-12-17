import React, { useEffect, useState } from 'react';
import { Expand, RotateCcw } from 'lucide-react';
import type {
  GalleryDesignConfig,
  GalleryLayoutMode,
  GalleryThemeId,
} from '../../types/gallery';
import {
  GALLERY_THEMES,
  getGalleryThemeById,
  isThemeCustomized,
  type ThemeApplyScope,
} from '../../utils/galleryThemes';
import { ensureAllCuratedFontsLoadedForPicker } from '../../utils/galleryFonts';
import { SegmentedControl } from './StudioControls';
import { ThemePreviewCard } from './ThemePreviewCard';

interface ThemeSelectorPanelProps {
  config: GalleryDesignConfig;
  galleryTitle: string;
  coverPhotoUrl?: string;
  samplePhotoUrls: string[];
  allowedLayouts?: readonly GalleryLayoutMode[] | null;
  previewThemeId?: GalleryThemeId | null;
  previewScope?: ThemeApplyScope;
  onPreviewTheme: (themeId: GalleryThemeId, scope: ThemeApplyScope) => void;
  onRestoreThemeDefaults: () => void;
  onOpenThemeModal: () => void;
  disabled?: boolean;
}

export function ThemeSelectorPanel({
  config,
  galleryTitle,
  coverPhotoUrl,
  samplePhotoUrls,
  allowedLayouts,
  previewThemeId,
  previewScope,
  onPreviewTheme,
  onRestoreThemeDefaults,
  onOpenThemeModal,
  disabled = false,
}: ThemeSelectorPanelProps) {
  const [selectedScope, setSelectedScope] = useState<ThemeApplyScope>(previewScope || 'full');

  useEffect(() => {
    ensureAllCuratedFontsLoadedForPicker();
  }, []);

  useEffect(() => {
    if (previewScope) {
      setSelectedScope(previewScope);
    }
  }, [previewScope]);

  const activeTheme = getGalleryThemeById(config.themePresetId);
  const customized = activeTheme ? isThemeCustomized(config, allowedLayouts) : false;

  const handleScopeChange = (nextScope: ThemeApplyScope) => {
    setSelectedScope(nextScope);
    if (previewThemeId) {
      onPreviewTheme(previewThemeId, nextScope);
    }
  };

  return (
    <div className="space-y-3.5" data-testid="theme-selector-panel">
      {/* Active theme status bar with Customized badge & Restore defaults */}
      {activeTheme && (
        <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-[8px] border border-[#E6E6EE] dark:border-[#272836] bg-[#FAFAFD] dark:bg-[#191A24]">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[11.5px] font-semibold text-[#111114] dark:text-[#F4F4F8] truncate">
                {activeTheme.name}
              </span>
              {customized && (
                <span
                  data-testid="theme-customized-badge"
                  className="px-1.5 py-0.5 rounded-[4px] bg-[#7020F8]/10 dark:bg-[#7020F8]/25 text-[#7020F8] dark:text-[#C4A1FF] text-[9.5px] font-semibold leading-none shrink-0"
                >
                  Customized
                </span>
              )}
            </div>
            <p className="text-[10px] text-[#6E6E7E] dark:text-[#9696A8] truncate mt-0.5">
              {customized ? 'Modified from theme defaults' : 'Active gallery theme'}
            </p>
          </div>
          {customized && (
            <button
              type="button"
              disabled={disabled}
              onClick={onRestoreThemeDefaults}
              data-testid="restore-theme-defaults-btn"
              className="h-7 px-2 rounded-[6px] border border-[#DCDCE6] dark:border-[#303242] bg-white dark:bg-[#20212D] text-[10.5px] font-medium text-[#2E2E3A] dark:text-[#E4E4F0] hover:border-[#7020F8] hover:text-[#7020F8] dark:hover:text-[#C4A1FF] inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0 disabled:opacity-45"
            >
              <RotateCcw className="w-3 h-3" strokeWidth={1.8} />
              <span>Restore</span>
            </button>
          )}
        </div>
      )}

      {/* Apply scope selector */}
      <SegmentedControl<ThemeApplyScope>
        label="Apply scope"
        value={selectedScope}
        disabled={disabled}
        onChange={handleScopeChange}
        options={[
          { value: 'full', label: 'Full theme' },
          { value: 'colors', label: 'Colors' },
          { value: 'typography', label: 'Typography' },
        ]}
      />

      {/* Two-column grid of visual miniature theme preview cards */}
      <div className="grid grid-cols-2 gap-2">
        {GALLERY_THEMES.map((theme) => (
          <ThemePreviewCard
            key={theme.id}
            theme={theme}
            coverPhotoUrl={coverPhotoUrl}
            samplePhotoUrls={samplePhotoUrls}
            galleryTitle={galleryTitle}
            isSelected={config.themePresetId === theme.id}
            isPreviewing={previewThemeId === theme.id}
            isCustomized={config.themePresetId === theme.id && customized}
            size="compact"
            disabled={disabled}
            onSelect={() => onPreviewTheme(theme.id, selectedScope)}
          />
        ))}
      </div>

      {/* Expand Themes Modal trigger */}
      <button
        type="button"
        disabled={disabled}
        onClick={onOpenThemeModal}
        data-testid="expand-themes-btn"
        className="w-full h-8.5 px-3 rounded-[8px] border border-[#DCDCE6] dark:border-[#2C2D3A] bg-white dark:bg-[#1B1C24] text-[12px] font-medium text-[#262630] dark:text-[#E6E6F0] hover:border-[#7020F8] hover:text-[#7020F8] dark:hover:text-[#C4A1FF] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45"
      >
        <Expand className="w-3.5 h-3.5" strokeWidth={1.8} />
        <span>Expand Themes</span>
      </button>
    </div>
  );
}
