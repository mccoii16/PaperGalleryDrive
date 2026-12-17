import React, { useEffect, useRef, useState } from 'react';
import { Palette, X } from 'lucide-react';
import type {
  GalleryDesignConfig,
  GalleryLayoutMode,
  GalleryThemeId,
} from '../../types/gallery';
import {
  GALLERY_THEMES,
  isThemeCustomized,
  resolveAllowedThemeLayout,
  type ThemeApplyScope,
} from '../../utils/galleryThemes';
import { ensureAllCuratedFontsLoadedForPicker } from '../../utils/galleryFonts';
import { useAccessibleDialog } from '../../hooks/useAccessibleDialog';
import { ThemePreviewCard } from './ThemePreviewCard';

interface ThemeGalleryModalProps {
  open: boolean;
  config: GalleryDesignConfig;
  galleryTitle: string;
  coverPhotoUrl?: string;
  samplePhotoUrls: string[];
  allowedLayouts?: readonly GalleryLayoutMode[] | null;
  previewThemeId?: GalleryThemeId | null;
  initialScope?: ThemeApplyScope;
  onClose: () => void;
  onPreviewTheme: (themeId: GalleryThemeId, scope: ThemeApplyScope) => void;
  onApplyThemeDirect: (themeId: GalleryThemeId, scope: ThemeApplyScope) => void;
}

const SCOPE_OPTIONS: ReadonlyArray<{ id: ThemeApplyScope; label: string }> = [
  { id: 'full', label: 'Apply full theme' },
  { id: 'colors', label: 'Apply colors only' },
  { id: 'typography', label: 'Apply typography only' },
];

export function ThemeGalleryModal({
  open,
  config,
  galleryTitle,
  coverPhotoUrl,
  samplePhotoUrls,
  allowedLayouts,
  previewThemeId,
  initialScope = 'full',
  onClose,
  onPreviewTheme,
  onApplyThemeDirect,
}: ThemeGalleryModalProps) {
  const [scope, setScope] = useState<ThemeApplyScope>(initialScope);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useAccessibleDialog(open, onClose, closeBtnRef);

  useEffect(() => {
    if (open) {
      setScope(initialScope);
      ensureAllCuratedFontsLoadedForPicker();
    }
  }, [open, initialScope]);

  if (!open) return null;

  const customized = isThemeCustomized(config, allowedLayouts);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Gallery theme library"
      data-testid="theme-gallery-modal"
      className="fixed inset-0 z-[80] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[1060px] max-h-[88vh] rounded-2xl border border-[#E4E4EC] dark:border-[#272834] bg-[#FAFAFC] dark:bg-[#14151B] shadow-[0_24px_64px_rgba(0,0,0,0.28)] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 bg-white dark:bg-[#181920] border-b border-[#EAEAF0] dark:border-[#242530] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#7020F8]/10 dark:bg-[#7020F8]/20 text-[#7020F8] dark:text-[#C4A1FF] flex items-center justify-center shrink-0 mt-0.5">
              <Palette className="w-4.5 h-4.5" strokeWidth={1.8} />
            </div>
            <div className="min-w-0">
              <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#111114] dark:text-[#F4F4F8]">
                Gallery Themes
              </h2>
              <p className="text-[12px] text-[#666676] dark:text-[#9898AA] mt-0.5">
                Preview any theme with your photographs before applying. Your gallery photos, titles, branding, and settings stay intact.
              </p>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close theme library"
            className="self-end sm:self-center w-8 h-8 rounded-lg flex items-center justify-center text-[#666676] dark:text-[#9898AA] hover:bg-[#F2F2F7] dark:hover:bg-[#242532] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4.5 h-4.5" strokeWidth={1.8} />
          </button>
        </div>

        {/* Scope Selector Strip */}
        <div className="px-5 sm:px-6 py-3 bg-white/80 dark:bg-[#16171E] border-b border-[#EAEAF0] dark:border-[#242530] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div
            role="group"
            aria-label="Theme application scope"
            className="inline-flex items-center gap-1 p-0.5 rounded-[8px] bg-[#F1F1F6] dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#252630]"
          >
            {SCOPE_OPTIONS.map((opt) => {
              const active = scope === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setScope(opt.id)}
                  className={`h-7 px-3 rounded-[6px] text-[12px] font-medium transition-all cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#242530] text-[#111114] dark:text-white shadow-[0_1px_2px_rgba(17,17,20,0.08)]'
                      : 'text-[#626270] dark:text-[#9898A8] hover:text-[#111114] dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <span className="text-[11.5px] text-[#727282] dark:text-[#9494A6]">
            {GALLERY_THEMES.length} curated editorial themes
          </span>
        </div>

        {/* Scrollable Expanded Grid */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {GALLERY_THEMES.map((theme) => {
              const layoutCheck =
                scope === 'full'
                  ? resolveAllowedThemeLayout(theme.gallery.layout, allowedLayouts)
                  : null;
              return (
                <ThemePreviewCard
                  key={theme.id}
                  theme={theme}
                  coverPhotoUrl={coverPhotoUrl}
                  samplePhotoUrls={samplePhotoUrls}
                  galleryTitle={galleryTitle}
                  isSelected={config.themePresetId === theme.id}
                  isPreviewing={previewThemeId === theme.id}
                  isCustomized={config.themePresetId === theme.id && customized}
                  layoutFallbackNote={layoutCheck?.fallbackUsed ? layoutCheck.fallbackReason : null}
                  size="expanded"
                  onSelect={() => {
                    onPreviewTheme(theme.id, scope);
                    onClose();
                  }}
                  onApplyDirect={() => {
                    onApplyThemeDirect(theme.id, scope);
                    onClose();
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
