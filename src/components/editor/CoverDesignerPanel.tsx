import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  AlignCenter,
  AlignLeft,
  AlignRight,
  ChevronDown,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Maximize2,
  RotateCcw,
  Smartphone,
  Sparkles,
  TextCursorInput,
  Type,
} from 'lucide-react';
import type {
  CoverHeightPreset,
  CoverImageFitMode,
  CoverNinePointPosition,
  CoverOverlayType,
  CoverPosterBackdrop,
  CoverTemplateId,
  CoverTextStyleConfig,
  CoverTextTransform,
  GalleryDesignConfig,
  GalleryFontFamily,
  PublicGalleryMediaItem,
} from '../../types/gallery';
import {
  COVER_HEIGHT_PRESETS,
  COVER_OVERLAY_OPTIONS,
  COVER_TEMPLATES,
  NINE_POINT_POSITIONS,
  evaluateCoverReadability,
  evaluatePortraitCoverRecommendation,
  resolveActiveFocalPoint,
  resolveCoverImageFit,
  resolveCoverOverlay,
  resolveCoverRoleTypography,
  resolveCoverTemplate,
  resolveCoverZoom,
  resolveHeightPreset,
  resolveNinePointPosition,
  resolvePosterBackdrop,
} from '../../utils/coverDesigner';
import {
  CURATED_GALLERY_FONTS,
  FONT_PAIRING_PRESETS,
  clampFontWeightForFamily,
  ensureAllCuratedFontsLoadedForPicker,
  getAvailableFontWeights,
  getFontSpec,
  type FontCategory,
} from '../../utils/galleryFonts';
import {
  STUDIO_DARK_CANVAS_SWATCHES,
  STUDIO_INK_SWATCHES,
  STUDIO_LIGHT_CANVAS_SWATCHES,
  getRelativeLuminance,
  parseHexColor,
} from '../../utils/galleryDesignStudio';
import { isFontPairingCustomized } from '../../utils/galleryThemes';
import {
  ColorSwatchField,
  CompactSlider,
  FocalPointPad,
  SegmentedControl,
  ToggleRow,
} from './StudioControls';
import { SafeImage } from '../SafeImage';

type CoverSubgroupId =
  | 'template'
  | 'photograph'
  | 'size-position'
  | 'content'
  | 'typography'
  | 'overlay'
  | 'mobile';

type TypographyRole = 'title' | 'subtitle' | 'support';

interface CoverDesignerPanelProps {
  eventName: string;
  draftConfig: GalleryDesignConfig;
  isStudio: boolean;
  activeCoverItem: PublicGalleryMediaItem | null;
  galleryMedia: PublicGalleryMediaItem[];
  onPatchConfig: (patch: Partial<GalleryDesignConfig>) => void;
}

const INPUT_CLASS =
  'w-full h-8 px-2.5 rounded-[7px] text-[12px] bg-[#FAFAFD] dark:bg-[#111216] border border-[#E2E2EC] dark:border-[#2A2B36] text-[#111114] dark:text-[#F4F4F8] placeholder:text-[#8E8EA0] focus:outline-none focus:border-[#7020F8] transition-colors disabled:opacity-45';

const TEXTAREA_CLASS =
  'w-full p-2.5 rounded-[7px] text-[12px] leading-relaxed bg-[#FAFAFD] dark:bg-[#111216] border border-[#E2E2EC] dark:border-[#2A2B36] text-[#111114] dark:text-[#F4F4F8] placeholder:text-[#8E8EA0] focus:outline-none focus:border-[#7020F8] transition-colors resize-y disabled:opacity-45';

const OVERLAY_COLOR_SWATCHES = [
  { label: 'Obsidian', hex: '#0C0C10' },
  { label: 'Warm Charcoal', hex: '#1C1714' },
  { label: 'Deep Slate', hex: '#101824' },
  { label: 'Forest Shadow', hex: '#0E1E1B' },
  { label: 'Warm Linen', hex: '#F6F2EB' },
  { label: 'Pure White', hex: '#FFFFFF' },
] as const;

const TEXT_INK_SWATCHES = [
  { label: 'Pure White', hex: '#FFFFFF' },
  { label: 'Warm Ivory', hex: '#F5F2EB' },
  { label: 'Obsidian', hex: '#111114' },
  { label: 'Charcoal', hex: '#2D2D36' },
  { label: 'Warm Slate', hex: '#5E5953' },
  { label: 'Champagne', hex: '#C7A977' },
] as const;

const COVER_BG_SWATCHES = [
  ...STUDIO_LIGHT_CANVAS_SWATCHES.slice(0, 4),
  ...STUDIO_DARK_CANVAS_SWATCHES.slice(0, 2),
] as const;

