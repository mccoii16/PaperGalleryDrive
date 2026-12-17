import React from 'react';
import { Check, Monitor, RotateCcw, Smartphone, Tablet } from 'lucide-react';
import type {
  EditorialEmphasis,
  EditorialImageDisplay,
  EditorialStyle,
  GalleryDesignConfig,
  GalleryLayoutConfig,
  GalleryWidthPreset,
  PhotoBorderThickness,
  PhotoShadowStyle,
  SpotlightAlignment,
  SpotlightFrequency,
  SpotlightSupportingLayout,
  SpotlightWidthPreset,
  StudioGalleryLayoutType,
  UniformGridAspectRatio,
  UniformGridImageFit,
} from '../../types/gallery';
import {
  resolveGalleryCornerRadiusPx,
  resolveGallerySpacingPx,
} from '../../utils/galleryDesignStudio';
import {
  buildResetLayoutPatch,
  GALLERY_WIDTH_OPTIONS,
  getLayoutDisplayLabel,
  isStudioSelectorLayout,
  normalizeGalleryLayoutConfig,
  PHOTO_BORDER_OPTIONS,
  PHOTO_SHADOW_OPTIONS,
  STUDIO_GALLERY_LAYOUT_OPTIONS,
  UNIFORM_GRID_ASPECT_OPTIONS,
} from '../../utils/galleryLayoutEngine';
import {
  buildEditorialStylePatch,
  EDITORIAL_EMPHASIS_OPTIONS,
  EDITORIAL_STYLE_OPTIONS,
  SPOTLIGHT_ALIGNMENT_OPTIONS,
  SPOTLIGHT_FREQUENCY_OPTIONS,
  SPOTLIGHT_SUPPORTING_LAYOUT_OPTIONS,
  SPOTLIGHT_WIDTH_OPTIONS,
} from '../../utils/editorialSpotlightEngine';
import {
  ColorSwatchField,
  CompactSlider,
  SegmentedControl,
  ToggleRow,
} from './StudioControls';

interface GalleryLayoutPanelProps {
  draftConfig: GalleryDesignConfig;
  isStudio: boolean;
  onPatchConfig: (patch: Partial<GalleryDesignConfig>) => void;
  onNotify?: (message: string, tone?: 'info' | 'success' | 'error') => void;
}

const BORDER_COLOR_SWATCHES = [
  { label: 'Porcelain', hex: '#E5E5EC' },
  { label: 'Warm Stone', hex: '#D8D1C7' },
  { label: 'Pure White', hex: '#FFFFFF' },
  { label: 'Slate', hex: '#71717E' },
  { label: 'Charcoal', hex: '#2A2B34' },
  { label: 'Obsidian', hex: '#111114' },
] as const;

/**
 * Clean monochromatic miniature visual thumbnail diagrams showing the actual
 * arrangement of photographs for each of the six Studio layout types.
 */
