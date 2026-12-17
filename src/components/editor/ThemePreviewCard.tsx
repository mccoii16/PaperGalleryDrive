import React from 'react';
import { Check, Eye } from 'lucide-react';
import type { GalleryThemeDefinition } from '../../utils/galleryThemes';
import { resolveCuratedFontStack } from '../../utils/galleryFonts';
import { hexToRgba, mixHex } from '../../utils/galleryDesignStudio';
import { SafeImage } from '../SafeImage';

interface ThemePreviewCardProps {
  theme: GalleryThemeDefinition;
  coverPhotoUrl?: string;
  samplePhotoUrls: string[];
  galleryTitle: string;
  isSelected: boolean;
  isPreviewing: boolean;
  isCustomized?: boolean;
  layoutFallbackNote?: string | null;
  size?: 'compact' | 'expanded';
  onSelect: () => void;
  onApplyDirect?: () => void;
  disabled?: boolean;
}

const LAYOUT_LABELS: Record<GalleryThemeDefinition['gallery']['layout'], string> = {
  masonry: 'Masonry',
  grid: 'Uniform Grid',
  justified: 'Justified',
  minimal: 'Minimal',
  editorial: 'Editorial',
  spotlight: 'Spotlight',
  mosaic: 'Mosaic',
  classic: 'Classic Grid',
  photostrip: 'Photostrip',
};

const COVER_LABELS: Record<GalleryThemeDefinition['cover']['template'], string> = {
  classic: 'Classic',
  cinematic: 'Cinematic',
  editorial: 'Editorial',
  split: 'Split',
  minimal: 'Minimal',
  framed: 'Framed',
  poster: 'Poster',
  immersive: 'Immersive',
};

function MiniPhoto({
  src,
  bg,
  radiusPx,
  className = '',
}: {
  src?: string;
  bg: string;
  radiusPx: number;
  className?: string;
}) {
  return (
    <div
      style={{
        backgroundColor: bg,
        borderRadius: `${radiusPx}px`,
      }}
      className={`overflow-hidden relative ${className}`}
    >
      {src ? (
        <SafeImage
          src={src}
          alt=""
          loading="lazy"
          className="w-full h-full object-cover object-center pointer-events-none select-none"
        />
      ) : (
        <div
          aria-hidden="true"
          className="w-full h-full"
          style={{
            background: `linear-gradient(135deg, ${bg}, rgba(127,127,127,0.12))`,
          }}
        />
      )}
    </div>
  );
}

