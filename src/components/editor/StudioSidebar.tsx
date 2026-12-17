import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Compass,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Moon,
  Palette,
  PanelBottom,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Sun,
  SwatchBook,
  Type,
  Undo2,
  Redo2,
  Wind,
  X,
} from 'lucide-react';
import type {
  AccountBrandKit,
  GalleryDesignConfig,
  GalleryFontFamily,
  GalleryLayoutMode,
  GalleryRecord,
  GalleryThemeId,
  PublicGalleryMediaItem,
} from '../../types/gallery';
import {
  STUDIO_ACCENT_SWATCHES,
  STUDIO_DARK_CANVAS_SWATCHES,
  STUDIO_DESIGN_VERSION,
  STUDIO_INK_SWATCHES,
  STUDIO_LIGHT_CANVAS_SWATCHES,
  isStudioDesignActive,
} from '../../utils/galleryDesignStudio';
import { getLayoutDisplayLabel } from '../../utils/galleryLayoutEngine';
import { CURATED_GALLERY_FONTS } from '../../utils/galleryFonts';
import {
  getGalleryThemeById,
  isThemeCustomized,
  type ThemeApplyScope,
} from '../../utils/galleryThemes';
import {
  getMotionPresetById,
  isMotionCustomized,
  normalizeMotionConfig,
} from '../../utils/galleryMotion';
import { normalizeStorytellingConfig } from '../../utils/storytellingEngine';
import {
  AccordionSection,
  ColorSwatchField,
  SegmentedControl,
  ToggleRow,
} from './StudioControls';
import { BrandingPanel } from './BrandingPanel';
import { CoverDesignerPanel } from './CoverDesignerPanel';
import { FooterPanel } from './FooterPanel';
import { GalleryLayoutPanel } from './GalleryLayoutPanel';
import { MotionEffectsPanel, type MotionReplayScope } from './MotionEffectsPanel';
import { StorytellingPanel } from './StorytellingPanel';
import { ThemeSelectorPanel } from './ThemeSelectorPanel';

export type StudioAccordionId =
  | 'themes'
  | 'cover'
  | 'motion'
  | 'typography'
  | 'colors'
  | 'layout'
  | 'storytelling'
  | 'navigation'
  | 'branding'
  | 'footer';

interface StudioSidebarProps {
  gallery: GalleryRecord;
  draftConfig: GalleryDesignConfig;
  activeCoverItem?: PublicGalleryMediaItem | null;
  galleryMedia?: PublicGalleryMediaItem[];
  initialSection?: StudioAccordionId;
  sectionOpenRequest?: { id: StudioAccordionId; nonce: number } | null;
  editingStoryBlockId?: string | null;
  onChangeEditingStoryBlockId?: (blockId: string | null) => void;
  onScrollToStoryBlock?: (blockId: string) => void;
  onScrollToFooter?: () => void;
  allowedLayouts?: GalleryLayoutMode[];
  previewThemeId?: GalleryThemeId | null;
  previewScope?: ThemeApplyScope;
  canRemoveAttributionForGallery: boolean;
  isPublicBetaMode: boolean;
  accountBrandKit?: AccountBrandKit | null;
  getAuthHeaders: () => Promise<Record<string, string>>;
  syncingDrive: boolean;
  canUndo: boolean;
  canRedo: boolean;
  isMobileDrawer?: boolean;
  onCloseMobileDrawer?: () => void;
  onPatchConfig: (patch: Partial<GalleryDesignConfig>) => void;
  onReplayMotion?: (scope: MotionReplayScope) => void;
  onPreviewViewer?: (target: 'lightbox' | 'slideshow') => void;
  onPreviewTheme?: (themeId: GalleryThemeId, scope: ThemeApplyScope) => void;
  onRestoreThemeDefaults?: () => void;
  onOpenThemeModal?: () => void;
  onUpdateGallery: (patch: {
    accessMode?: 'unlisted' | 'password' | 'private';
    newPassword?: string;
    allowIndividualDownload?: boolean;
    allowBulkDownload?: boolean;
    autoSyncEnabled?: boolean;
  }) => Promise<unknown>;
  onSyncDriveNow: () => Promise<void>;
  onUndo: () => void;
  onRedo: () => void;
  onResetDefaults: () => void;
  onNotify: (message: string, tone?: 'success' | 'info' | 'error') => void;
}