function LayoutThumbnailDiagram({ layout }: { layout: StudioGalleryLayoutType }) {
  if (layout === 'masonry') {
    return (
      <svg
        viewBox="0 0 92 56"
        className="w-full h-[52px]"
        fill="none"
        aria-hidden="true"
      >
        {/* Col 1: tall portrait + landscape */}
        <rect x="4" y="4" width="25" height="30" rx="2.5" className="fill-current opacity-28" />
        <rect x="4" y="37.5" width="25" height="14.5" rx="2.5" className="fill-current opacity-48" />
        {/* Col 2: landscape + tall portrait */}
        <rect x="33.5" y="4" width="25" height="17" rx="2.5" className="fill-current opacity-48" />
        <rect x="33.5" y="24.5" width="25" height="27.5" rx="2.5" className="fill-current opacity-28" />
        {/* Col 3: medium + medium */}
        <rect x="63" y="4" width="25" height="24" rx="2.5" className="fill-current opacity-38" />
        <rect x="63" y="31.5" width="25" height="20.5" rx="2.5" className="fill-current opacity-22" />
      </svg>
    );
  }

  if (layout === 'grid') {
    return (
      <svg
        viewBox="0 0 92 56"
        className="w-full h-[52px]"
        fill="none"
        aria-hidden="true"
      >
        {/* Row 1: uniform cells */}
        <rect x="4" y="5" width="25" height="21" rx="2.5" className="fill-current opacity-40" />
        <rect x="33.5" y="5" width="25" height="21" rx="2.5" className="fill-current opacity-30" />
        <rect x="63" y="5" width="25" height="21" rx="2.5" className="fill-current opacity-40" />
        {/* Row 2: uniform cells */}
        <rect x="4" y="30" width="25" height="21" rx="2.5" className="fill-current opacity-28" />
        <rect x="33.5" y="30" width="25" height="21" rx="2.5" className="fill-current opacity-42" />
        <rect x="63" y="30" width="25" height="21" rx="2.5" className="fill-current opacity-28" />
      </svg>
    );
  }

  if (layout === 'justified') {
    return (
      <svg
        viewBox="0 0 92 56"
        className="w-full h-[52px]"
        fill="none"
        aria-hidden="true"
      >
        {/* Row 1: equal height, landscape + portrait + square */}
        <rect x="4" y="4" width="38" height="14" rx="2" className="fill-current opacity-42" />
        <rect x="45.5" y="4" width="16" height="14" rx="2" className="fill-current opacity-26" />
        <rect x="65" y="4" width="23" height="14" rx="2" className="fill-current opacity-36" />
        {/* Row 2: equal height, portrait + wide + portrait */}
        <rect x="4" y="21.5" width="18" height="14" rx="2" className="fill-current opacity-30" />
        <rect x="25.5" y="21.5" width="41" height="14" rx="2" className="fill-current opacity-44" />
        <rect x="70" y="21.5" width="18" height="14" rx="2" className="fill-current opacity-28" />
        {/* Row 3: graceful incomplete trailing row */}
        <rect x="4" y="39" width="29" height="13" rx="2" className="fill-current opacity-36" />
        <rect x="36.5" y="39" width="22" height="13" rx="2" className="fill-current opacity-24" />
      </svg>
    );
  }

  if (layout === 'minimal') {
    return (
      <svg
        viewBox="0 0 92 56"
        className="w-full h-[52px]"
        fill="none"
        aria-hidden="true"
      >
        <rect x="21" y="4" width="50" height="22" rx="2.5" className="fill-current opacity-42" />
        <rect x="27" y="31" width="38" height="21" rx="2.5" className="fill-current opacity-28" />
      </svg>
    );
  }

  if (layout === 'editorial') {
    // Magazine-inspired asymmetric spread: portrait beside two stacked + alternating two-thirds split below
    return (
      <svg
        viewBox="0 0 92 56"
        className="w-full h-[52px]"
        fill="none"
        aria-hidden="true"
      >
        {/* Top spread: large portrait left + 2 stacked right */}
        <rect x="4" y="4" width="46" height="28" rx="2.5" className="fill-current opacity-44" />
        <rect x="53.5" y="4" width="34.5" height="12.5" rx="2" className="fill-current opacity-28" />
        <rect x="53.5" y="19.5" width="34.5" height="12.5" rx="2" className="fill-current opacity-34" />
        {/* Bottom spread: alternating 1/3 left + 2/3 right */}
        <rect x="4" y="37" width="26" height="15" rx="2" className="fill-current opacity-26" />
        <rect x="33.5" y="37" width="54.5" height="15" rx="2.5" className="fill-current opacity-42" />
      </svg>
    );
  }

  // Spotlight: prominent hero feature frame, supporting row, second spotlight frame
  return (
    <svg
      viewBox="0 0 92 56"
      className="w-full h-[52px]"
      fill="none"
      aria-hidden="true"
    >
      {/* Hero spotlight 1 */}
      <rect x="8" y="3.5" width="76" height="17" rx="2.5" className="fill-current opacity-46" />
      {/* Supporting group of 3 smaller frames */}
      <rect x="4" y="24" width="25" height="12" rx="2" className="fill-current opacity-26" />
      <rect x="33.5" y="24" width="25" height="12" rx="2" className="fill-current opacity-34" />
      <rect x="63" y="24" width="25" height="12" rx="2" className="fill-current opacity-26" />
      {/* Hero spotlight 2 */}
      <rect x="13" y="39.5" width="66" height="13" rx="2.5" className="fill-current opacity-42" />
    </svg>
  );
}