interface SubGroupProps {
  id: CoverSubgroupId;
  title: string;
  summary?: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

function CoverSubGroup({
  id,
  title,
  summary,
  icon: Icon,
  isOpen,
  onToggle,
  children,
}: SubGroupProps) {
  return (
    <div
      data-testid={`cover-subgroup-${id}`}
      className="rounded-[8px] border border-[#E7E7F0] dark:border-[#252632] bg-[#FCFCFE] dark:bg-[#121319] overflow-hidden"
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="w-full h-9 px-3 flex items-center justify-between gap-2 text-left hover:bg-[#F5F5FA] dark:hover:bg-[#1A1B24] transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2 min-w-0">
          <Icon className="w-3.5 h-3.5 text-[#646474] dark:text-[#9898A8] shrink-0" strokeWidth={1.75} />
          <span className="text-[11.5px] font-semibold text-[#18181F] dark:text-[#EFEFF5] truncate">
            {title}
          </span>
        </span>
        <span className="flex items-center gap-1.5 shrink-0">
          {summary && !isOpen && (
            <span className="text-[10.5px] text-[#7A7A8C] dark:text-[#8E8EA0] max-w-[90px] truncate">
              {summary}
            </span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 text-[#7A7A8C] transition-transform duration-150 ${
              isOpen ? 'rotate-180' : ''
            }`}
            strokeWidth={1.75}
          />
        </span>
      </button>
      {isOpen && (
        <div className="px-3 pb-3 pt-2 border-t border-[#ECECF4] dark:border-[#22232E] space-y-3.5">
          {children}
        </div>
      )}
    </div>
  );
}

/**
 * Miniature visual cover template preview rendered with the user's real cover photograph.
 */
function TemplateThumbnail({
  template,
  photoUrl,
}: {
  template: CoverTemplateId;
  photoUrl?: string;
}) {
  const img = photoUrl ? (
    <SafeImage
      src={photoUrl}
      alt=""
      loading="lazy"
      className="w-full h-full object-cover pointer-events-none"
    />
  ) : (
    <div className="w-full h-full bg-gradient-to-br from-[#353542] to-[#1A1A22]" />
  );

  if (template === 'classic') {
    return (
      <div className="relative w-full h-[54px] rounded-[5px] overflow-hidden bg-[#18181E]">
        {img}
        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/30 to-transparent" />
        <div className="absolute bottom-2 left-2 space-y-1">
          <div className="w-12 h-1.5 rounded-full bg-white/95" />
          <div className="w-8 h-1 rounded-full bg-white/60" />
        </div>
      </div>
    );
  }

  if (template === 'cinematic') {
    return (
      <div className="relative w-full h-[54px] rounded-[5px] overflow-hidden bg-[#141418]">
        {img}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/15" />
        <div className="absolute inset-x-2 bottom-2 flex flex-col items-center gap-1">
          <div className="w-14 h-1.5 rounded-full bg-white/95" />
          <div className="w-8 h-2 rounded-[2px] bg-white/90" />
        </div>
      </div>
    );
  }

  if (template === 'editorial') {
    return (
      <div className="w-full h-[54px] rounded-[5px] overflow-hidden bg-[#FAF9F6] dark:bg-[#1B1C24] border border-black/8 dark:border-white/10 p-1.5 grid grid-cols-12 gap-1.5 items-center">
        <div className="col-span-5 space-y-1 pl-0.5">
          <div className="w-4 h-px bg-[#18181F]/40 dark:bg-white/40" />
          <div className="w-10 h-1.5 rounded-full bg-[#18181F]/85 dark:bg-white/85" />
          <div className="w-7 h-1 rounded-full bg-[#18181F]/40 dark:bg-white/40" />
        </div>
        <div className="col-span-7 h-full rounded-[3px] overflow-hidden">{img}</div>
      </div>
    );
  }

  if (template === 'split') {
    return (
      <div className="w-full h-[54px] rounded-[5px] overflow-hidden bg-[#FAF9F6] dark:bg-[#1B1C24] border border-black/8 dark:border-white/10 grid grid-cols-2">
        <div className="p-2 flex flex-col justify-center gap-1">
          <div className="w-10 h-1.5 rounded-full bg-[#18181F]/85 dark:bg-white/85" />
          <div className="w-7 h-1 rounded-full bg-[#18181F]/40 dark:bg-white/40" />
        </div>
        <div className="h-full overflow-hidden">{img}</div>
      </div>
    );
  }

  if (template === 'minimal') {
    return (
      <div className="w-full h-[54px] rounded-[5px] overflow-hidden bg-[#FFFFFF] dark:bg-[#1B1C24] border border-black/8 dark:border-white/10 px-2.5 py-1.5 flex flex-col items-center justify-between">
        <div className="flex flex-col items-center gap-0.5 pt-0.5">
          <div className="w-12 h-1.5 rounded-full bg-[#18181F]/85 dark:bg-white/85" />
          <div className="w-7 h-1 rounded-full bg-[#18181F]/35 dark:bg-white/35" />
        </div>
        <div className="w-14 h-6 rounded-[2px] overflow-hidden">{img}</div>
      </div>
    );
  }

  if (template === 'framed') {
    return (
      <div className="w-full h-[54px] rounded-[5px] overflow-hidden bg-[#F3EFE8] dark:bg-[#22232E] p-1.5">
        <div className="relative w-full h-full rounded-[2px] overflow-hidden border border-black/15 dark:border-white/20">
          {img}
          <div className="absolute inset-0 bg-black/30" />
          <div className="absolute inset-x-1.5 bottom-1.5 flex flex-col items-center gap-0.5">
            <div className="w-10 h-1.5 rounded-full bg-white/95" />
          </div>
        </div>
      </div>
    );
  }

  if (template === 'poster') {
    return (
      <div className="relative w-full h-[54px] rounded-[5px] overflow-hidden bg-[#181820] p-1.5 grid grid-cols-12 gap-1.5 items-center">
        {photoUrl && (
          <SafeImage
            src={photoUrl}
            alt=""
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover blur-sm scale-110 opacity-45 pointer-events-none"
          />
        )}
        <div className="relative z-10 col-span-5 h-full flex items-center justify-center">
          <div className="w-7 h-full rounded-[2px] overflow-hidden border border-white/35 shadow-sm">
            {img}
          </div>
        </div>
        <div className="relative z-10 col-span-7 space-y-1">
          <div className="w-12 h-1.5 rounded-full bg-white/95" />
          <div className="w-8 h-1 rounded-full bg-white/60" />
        </div>
      </div>
    );
  }

  // immersive
  return (
    <div className="relative w-full h-[54px] rounded-[5px] overflow-hidden bg-[#141418]">
      {img}
      <div className="absolute inset-0 bg-black/32" />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
        <div className="w-14 h-1.5 rounded-full bg-white/95" />
        <div className="w-9 h-1 rounded-full bg-white/65" />
      </div>
    </div>
  );
}

export function CoverDesignerPanel({
  eventName,
  draftConfig,
  isStudio,
  activeCoverItem,
  galleryMedia,
  onPatchConfig,
}: CoverDesignerPanelProps) {
  const [openGroups, setOpenGroups] = useState<Record<CoverSubgroupId, boolean>>({
    template: true,
    photograph: false,
    'size-position': false,
    content: false,
    typography: false,
    overlay: false,
    mobile: false,
  });
  const [activeTypoRole, setActiveTypoRole] = useState<TypographyRole>('title');

  const toggleGroup = (id: CoverSubgroupId) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Load curated picker fonts ONLY when the Typography subgroup is opened
  useEffect(() => {
    if (openGroups.typography) {
      ensureAllCuratedFontsLoadedForPicker();
    }
  }, [openGroups.typography]);

  const activeTemplate = resolveCoverTemplate(draftConfig);
  const activeFitMode = resolveCoverImageFit(draftConfig, activeTemplate);
  const activeZoom = resolveCoverZoom(draftConfig);
  const desktopFocal = resolveActiveFocalPoint(draftConfig, false);
  const mobileFocal = resolveActiveFocalPoint(draftConfig, true);
  const desktopHeightPreset = resolveHeightPreset(draftConfig, false);
  const mobileHeightPreset = resolveHeightPreset(draftConfig, true);
  const activeNinePoint = resolveNinePointPosition(draftConfig);
  const activeOverlay = resolveCoverOverlay(draftConfig, activeTemplate);
  const activePosterBackdrop = resolvePosterBackdrop(draftConfig);
  const activeTextAlign = draftConfig.coverTextAlign || draftConfig.titleAlignment || 'left';

  const portraitRec = useMemo(
    () => evaluatePortraitCoverRecommendation(activeCoverItem, activeTemplate, activeFitMode, 1280),
    [activeCoverItem, activeTemplate, activeFitMode],
  );

  // Compute WCAG readability check for the Overlay subgroup
  const readability = useMemo(() => {
    const coverBg = parseHexColor(draftConfig.coverBackgroundColor)
      ? draftConfig.coverBackgroundColor!
      : draftConfig.backgroundColor || (draftConfig.theme === 'dark' ? '#111114' : '#FFFFFF');
    const textOverPhoto =
      activeTemplate === 'classic' ||
      activeTemplate === 'cinematic' ||
      activeTemplate === 'framed' ||
      activeTemplate === 'immersive' ||
      (activeTemplate === 'poster' && activePosterBackdrop === 'blur');
    const defaultTitleHex = textOverPhoto
      ? '#FFFFFF'
      : getRelativeLuminance(coverBg) < 0.32
        ? '#F7F7FA'
        : draftConfig.headingColor || '#111114';
    const resolvedTitle = resolveCoverRoleTypography(draftConfig, 'title', 1280, defaultTitleHex);
    return evaluateCoverReadability({
      textColorHex: resolvedTitle.color,
      surfaceBgHex: coverBg,
      textOverPhoto,
      overlayType: activeOverlay.type,
      overlayColorHex: activeOverlay.color,
      overlayOpacityPct: activeOverlay.opacityPct,
      textShadow: Boolean(draftConfig.coverTextShadow),
    });
  }, [draftConfig, activeTemplate, activePosterBackdrop, activeOverlay]);

  const activeRoleKey =
    activeTypoRole === 'title'
      ? 'coverTitleTypography'
      : activeTypoRole === 'subtitle'
        ? 'coverSubtitleTypography'
        : 'coverSupportTypography';

  const activeRoleResolved = resolveCoverRoleTypography(
    draftConfig,
    activeTypoRole,
    1280,
    activeTypoRole === 'title' ? '#FFFFFF' : '#E2E2EC',
  );
  const activeRoleConfig: CoverTextStyleConfig = draftConfig[activeRoleKey] || {};
  const activeRoleFont: GalleryFontFamily =
    activeRoleConfig.fontFamily ||
    (activeTypoRole === 'title'
      ? draftConfig.headingFont || 'Cormorant Garamond'
      : draftConfig.bodyFont || 'Manrope');
  const availableWeights = getAvailableFontWeights(activeRoleFont);

  const patchRoleTypography = (patch: Partial<CoverTextStyleConfig>) => {
    const nextRole: CoverTextStyleConfig = {
      ...activeRoleConfig,
      ...patch,
    };
    if (patch.fontFamily) {
      nextRole.fontWeight = clampFontWeightForFamily(
        patch.fontFamily,
        nextRole.fontWeight ?? activeRoleResolved.fontWeight,
      );
    }
    const configPatch: Partial<GalleryDesignConfig> = {
      [activeRoleKey]: nextRole,
    };
    if (activeTypoRole === 'title' && patch.fontFamily) {
      configPatch.headingFont = patch.fontFamily;
    }
    if (activeTypoRole === 'subtitle' && patch.fontFamily) {
      configPatch.bodyFont = patch.fontFamily;
    }
    onPatchConfig(configPatch);
  };

  const handleSelectTemplate = (templateId: CoverTemplateId) => {
    const legacyStyle =
      templateId === 'split'
        ? 'split'
        : templateId === 'minimal'
          ? 'minimal'
          : 'fullscreen';
    const patch: Partial<GalleryDesignConfig> = {
      coverTemplate: templateId,
      coverStyle: legacyStyle,
    };
    if (templateId === 'poster' && !draftConfig.coverPosterBackdrop) {
      patch.coverPosterBackdrop = 'blur';
    }
    if (templateId === 'cinematic' && draftConfig.coverShowCta === undefined) {
      patch.coverShowCta = true;
    }
    onPatchConfig(patch);
  };

  const coverThumbUrl = activeCoverItem?.thumbUrl || activeCoverItem?.previewUrl;
  const mobileCoverItem = draftConfig.coverMobileMediaId
    ? galleryMedia.find((m) => m.id === draftConfig.coverMobileMediaId) || null
    : null;
  const mobileThumbUrl =
    mobileCoverItem?.thumbUrl || mobileCoverItem?.previewUrl || coverThumbUrl;

  const groupedFonts: Array<{ category: FontCategory; heading: string }> = [
    { category: 'serif', heading: 'Serif' },
    { category: 'sans', heading: 'Sans Serif' },
    { category: 'script', heading: 'Script' },
  ];

  const roleSizeBounds =
    activeTypoRole === 'title'
      ? { min: 26, max: 96 }
      : activeTypoRole === 'subtitle'
        ? { min: 13, max: 32 }
        : { min: 10, max: 18 };

  return (
    <div className="space-y-2.5" data-testid="cover-designer-panel">
      {/* 1. COVER TEMPLATE */}
      <CoverSubGroup
        id="template"
        title="Cover Template"
        summary={COVER_TEMPLATES.find((t) => t.id === activeTemplate)?.label}
        icon={LayoutTemplate}
        isOpen={openGroups.template}
        onToggle={() => toggleGroup('template')}
      >
        <div className="grid grid-cols-2 gap-1.5">
          {COVER_TEMPLATES.map((tpl) => {
            const selected = activeTemplate === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                disabled={!isStudio}
                data-testid={`cover-template-card-${tpl.id}`}
                aria-pressed={selected}
                onClick={() => handleSelectTemplate(tpl.id)}
                className={`p-1.5 rounded-[7px] border text-left transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  selected
                    ? 'border-[#7020F8] bg-[#7020F8]/7 ring-1 ring-[#7020F8]/25'
                    : 'border-[#E5E5EC] dark:border-[#262732] hover:border-[#C8C8D6] dark:hover:border-[#3A3C4C]'
                }`}
              >
                <TemplateThumbnail template={tpl.id} photoUrl={coverThumbUrl} />
                <span className="block mt-1.5 px-0.5 text-[11px] font-semibold text-[#14141A] dark:text-[#F4F4F8] truncate">
                  {tpl.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Non-intrusive portrait photo recommendation — NEVER auto-changes style */}
        {isStudio && portraitRec.shouldRecommend && (
          <div
            data-testid="portrait-cover-recommendation"
            className="p-2.5 rounded-[7px] border border-[#7020F8]/25 bg-[#F6F1FF] dark:bg-[#1E1730] space-y-2"
          >
            <p className="text-[11px] leading-relaxed text-[#332255] dark:text-[#DDD0FF]">
              {portraitRec.message}
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => handleSelectTemplate('poster')}
                className="px-2 py-1 rounded-[5px] text-[10.5px] font-semibold bg-white dark:bg-[#2A2044] border border-[#7020F8]/30 text-[#5B15D6] dark:text-[#D1B8FF] hover:bg-[#EFE6FF] cursor-pointer"
              >
                Try Poster
              </button>
              <button
                type="button"
                onClick={() => handleSelectTemplate('split')}
                className="px-2 py-1 rounded-[5px] text-[10.5px] font-semibold bg-white dark:bg-[#2A2044] border border-[#7020F8]/30 text-[#5B15D6] dark:text-[#D1B8FF] hover:bg-[#EFE6FF] cursor-pointer"
              >
                Try Split
              </button>
              <button
                type="button"
                onClick={() => onPatchConfig({ coverImageFit: 'fit' })}
                className="px-2 py-1 rounded-[5px] text-[10.5px] font-semibold bg-white dark:bg-[#2A2044] border border-[#7020F8]/30 text-[#5B15D6] dark:text-[#D1B8FF] hover:bg-[#EFE6FF] cursor-pointer"
              >
                Use Fit
              </button>
            </div>
          </div>
        )}

        {/* Contextual Template Options */}
        {activeTemplate === 'split' && (
          <div className="pt-1 space-y-3">
            <SegmentedControl
              label="Photograph side"
              value={draftConfig.coverSplitMediaPosition || 'right'}
              disabled={!isStudio}
              onChange={(coverSplitMediaPosition) => onPatchConfig({ coverSplitMediaPosition })}
              options={[
                { value: 'left', label: 'Left' },
                { value: 'right', label: 'Right' },
              ]}
            />
            <ColorSwatchField
              label="Panel background"
              value={draftConfig.coverBackgroundColor || draftConfig.backgroundColor}
              disabled={!isStudio}
              swatches={COVER_BG_SWATCHES}
              onChange={(coverBackgroundColor) => onPatchConfig({ coverBackgroundColor })}
            />
          </div>
        )}

        {activeTemplate === 'framed' && (
          <div className="pt-1 space-y-3">
            <CompactSlider
              label="Frame margin"
              value={draftConfig.coverFrameMarginPx ?? 28}
              min={8}
              max={72}
              valueLabel={`${draftConfig.coverFrameMarginPx ?? 28}px`}
              disabled={!isStudio}
              onChange={(coverFrameMarginPx) => onPatchConfig({ coverFrameMarginPx })}
            />
            <ToggleRow
              label="Show thin frame border"
              checked={draftConfig.coverFrameBorder !== false}
              disabled={!isStudio}
              onChange={(coverFrameBorder) => onPatchConfig({ coverFrameBorder })}
            />
            <ColorSwatchField
              label="Surround background"
              value={draftConfig.coverBackgroundColor || draftConfig.backgroundColor}
              disabled={!isStudio}
              swatches={COVER_BG_SWATCHES}
              onChange={(coverBackgroundColor) => onPatchConfig({ coverBackgroundColor })}
            />
          </div>
        )}

        {activeTemplate === 'poster' && (
          <div className="pt-1 space-y-3">
            <SegmentedControl
              label="Poster backdrop"
              value={activePosterBackdrop}
              disabled={!isStudio}
              onChange={(coverPosterBackdrop: CoverPosterBackdrop) =>
                onPatchConfig({ coverPosterBackdrop })
              }
              options={[
                { value: 'blur', label: 'Blurred' },
                { value: 'solid', label: 'Solid' },
                { value: 'gradient', label: 'Gradient' },
              ]}
            />
            {activePosterBackdrop !== 'blur' && (
              <ColorSwatchField
                label="Backdrop color"
                value={draftConfig.coverBackgroundColor || draftConfig.backgroundColor}
                disabled={!isStudio}
                swatches={COVER_BG_SWATCHES}
                onChange={(coverBackgroundColor) => onPatchConfig({ coverBackgroundColor })}
              />
            )}
          </div>
        )}

        {(activeTemplate === 'editorial' || activeTemplate === 'minimal') && (
          <div className="pt-1">
            <ColorSwatchField
              label="Cover background"
              value={draftConfig.coverBackgroundColor || draftConfig.backgroundColor}
              disabled={!isStudio}
              swatches={COVER_BG_SWATCHES}
              onChange={(coverBackgroundColor) => onPatchConfig({ coverBackgroundColor })}
            />
          </div>
        )}
      </CoverSubGroup>

      {/* 2. PHOTOGRAPH */}
      <CoverSubGroup
        id="photograph"
        title="Photograph"
        summary={activeFitMode === 'blur-fit' ? 'Blur Fit' : activeFitMode}
        icon={ImageIcon}
        isOpen={openGroups.photograph}
        onToggle={() => toggleGroup('photograph')}
      >
        <div className="space-y-1.5">
          <span className="block text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
            Image display
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'fill', label: 'Fill frame' },
                { id: 'fit', label: 'Fit complete' },
                { id: 'original', label: 'Original ratio' },
                { id: 'blur-fit', label: 'Fit + blur' },
              ] as Array<{ id: CoverImageFitMode; label: string }>
            ).map((opt) => {
              const selected = activeFitMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!isStudio}
                  aria-pressed={selected}
                  onClick={() => onPatchConfig({ coverImageFit: opt.id })}
                  className={`h-7 px-2 rounded-[6px] border text-[11px] font-medium transition-all cursor-pointer disabled:opacity-45 ${
                    selected
                      ? 'border-[#7020F8] bg-[#7020F8]/8 text-[#7020F8] dark:text-[#C4A3FF]'
                      : 'border-[#E5E5EC] dark:border-[#262732] text-[#4C4C5A] dark:text-[#A1A1B2] hover:border-[#C8C8D6]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <CompactSlider
          label="Zoom"
          value={Math.round(activeZoom * 100)}
          min={100}
          max={220}
          step={2}
          valueLabel={`${Math.round(activeZoom * 100)}%`}
          disabled={!isStudio}
          onChange={(pct) => onPatchConfig({ coverZoom: Number((pct / 100).toFixed(2)) })}
        />

        <FocalPointPad
          imageUrl={coverThumbUrl}
          focalX={desktopFocal.x}
          focalY={desktopFocal.y}
          disabled={!isStudio}
          onChange={(coverFocalX, coverFocalY) => onPatchConfig({ coverFocalX, coverFocalY })}
        />

        <div className="grid grid-cols-2 gap-3">
          <CompactSlider
            label="Focal X"
            value={desktopFocal.x}
            min={0}
            max={100}
            disabled={!isStudio}
            onChange={(coverFocalX) => onPatchConfig({ coverFocalX })}
          />
          <CompactSlider
            label="Focal Y"
            value={desktopFocal.y}
            min={0}
            max={100}
            disabled={!isStudio}
            onChange={(coverFocalY) => onPatchConfig({ coverFocalY })}
          />
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="text-[10.5px] text-[#7A7A8C] dark:text-[#8E8EA0]">
            Tip: drag photo directly in preview
          </span>
          <button
            type="button"
            disabled={!isStudio}
            onClick={() =>
              onPatchConfig({
                coverFocalX: 50,
                coverFocalY: 42,
                coverZoom: 1,
                coverImageFit: activeTemplate === 'poster' ? 'fit' : 'fill',
              })
            }
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7020F8] dark:text-[#B388FF] hover:underline cursor-pointer shrink-0 disabled:opacity-45"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset position</span>
          </button>
        </div>
      </CoverSubGroup>

      {/* 3. SIZE & POSITION */}
      <CoverSubGroup
        id="size-position"
        title="Size & Position"
        summary={COVER_HEIGHT_PRESETS.find((h) => h.id === desktopHeightPreset)?.label}
        icon={Maximize2}
        isOpen={openGroups['size-position']}
        onToggle={() => toggleGroup('size-position')}
      >
        <div className="space-y-1.5">
          <span className="block text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
            Cover height
          </span>
          <div className="grid grid-cols-3 gap-1">
            {COVER_HEIGHT_PRESETS.map((preset) => {
              const selected = desktopHeightPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={!isStudio}
                  aria-pressed={selected}
                  onClick={() =>
                    onPatchConfig({
                      coverHeightPreset: preset.id,
                      coverHeight:
                        preset.id === 'compact'
                          ? 'compact'
                          : preset.id === 'cinematic' || preset.id === 'fullscreen'
                            ? 'cinema'
                            : 'standard',
                    })
                  }
                  className={`h-7 px-1.5 rounded-[6px] border text-[11px] font-medium transition-all cursor-pointer disabled:opacity-45 ${
                    selected
                      ? 'border-[#7020F8] bg-[#7020F8]/8 text-[#7020F8] dark:text-[#C4A3FF]'
                      : 'border-[#E5E5EC] dark:border-[#262732] text-[#4C4C5A] dark:text-[#A1A1B2] hover:border-[#C8C8D6]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {desktopHeightPreset === 'custom' && (
          <CompactSlider
            label="Custom height"
            value={draftConfig.coverCustomHeightVh ?? 65}
            min={30}
            max={100}
            valueLabel={`${draftConfig.coverCustomHeightVh ?? 65}svh`}
            disabled={!isStudio}
            onChange={(coverCustomHeightVh) => onPatchConfig({ coverCustomHeightVh })}
          />
        )}

        {/* 9-Point Visual Position Selector */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
              Text placement
            </span>
            <span className="text-[10.5px] text-[#7A7A8C] capitalize">
              {activeNinePoint.replace('-', ' ')}
            </span>
          </div>
          <div
            role="group"
            aria-label="9-point cover text position"
            className="grid grid-cols-3 gap-1 p-1.5 rounded-[8px] border border-[#E5E5EC] dark:border-[#262732] bg-[#F4F4F9] dark:bg-[#101116]"
          >
            {NINE_POINT_POSITIONS.map((pos: CoverNinePointPosition) => {
              const selected = activeNinePoint === pos;
              const [, h] = pos.split('-') as [string, 'left' | 'center' | 'right'];
              return (
                <button
                  key={pos}
                  type="button"
                  disabled={!isStudio}
                  aria-label={`Position ${pos.replace('-', ' ')}`}
                  aria-pressed={selected}
                  data-testid={`nine-point-${pos}`}
                  onClick={() =>
                    onPatchConfig({
                      coverTextPosition: pos,
                      titleAlignment: h,
                    })
                  }
                  className={`h-7 rounded-[5px] flex items-center justify-center transition-all cursor-pointer disabled:opacity-45 ${
                    selected
                      ? 'bg-[#7020F8] text-white shadow-xs'
                      : 'bg-white dark:bg-[#1B1C25] text-[#8A8A9C] hover:text-[#111114] dark:hover:text-white border border-[#E6E6F0] dark:border-[#282936]'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      selected ? 'bg-white' : 'bg-current opacity-60'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <SegmentedControl
          label="Text alignment"
          value={activeTextAlign}
          disabled={!isStudio}
          onChange={(align) =>
            onPatchConfig({ coverTextAlign: align, titleAlignment: align })
          }
          options={[
            { value: 'left', label: 'Left', icon: AlignLeft },
            { value: 'center', label: 'Center', icon: AlignCenter },
            { value: 'right', label: 'Right', icon: AlignRight },
          ]}
        />

        <div className="grid grid-cols-2 gap-3">
          <CompactSlider
            label="Padding X"
            value={draftConfig.coverPaddingX ?? 48}
            min={16}
            max={96}
            valueLabel={`${draftConfig.coverPaddingX ?? 48}px`}
            disabled={!isStudio}
            onChange={(coverPaddingX) => onPatchConfig({ coverPaddingX })}
          />
          <CompactSlider
            label="Padding Y"
            value={draftConfig.coverPaddingY ?? 48}
            min={16}
            max={96}
            valueLabel={`${draftConfig.coverPaddingY ?? 48}px`}
            disabled={!isStudio}
            onChange={(coverPaddingY) => onPatchConfig({ coverPaddingY })}
          />
        </div>

        <CompactSlider
          label="Max text width"
          value={draftConfig.coverMaxTextWidth ?? 680}
          min={320}
          max={960}
          step={10}
          valueLabel={`${draftConfig.coverMaxTextWidth ?? 680}px`}
          disabled={!isStudio}
          onChange={(coverMaxTextWidth) => onPatchConfig({ coverMaxTextWidth })}
        />

        <CompactSlider
          label="Title / subtitle gap"
          value={draftConfig.coverTitleSubtitleGap ?? 12}
          min={4}
          max={40}
          valueLabel={`${draftConfig.coverTitleSubtitleGap ?? 12}px`}
          disabled={!isStudio}
          onChange={(coverTitleSubtitleGap) => onPatchConfig({ coverTitleSubtitleGap })}
        />
      </CoverSubGroup>

      {/* 4. CONTENT */}
      <CoverSubGroup
        id="content"
        title="Content"
        summary={draftConfig.coverDisplayTitle ? 'Custom title' : 'Default'}
        icon={TextCursorInput}
        isOpen={openGroups.content}
        onToggle={() => toggleGroup('content')}
      >
        <div className="space-y-1.5">
          <ToggleRow
            label="Show cover title"
            checked={draftConfig.coverShowTitle !== false}
            disabled={!isStudio}
            onChange={(coverShowTitle) => onPatchConfig({ coverShowTitle })}
          />
          {draftConfig.coverShowTitle !== false && (
            <label className="block space-y-1">
              <input
                type="text"
                disabled={!isStudio}
                value={draftConfig.coverDisplayTitle || ''}
                onChange={(e) => onPatchConfig({ coverDisplayTitle: e.target.value })}
                placeholder={eventName}
                aria-label="Custom display title"
                className={INPUT_CLASS}
              />
              <span className="block text-[10px] text-[#7A7A8C] dark:text-[#8E8EA0]">
                Display only — does not change your gallery name or URL.
              </span>
            </label>
          )}
        </div>

        <div className="space-y-1.5 pt-2 border-t border-[#ECECF4] dark:border-[#22232E]">
          <ToggleRow
            label="Introductory overline"
            checked={draftConfig.coverShowOverline !== false}
            disabled={!isStudio}
            onChange={(coverShowOverline) => onPatchConfig({ coverShowOverline })}
          />
          {draftConfig.coverShowOverline !== false && (
            <input
              type="text"
              disabled={!isStudio}
              value={draftConfig.coverOverline || ''}
              onChange={(e) => onPatchConfig({ coverOverline: e.target.value })}
              placeholder="e.g. The Wedding of"
              aria-label="Introductory overline"
              className={INPUT_CLASS}
            />
          )}
        </div>

        <div className="space-y-1.5 pt-2 border-t border-[#ECECF4] dark:border-[#22232E]">
          <ToggleRow
            label="Subtitle"
            checked={draftConfig.coverShowSubtitle !== false}
            disabled={!isStudio}
            onChange={(coverShowSubtitle) => onPatchConfig({ coverShowSubtitle })}
          />
          {draftConfig.coverShowSubtitle !== false && (
            <input
              type="text"
              disabled={!isStudio}
              value={draftConfig.coverSubtitle || ''}
              onChange={(e) => onPatchConfig({ coverSubtitle: e.target.value })}
              placeholder="A quiet celebration in the hills"
              aria-label="Cover subtitle"
              className={INPUT_CLASS}
            />
          )}
        </div>

        <div className="space-y-2.5 pt-2 border-t border-[#ECECF4] dark:border-[#22232E]">
          <ToggleRow
            label="Show event date"
            checked={draftConfig.coverShowDate !== false}
            disabled={!isStudio}
            onChange={(coverShowDate) => onPatchConfig({ coverShowDate })}
          />
          <ToggleRow
            label="Show location"
            checked={draftConfig.coverShowLocation !== false}
            disabled={!isStudio}
            onChange={(coverShowLocation) => onPatchConfig({ coverShowLocation })}
          />
          {draftConfig.coverShowLocation !== false && (
            <input
              type="text"
              disabled={!isStudio}
              value={draftConfig.coverLocation || ''}
              onChange={(e) => onPatchConfig({ coverLocation: e.target.value })}
              placeholder="e.g. Cebu City, Philippines"
              aria-label="Event location"
              className={INPUT_CLASS}
            />
          )}
        </div>

        <div className="space-y-2 pt-2 border-t border-[#ECECF4] dark:border-[#22232E]">
          <ToggleRow
            label="Show welcome message"
            checked={draftConfig.coverShowWelcome !== false}
            disabled={!isStudio}
            onChange={(coverShowWelcome) => onPatchConfig({ coverShowWelcome })}
          />
          {draftConfig.coverShowWelcome !== false && (
            <>
              <textarea
                rows={2}
                disabled={!isStudio}
                value={draftConfig.welcomeMessage || ''}
                onChange={(e) => onPatchConfig({ welcomeMessage: e.target.value })}
                placeholder="Thank you for celebrating with us…"
                aria-label="Welcome message"
                className={TEXTAREA_CLASS}
              />
              <SegmentedControl
                label="Welcome placement"
                value={draftConfig.coverWelcomePlacement || 'cover'}
                disabled={!isStudio}
                onChange={(coverWelcomePlacement) => onPatchConfig({ coverWelcomePlacement })}
                options={[
                  { value: 'cover', label: 'On cover' },
                  { value: 'below', label: 'Below cover' },
                ]}
              />
            </>
          )}
        </div>

        <div className="space-y-2.5 pt-2 border-t border-[#ECECF4] dark:border-[#22232E]">
          <ToggleRow
            label="View Gallery button"
            checked={Boolean(draftConfig.coverShowCta)}
            disabled={!isStudio}
            onChange={(coverShowCta) => onPatchConfig({ coverShowCta })}
          />
          {draftConfig.coverShowCta && (
            <input
              type="text"
              disabled={!isStudio}
              value={draftConfig.coverCtaLabel || ''}
              onChange={(e) => onPatchConfig({ coverCtaLabel: e.target.value })}
              placeholder="View Gallery"
              aria-label="View Gallery button label"
              className={INPUT_CLASS}
            />
          )}
          <ToggleRow
            label="Scroll indicator"
            checked={Boolean(draftConfig.coverShowScrollIndicator)}
            disabled={!isStudio}
            onChange={(coverShowScrollIndicator) => onPatchConfig({ coverShowScrollIndicator })}
          />
        </div>
      </CoverSubGroup>

      {/* 5. TYPOGRAPHY */}
      <CoverSubGroup
        id="typography"
        title="Typography"
        summary={activeRoleFont}
        icon={Type}
        isOpen={openGroups.typography}
        onToggle={() => toggleGroup('typography')}
      >
        {/* One-Click Font Pairing Presets */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-[#7020F8]" />
              <span className="text-[11px] font-semibold text-[#4C4C5A] dark:text-[#B4B4C4]">
                Font pairing presets
              </span>
            </div>
            {isFontPairingCustomized(draftConfig) && (
              <span
                data-testid="font-pairing-customized-badge"
                className="px-1.5 py-0.5 rounded-[4px] bg-[#7020F8]/10 dark:bg-[#7020F8]/25 text-[#7020F8] dark:text-[#C4A1FF] text-[9.5px] font-semibold leading-none shrink-0"
              >
                Customized
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {FONT_PAIRING_PRESETS.map((preset) => {
              const titleSpec = getFontSpec(preset.titleTypography.fontFamily);
              const pairingCustomized = isFontPairingCustomized(draftConfig);
              const isPresetActive =
                draftConfig.coverFontPresetId === preset.id && !pairingCustomized;
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={!isStudio}
                  aria-pressed={isPresetActive}
                  data-testid={`font-preset-${preset.id}`}
                  onClick={() =>
                    onPatchConfig({
                      coverFontPresetId: preset.id,
                      headingFont: preset.headingFont,
                      bodyFont: preset.bodyFont,
                      coverTitleTypography: {
                        ...draftConfig.coverTitleTypography,
                        ...preset.titleTypography,
                      },
                      coverSubtitleTypography: {
                        ...draftConfig.coverSubtitleTypography,
                        ...preset.subtitleTypography,
                      },
                      coverSupportTypography: {
                        ...draftConfig.coverSupportTypography,
                        ...preset.supportTypography,
                      },
                    })
                  }
                  className={`min-h-[68px] p-2 rounded-[7px] border text-left transition-colors cursor-pointer disabled:opacity-45 flex flex-col justify-between gap-1 ${
                    isPresetActive
                      ? 'border-[#7020F8] bg-[#7020F8]/8 ring-1 ring-[#7020F8]/25'
                      : 'border-[#E5E5EC] dark:border-[#262732] hover:border-[#7020F8] bg-white dark:bg-[#171820]'
                  }`}
                >
                  <span
                    style={{ fontFamily: titleSpec.cssStack }}
                    className="block text-[13px] leading-[1.2] text-[#111114] dark:text-[#F4F4F8] whitespace-normal break-words"
                  >
                    {preset.name}
                  </span>
                  <span className="block text-[10px] leading-tight text-[#7A7A8C] dark:text-[#8E8EA0] whitespace-normal break-words">
                    {preset.titleTypography.fontFamily}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Role Selector */}
        <SegmentedControl
          label="Customize element"
          value={activeTypoRole}
          disabled={!isStudio}
          onChange={setActiveTypoRole}
          options={[
            { value: 'title', label: 'Title' },
            { value: 'subtitle', label: 'Subtitle' },
            { value: 'support', label: 'Supporting' },
          ]}
        />

        {/* Curated 13-Font Picker with authentic typeface samples */}
        <div className="space-y-2">
          <span className="block text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
            Font family
          </span>
          <div className="max-h-[196px] overflow-y-auto pr-0.5 space-y-2.5 rounded-[7px] border border-[#E6E6F0] dark:border-[#262732] p-2 bg-white dark:bg-[#15161E]">
            {groupedFonts.map((group) => (
              <div key={group.category} className="space-y-1">
                <span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#88889A] px-1">
                  {group.heading}
                </span>
                <div className="space-y-1">
                  {CURATED_GALLERY_FONTS.filter((f) => f.category === group.category).map(
                    (font) => {
                      const selected = activeRoleFont === font.id;
                      return (
                        <button
                          key={font.id}
                          type="button"
                          disabled={!isStudio}
                          aria-pressed={selected}
                          onClick={() => patchRoleTypography({ fontFamily: font.id })}
                          className={`w-full px-2 py-1.5 rounded-[6px] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer disabled:opacity-45 ${
                            selected
                              ? 'bg-[#7020F8]/10 text-[#5B15D6] dark:text-[#C8A8FF]'
                              : 'hover:bg-[#F4F4F9] dark:hover:bg-[#1E1F2A] text-[#18181F] dark:text-[#EFEFF5]'
                          }`}
                        >
                          <span
                            style={{ fontFamily: font.cssStack }}
                            className="text-[15px] leading-snug truncate"
                          >
                            {font.label}
                          </span>
                          {selected && (
                            <span className="w-1.5 h-1.5 rounded-full bg-[#7020F8] shrink-0" />
                          )}
                        </button>
                      );
                    },
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Dynamic Font Weight */}
        <div className="space-y-1.5">
          <span className="block text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
            Weight
          </span>
          <div className="flex flex-wrap gap-1">
            {availableWeights.map((w) => {
              const selected = activeRoleResolved.fontWeight === w;
              return (
                <button
                  key={w}
                  type="button"
                  disabled={!isStudio}
                  aria-pressed={selected}
                  onClick={() => patchRoleTypography({ fontWeight: w })}
                  className={`h-7 px-2.5 rounded-[6px] border text-[11px] font-medium tabular-nums cursor-pointer disabled:opacity-45 ${
                    selected
                      ? 'border-[#7020F8] bg-[#7020F8]/10 text-[#7020F8] dark:text-[#C4A3FF]'
                      : 'border-[#E5E5EC] dark:border-[#262732] text-[#5C5C6B] dark:text-[#A1A1B2]'
                  }`}
                >
                  {w}
                </button>
              );
            })}
          </div>
        </div>

        <CompactSlider
          label="Font size"
          value={activeRoleConfig.fontSizePx ?? activeRoleResolved.fontSizePx}
          min={roleSizeBounds.min}
          max={roleSizeBounds.max}
          valueLabel={`${activeRoleConfig.fontSizePx ?? activeRoleResolved.fontSizePx}px`}
          disabled={!isStudio}
          onChange={(fontSizePx) => patchRoleTypography({ fontSizePx })}
        />

        <div className="grid grid-cols-2 gap-3">
          <CompactSlider
            label="Letter spacing"
            value={Math.round((activeRoleConfig.letterSpacingEm ?? activeRoleResolved.letterSpacingEm) * 100)}
            min={-5}
            max={30}
            valueLabel={`${((activeRoleConfig.letterSpacingEm ?? activeRoleResolved.letterSpacingEm)).toFixed(2)}em`}
            disabled={!isStudio}
            onChange={(hundredths) =>
              patchRoleTypography({ letterSpacingEm: Number((hundredths / 100).toFixed(2)) })
            }
          />
          <CompactSlider
            label="Line height"
            value={Math.round((activeRoleConfig.lineHeight ?? activeRoleResolved.lineHeight) * 100)}
            min={95}
            max={185}
            valueLabel={(activeRoleConfig.lineHeight ?? activeRoleResolved.lineHeight).toFixed(2)}
            disabled={!isStudio}
            onChange={(hundredths) =>
              patchRoleTypography({ lineHeight: Number((hundredths / 100).toFixed(2)) })
            }
          />
        </div>

        <SegmentedControl
          label="Capitalization"
          value={(activeRoleConfig.textTransform ?? activeRoleResolved.textTransform) as CoverTextTransform}
          disabled={!isStudio}
          onChange={(textTransform) => patchRoleTypography({ textTransform })}
          options={[
            { value: 'none', label: 'Normal' },
            { value: 'uppercase', label: 'UPPER' },
            { value: 'capitalize', label: 'Title' },
          ]}
        />

        <div className="space-y-1">
          <ColorSwatchField
            label={`${activeTypoRole === 'title' ? 'Title' : activeTypoRole === 'subtitle' ? 'Subtitle' : 'Supporting'} color`}
            value={activeRoleConfig.color || activeRoleResolved.color}
            disabled={!isStudio}
            swatches={TEXT_INK_SWATCHES}
            onChange={(color) => patchRoleTypography({ color })}
          />
          {activeRoleConfig.color && (
            <button
              type="button"
              disabled={!isStudio}
              onClick={() => patchRoleTypography({ color: undefined })}
              className="text-[10.5px] font-medium text-[#7020F8] dark:text-[#B388FF] hover:underline cursor-pointer"
            >
              Reset to automatic contrast color
            </button>
          )}
        </div>
      </CoverSubGroup>

      {/* 6. OVERLAY */}
      <CoverSubGroup
        id="overlay"
        title="Overlay"
        summary={activeOverlay.opacityPct === 0 ? 'None' : `${activeOverlay.opacityPct}%`}
        icon={Layers}
        isOpen={openGroups.overlay}
        onToggle={() => toggleGroup('overlay')}
      >
        <div className="space-y-1.5">
          <span className="block text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
            Overlay style
          </span>
          <div className="grid grid-cols-3 gap-1">
            {COVER_OVERLAY_OPTIONS.map((opt) => {
              const selected = activeOverlay.type === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!isStudio}
                  aria-pressed={selected}
                  onClick={() =>
                    onPatchConfig({
                      coverOverlayType: opt.id as CoverOverlayType,
                      overlayOpacity:
                        opt.id === 'none'
                          ? 0
                          : draftConfig.overlayOpacity === 0
                            ? 36
                            : draftConfig.overlayOpacity,
                    })
                  }
                  className={`h-7 px-1.5 rounded-[6px] border text-[11px] font-medium transition-all cursor-pointer disabled:opacity-45 ${
                    selected
                      ? 'border-[#7020F8] bg-[#7020F8]/8 text-[#7020F8] dark:text-[#C4A3FF]'
                      : 'border-[#E5E5EC] dark:border-[#262732] text-[#4C4C5A] dark:text-[#A1A1B2] hover:border-[#C8C8D6]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <ColorSwatchField
          label="Overlay color"
          value={draftConfig.coverOverlayColor || '#0C0C10'}
          disabled={!isStudio || activeOverlay.type === 'none'}
          swatches={OVERLAY_COLOR_SWATCHES}
          onChange={(coverOverlayColor) => onPatchConfig({ coverOverlayColor })}
        />

        <CompactSlider
          label="Overlay opacity"
          value={draftConfig.overlayOpacity}
          min={0}
          max={85}
          valueLabel={draftConfig.overlayOpacity === 0 ? 'None (0%)' : `${draftConfig.overlayOpacity}%`}
          disabled={!isStudio}
          onChange={(overlayOpacity) => onPatchConfig({ overlayOpacity })}
        />

        <ToggleRow
          label="Subtle text shadow"
          description="Adds soft depth behind cover text over bright photographs."
          checked={Boolean(draftConfig.coverTextShadow)}
          disabled={!isStudio}
          onChange={(coverTextShadow) => onPatchConfig({ coverTextShadow })}
        />

        {/* WCAG Readability Warning */}
        {isStudio && readability.isLowContrast && (
          <div
            data-testid="cover-readability-warning"
            role="status"
            className="p-2.5 rounded-[7px] border border-amber-400/50 bg-amber-50 dark:bg-amber-950/40 flex items-start gap-2"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <p className="text-[11px] leading-relaxed text-amber-900 dark:text-amber-200">
              {readability.message}
            </p>
          </div>
        )}
      </CoverSubGroup>

      {/* 7. MOBILE SETTINGS */}
      <CoverSubGroup
        id="mobile"
        title="Mobile Settings"
        summary={draftConfig.coverMobileMediaId ? 'Custom photo' : 'Auto'}
        icon={Smartphone}
        isOpen={openGroups.mobile}
        onToggle={() => toggleGroup('mobile')}
      >
        {/* Optional Separate Mobile Cover Photo */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
              Mobile cover photograph
            </span>
            {draftConfig.coverMobileMediaId && (
              <button
                type="button"
                disabled={!isStudio}
                onClick={() => onPatchConfig({ coverMobileMediaId: undefined })}
                className="text-[10.5px] font-medium text-[#7020F8] dark:text-[#B388FF] hover:underline cursor-pointer"
              >
                Use desktop
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              disabled={!isStudio}
              aria-pressed={!draftConfig.coverMobileMediaId}
              onClick={() => onPatchConfig({ coverMobileMediaId: undefined })}
              className={`shrink-0 h-14 px-2.5 rounded-[6px] border text-[10.5px] font-medium flex flex-col items-center justify-center cursor-pointer disabled:opacity-45 ${
                !draftConfig.coverMobileMediaId
                  ? 'border-[#7020F8] bg-[#7020F8]/8 text-[#7020F8] dark:text-[#C4A3FF]'
                  : 'border-[#E5E5EC] dark:border-[#262732] text-[#646474]'
              }`}
            >
              <span>Same as</span>
              <span>desktop</span>
            </button>
            {galleryMedia.slice(0, 18).map((item) => {
              const selected = draftConfig.coverMobileMediaId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!isStudio}
                  aria-label={`Use ${item.filename} for mobile cover`}
                  aria-pressed={selected}
                  onClick={() => onPatchConfig({ coverMobileMediaId: item.id })}
                  className={`shrink-0 w-12 h-14 rounded-[6px] overflow-hidden border transition-all cursor-pointer disabled:opacity-45 ${
                    selected
                      ? 'border-[#7020F8] ring-2 ring-[#7020F8]/35'
                      : 'border-[#E5E5EC] dark:border-[#262732] opacity-80 hover:opacity-100'
                  }`}
                >
                  <SafeImage
                    src={item.thumbUrl}
                    alt={item.filename}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Separate Mobile Cover Height */}
        <div className="space-y-1.5">
          <span className="block text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
            Mobile cover height
          </span>
          <div className="grid grid-cols-3 gap-1">
            {COVER_HEIGHT_PRESETS.map((preset) => {
              const selected = mobileHeightPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={!isStudio}
                  aria-pressed={selected}
                  onClick={() => onPatchConfig({ coverMobileHeightPreset: preset.id as CoverHeightPreset })}
                  className={`h-7 px-1.5 rounded-[6px] border text-[11px] font-medium transition-all cursor-pointer disabled:opacity-45 ${
                    selected
                      ? 'border-[#7020F8] bg-[#7020F8]/8 text-[#7020F8] dark:text-[#C4A3FF]'
                      : 'border-[#E5E5EC] dark:border-[#262732] text-[#4C4C5A] dark:text-[#A1A1B2] hover:border-[#C8C8D6]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {mobileHeightPreset === 'custom' && (
          <CompactSlider
            label="Mobile custom height"
            value={draftConfig.coverMobileCustomHeightVh ?? 58}
            min={30}
            max={100}
            valueLabel={`${draftConfig.coverMobileCustomHeightVh ?? 58}svh`}
            disabled={!isStudio}
            onChange={(coverMobileCustomHeightVh) => onPatchConfig({ coverMobileCustomHeightVh })}
          />
        )}

        {/* Separate Mobile Focal Position */}
        <FocalPointPad
          imageUrl={mobileThumbUrl}
          focalX={mobileFocal.x}
          focalY={mobileFocal.y}
          disabled={!isStudio}
          onChange={(coverMobileFocalX, coverMobileFocalY) =>
            onPatchConfig({ coverMobileFocalX, coverMobileFocalY })
          }
        />

        <div className="grid grid-cols-2 gap-3">
          <CompactSlider
            label="Mobile X"
            value={mobileFocal.x}
            min={0}
            max={100}
            disabled={!isStudio}
            onChange={(coverMobileFocalX) => onPatchConfig({ coverMobileFocalX })}
          />
          <CompactSlider
            label="Mobile Y"
            value={mobileFocal.y}
            min={0}
            max={100}
            disabled={!isStudio}
            onChange={(coverMobileFocalY) => onPatchConfig({ coverMobileFocalY })}
          />
        </div>
      </CoverSubGroup>
    </div>
  );
}