export function ThemePreviewCard({
  theme,
  coverPhotoUrl,
  samplePhotoUrls,
  galleryTitle,
  isSelected,
  isPreviewing,
  isCustomized = false,
  layoutFallbackNote,
  size = 'compact',
  onSelect,
  onApplyDirect,
  disabled = false,
}: ThemePreviewCardProps) {
  const isExpanded = size === 'expanded';
  const headingStack = resolveCuratedFontStack(theme.typography.headingFont);
  const bodyStack = resolveCuratedFontStack(theme.typography.bodyFont);
  const sampleTitle = (galleryTitle || 'Gallery Title').trim().slice(0, isExpanded ? 28 : 16);

  const bg = theme.palette.background;
  const heading = theme.palette.heading;
  const body = theme.palette.body;
  const accent = theme.palette.accent;
  const placeholderBg =
    theme.mode === 'dark' ? mixHex(bg, '#FFFFFF', 0.09) : mixHex(bg, '#111114', 0.06);
  const subtleLine =
    theme.mode === 'dark' ? 'rgba(255,255,255,0.14)' : 'rgba(17,17,20,0.09)';
  const miniRadius = Math.min(4, Math.max(0, Math.round(theme.gallery.cornerRadiusPx * 0.55)));
  const coverSrc = coverPhotoUrl || samplePhotoUrls[0];
  const gridPhotos = [
    samplePhotoUrls[0] || coverPhotoUrl,
    samplePhotoUrls[1] || coverPhotoUrl,
    samplePhotoUrls[2] || samplePhotoUrls[0] || coverPhotoUrl,
    samplePhotoUrls[3] || samplePhotoUrls[1] || coverPhotoUrl,
  ];

  const coverHeightClass = isExpanded ? 'h-[118px]' : 'h-[72px]';
  const titleSizeClass = isExpanded ? 'text-[14px]' : 'text-[10px]';

  const renderMiniCover = () => {
    const template = theme.cover.template;
    const overlayGrad =
      theme.cover.overlayType === 'vignette'
        ? `radial-gradient(ellipse at center, ${hexToRgba(theme.cover.overlayColor, 0.14, 'rgba(0,0,0,0.14)')} 25%, ${hexToRgba(theme.cover.overlayColor, 0.72, 'rgba(0,0,0,0.72)')} 100%)`
        : `linear-gradient(to top, ${hexToRgba(theme.cover.overlayColor, 0.72, 'rgba(0,0,0,0.72)')} 0%, ${hexToRgba(theme.cover.overlayColor, 0.16, 'rgba(0,0,0,0.16)')} 65%, transparent 100%)`;

    if (template === 'split') {
      return (
        <div
          style={{ backgroundColor: bg }}
          className={`w-full ${coverHeightClass} grid grid-cols-2 overflow-hidden`}
        >
          <div className="p-2 flex flex-col justify-center min-w-0">
            <span
              style={{ color: accent, fontFamily: bodyStack }}
              className="text-[6px] uppercase tracking-[0.14em] truncate opacity-90"
            >
              Gallery
            </span>
            <span
              style={{
                color: heading,
                fontFamily: headingStack,
                fontWeight: theme.typography.headingWeight,
              }}
              className={`${titleSizeClass} leading-[1.08] line-clamp-2 mt-0.5`}
            >
              {sampleTitle}
            </span>
            <span
              style={{ backgroundColor: accent }}
              className="mt-1.5 h-[2px] w-4 rounded-full opacity-80"
            />
          </div>
          <MiniPhoto src={coverSrc} bg={placeholderBg} radiusPx={0} className="w-full h-full" />
        </div>
      );
    }

    if (template === 'editorial') {
      return (
        <div
          style={{ backgroundColor: bg }}
          className={`w-full ${coverHeightClass} px-2.5 py-2 flex items-center justify-between gap-2 overflow-hidden`}
        >
          <div className="flex-1 min-w-0 flex flex-col justify-center">
            <span
              style={{ color: body, fontFamily: bodyStack }}
              className="text-[5.5px] uppercase tracking-[0.18em] truncate"
            >
              Collection
            </span>
            <span
              style={{
                color: heading,
                fontFamily: headingStack,
                fontWeight: theme.typography.headingWeight,
              }}
              className={`${titleSizeClass} leading-[1.04] line-clamp-2 mt-0.5`}
            >
              {sampleTitle}
            </span>
          </div>
          <MiniPhoto
            src={coverSrc}
            bg={placeholderBg}
            radiusPx={0}
            className={isExpanded ? 'w-[76px] h-[94px] shrink-0' : 'w-[42px] h-[54px] shrink-0'}
          />
        </div>
      );
    }

    if (template === 'minimal') {
      return (
        <div
          style={{ backgroundColor: bg }}
          className={`w-full ${coverHeightClass} px-2.5 py-2 flex flex-col items-center justify-between overflow-hidden`}
        >
          <div className="text-center min-w-0 w-full">
            <span
              style={{
                color: heading,
                fontFamily: headingStack,
                fontWeight: theme.typography.headingWeight,
              }}
              className={`${isExpanded ? 'text-[12.5px]' : 'text-[9.5px]'} leading-tight truncate block`}
            >
              {sampleTitle}
            </span>
          </div>
          <MiniPhoto
            src={coverSrc}
            bg={placeholderBg}
            radiusPx={miniRadius}
            className={isExpanded ? 'w-[78%] h-[74px]' : 'w-[76%] h-[42px]'}
          />
        </div>
      );
    }

    if (template === 'framed') {
      return (
        <div
          style={{ backgroundColor: bg }}
          className={`w-full ${coverHeightClass} ${isExpanded ? 'p-2.5' : 'p-1.5'} overflow-hidden`}
        >
          <div
            style={{ borderColor: subtleLine }}
            className="relative w-full h-full border overflow-hidden"
          >
            <MiniPhoto src={coverSrc} bg={placeholderBg} radiusPx={0} className="w-full h-full" />
            <div
              aria-hidden="true"
              style={{ background: overlayGrad }}
              className="absolute inset-0"
            />
            <div className="absolute inset-x-1.5 bottom-1.5 text-center">
              <span
                style={{
                  fontFamily: headingStack,
                  fontWeight: theme.typography.headingWeight,
                }}
                className={`${titleSizeClass} text-white leading-tight truncate block drop-shadow-xs`}
              >
                {sampleTitle}
              </span>
            </div>
          </div>
        </div>
      );
    }

    // cinematic & immersive
    const isCentered =
      theme.cover.textPosition === 'middle-center' ||
      theme.cover.textPosition === 'bottom-center';
    const isMiddle = theme.cover.textPosition === 'middle-center';

    return (
      <div className={`relative w-full ${coverHeightClass} overflow-hidden`}>
        <MiniPhoto src={coverSrc} bg={placeholderBg} radiusPx={0} className="w-full h-full" />
        <div aria-hidden="true" style={{ background: overlayGrad }} className="absolute inset-0" />
        <div
          className={`absolute inset-0 p-2 flex flex-col ${
            isMiddle ? 'justify-center' : 'justify-end'
          } ${isCentered ? 'items-center text-center' : 'items-start text-left'}`}
        >
          <span
            style={{
              fontFamily: headingStack,
              fontWeight: theme.typography.headingWeight,
            }}
            className={`${titleSizeClass} text-white leading-[1.06] truncate max-w-full drop-shadow-xs`}
          >
            {sampleTitle}
          </span>
          {isExpanded && (
            <span
              style={{ fontFamily: bodyStack }}
              className="text-[7px] uppercase tracking-[0.16em] text-white/80 mt-0.5"
            >
              {theme.typography.headingFont}
            </span>
          )}
        </div>
      </div>
    );
  };

  const renderMiniGrid = () => {
    const layout = theme.gallery.layout;
    const gapClass =
      theme.gallery.imageSpacingPx >= 20 ? 'gap-1.5' : 'gap-1';

    if (layout === 'editorial') {
      return (
        <div className={`grid grid-cols-2 ${gapClass}`}>
          <MiniPhoto
            src={gridPhotos[0]}
            bg={placeholderBg}
            radiusPx={miniRadius}
            className={`col-span-2 ${isExpanded ? 'h-[34px]' : 'h-[20px]'}`}
          />
          <MiniPhoto
            src={gridPhotos[1]}
            bg={placeholderBg}
            radiusPx={miniRadius}
            className={isExpanded ? 'h-[28px]' : 'h-[18px]'}
          />
          <MiniPhoto
            src={gridPhotos[2]}
            bg={placeholderBg}
            radiusPx={miniRadius}
            className={isExpanded ? 'h-[28px]' : 'h-[18px]'}
          />
        </div>
      );
    }

    if (layout === 'mosaic') {
      return (
        <div className={`grid grid-cols-3 ${gapClass}`}>
          <MiniPhoto
            src={gridPhotos[0]}
            bg={placeholderBg}
            radiusPx={miniRadius}
            className={`col-span-2 ${isExpanded ? 'h-[34px]' : 'h-[20px]'}`}
          />
          <MiniPhoto
            src={gridPhotos[1]}
            bg={placeholderBg}
            radiusPx={miniRadius}
            className={isExpanded ? 'h-[34px]' : 'h-[20px]'}
          />
          <MiniPhoto
            src={gridPhotos[2]}
            bg={placeholderBg}
            radiusPx={miniRadius}
            className={isExpanded ? 'h-[28px]' : 'h-[18px]'}
          />
          <MiniPhoto
            src={gridPhotos[3]}
            bg={placeholderBg}
            radiusPx={miniRadius}
            className={`col-span-2 ${isExpanded ? 'h-[28px]' : 'h-[18px]'}`}
          />
        </div>
      );
    }

    if (layout === 'classic') {
      return (
        <div className={`grid grid-cols-3 ${gapClass}`}>
          <MiniPhoto
            src={gridPhotos[0]}
            bg={placeholderBg}
            radiusPx={miniRadius}
            className={isExpanded ? 'h-[30px]' : 'h-[19px]'}
          />
          <MiniPhoto
            src={gridPhotos[1]}
            bg={placeholderBg}
            radiusPx={miniRadius}
            className={isExpanded ? 'h-[30px]' : 'h-[19px]'}
          />
          <MiniPhoto
            src={gridPhotos[2]}
            bg={placeholderBg}
            radiusPx={miniRadius}
            className={isExpanded ? 'h-[30px]' : 'h-[19px]'}
          />
          <MiniPhoto
            src={gridPhotos[3]}
            bg={placeholderBg}
            radiusPx={miniRadius}
            className={isExpanded ? 'h-[30px]' : 'h-[19px]'}
          />
          <MiniPhoto
            src={gridPhotos[0]}
            bg={placeholderBg}
            radiusPx={miniRadius}
            className={isExpanded ? 'h-[30px]' : 'h-[19px]'}
          />
          <MiniPhoto
            src={gridPhotos[1]}
            bg={placeholderBg}
            radiusPx={miniRadius}
            className={isExpanded ? 'h-[30px]' : 'h-[19px]'}
          />
        </div>
      );
    }

    // masonry
    return (
      <div className={`grid grid-cols-3 ${gapClass} items-start`}>
        <div className={`flex flex-col ${gapClass}`}>
          <MiniPhoto
            src={gridPhotos[0]}
            bg={placeholderBg}
            radiusPx={miniRadius}
            className={isExpanded ? 'h-[36px]' : 'h-[22px]'}
          />
          <MiniPhoto
            src={gridPhotos[3]}
            bg={placeholderBg}
            radiusPx={miniRadius}
            className={isExpanded ? 'h-[24px]' : 'h-[15px]'}
          />
        </div>
        <div className={`flex flex-col ${gapClass}`}>
          <MiniPhoto
            src={gridPhotos[1]}
            bg={placeholderBg}
            radiusPx={miniRadius}
            className={isExpanded ? 'h-[24px]' : 'h-[15px]'}
          />
          <MiniPhoto
            src={gridPhotos[2]}
            bg={placeholderBg}
            radiusPx={miniRadius}
            className={isExpanded ? 'h-[36px]' : 'h-[22px]'}
          />
        </div>
        <div className={`flex flex-col ${gapClass}`}>
          <MiniPhoto
            src={gridPhotos[2]}
            bg={placeholderBg}
            radiusPx={miniRadius}
            className={isExpanded ? 'h-[32px]' : 'h-[19px]'}
          />
          <MiniPhoto
            src={gridPhotos[0]}
            bg={placeholderBg}
            radiusPx={miniRadius}
            className={isExpanded ? 'h-[28px]' : 'h-[18px]'}
          />
        </div>
      </div>
    );
  };

  const swatches = [
    { label: 'Background', hex: bg },
    { label: 'Heading', hex: heading },
    { label: 'Body', hex: body },
    { label: 'Accent', hex: accent },
  ];

  const cardBorderClass = isPreviewing
    ? 'border-[#7020F8] ring-2 ring-[#7020F8]/30 bg-[#FAF7FF] dark:bg-[#1E1A2D]'
    : isSelected
      ? 'border-[#7020F8] ring-1 ring-[#7020F8]/25 bg-white dark:bg-[#1A1B23]'
      : 'border-[#E5E5ED] dark:border-[#262733] bg-white dark:bg-[#16171E] hover:border-[#C2C2D4] dark:hover:border-[#3A3C4C]';

  const previewFrame = (
    <div
      style={{ backgroundColor: bg, borderColor: subtleLine }}
      className="w-full rounded-[6px] overflow-hidden border"
    >
      {renderMiniCover()}
      {/* Miniature toolbar hairline with accent active indicator */}
      <div
        style={{ borderColor: subtleLine, backgroundColor: bg }}
        className="px-2 py-1 border-y flex items-center justify-between"
      >
        <div className="flex items-center gap-1.5">
          <span
            style={{ backgroundColor: accent }}
            className="h-[2px] w-4 rounded-full"
          />
          <span
            style={{ backgroundColor: body }}
            className="h-[2px] w-3 rounded-full opacity-35"
          />
        </div>
        <span
          style={{ backgroundColor: accent }}
          className="w-1.5 h-1.5 rounded-full opacity-80"
        />
      </div>
      <div className={isExpanded ? 'p-2' : 'p-1.5'}>{renderMiniGrid()}</div>
    </div>
  );

  if (!isExpanded) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={onSelect}
        data-testid={`theme-card-${theme.id}`}
        aria-pressed={isSelected || isPreviewing}
        className={`group relative w-full text-left rounded-[9px] border p-1.5 transition-all cursor-pointer disabled:opacity-50 flex flex-col gap-1.5 ${cardBorderClass}`}
      >
        <div className="relative w-full">
          {previewFrame}
          {(isSelected || isPreviewing) && (
            <span
              className={`absolute top-1.5 right-1.5 h-4.5 px-1.5 rounded-full inline-flex items-center gap-0.5 text-[9.5px] font-semibold shadow-xs ${
                isPreviewing
                  ? 'bg-[#111114]/88 text-white'
                  : 'bg-[#7020F8] text-white'
              }`}
            >
              {isPreviewing ? (
                <>
                  <Eye className="w-2.5 h-2.5" strokeWidth={2.2} />
                  <span>Preview</span>
                </>
              ) : (
                <Check className="w-2.5 h-2.5" strokeWidth={2.5} />
              )}
            </span>
          )}
        </div>

        <div className="px-0.5 space-y-1">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11.5px] font-semibold text-[#111114] dark:text-[#F4F4F8] truncate">
              {theme.name}
            </span>
            {isSelected && isCustomized && !isPreviewing && (
              <span className="text-[9px] font-medium text-[#7020F8] dark:text-[#B388FF] shrink-0">
                Edited
              </span>
            )}
          </div>
          <div className="flex items-center justify-between gap-1.5">
            <span
              style={{ fontFamily: headingStack }}
              className="text-[10.5px] text-[#666676] dark:text-[#9898AA] truncate"
            >
              {theme.typography.headingFont}
            </span>
            <div className="flex items-center gap-0.5 shrink-0" aria-hidden="true">
              {swatches.map((s) => (
                <span
                  key={s.label}
                  style={{ backgroundColor: s.hex }}
                  className="w-2.5 h-2.5 rounded-full border border-black/15 dark:border-white/20"
                />
              ))}
            </div>
          </div>
        </div>
      </button>
    );
  }

  // Expanded modal card with richer metadata and explicit Preview / Apply buttons
  return (
    <div
      data-testid={`theme-modal-card-${theme.id}`}
      className={`rounded-xl border p-3 transition-all flex flex-col justify-between gap-3 ${cardBorderClass}`}
    >
      <div className="space-y-2.5">
        <div className="relative">
          {previewFrame}
          {(isSelected || isPreviewing) && (
            <span
              className={`absolute top-2 right-2 h-5 px-2 rounded-full inline-flex items-center gap-1 text-[10px] font-semibold shadow-sm ${
                isPreviewing
                  ? 'bg-[#111114]/90 text-white'
                  : 'bg-[#7020F8] text-white'
              }`}
            >
              {isPreviewing ? (
                <>
                  <Eye className="w-3 h-3" strokeWidth={2.1} />
                  <span>Previewing</span>
                </>
              ) : (
                <>
                  <Check className="w-3 h-3" strokeWidth={2.4} />
                  <span>{isCustomized ? 'Active · Customized' : 'Active'}</span>
                </>
              )}
            </span>
          )}
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[14px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
              {theme.name}
            </h3>
            <div className="flex items-center gap-1 shrink-0" aria-label="Color palette">
              {swatches.map((s) => (
                <span
                  key={s.label}
                  title={`${s.label}: ${s.hex}`}
                  style={{ backgroundColor: s.hex }}
                  className="w-3.5 h-3.5 rounded-full border border-black/15 dark:border-white/20"
                />
              ))}
            </div>
          </div>
          <p className="text-[11.5px] font-medium text-[#525260] dark:text-[#B2B2C2]">
            {theme.tagline}
          </p>
          <p className="text-[11px] text-[#707080] dark:text-[#8E8EA0] leading-relaxed">
            {theme.mood}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-[#666676] dark:text-[#9A9AAC] pt-0.5">
          <span>
            <strong className="font-medium text-[#2A2A34] dark:text-[#D8D8E4]">Fonts:</strong>{' '}
            {theme.typography.headingFont} & {theme.typography.bodyFont}
          </span>
          <span>
            <strong className="font-medium text-[#2A2A34] dark:text-[#D8D8E4]">Cover:</strong>{' '}
            {COVER_LABELS[theme.cover.template]}
          </span>
          <span>
            <strong className="font-medium text-[#2A2A34] dark:text-[#D8D8E4]">Grid:</strong>{' '}
            {LAYOUT_LABELS[theme.gallery.layout]}
          </span>
        </div>

        {layoutFallbackNote && (
          <p className="text-[10.5px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/35 border border-amber-200/70 dark:border-amber-800/40 rounded-md px-2 py-1 leading-snug">
            {layoutFallbackNote}
          </p>
        )}
      </div>

      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          disabled={disabled}
          onClick={onSelect}
          className="flex-1 h-8 px-3 rounded-[7px] border border-[#DCDCE6] dark:border-[#2E3040] text-[12px] font-medium text-[#2C2C36] dark:text-[#E2E2EC] hover:bg-[#F5F5FA] dark:hover:bg-[#22232F] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45"
        >
          <Eye className="w-3.5 h-3.5" strokeWidth={1.8} />
          <span>Preview</span>
        </button>
        {onApplyDirect && (
          <button
            type="button"
            disabled={disabled}
            onClick={onApplyDirect}
            className="flex-1 h-8 px-3 rounded-[7px] bg-[#111114] dark:bg-white text-white dark:text-[#111114] text-[12px] font-semibold hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-45"
          >
            Apply
          </button>
        )}
      </div>
    </div>
  );
}