export function GalleryLayoutPanel({
  draftConfig,
  isStudio,
  onPatchConfig,
  onNotify,
}: GalleryLayoutPanelProps) {
  const normalized = normalizeGalleryLayoutConfig(draftConfig);
  const activeLayout = draftConfig.layout;
  const isLegacyLayout = !isStudioSelectorLayout(activeLayout);

  const spacingPx = resolveGallerySpacingPx(draftConfig);
  const cornerRadiusPx = resolveGalleryCornerRadiusPx(draftConfig);

  const patchLayoutConfig = (
    partial: Partial<GalleryLayoutConfig>,
    extraConfigPatch?: Partial<GalleryDesignConfig>,
  ) => {
    onPatchConfig({
      ...(extraConfigPatch || {}),
      layoutConfig: {
        ...(draftConfig.layoutConfig || {}),
        ...partial,
      },
    });
  };

  const handleSelectLayout = (nextLayout: StudioGalleryLayoutType) => {
    // Switching layouts preserves all existing layoutConfig values so returning restores prior settings
    onPatchConfig({ layout: nextLayout });
  };

  const handleWidthPresetChange = (widthPreset: GalleryWidthPreset) => {
    const legacyContentWidth: GalleryDesignConfig['contentWidth'] =
      widthPreset === 'narrow'
        ? 'narrow'
        : widthPreset === 'standard'
          ? 'standard'
          : 'wide';
    patchLayoutConfig({ widthPreset }, { contentWidth: legacyContentWidth });
  };

  const handleSpacingChange = (nextSpacingPx: number) => {
    const bucket: GalleryDesignConfig['imageSpacing'] =
      nextSpacingPx <= 8 ? 'tight' : nextSpacingPx >= 20 ? 'airy' : 'balanced';
    onPatchConfig({
      imageSpacing: bucket,
      imageSpacingPx: nextSpacingPx,
    });
  };

  const handleResetLayout = () => {
    onPatchConfig(buildResetLayoutPatch());
    onNotify?.('Gallery layout settings reset to defaults.', 'info');
  };

  const supportsColumns = activeLayout === 'masonry' || activeLayout === 'grid';
  const isUniformGrid = activeLayout === 'grid';
  const isJustified = activeLayout === 'justified';
  const isMinimal = activeLayout === 'minimal';
  const isEditorial = activeLayout === 'editorial';
  const isSpotlight = activeLayout === 'spotlight';

  const spotlightPreviewPositions = normalized.spotlightStartWithSpotlight
    ? [1, 1 + normalized.spotlightFrequency, 1 + normalized.spotlightFrequency * 2]
    : [
        normalized.spotlightFrequency,
        normalized.spotlightFrequency * 2,
        normalized.spotlightFrequency * 3,
      ];

  return (
    <div className="space-y-4" data-testid="gallery-layout-panel">
      {/* 1. Layout Selector — 2-column monochromatic visual preview grid (6 layouts) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
            Layout style
          </span>
          <span className="text-[10.5px] font-medium text-[#767686] dark:text-[#8E8EA0]">
            {getLayoutDisplayLabel(activeLayout)}
          </span>
        </div>

        <div
          role="radiogroup"
          aria-label="Gallery layout style"
          className="grid grid-cols-2 gap-2"
        >
          {STUDIO_GALLERY_LAYOUT_OPTIONS.map((opt) => {
            const active = activeLayout === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                data-testid={`layout-option-${opt.id}`}
                disabled={!isStudio}
                onClick={() => handleSelectLayout(opt.id)}
                className={`group relative rounded-[9px] border p-2 text-left transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  active
                    ? 'border-[#7020F8] bg-[#7020F8]/[0.06] ring-1 ring-[#7020F8]/25'
                    : 'border-[#E5E5EC] dark:border-[#262732] bg-[#FAFAFD] dark:bg-[#111216] hover:border-[#C5C5D6] dark:hover:border-[#3A3C4C]'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#7020F8] text-white flex items-center justify-center shadow-xs"
                  >
                    <Check className="w-2.5 h-2.5" strokeWidth={2.8} />
                  </span>
                )}

                <div
                  className={`rounded-[6px] border px-1.5 py-1 mb-1.5 transition-colors ${
                    active
                      ? 'border-[#7020F8]/25 bg-white dark:bg-[#191A22] text-[#7020F8] dark:text-[#C5A3FF]'
                      : 'border-[#ECECF3] dark:border-[#23242E] bg-white dark:bg-[#181920] text-[#3F3F4C] dark:text-[#A4A4B5] group-hover:text-[#111114] dark:group-hover:text-white'
                  }`}
                >
                  <LayoutThumbnailDiagram layout={opt.id} />
                </div>

                <span
                  className={`block text-[11.5px] font-semibold leading-tight truncate ${
                    active
                      ? 'text-[#7020F8] dark:text-[#CEB2FF]'
                      : 'text-[#111114] dark:text-[#F4F4F8]'
                  }`}
                >
                  {opt.label}
                </span>
              </button>
            );
          })}
        </div>

        {isLegacyLayout && (
          <p className="text-[11px] text-[#6E6E7D] dark:text-[#9696A8] leading-relaxed bg-[#F6F6FA] dark:bg-[#1A1B23] border border-[#E6E6F0] dark:border-[#272834] rounded-[7px] px-2.5 py-2">
            Currently using saved <strong className="font-semibold">{getLayoutDisplayLabel(activeLayout)}</strong> layout. Select any layout above to switch.
          </p>
        )}
      </div>

      {/* 2. Contextual Layout-Specific Controls */}
      {isUniformGrid && (
        <div className="pt-3 border-t border-[#ECECF2] dark:border-[#23242E] space-y-3">
          <SegmentedControl<UniformGridAspectRatio>
            label="Thumbnail aspect ratio"
            value={normalized.gridAspectRatio}
            disabled={!isStudio}
            onChange={(gridAspectRatio) => patchLayoutConfig({ gridAspectRatio })}
            options={UNIFORM_GRID_ASPECT_OPTIONS.map((opt) => ({
              value: opt.value,
              label: opt.shortLabel,
            }))}
          />

          <div className="space-y-1.5">
            <SegmentedControl<UniformGridImageFit>
              label="Image display"
              value={normalized.gridImageFit}
              disabled={!isStudio}
              onChange={(gridImageFit) => patchLayoutConfig({ gridImageFit })}
              options={[
                { value: 'fill', label: 'Fill' },
                { value: 'fit', label: 'Fit' },
              ]}
            />
            <p className="text-[10.5px] text-[#6E6E7D] dark:text-[#9696A8] leading-relaxed">
              {normalized.gridImageFit === 'fill'
                ? 'Thumbnails fill each frame cleanly. Lightbox & downloads keep full originals.'
                : 'Displays each entire photograph uncropped inside uniform frames.'}
            </p>
          </div>
        </div>
      )}

      {isJustified && (
        <div className="pt-3 border-t border-[#ECECF2] dark:border-[#23242E] space-y-2">
          <CompactSlider
            label="Target row height"
            value={normalized.justifiedRowHeightPx}
            min={160}
            max={420}
            step={10}
            valueLabel={`${normalized.justifiedRowHeightPx}px`}
            disabled={!isStudio}
            onChange={(justifiedRowHeightPx) => patchLayoutConfig({ justifiedRowHeightPx })}
          />
          <p className="text-[10.5px] text-[#6E6E7D] dark:text-[#9696A8] leading-relaxed">
            Balances natural aspect ratios across equal-height rows without stretching trailing photos.
          </p>
        </div>
      )}

      {isMinimal && (
        <div className="pt-3 border-t border-[#ECECF2] dark:border-[#23242E] space-y-2">
          <CompactSlider
            label="Maximum photo width"
            value={normalized.minimalMaxWidthPx}
            min={560}
            max={1200}
            step={20}
            valueLabel={`${normalized.minimalMaxWidthPx}px`}
            disabled={!isStudio}
            onChange={(minimalMaxWidthPx) => patchLayoutConfig({ minimalMaxWidthPx })}
          />
          <p className="text-[10.5px] text-[#6E6E7D] dark:text-[#9696A8] leading-relaxed">
            Centers each photograph in a spacious single-column stream at its natural proportions.
          </p>
        </div>
      )}

      {isEditorial && (
        <div
          data-testid="editorial-layout-controls"
          className="pt-3 border-t border-[#ECECF2] dark:border-[#23242E] space-y-3.5"
        >
          <SegmentedControl<EditorialStyle>
            label="Editorial style"
            value={normalized.editorialStyle}
            disabled={!isStudio}
            proportional
            onChange={(editorialStyle) =>
              patchLayoutConfig(buildEditorialStylePatch(editorialStyle, draftConfig.layoutConfig))
            }
            options={EDITORIAL_STYLE_OPTIONS}
          />

          <SegmentedControl<EditorialEmphasis>
            label="Visual emphasis"
            value={normalized.editorialEmphasis}
            disabled={!isStudio}
            proportional
            onChange={(editorialEmphasis) => patchLayoutConfig({ editorialEmphasis })}
            options={EDITORIAL_EMPHASIS_OPTIONS}
          />

          <CompactSlider
            label="Section spacing"
            value={normalized.editorialSectionSpacingPx}
            min={0}
            max={120}
            step={4}
            valueLabel={`${normalized.editorialSectionSpacingPx}px`}
            disabled={!isStudio}
            onChange={(editorialSectionSpacingPx) =>
              patchLayoutConfig({ editorialSectionSpacingPx })
            }
          />

          <div className="space-y-1.5">
            <SegmentedControl<EditorialImageDisplay>
              label="Image display"
              value={normalized.editorialImageDisplay}
              disabled={!isStudio}
              proportional
              onChange={(editorialImageDisplay) => patchLayoutConfig({ editorialImageDisplay })}
              options={[
                { value: 'preserve', label: 'Preserve Ratio' },
                { value: 'fill', label: 'Fill Frame' },
              ]}
            />
            <p className="text-[10.5px] text-[#6E6E7D] dark:text-[#9696A8] leading-relaxed">
              {normalized.editorialImageDisplay === 'preserve'
                ? 'Preserves each photograph’s natural proportions without cropping.'
                : 'Fills editorial frames cleanly using focal-point framing; downloads stay original.'}
            </p>
          </div>
        </div>
      )}

      {isSpotlight && (
        <div
          data-testid="spotlight-layout-controls"
          className="pt-3 border-t border-[#ECECF2] dark:border-[#23242E] space-y-3.5"
        >
          <div className="space-y-1.5">
            <SegmentedControl<SpotlightFrequency>
              label="Spotlight frequency"
              value={normalized.spotlightFrequency}
              disabled={!isStudio}
              onChange={(spotlightFrequency) => patchLayoutConfig({ spotlightFrequency })}
              options={SPOTLIGHT_FREQUENCY_OPTIONS.map((opt) => ({
                value: opt.value,
                label: `Every ${opt.shortLabel}`,
              }))}
            />
            <p className="text-[10.5px] text-[#6E6E7D] dark:text-[#9696A8] leading-relaxed">
              Features photographs #{spotlightPreviewPositions.join(', #')} and so on in sequence.
            </p>
          </div>

          <SegmentedControl<SpotlightWidthPreset>
            label="Spotlight width"
            value={normalized.spotlightWidth}
            disabled={!isStudio}
            proportional
            onChange={(spotlightWidth) => patchLayoutConfig({ spotlightWidth })}
            options={SPOTLIGHT_WIDTH_OPTIONS.map((opt) => ({
              value: opt.value,
              label: opt.value === 'full' ? 'Full Width' : opt.shortLabel,
            }))}
          />

          <SegmentedControl<SpotlightAlignment>
            label="Spotlight alignment"
            value={normalized.spotlightAlignment}
            disabled={!isStudio}
            proportional
            onChange={(spotlightAlignment) => patchLayoutConfig({ spotlightAlignment })}
            options={SPOTLIGHT_ALIGNMENT_OPTIONS.map((opt) => ({
              value: opt.value,
              label: opt.label,
            }))}
          />

          <SegmentedControl<SpotlightSupportingLayout>
            label="Supporting photo layout"
            value={normalized.spotlightSupportingLayout}
            disabled={!isStudio}
            proportional
            onChange={(spotlightSupportingLayout) =>
              patchLayoutConfig({ spotlightSupportingLayout })
            }
            options={SPOTLIGHT_SUPPORTING_LAYOUT_OPTIONS.map((opt) => ({
              value: opt.value,
              label: opt.label,
            }))}
          />

          <ToggleRow
            label="Start with spotlight"
            description="Feature the opening photograph first before supporting groups."
            checked={normalized.spotlightStartWithSpotlight}
            disabled={!isStudio}
            onChange={(spotlightStartWithSpotlight) =>
              patchLayoutConfig({ spotlightStartWithSpotlight })
            }
          />

          <CompactSlider
            label="Spotlight spacing"
            value={normalized.spotlightSpacingPx}
            min={0}
            max={120}
            step={4}
            valueLabel={`${normalized.spotlightSpacingPx}px`}
            disabled={!isStudio}
            onChange={(spotlightSpacingPx) => patchLayoutConfig({ spotlightSpacingPx })}
          />
        </div>
      )}

      {/* 3. Responsive Column Counts (Masonry & Uniform Grid only) */}
      {supportsColumns && (
        <div className="pt-3 border-t border-[#ECECF2] dark:border-[#23242E] space-y-3">
          <span className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6E6E7D] dark:text-[#9696A8]">
            Columns by viewport
          </span>

          <div className="space-y-2.5">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11.5px] text-[#5C5C6B] dark:text-[#A1A1B2]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Monitor className="w-3 h-3 opacity-75" strokeWidth={1.8} />
                  Desktop
                </span>
                <span className="font-mono text-[11px] tabular-nums text-[#343440] dark:text-[#D2D2DF]">
                  {normalized.desktopColumns} {normalized.desktopColumns === 1 ? 'col' : 'cols'}
                </span>
              </div>
              <input
                type="range"
                aria-label="Desktop columns"
                min={1}
                max={6}
                step={1}
                value={normalized.desktopColumns}
                disabled={!isStudio}
                onChange={(e) => patchLayoutConfig({ desktopColumns: Number(e.target.value) })}
                className="w-full h-1.5 rounded-full accent-[#7020F8] bg-[#E6E6EE] dark:bg-[#2A2B36] cursor-pointer disabled:opacity-45"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11.5px] text-[#5C5C6B] dark:text-[#A1A1B2]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Tablet className="w-3 h-3 opacity-75" strokeWidth={1.8} />
                  Tablet
                </span>
                <span className="font-mono text-[11px] tabular-nums text-[#343440] dark:text-[#D2D2DF]">
                  {normalized.tabletColumns} {normalized.tabletColumns === 1 ? 'col' : 'cols'}
                </span>
              </div>
              <input
                type="range"
                aria-label="Tablet columns"
                min={1}
                max={4}
                step={1}
                value={normalized.tabletColumns}
                disabled={!isStudio}
                onChange={(e) => patchLayoutConfig({ tabletColumns: Number(e.target.value) })}
                className="w-full h-1.5 rounded-full accent-[#7020F8] bg-[#E6E6EE] dark:bg-[#2A2B36] cursor-pointer disabled:opacity-45"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11.5px] text-[#5C5C6B] dark:text-[#A1A1B2]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Smartphone className="w-3 h-3 opacity-75" strokeWidth={1.8} />
                  Mobile
                </span>
                <span className="font-mono text-[11px] tabular-nums text-[#343440] dark:text-[#D2D2DF]">
                  {normalized.mobileColumns} {normalized.mobileColumns === 1 ? 'col' : 'cols'}
                </span>
              </div>
              <input
                type="range"
                aria-label="Mobile columns"
                min={1}
                max={3}
                step={1}
                value={normalized.mobileColumns}
                disabled={!isStudio}
                onChange={(e) => patchLayoutConfig({ mobileColumns: Number(e.target.value) })}
                className="w-full h-1.5 rounded-full accent-[#7020F8] bg-[#E6E6EE] dark:bg-[#2A2B36] cursor-pointer disabled:opacity-45"
              />
            </div>
          </div>
        </div>
      )}

      {/* 4. Container Width & Spacing */}
      <div className="pt-3 border-t border-[#ECECF2] dark:border-[#23242E] space-y-3.5">
        <SegmentedControl<GalleryWidthPreset>
          label="Gallery width"
          value={normalized.widthPreset}
          disabled={!isStudio}
          proportional
          onChange={handleWidthPresetChange}
          options={GALLERY_WIDTH_OPTIONS.map((opt) => ({
            value: opt.value,
            label: opt.label,
          }))}
        />

        <CompactSlider
          label="Photo spacing"
          value={spacingPx}
          min={0}
          max={48}
          step={1}
          valueLabel={`${spacingPx}px`}
          disabled={!isStudio}
          onChange={handleSpacingChange}
        />

        <CompactSlider
          label="Outer margins"
          value={normalized.outerMarginPx}
          min={0}
          max={80}
          step={2}
          valueLabel={`${normalized.outerMarginPx}px`}
          disabled={!isStudio}
          onChange={(outerMarginPx) => patchLayoutConfig({ outerMarginPx })}
        />

        <CompactSlider
          label="Corner radius"
          value={cornerRadiusPx}
          min={0}
          max={32}
          step={1}
          valueLabel={`${cornerRadiusPx}px`}
          disabled={!isStudio}
          onChange={(imageCornerRadiusPx) => onPatchConfig({ imageCornerRadiusPx })}
        />
      </div>

      {/* 5. Photo Borders & Elevation Shadows */}
      <div className="pt-3 border-t border-[#ECECF2] dark:border-[#23242E] space-y-3.5">
        <SegmentedControl<PhotoBorderThickness>
          label="Photo border"
          value={normalized.borderThickness}
          disabled={!isStudio}
          onChange={(borderThickness) => patchLayoutConfig({ borderThickness })}
          options={PHOTO_BORDER_OPTIONS.map((opt) => ({
            value: opt.value,
            label: opt.label,
          }))}
        />

        {normalized.borderThickness !== 'none' && (
          <div className="space-y-3 pl-2.5 border-l-2 border-[#ECECF2] dark:border-[#252632]">
            <SegmentedControl<'theme' | 'custom'>
              label="Border color"
              value={normalized.borderColorMode}
              disabled={!isStudio}
              onChange={(borderColorMode) => patchLayoutConfig({ borderColorMode })}
              options={[
                { value: 'theme', label: 'Theme default' },
                { value: 'custom', label: 'Custom' },
              ]}
            />

            {normalized.borderColorMode === 'custom' && (
              <ColorSwatchField
                label="Custom border color"
                value={normalized.borderColor}
                swatches={BORDER_COLOR_SWATCHES}
                disabled={!isStudio}
                onChange={(borderColor) =>
                  patchLayoutConfig({ borderColorMode: 'custom', borderColor })
                }
              />
            )}
          </div>
        )}

        <SegmentedControl<PhotoShadowStyle>
          label="Photo shadow"
          value={normalized.shadow}
          disabled={!isStudio}
          proportional
          onChange={(shadow) => patchLayoutConfig({ shadow })}
          options={PHOTO_SHADOW_OPTIONS.map((opt) => ({
            value: opt.value,
            label: opt.label,
          }))}
        />
      </div>

      {/* 6. Reset Layout Settings (layout fields only) */}
      <div className="pt-3 border-t border-[#ECECF2] dark:border-[#23242E]">
        <button
          type="button"
          data-testid="reset-layout-settings-btn"
          disabled={!isStudio}
          onClick={handleResetLayout}
          className="w-full h-8 rounded-[7px] border border-[#E2E2EC] dark:border-[#2A2B36] text-[11.5px] font-medium text-[#4E4E5E] dark:text-[#B4B4C6] hover:text-[#111114] dark:hover:text-white hover:bg-[#F5F5F9] dark:hover:bg-[#1E1F28] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.8} />
          <span>Reset Layout Settings</span>
        </button>
      </div>
    </div>
  );
}