const INPUT_CLASS =
  'w-full h-8 px-2.5 rounded-[7px] text-[12px] bg-[#FAFAFD] dark:bg-[#111216] border border-[#E2E2EC] dark:border-[#2A2B36] text-[#111114] dark:text-[#F4F4F8] placeholder:text-[#8E8EA0] focus:outline-none focus:border-[#7020F8] transition-colors';

export function StudioSidebar({
  gallery,
  draftConfig,
  activeCoverItem = null,
  galleryMedia = [],
  initialSection = 'themes',
  sectionOpenRequest = null,
  editingStoryBlockId = null,
  onChangeEditingStoryBlockId,
  onScrollToStoryBlock,
  onScrollToFooter,
  allowedLayouts,
  previewThemeId = null,
  previewScope,
  canRemoveAttributionForGallery,
  isPublicBetaMode,
  accountBrandKit = null,
  getAuthHeaders,
  syncingDrive,
  canUndo,
  canRedo,
  isMobileDrawer = false,
  onCloseMobileDrawer,
  onPatchConfig,
  onReplayMotion,
  onPreviewViewer,
  onPreviewTheme,
  onRestoreThemeDefaults,
  onOpenThemeModal,
  onUpdateGallery,
  onSyncDriveNow,
  onUndo,
  onRedo,
  onResetDefaults,
  onNotify,
}: StudioSidebarProps) {
  const [singleSectionMode, setSingleSectionMode] = useState(false);
  const [openSections, setOpenSections] = useState<Record<StudioAccordionId, boolean>>({
    themes: initialSection === 'themes',
    cover: initialSection === 'cover',
    motion: initialSection === 'motion',
    typography: initialSection === 'typography',
    colors: initialSection === 'colors',
    layout: initialSection === 'layout',
    storytelling: initialSection === 'storytelling',
    navigation: initialSection === 'navigation',
    branding: initialSection === 'branding',
    footer: initialSection === 'footer',
  });
  const [newPasswordInput, setNewPasswordInput] = useState('');

  useEffect(() => {
    if (!sectionOpenRequest) return;
    setOpenSections((prev) => {
      if (!singleSectionMode) {
        return { ...prev, [sectionOpenRequest.id]: true };
      }
      return {
        themes: sectionOpenRequest.id === 'themes',
        cover: sectionOpenRequest.id === 'cover',
        motion: sectionOpenRequest.id === 'motion',
        typography: sectionOpenRequest.id === 'typography',
        colors: sectionOpenRequest.id === 'colors',
        layout: sectionOpenRequest.id === 'layout',
        storytelling: sectionOpenRequest.id === 'storytelling',
        navigation: sectionOpenRequest.id === 'navigation',
        branding: sectionOpenRequest.id === 'branding',
        footer: sectionOpenRequest.id === 'footer',
      };
    });
  }, [sectionOpenRequest, singleSectionMode]);

  const isStudio = isStudioDesignActive(draftConfig);
  const activeTheme = getGalleryThemeById(draftConfig.themePresetId);
  const themeCustomized = activeTheme ? isThemeCustomized(draftConfig, allowedLayouts) : false;
  const normalizedMotion = draftConfig.motion ? normalizeMotionConfig(draftConfig.motion) : null;
  const activeMotionPreset = normalizedMotion ? getMotionPresetById(normalizedMotion.presetId) : null;
  const motionCustomized = normalizedMotion ? isMotionCustomized(normalizedMotion) : false;
  const motionBadge = normalizedMotion
    ? !normalizedMotion.enabled
      ? 'Still'
      : activeMotionPreset
        ? motionCustomized
          ? `${activeMotionPreset.name} · Custom`
          : activeMotionPreset.name
        : 'Custom'
    : undefined;
  const normalizedStorytelling = normalizeStorytellingConfig(draftConfig.storytelling);
  const storytellingBadge = isStudio && normalizedStorytelling.enabled
    ? normalizedStorytelling.blocks.length > 0
      ? `${normalizedStorytelling.blocks.length}`
      : 'On'
    : undefined;

  const samplePhotoUrls = galleryMedia
    .slice(0, 5)
    .map((m) => m.thumbUrl || m.previewUrl)
    .filter(Boolean);

  const toggleSection = (id: StudioAccordionId) => {
    setOpenSections((prev) => {
      const nextOpen = !prev[id];
      if (!singleSectionMode) {
        return { ...prev, [id]: nextOpen };
      }
      return {
        themes: id === 'themes' ? nextOpen : false,
        cover: id === 'cover' ? nextOpen : false,
        motion: id === 'motion' ? nextOpen : false,
        typography: id === 'typography' ? nextOpen : false,
        colors: id === 'colors' ? nextOpen : false,
        layout: id === 'layout' ? nextOpen : false,
        storytelling: id === 'storytelling' ? nextOpen : false,
        navigation: id === 'navigation' ? nextOpen : false,
        branding: id === 'branding' ? nextOpen : false,
        footer: id === 'footer' ? nextOpen : false,
      };
    });
  };

  const openSectionOnly = (id: StudioAccordionId) => {
    setOpenSections((prev) => {
      if (!singleSectionMode) {
        return { ...prev, [id]: true };
      }
      return {
        themes: id === 'themes',
        cover: id === 'cover',
        motion: id === 'motion',
        typography: id === 'typography',
        colors: id === 'colors',
        layout: id === 'layout',
        storytelling: id === 'storytelling',
        navigation: id === 'navigation',
        branding: id === 'branding',
        footer: id === 'footer',
      };
    });
  };

  const handleToggleSingleSectionMode = () => {
    setSingleSectionMode((prev) => {
      const next = !prev;
      if (next) {
        // Keep only the first currently-open section expanded to immediately reduce scrolling
        const order: StudioAccordionId[] = [
          'themes',
          'cover',
          'motion',
          'typography',
          'colors',
          'layout',
          'storytelling',
          'navigation',
          'branding',
          'footer',
        ];
        const firstOpen = order.find((key) => openSections[key]) || 'themes';
        setOpenSections({
          themes: firstOpen === 'themes',
          cover: firstOpen === 'cover',
          motion: firstOpen === 'motion',
          typography: firstOpen === 'typography',
          colors: firstOpen === 'colors',
          layout: firstOpen === 'layout',
          storytelling: firstOpen === 'storytelling',
          navigation: firstOpen === 'navigation',
          branding: firstOpen === 'branding',
          footer: firstOpen === 'footer',
        });
      }
      return next;
    });
  };

  const handleEnableStudioDesign = () => {
    onPatchConfig({
      designVersion: STUDIO_DESIGN_VERSION,
      // Normalize legacy earthy default colors only if untouched, otherwise keep owner colors
      theme: draftConfig.theme || 'light',
    });
    onNotify('Studio Design enabled on this draft. Publish when ready to update your live gallery.', 'info');
  };

  const handleRevertClassic = () => {
    onPatchConfig({ designVersion: 1 });
    onNotify('Switched draft back to Classic v1 gallery presentation.', 'info');
  };

  const canvasSwatches =
    draftConfig.theme === 'dark' ? STUDIO_DARK_CANVAS_SWATCHES : STUDIO_LIGHT_CANVAS_SWATCHES;

  return (
    <aside
      aria-label="Gallery Design Studio controls"
      data-testid={isMobileDrawer ? 'studio-mobile-drawer' : 'studio-sidebar'}
      className={`${
        isMobileDrawer
          ? 'w-[316px] max-w-[88vw] h-full shadow-2xl'
          : 'w-[312px] h-full border-r border-[#E5E5EC] dark:border-[#24252E]'
      } bg-white dark:bg-[#15161C] flex flex-col shrink-0 select-none`}
    >
      {/* Mobile drawer header + Undo/Redo quick actions */}
      {isMobileDrawer && (
        <div
          style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
          className="min-h-[52px] px-4 py-2 border-b border-[#ECECF2] dark:border-[#23242E] flex items-center justify-between gap-2 shrink-0"
        >
          <span className="text-[13px] font-semibold text-[#111114] dark:text-[#F4F4F8] truncate">
            Gallery Design Studio
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              aria-label="Undo change"
              className="w-9 h-9 rounded-[7px] inline-flex items-center justify-center border border-[#E5E5EC] dark:border-[#2A2B36] disabled:opacity-35 cursor-pointer"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              aria-label="Redo change"
              className="w-9 h-9 rounded-[7px] inline-flex items-center justify-center border border-[#E5E5EC] dark:border-[#2A2B36] disabled:opacity-35 cursor-pointer"
            >
              <Redo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onCloseMobileDrawer}
              aria-label="Close design settings"
              className="w-9 h-9 rounded-[7px] inline-flex items-center justify-center hover:bg-[#F2F2F7] dark:hover:bg-[#23242E] cursor-pointer ml-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Backward-Compatible Presentation Opt-In Banner */}
      <div className="px-4 py-3 border-b border-[#ECECF2] dark:border-[#23242E] bg-[#FAFAFD] dark:bg-[#121318] shrink-0">
        {!isStudio ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                Classic presentation
              </span>
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#EAEAF2] dark:bg-[#252632] text-[#5C5C6B] dark:text-[#A1A1B2]">
                v1
              </span>
            </div>
            <p className="text-[11px] text-[#646474] dark:text-[#9898A8] leading-relaxed">
              Existing galleries keep their current look until you opt in. Enable Studio Design to
              customize cover styles, fonts, colors, spacing, and layouts.
            </p>
            <button
              type="button"
              data-testid="enable-studio-design-btn"
              onClick={handleEnableStudioDesign}
              className="w-full h-8 rounded-[7px] bg-[#7020F8] hover:bg-[#5B15D6] text-white text-[12px] font-semibold transition-colors cursor-pointer"
            >
              Enable Studio Design
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-[#7020F8] shrink-0" aria-hidden="true" />
              <span className="text-[11.5px] font-semibold text-[#111114] dark:text-[#F4F4F8] truncate">
                Studio Design active
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="single-section-mode-toggle"
                aria-pressed={singleSectionMode}
                title={
                  singleSectionMode
                    ? 'Single-section mode active (click to allow multiple open sections)'
                    : 'Focus one section at a time to reduce scrolling'
                }
                onClick={handleToggleSingleSectionMode}
                className={`h-6 px-1.5 rounded-[5px] border text-[10px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
                  singleSectionMode
                    ? 'border-[#7020F8] bg-[#7020F8]/10 text-[#7020F8] dark:text-[#C4A1FF]'
                    : 'border-[#E0E0EA] dark:border-[#2A2B36] text-[#646474] dark:text-[#9898A8] hover:text-[#111114] dark:hover:text-white'
                }`}
              >
                <Layers className="w-3 h-3" strokeWidth={1.8} />
                <span>{singleSectionMode ? '1 open' : 'Auto'}</span>
              </button>
              <button
                type="button"
                onClick={handleRevertClassic}
                className="text-[11px] font-medium text-[#646474] dark:text-[#9898A8] hover:text-[#111114] dark:hover:text-white underline underline-offset-2 shrink-0 cursor-pointer"
              >
                Use Classic
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Independently Scrollable Accordion Sections */}
      <div className="flex-1 overflow-y-auto">
        {/* 0. THEMES (Above Cover) */}
        {onPreviewTheme && onRestoreThemeDefaults && onOpenThemeModal && (
          <AccordionSection
            id="themes"
            title="Themes"
            icon={SwatchBook}
            badge={
              activeTheme
                ? themeCustomized
                  ? `${activeTheme.name} · Custom`
                  : activeTheme.name
                : undefined
            }
            isOpen={openSections.themes}
            onToggle={() => toggleSection('themes')}
          >
            <ThemeSelectorPanel
              config={draftConfig}
              galleryTitle={draftConfig.coverDisplayTitle || gallery.eventName}
              coverPhotoUrl={activeCoverItem?.thumbUrl || activeCoverItem?.previewUrl}
              samplePhotoUrls={samplePhotoUrls}
              allowedLayouts={allowedLayouts}
              previewThemeId={previewThemeId}
              previewScope={previewScope}
              onPreviewTheme={onPreviewTheme}
              onRestoreThemeDefaults={onRestoreThemeDefaults}
              onOpenThemeModal={onOpenThemeModal}
            />
          </AccordionSection>
        )}

        {/* 1. COVER DESIGNER (7 collapsible sub-groups) */}
        <AccordionSection
          id="cover"
          title="Cover"
          icon={ImageIcon}
          isOpen={openSections.cover}
          onToggle={() => toggleSection('cover')}
        >
          <CoverDesignerPanel
            eventName={gallery.eventName}
            draftConfig={draftConfig}
            isStudio={isStudio}
            activeCoverItem={activeCoverItem}
            galleryMedia={galleryMedia}
            onPatchConfig={onPatchConfig}
          />
        </AccordionSection>

        {/* 2. MOTION & EFFECTS (below Themes & Cover) */}
        <AccordionSection
          id="motion"
          title="Motion & Effects"
          icon={Wind}
          badge={motionBadge}
          isOpen={openSections.motion}
          onToggle={() => toggleSection('motion')}
        >
          <MotionEffectsPanel
            draftConfig={draftConfig}
            isStudio={isStudio}
            hasPhotos={galleryMedia.length > 0}
            onPatchConfig={onPatchConfig}
            onReplayMotion={(scope) => onReplayMotion?.(scope)}
            onPreviewViewer={onPreviewViewer}
          />
        </AccordionSection>

        {/* 2. GALLERY TYPOGRAPHY (Header, UI & Footer defaults) */}
        <AccordionSection
          id="typography"
          title="Typography"
          icon={Type}
          isOpen={openSections.typography}
          onToggle={() => toggleSection('typography')}
        >
          <label className="block space-y-1.5">
            <span className="block text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
              Gallery heading font
            </span>
            <select
              disabled={!isStudio}
              value={draftConfig.headingFont}
              onChange={(e) =>
                onPatchConfig({ headingFont: e.target.value as GalleryFontFamily })
              }
              className={INPUT_CLASS}
            >
              {CURATED_GALLERY_FONTS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label} ({f.category})
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="block text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
              Gallery body font
            </span>
            <select
              disabled={!isStudio}
              value={draftConfig.bodyFont}
              onChange={(e) =>
                onPatchConfig({ bodyFont: e.target.value as GalleryFontFamily })
              }
              className={INPUT_CLASS}
            >
              {CURATED_GALLERY_FONTS.filter((f) => f.category !== 'script').map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label} ({f.category})
                </option>
              ))}
            </select>
          </label>

          <SegmentedControl
            label="Heading size"
            value={draftConfig.headingSize}
            disabled={!isStudio}
            onChange={(headingSize) => onPatchConfig({ headingSize })}
            options={[
              { value: 'sm', label: 'Small' },
              { value: 'md', label: 'Medium' },
              { value: 'lg', label: 'Large' },
            ]}
          />

          <SegmentedControl
            label="Heading weight"
            value={draftConfig.headingWeight}
            disabled={!isStudio}
            onChange={(headingWeight) => onPatchConfig({ headingWeight })}
            options={[
              { value: 400, label: 'Light 400' },
              { value: 500, label: 'Med 500' },
              { value: 600, label: 'Semi 600' },
            ]}
          />

          <div className="grid grid-cols-2 gap-2.5">
            <SegmentedControl
              label="Body size"
              value={draftConfig.bodySize}
              disabled={!isStudio}
              onChange={(bodySize) => onPatchConfig({ bodySize })}
              options={[
                { value: 'sm', label: 'Small' },
                { value: 'md', label: 'Medium' },
              ]}
            />
            <SegmentedControl
              label="Text align"
              value={draftConfig.textAlignment}
              disabled={!isStudio}
              onChange={(textAlignment) => onPatchConfig({ textAlignment })}
              options={[
                { value: 'left', label: 'Left' },
                { value: 'center', label: 'Center' },
              ]}
            />
          </div>

          <ColorSwatchField
            label="Heading color"
            value={draftConfig.headingColor}
            disabled={!isStudio}
            swatches={STUDIO_INK_SWATCHES}
            onChange={(headingColor) => onPatchConfig({ headingColor })}
          />

          <ColorSwatchField
            label="Body color"
            value={draftConfig.bodyColor}
            disabled={!isStudio}
            swatches={STUDIO_INK_SWATCHES}
            onChange={(bodyColor) => onPatchConfig({ bodyColor })}
          />
        </AccordionSection>

        {/* 3. COLORS */}
        <AccordionSection
          id="colors"
          title="Colors"
          icon={Palette}
          isOpen={openSections.colors}
          onToggle={() => toggleSection('colors')}
        >
          <div className="space-y-1.5">
            <span className="block text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
              Theme mode
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                aria-pressed={draftConfig.theme === 'light'}
                onClick={() =>
                  onPatchConfig({
                    theme: 'light',
                    backgroundColor: '#FFFFFF',
                    headingColor: '#111114',
                    bodyColor: '#64646E',
                  })
                }
                className={`p-2.5 rounded-[8px] border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                  draftConfig.theme === 'light'
                    ? 'border-[#7020F8] bg-[#7020F8]/7'
                    : 'border-[#E5E5EC] dark:border-[#262732] hover:border-[#C8C8D6] dark:hover:border-[#3A3C4C]'
                }`}
              >
                <span className="w-7 h-7 rounded-[6px] bg-white border border-[#DCDCE6] flex items-center justify-center text-[#111114] shrink-0">
                  <Sun className="w-3.5 h-3.5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[12px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                    Light
                  </span>
                  <span className="block text-[10.5px] text-[#707080] dark:text-[#9898A8]">
                    Gallery white
                  </span>
                </span>
              </button>

              <button
                type="button"
                aria-pressed={draftConfig.theme === 'dark'}
                onClick={() =>
                  onPatchConfig({
                    theme: 'dark',
                    backgroundColor: '#111114',
                    headingColor: '#F7F7FA',
                    bodyColor: '#A1A1AE',
                  })
                }
                className={`p-2.5 rounded-[8px] border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                  draftConfig.theme === 'dark'
                    ? 'border-[#7020F8] bg-[#7020F8]/7'
                    : 'border-[#E5E5EC] dark:border-[#262732] hover:border-[#C8C8D6] dark:hover:border-[#3A3C4C]'
                }`}
              >
                <span className="w-7 h-7 rounded-[6px] bg-[#141418] border border-white/15 flex items-center justify-center text-white shrink-0">
                  <Moon className="w-3.5 h-3.5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[12px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                    Dark
                  </span>
                  <span className="block text-[10.5px] text-[#707080] dark:text-[#9898A8]">
                    Studio obsidian
                  </span>
                </span>
              </button>
            </div>
          </div>

          <ColorSwatchField
            label="Background color"
            value={draftConfig.backgroundColor}
            swatches={canvasSwatches}
            onChange={(backgroundColor) => onPatchConfig({ backgroundColor })}
          />

          <ColorSwatchField
            label="Accent color"
            value={draftConfig.accentColor}
            swatches={STUDIO_ACCENT_SWATCHES}
            onChange={(accentColor) => onPatchConfig({ accentColor })}
          />
        </AccordionSection>

        {/* 4. GALLERY LAYOUT */}
        <AccordionSection
          id="layout"
          title="Gallery Layout"
          icon={LayoutGrid}
          badge={isStudio ? getLayoutDisplayLabel(draftConfig.layout) : undefined}
          isOpen={openSections.layout}
          onToggle={() => toggleSection('layout')}
        >
          <GalleryLayoutPanel
            draftConfig={draftConfig}
            isStudio={isStudio}
            onPatchConfig={onPatchConfig}
            onNotify={onNotify}
          />
        </AccordionSection>

        {/* 4C. STORYTELLING (Immediately below Gallery Layout) */}
        <AccordionSection
          id="storytelling"
          title="Storytelling"
          icon={BookOpen}
          badge={storytellingBadge}
          isOpen={openSections.storytelling}
          onToggle={() => toggleSection('storytelling')}
        >
          <StorytellingPanel
            draftConfig={draftConfig}
            isStudio={isStudio}
            galleryMedia={galleryMedia}
            editingBlockId={editingStoryBlockId}
            onChangeEditingBlockId={(id) => onChangeEditingStoryBlockId?.(id)}
            onScrollToBlock={(id) => onScrollToStoryBlock?.(id)}
            onPatchConfig={onPatchConfig}
            onNotify={onNotify}
          />
        </AccordionSection>

        {/* 5. NAVIGATION & ACCESS */}
        <AccordionSection
          id="navigation"
          title="Navigation"
          icon={Compass}
          isOpen={openSections.navigation}
          onToggle={() => toggleSection('navigation')}
        >
          <ToggleRow
            label="Show gallery header bar"
            description="Displays studio identity, slideshow, share, and download actions."
            checked={draftConfig.showHeader}
            onChange={(showHeader) => onPatchConfig({ showHeader })}
          />

          <div className="pt-2 border-t border-[#ECECF2] dark:border-[#23242E] space-y-3">
            <SegmentedControl
              label="Guest access mode"
              value={gallery.accessMode}
              onChange={(accessMode) => void onUpdateGallery({ accessMode })}
              options={[
                { value: 'unlisted', label: 'Unlisted' },
                { value: 'password', label: 'Password' },
                { value: 'private', label: 'Private' },
              ]}
            />
            <p className="text-[11px] text-[#6E6E7D] dark:text-[#9696A8] leading-relaxed">
              {gallery.accessMode === 'unlisted'
                ? 'Anyone with the unique link or QR code can view without logging in.'
                : gallery.accessMode === 'password'
                  ? 'Visitors unlock with the gallery password—no Piclaya account needed.'
                  : 'Private: only your signed-in account can view this gallery.'}
            </p>

            {gallery.accessMode === 'password' && (
              <div className="space-y-2 p-2.5 rounded-[8px] border border-[#E5E5EC] dark:border-[#262732] bg-[#FAFAFD] dark:bg-[#111216]">
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                    {gallery.hasPassword ? 'Update gallery password' : 'Set gallery password'}
                  </span>
                  <input
                    type="password"
                    value={newPasswordInput}
                    onChange={(e) => setNewPasswordInput(e.target.value)}
                    placeholder="Enter new password"
                    className={INPUT_CLASS}
                  />
                </label>
                <button
                  type="button"
                  onClick={async () => {
                    if (!newPasswordInput.trim()) return;
                    await onUpdateGallery({
                      accessMode: 'password',
                      newPassword: newPasswordInput.trim(),
                    });
                    setNewPasswordInput('');
                    onNotify('Gallery password updated.', 'success');
                  }}
                  className="w-full h-8 rounded-[7px] text-[12px] font-semibold bg-[#111114] dark:bg-white text-white dark:text-[#111114] hover:opacity-90 cursor-pointer"
                >
                  Save password
                </button>
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-[#ECECF2] dark:border-[#23242E] space-y-3">
            <ToggleRow
              label="Allow original photo downloads"
              checked={gallery.allowIndividualDownload}
              onChange={(allowIndividualDownload) =>
                void onUpdateGallery({ allowIndividualDownload })
              }
            />
            <ToggleRow
              label="Allow bulk ZIP downloads"
              checked={gallery.allowBulkDownload}
              onChange={(allowBulkDownload) => void onUpdateGallery({ allowBulkDownload })}
            />
          </div>

          {gallery.driveFolderId && !gallery.isSampleDemo && (
            <div className="pt-2 border-t border-[#ECECF2] dark:border-[#23242E] space-y-2.5">
              <ToggleRow
                label="Google Drive auto-sync"
                description="Automatically sync new uploads when published."
                checked={gallery.autoSyncEnabled !== false}
                onChange={(autoSyncEnabled) => void onUpdateGallery({ autoSyncEnabled })}
              />
              <button
                type="button"
                disabled={syncingDrive}
                onClick={() => void onSyncDriveNow()}
                className="w-full h-8 rounded-[7px] border border-[#E2E2EC] dark:border-[#2A2B36] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#F5F5F9] dark:hover:bg-[#20212B] disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncingDrive ? 'animate-spin' : ''}`} />
                <span>{syncingDrive ? 'Syncing Drive…' : 'Sync Drive now'}</span>
              </button>
            </div>
          )}
        </AccordionSection>

        {/* 6. BRANDING */}
        <AccordionSection
          id="branding"
          title="Branding"
          icon={Sparkles}
          badge={draftConfig.branding?.enabled ?? draftConfig.showBranding ? 'On' : 'Off'}
          isOpen={openSections.branding}
          onToggle={() => toggleSection('branding')}
        >
          <BrandingPanel
            gallery={gallery}
            draftConfig={draftConfig}
            accountBrandKit={accountBrandKit}
            canRemoveAttributionForGallery={canRemoveAttributionForGallery}
            isPublicBetaMode={isPublicBetaMode}
            getAuthHeaders={getAuthHeaders}
            onPatchConfig={onPatchConfig}
            onNotify={onNotify}
          />
        </AccordionSection>

        {/* 7. FOOTER */}
        <AccordionSection
          id="footer"
          title="Footer"
          icon={PanelBottom}
          badge={
            draftConfig.showFooter
              ? draftConfig.footer?.layout
                ? draftConfig.footer.layout.charAt(0).toUpperCase() +
                  draftConfig.footer.layout.slice(1)
                : 'On'
              : 'Off'
          }
          isOpen={openSections.footer}
          onToggle={() => toggleSection('footer')}
        >
          <FooterPanel
            draftConfig={draftConfig}
            accountBrandKit={accountBrandKit}
            onPatchConfig={onPatchConfig}
            onOpenBranding={() => openSectionOnly('branding')}
            onScrollToFooter={onScrollToFooter}
            onNotify={onNotify}
          />
        </AccordionSection>
      </div>

      {/* Subtle Sidebar Footer */}
      <div
        style={{ paddingBottom: isMobileDrawer ? 'env(safe-area-inset-bottom, 0px)' : undefined }}
        className="min-h-10 px-4 py-2 border-t border-[#ECECF2] dark:border-[#23242E] flex items-center justify-between gap-2 shrink-0 bg-[#FAFAFD] dark:bg-[#121318]"
      >
        <button
          type="button"
          onClick={onResetDefaults}
          className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#646474] dark:text-[#9898A8] hover:text-[#111114] dark:hover:text-white transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reset defaults</span>
        </button>
        <span className="text-[10.5px] text-[#8A8A9C] tabular-nums truncate">
          {activeTheme ? `${activeTheme.name} · ` : ''}
          {draftConfig.theme === 'dark' ? 'Dark' : 'Light'} · {draftConfig.layout}
        </span>
      </div>
    </aside>
  );
}
