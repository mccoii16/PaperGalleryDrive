import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Move,
  Pause,
  Play,
} from 'lucide-react';
import type {
  CoverImageFitMode,
  GalleryDesignConfig,
  PublicGalleryMediaItem,
} from '../../types/gallery';
import { formatEventDate } from '../../utils/galleryUtils';
import {
  hasValidEventDate,
  type ResolvedGalleryTheme,
} from '../../utils/galleryGridUtils';
import {
  getContrastingInk,
  getRelativeLuminance,
  isStudioDesignActive,
  mixHex,
  parseHexColor,
  resolveContentWidth,
  resolveCoverPresentation,
} from '../../utils/galleryDesignStudio';
import {
  resolveActiveFocalPoint,
  resolveCoverImageFit,
  resolveCoverOverlay,
  resolveCoverRoleTypography,
  resolveCoverTemplate,
  resolveCoverZoom,
  resolveNinePointFlex,
  resolveNinePointPosition,
  resolvePosterBackdrop,
  resolveResponsiveCoverHeightCss,
} from '../../utils/coverDesigner';
import type { ResolvedGalleryMotion } from '../../utils/galleryMotion';
import { useCoverParallaxVar } from '../../hooks/useMotion';
import {
  normalizeBrandingConfig,
  resolveEffectiveBrandDisplay,
  resolvePhotographerCredit,
} from '../../utils/brandingEngine';
import { GalleryBrandMark, PhotographerCreditLine } from './GalleryBrandMark';
import { SafeImage } from '../SafeImage';
import { AnimatedCoverText } from './AnimatedCoverText';

interface GalleryCoverProps {
  eventName: string;
  eventDate: string;
  description?: string;
  config: GalleryDesignConfig;
  theme?: ResolvedGalleryTheme;
  containerWidth?: number;
  coverImages: PublicGalleryMediaItem[];
  mobileCoverMedia?: PublicGalleryMediaItem | null;
  reducedMotion: boolean;
  isPreview?: boolean;
  interactiveDragEnabled?: boolean;
  onDragFocalChange?: (x: number, y: number, target: 'desktop' | 'mobile') => void;
  onViewGallery?: () => void;
  motion?: ResolvedGalleryMotion;
  coverReplayKey?: number;
  textReplayKey?: number;
  userPausedCover?: boolean;
  onTogglePauseCover?: () => void;
}

function getCoverMotionLayerProps(
  motion: ResolvedGalleryMotion | undefined,
  reducedMotion: boolean,
): { className: string; style: React.CSSProperties } {
  if (!motion || motion.mode !== 'studio') {
    return {
      className: reducedMotion ? '' : 'pc-cover-wipe',
      style: {},
    };
  }

  const { type, durationMs, delayMs, direction, playback, metrics } = motion.cover;
  if (type === 'none') {
    return { className: '', style: {} };
  }

  if (type === 'parallax') {
    return {
      className: 'pc-cm-parallax',
      style: {
        '--pc-cm-parallax-scale': String(metrics.parallaxOverscanScale),
      } as React.CSSProperties,
    };
  }

  const isRepeat = playback === 'repeat';
  const baseStyle: React.CSSProperties = {
    animationDuration: `${durationMs}ms`,
    animationDelay: delayMs > 0 ? `${delayMs}ms` : undefined,
    animationIterationCount: isRepeat ? 'infinite' : '1',
    animationDirection: isRepeat ? 'alternate' : 'normal',
  };

  if (type === 'soft-fade') {
    return { className: 'pc-cm-soft-fade', style: baseStyle };
  }
  if (type === 'cinematic-zoom') {
    return {
      className: 'pc-cm-cinematic-zoom',
      style: {
        ...baseStyle,
        '--pc-cm-scale': String(metrics.coverZoomScale),
      } as React.CSSProperties,
    };
  }
  if (type === 'cinematic-pullback') {
    return {
      className: 'pc-cm-cinematic-pullback',
      style: {
        ...baseStyle,
        '--pc-cm-scale': String(metrics.coverZoomScale),
      } as React.CSSProperties,
    };
  }
  if (type === 'curtain-reveal') {
    return {
      className: `pc-cm-curtain-${direction}`,
      style: baseStyle,
    };
  }
  // ken-burns
  return {
    className: 'pc-cm-ken-burns',
    style: {
      ...baseStyle,
      '--pc-cm-kb-start': String(metrics.kenBurnsStartScale),
      '--pc-cm-kb-end': String(metrics.kenBurnsEndScale),
      '--pc-cm-kb-pan': `${metrics.kenBurnsPanPct}%`,
    } as React.CSSProperties,
  };
}

interface CoverMediaLayerProps {
  photo: PublicGalleryMediaItem | null;
  alt: string;
  fitMode: CoverImageFitMode;
  focalX: number;
  focalY: number;
  zoom: number;
  backdropColor: string;
  overlayStyle: Record<string, string> | null;
  overlayOpacityPct: number;
  reducedMotion: boolean;
  interactiveDragEnabled: boolean;
  dragTarget: 'desktop' | 'mobile';
  onDragFocalChange?: (x: number, y: number, target: 'desktop' | 'mobile') => void;
  roundedClassName?: string;
  motion?: ResolvedGalleryMotion;
  coverReplayKey?: number;
  userPausedCover?: boolean;
  onTogglePauseCover?: () => void;
}

function CoverMediaLayer({
  photo,
  alt,
  fitMode,
  focalX,
  focalY,
  zoom,
  backdropColor,
  overlayStyle,
  overlayOpacityPct,
  reducedMotion,
  interactiveDragEnabled,
  dragTarget,
  onDragFocalChange,
  roundedClassName = '',
  motion,
  coverReplayKey = 0,
  userPausedCover = false,
  onTogglePauseCover,
}: CoverMediaLayerProps) {
  const dragOriginRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origFocalX: number;
    origFocalY: number;
    width: number;
    height: number;
  } | null>(null);
  const motionLayerRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const isStudioMotion = motion?.mode === 'studio';
  const coverMotionType = isStudioMotion ? motion.cover.type : 'legacy';
  const isParallax = isStudioMotion && coverMotionType === 'parallax';

  useCoverParallaxVar(
    motionLayerRef,
    isParallax,
    isParallax ? motion.cover.metrics.parallaxMaxPx : 0,
  );

  // Replay CSS animation on the separate motion wrapper WITHOUT unmounting or reloading the <img>
  useEffect(() => {
    if (!isStudioMotion || coverReplayKey === 0) return;
    if (coverMotionType === 'none' || coverMotionType === 'parallax') return;
    const node = motionLayerRef.current;
    if (!node) return;
    node.style.animationName = 'none';
    void node.offsetWidth;
    node.style.animationName = '';
  }, [isStudioMotion, coverMotionType, coverReplayKey]);

  const canDrag =
    Boolean(interactiveDragEnabled && onDragFocalChange && photo) &&
    (fitMode === 'fill' || zoom > 1);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canDrag || e.button !== 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragOriginRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origFocalX: focalX,
      origFocalY: focalY,
      width: rect.width,
      height: rect.height,
    };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const origin = dragOriginRef.current;
    if (!origin || !onDragFocalChange) return;
    const dxPct = ((e.clientX - origin.startX) / origin.width) * 100;
    const dyPct = ((e.clientY - origin.startY) / origin.height) * 100;
    // Moving mouse right pulls image right (shifting objectPosition left)
    const nextX = Math.max(0, Math.min(100, Math.round(origin.origFocalX - dxPct)));
    const nextY = Math.max(0, Math.min(100, Math.round(origin.origFocalY - dyPct)));
    onDragFocalChange(nextX, nextY, dragTarget);
  };

  const handlePointerEnd = () => {
    if (dragOriginRef.current) {
      dragOriginRef.current = null;
      setDragging(false);
    }
  };

  const imgTransformStyle: React.CSSProperties = {
    objectPosition: `${focalX}% ${focalY}%`,
    transform: zoom > 1 ? `scale(${zoom})` : undefined,
    transformOrigin: `${focalX}% ${focalY}%`,
  };

  const motionLayer = getCoverMotionLayerProps(motion, reducedMotion);

  return (
    <div
      data-testid="cover-media-layer"
      data-fit-mode={fitMode}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      style={{ backgroundColor: backdropColor }}
      className={`group/cover-drag absolute inset-0 overflow-hidden select-none ${roundedClassName} ${
        canDrag ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : ''
      }`}
    >
      {photo && (
        <>
          {fitMode === 'blur-fit' && (
            <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none">
              <SafeImage
                src={photo.previewUrl}
                fallbackSrc={photo.fallbackPreviewUrl || photo.thumbUrl}
                alt=""
                loading="eager"
                className="w-full h-full object-cover scale-110 blur-2xl opacity-75"
                style={{ objectPosition: `${focalX}% ${focalY}%` }}
              />
              <div className="absolute inset-0 bg-black/25" />
            </div>
          )}

          {/* Dedicated visual motion layer keeps animation transforms isolated from user focal/zoom transforms */}
          <div
            ref={motionLayerRef}
            key={`${photo.id}-${fitMode}`}
            data-testid="cover-motion-layer"
            data-cover-motion={coverMotionType}
            data-motion-paused={motion?.paused ? 'true' : 'false'}
            style={motionLayer.style}
            className={`absolute inset-0 flex items-center justify-center ${motionLayer.className}`}
          >
            <SafeImage
              src={photo.previewUrl}
              fallbackSrc={photo.fallbackPreviewUrl || photo.thumbUrl}
              alt={alt}
              loading="eager"
              fetchPriority="high"
              className={
                fitMode === 'fill'
                  ? 'w-full h-full object-cover pointer-events-none'
                  : fitMode === 'original'
                    ? 'max-w-full max-h-full w-auto h-auto object-contain pointer-events-none'
                    : 'w-full h-full object-contain pointer-events-none'
              }
              style={imgTransformStyle}
            />
          </div>
        </>
      )}

      {overlayStyle && overlayOpacityPct > 0 && (
        <div
          data-testid="gallery-cover-scrim"
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={overlayStyle}
        />
      )}

      {/* Accessible pause/resume control for continuous or long-running decorative cover motion */}
      {isStudioMotion && motion.cover.showPauseControl && onTogglePauseCover && (
        <button
          type="button"
          data-testid="cover-motion-pause-btn"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onTogglePauseCover();
          }}
          aria-label={userPausedCover ? 'Resume cover motion' : 'Pause cover motion'}
          aria-pressed={userPausedCover}
          title={userPausedCover ? 'Resume cover motion' : 'Pause cover motion'}
          className="absolute top-3 left-3 z-20 w-8 h-8 rounded-full bg-black/45 hover:bg-black/65 border border-white/20 text-white flex items-center justify-center backdrop-blur-xs transition-colors cursor-pointer"
        >
          {userPausedCover ? (
            <Play className="w-3.5 h-3.5 translate-x-[0.5px]" strokeWidth={1.9} aria-hidden="true" />
          ) : (
            <Pause className="w-3.5 h-3.5" strokeWidth={1.9} aria-hidden="true" />
          )}
        </button>
      )}

      {canDrag && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-black/60 text-white text-[11px] font-medium backdrop-blur-xs transition-opacity duration-150 ${
            dragging ? 'opacity-100' : 'opacity-0 group-hover/cover-drag:opacity-100'
          }`}
        >
          <Move className="w-3 h-3" strokeWidth={1.8} />
          <span>{dragging ? `${focalX}%, ${focalY}%` : 'Drag to reposition'}</span>
        </div>
      )}
    </div>
  );
}

interface InlineCoverMotionBoxProps {
  motion?: ResolvedGalleryMotion;
  reducedMotion: boolean;
  coverReplayKey?: number;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

function InlineCoverMotionBox({
  motion,
  reducedMotion,
  coverReplayKey = 0,
  className = '',
  style,
  children,
}: InlineCoverMotionBoxProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const isStudioMotion = motion?.mode === 'studio';
  const coverMotionType = isStudioMotion ? motion.cover.type : 'legacy';
  const isParallax = isStudioMotion && coverMotionType === 'parallax';

  useCoverParallaxVar(ref, isParallax, isParallax ? motion.cover.metrics.parallaxMaxPx : 0);

  useEffect(() => {
    if (!isStudioMotion || coverReplayKey === 0) return;
    if (coverMotionType === 'none' || coverMotionType === 'parallax') return;
    const node = ref.current;
    if (!node) return;
    node.style.animationName = 'none';
    void node.offsetWidth;
    node.style.animationName = '';
  }, [isStudioMotion, coverMotionType, coverReplayKey]);

  const layer = getCoverMotionLayerProps(motion, reducedMotion);

  return (
    <div
      ref={ref}
      data-testid="cover-motion-layer"
      data-cover-motion={coverMotionType}
      data-motion-paused={motion?.paused ? 'true' : 'false'}
      style={{ ...style, ...layer.style }}
      className={`${className} ${layer.className}`}
    >
      {children}
    </div>
  );
}

export function GalleryCover({
  eventName,
  eventDate,
  description,
  config,
  theme,
  containerWidth = 1280,
  coverImages,
  mobileCoverMedia,
  reducedMotion,
  isPreview = false,
  interactiveDragEnabled = false,
  onDragFocalChange,
  onViewGallery,
  motion,
  coverReplayKey = 0,
  textReplayKey = 0,
  userPausedCover = false,
  onTogglePauseCover,
}: GalleryCoverProps) {
  const [coverIndex, setCoverIndex] = useState(0);
  const totalCovers = coverImages.length;
  const safeIndex = totalCovers > 0 ? coverIndex % totalCovers : 0;
  const activeCover = totalCovers > 0 ? coverImages[safeIndex] : null;

  const formattedDate = hasValidEventDate(eventDate) ? formatEventDate(eventDate) : null;
  const welcomeText = (config.welcomeMessage || description || '').trim();
  const legacyCover = resolveCoverPresentation(config, containerWidth);

  // Classic v1 presentation — preserved identically for existing published galleries
  if (!isStudioDesignActive(config)) {
    const extraScrim = Math.max(0, Math.min(0.22, ((config.overlayOpacity || 32) - 30) / 250));
    const scrimStart = Math.min(0.88, 0.72 + extraScrim);
    const scrimMid = Math.min(0.62, 0.42 + extraScrim * 0.8);

    return (
      <section
        data-testid="gallery-cover"
        data-cover-style="classic-v1"
        className="relative w-full min-h-[clamp(240px,22vw,360px)] overflow-hidden bg-[#141418] flex items-end"
      >
        {activeCover && (
          <div
            key={activeCover.id}
            className={`absolute inset-0 ${reducedMotion ? '' : 'pc-cover-wipe'}`}
          >
            <SafeImage
              src={activeCover.previewUrl}
              fallbackSrc={activeCover.fallbackPreviewUrl || activeCover.thumbUrl}
              alt={eventName}
              loading="eager"
              fetchPriority="high"
              className="w-full h-full object-cover"
              style={{
                objectPosition: `${legacyCover.focalX}% ${legacyCover.focalY}%`,
              }}
            />
          </div>
        )}

        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none bg-black/28 sm:bg-transparent"
          style={{
            backgroundImage: `linear-gradient(90deg, rgba(12,12,16,${scrimStart}) 0%, rgba(12,12,16,${scrimMid}) 44%, rgba(12,12,16,0.14) 80%, rgba(12,12,16,0.06) 100%), linear-gradient(180deg, rgba(12,12,16,0.08) 0%, rgba(12,12,16,0.34) 100%)`,
          }}
        />

        <div className="relative z-10 w-full px-[3vw] py-7 sm:py-9 flex items-end justify-between gap-6">
          <div
            className={`max-w-[780px] min-w-0 space-y-2 ${
              reducedMotion ? '' : 'pc-cover-title-rise'
            }`}
          >
            <h1 className="font-sans text-[clamp(1.75rem,3.75vw,3.375rem)] font-bold tracking-[-0.03em] leading-[1.06] text-white break-words">
              {eventName}
            </h1>

            {(formattedDate || welcomeText) && (
              <div className="space-y-1 pt-0.5">
                {formattedDate && (
                  <p className="text-[13px] sm:text-[14px] font-medium text-white/85">
                    {formattedDate}
                  </p>
                )}
                {welcomeText && (
                  <p className="text-[13px] sm:text-[14px] text-white/75 leading-relaxed max-w-[600px] line-clamp-2 sm:line-clamp-3">
                    {welcomeText}
                  </p>
                )}
              </div>
            )}
          </div>

          {totalCovers > 1 && (
            <div
              data-testid="cover-carousel-controls"
              className="flex items-center gap-2 shrink-0 text-white"
            >
              <span className="text-[12px] font-medium tabular-nums text-white/85 pr-1">
                {safeIndex + 1} / {totalCovers}
              </span>
              <button
                type="button"
                onClick={() => setCoverIndex((prev) => (prev - 1 + totalCovers) % totalCovers)}
                aria-label="Previous cover photograph"
                className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/65 border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setCoverIndex((prev) => (prev + 1) % totalCovers)}
                aria-label="Next cover photograph"
                className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/65 border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </section>
    );
  }

  // Studio v2 (Phase 1B Cover Designer)
  const isCompactViewport = containerWidth < 720;
  const isNarrowPhone = containerWidth < 460;
  const template = resolveCoverTemplate(config);
  const fitMode = resolveCoverImageFit(config, template);
  const zoom = resolveCoverZoom(config);
  const focal = resolveActiveFocalPoint(config, isCompactViewport);
  const heightSpec = resolveResponsiveCoverHeightCss(config, template, containerWidth, isPreview);
  const overlay = resolveCoverOverlay(config, template);
  const ninePoint = resolveNinePointPosition(config);
  const nineFlex = resolveNinePointFlex(ninePoint);
  const posterBackdrop = resolvePosterBackdrop(config);

  const displayCover = isCompactViewport && mobileCoverMedia ? mobileCoverMedia : activeCover;
  const dragTarget: 'desktop' | 'mobile' = isCompactViewport ? 'mobile' : 'desktop';

  const pageBg = theme?.pageBg || '#FFFFFF';
  const coverBg = parseHexColor(config.coverBackgroundColor)
    ? config.coverBackgroundColor!
    : pageBg;
  const coverBgIsDark = getRelativeLuminance(coverBg) < 0.32;
  const borderSubtle = coverBgIsDark
    ? 'rgba(255, 255, 255, 0.14)'
    : theme?.borderSubtle || 'rgba(17, 17, 20, 0.1)';
  const accentColor = theme?.accent || '#7020F8';
  const contentWidth = resolveContentWidth(config);

  const textOverPhoto =
    template === 'classic' ||
    template === 'cinematic' ||
    template === 'framed' ||
    template === 'immersive' ||
    (template === 'poster' && posterBackdrop === 'blur');

  const defaultTitleColor = textOverPhoto
    ? '#FFFFFF'
    : coverBgIsDark
      ? '#F7F7FA'
      : theme?.textPrimary || '#111114';
  const defaultSubtitleColor = textOverPhoto
    ? 'rgba(255, 255, 255, 0.88)'
    : coverBgIsDark
      ? '#C4C4D0'
      : theme?.textMuted || '#575766';
  const defaultSupportColor = textOverPhoto
    ? 'rgba(255, 255, 255, 0.78)'
    : coverBgIsDark
      ? '#A1A1B2'
      : theme?.textMuted || '#686878';

  const titleTypo = resolveCoverRoleTypography(config, 'title', containerWidth, defaultTitleColor);
  const subtitleTypo = resolveCoverRoleTypography(
    config,
    'subtitle',
    containerWidth,
    defaultSubtitleColor,
  );
  const supportTypo = resolveCoverRoleTypography(
    config,
    'support',
    containerWidth,
    defaultSupportColor,
  );

  const textAlign: 'left' | 'center' | 'right' =
    config.coverTextAlign || config.titleAlignment || nineFlex.defaultTextAlign;

  const textAlignItemsClass =
    textAlign === 'center'
      ? 'items-center text-center'
      : textAlign === 'right'
        ? 'items-end text-right'
        : 'items-start text-left';

  const displayTitle = (config.coverDisplayTitle || '').trim() || eventName;
  const overlineText = (config.coverOverline || '').trim();
  const subtitleText = (config.coverSubtitle || '').trim();
  const locationText = (config.coverLocation || '').trim();
  const ctaLabel = (config.coverCtaLabel || '').trim() || 'View Gallery';

  const showOverline = config.coverShowOverline !== false && overlineText.length > 0;
  const showTitle = config.coverShowTitle !== false;
  const showSubtitle = config.coverShowSubtitle !== false && subtitleText.length > 0;
  const showDate = config.coverShowDate !== false && Boolean(formattedDate);
  const showLocation = config.coverShowLocation !== false && locationText.length > 0;
  const showWelcomeOnCover =
    config.coverShowWelcome !== false &&
    config.coverWelcomePlacement !== 'below' &&
    welcomeText.length > 0;
  const showCta = Boolean(config.coverShowCta);
  const showScrollIndicator = Boolean(config.coverShowScrollIndicator);

  const padXRaw = config.coverPaddingX ?? (isCompactViewport ? 24 : 48);
  const padYRaw = config.coverPaddingY ?? (isCompactViewport ? 28 : 48);
  const padX = isNarrowPhone
    ? Math.max(16, Math.min(28, padXRaw))
    : isCompactViewport
      ? Math.max(20, Math.min(40, padXRaw))
      : Math.max(16, Math.min(96, padXRaw));
  const padY = isNarrowPhone
    ? Math.max(20, Math.min(44, padYRaw))
    : Math.max(16, Math.min(96, padYRaw));

  const maxTextWidthPx = Math.max(280, Math.min(960, config.coverMaxTextWidth ?? 680));
  const titleGapPx = Math.max(4, Math.min(40, config.coverTitleSubtitleGap ?? 12));

  const useTextShadow = Boolean(config.coverTextShadow) && textOverPhoto;
  const titleShadow = useTextShadow ? '0 2px 18px rgba(0, 0, 0, 0.45)' : undefined;
  const bodyShadow = useTextShadow ? '0 1px 12px rgba(0, 0, 0, 0.45)' : undefined;

  const ctaBg = textOverPhoto ? '#FFFFFF' : theme?.primaryBtnBg || accentColor;
  const ctaText = textOverPhoto ? '#111114' : getContrastingInk(ctaBg);

  const renderCarouselControls = (tone: 'light-on-dark' | 'surface') =>
    totalCovers > 1 ? (
      <div
        data-testid="cover-carousel-controls"
        className={`flex items-center gap-2 shrink-0 ${
          tone === 'light-on-dark' ? 'text-white' : ''
        }`}
        style={tone === 'surface' ? { color: defaultTitleColor } : undefined}
      >
        <span className="text-[12px] font-medium tabular-nums opacity-85 pr-1">
          {safeIndex + 1} / {totalCovers}
        </span>
        <button
          type="button"
          onClick={() => setCoverIndex((prev) => (prev - 1 + totalCovers) % totalCovers)}
          aria-label="Previous cover photograph"
          className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
            tone === 'light-on-dark'
              ? 'bg-black/45 hover:bg-black/65 border-white/25'
              : 'hover:bg-current/5'
          }`}
          style={tone === 'surface' ? { borderColor: borderSubtle } : undefined}
        >
          <ChevronLeft className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setCoverIndex((prev) => (prev + 1) % totalCovers)}
          aria-label="Next cover photograph"
          className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
            tone === 'light-on-dark'
              ? 'bg-black/45 hover:bg-black/65 border-white/25'
              : 'hover:bg-current/5'
          }`}
          style={tone === 'surface' ? { borderColor: borderSubtle } : undefined}
        >
          <ChevronRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    ) : null;

  const isStudioMotion = motion?.mode === 'studio';
  const textMotionEnabled = Boolean(isStudioMotion && motion.decorativeActive);
  const defaultNoneRole = {
    type: 'none' as const,
    durationMs: 400,
    delayMs: 0,
    staggerMs: 30,
    distancePx: 12,
  };
  const titleTextMotion = motion?.text.title ?? defaultNoneRole;
  const subtitleTextMotion = motion?.text.subtitle ?? defaultNoneRole;
  const supportTextMotion = motion?.text.support ?? defaultNoneRole;

  const supportBlockMotionClass =
    textMotionEnabled && supportTextMotion.type !== 'none'
      ? supportTextMotion.type === 'soft-fade'
        ? 'pc-tm-soft-fade'
        : supportTextMotion.type === 'blur-to-focus'
          ? 'pc-tm-blur-to-focus'
          : supportTextMotion.type === 'mask-reveal'
            ? 'pc-tm-mask-reveal'
            : 'pc-tm-fade-up'
      : '';

  const branding = config.branding ? normalizeBrandingConfig(config) : null;
  const coverSurfaceIsDark = textOverPhoto || coverBgIsDark;
  const showCoverBrand = Boolean(
    branding &&
      branding.enabled &&
      branding.showInCover &&
      branding.coverPlacement !== 'hidden',
  );
  const coverBrandAlign = branding?.coverAlignment || textAlign;
  const coverBrandSelfClass =
    coverBrandAlign === 'center'
      ? 'self-center'
      : coverBrandAlign === 'right'
        ? 'self-end'
        : 'self-start';
  const coverBrandDisplay = showCoverBrand && branding
    ? resolveEffectiveBrandDisplay(branding, coverSurfaceIsDark)
    : null;
  const coverCredit = branding
    ? resolvePhotographerCredit(branding, {
        surface: 'below-cover-description',
        surfaceShowsIdenticalName: Boolean(coverBrandDisplay?.showName),
      })
    : null;

  const renderCoverBrand = (placement: 'above-title' | 'below-description') => {
    if (!showCoverBrand || !branding || branding.coverPlacement !== placement || !theme) {
      return null;
    }
    return (
      <div
        data-testid={`cover-brand-${placement}`}
        style={{
          marginBottom:
            placement === 'above-title'
              ? `${Math.max(12, Math.round(titleGapPx * 1.1))}px`
              : undefined,
          marginTop:
            placement === 'below-description'
              ? `${Math.max(14, Math.round(titleGapPx * 1.15))}px`
              : undefined,
        }}
        className={`max-w-full ${coverBrandSelfClass}`}
      >
        <GalleryBrandMark
          branding={branding}
          config={config}
          theme={theme}
          surfaceIsDark={coverSurfaceIsDark}
          location="cover"
          alignment={coverBrandAlign}
          containerWidth={containerWidth}
          showTagline
          textShadow={bodyShadow}
        />
      </div>
    );
  };

  const renderTypographyBlock = (extraClassName = '') => (
    <div
      data-testid="cover-typography-block"
      style={{ maxWidth: `${maxTextWidthPx}px` }}
      className={`flex flex-col min-w-0 w-full ${textAlignItemsClass} ${extraClassName}`}
    >
      {renderCoverBrand('above-title')}

      {showOverline && (
        <p
          data-testid="cover-overline"
          style={{
            fontFamily: supportTypo.fontFamily,
            fontWeight: supportTypo.fontWeight,
            fontSize: `${supportTypo.fontSizePx}px`,
            letterSpacing: `${supportTypo.letterSpacingEm}em`,
            lineHeight: supportTypo.lineHeight,
            textTransform: supportTypo.textTransform,
            color: supportTypo.color,
            textShadow: bodyShadow,
            marginBottom: `${Math.max(6, Math.round(titleGapPx * 0.65))}px`,
          }}
          className="break-words max-w-full"
        >
          <AnimatedCoverText
            text={overlineText}
            motion={supportTextMotion}
            enabled={textMotionEnabled}
            replayKey={textReplayKey}
            paused={motion?.paused}
          />
        </p>
      )}

      {showTitle && (
        <h1
          data-testid="cover-display-title"
          style={{
            fontFamily: titleTypo.fontFamily,
            fontWeight: titleTypo.fontWeight,
            fontSize: `${titleTypo.fontSizePx}px`,
            letterSpacing: `${titleTypo.letterSpacingEm}em`,
            lineHeight: titleTypo.lineHeight,
            textTransform: titleTypo.textTransform,
            color: titleTypo.color,
            textShadow: titleShadow,
          }}
          className="break-words w-full max-w-full"
        >
          <AnimatedCoverText
            text={displayTitle}
            motion={titleTextMotion}
            enabled={textMotionEnabled}
            replayKey={textReplayKey}
            paused={motion?.paused}
          />
        </h1>
      )}

      {showSubtitle && (
        <p
          data-testid="cover-subtitle"
          style={{
            fontFamily: subtitleTypo.fontFamily,
            fontWeight: subtitleTypo.fontWeight,
            fontSize: `${subtitleTypo.fontSizePx}px`,
            letterSpacing: `${subtitleTypo.letterSpacingEm}em`,
            lineHeight: subtitleTypo.lineHeight,
            textTransform: subtitleTypo.textTransform,
            color: subtitleTypo.color,
            textShadow: bodyShadow,
            marginTop: `${titleGapPx}px`,
          }}
          className="break-words max-w-full"
        >
          <AnimatedCoverText
            text={subtitleText}
            motion={subtitleTextMotion}
            enabled={textMotionEnabled}
            replayKey={textReplayKey}
            paused={motion?.paused}
          />
        </p>
      )}

      {(showDate || showLocation) && (
        <div
          key={supportBlockMotionClass ? `meta-${textReplayKey}` : 'meta-static'}
          data-testid="cover-meta-row"
          data-text-motion={textMotionEnabled ? supportTextMotion.type : undefined}
          style={
            {
              fontFamily: supportTypo.fontFamily,
              fontWeight: supportTypo.fontWeight,
              fontSize: `${supportTypo.fontSizePx}px`,
              letterSpacing: `${supportTypo.letterSpacingEm}em`,
              lineHeight: supportTypo.lineHeight,
              textTransform: supportTypo.textTransform,
              color: supportTypo.color,
              textShadow: bodyShadow,
              marginTop: `${Math.max(8, Math.round(titleGapPx * 0.85))}px`,
              animationDuration: supportBlockMotionClass
                ? `${supportTextMotion.durationMs}ms`
                : undefined,
              animationDelay: supportBlockMotionClass
                ? `${supportTextMotion.delayMs}ms`
                : undefined,
              '--pc-tm-dist': `${supportTextMotion.distancePx}px`,
            } as React.CSSProperties
          }
          className={`flex flex-wrap items-center gap-x-3 gap-y-1 max-w-full ${supportBlockMotionClass} ${
            textAlign === 'center'
              ? 'justify-center'
              : textAlign === 'right'
                ? 'justify-end'
                : 'justify-start'
          }`}
        >
          {showDate && <span>{formattedDate}</span>}
          {showDate && showLocation && (
            <span aria-hidden="true" className="hidden sm:inline opacity-50">
              ·
            </span>
          )}
          {showLocation && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3 h-3 shrink-0 opacity-80" strokeWidth={1.75} aria-hidden="true" />
              <span>{locationText}</span>
            </span>
          )}
        </div>
      )}

      {showWelcomeOnCover && (
        <p
          data-testid="cover-welcome-on-cover"
          style={{
            fontFamily: subtitleTypo.fontFamily,
            fontWeight: 400,
            fontSize: `${Math.max(13, Math.min(17, subtitleTypo.fontSizePx - 1))}px`,
            lineHeight: 1.6,
            color: subtitleTypo.color,
            textShadow: bodyShadow,
            marginTop: `${Math.max(10, titleGapPx)}px`,
          }}
          className="max-w-[560px] break-words"
        >
          <AnimatedCoverText
            text={welcomeText}
            motion={subtitleTextMotion}
            enabled={textMotionEnabled}
            replayKey={textReplayKey}
            paused={motion?.paused}
          />
        </p>
      )}

      {renderCoverBrand('below-description')}

      {coverCredit?.visible && theme && (
        <div
          style={{
            marginTop: `${Math.max(10, Math.round(titleGapPx * 0.9))}px`,
          }}
          className="max-w-full"
        >
          <PhotographerCreditLine
            credit={coverCredit}
            config={config}
            theme={theme}
            surfaceIsDark={coverSurfaceIsDark}
            alignment={textAlign}
            textShadow={bodyShadow}
          />
        </div>
      )}

      {showCta && (
        <div
          key={supportBlockMotionClass ? `cta-${textReplayKey}` : 'cta-static'}
          style={
            {
              marginTop: `${Math.max(16, titleGapPx + 8)}px`,
              animationDuration: supportBlockMotionClass
                ? `${supportTextMotion.durationMs}ms`
                : undefined,
              animationDelay: supportBlockMotionClass
                ? `${Math.min(900, supportTextMotion.delayMs + 80)}ms`
                : undefined,
              '--pc-tm-dist': `${supportTextMotion.distancePx}px`,
            } as React.CSSProperties
          }
          className={supportBlockMotionClass}
        >
          <button
            type="button"
            data-testid="cover-view-gallery-cta"
            onClick={onViewGallery}
            style={{
              backgroundColor: ctaBg,
              color: ctaText,
              fontFamily: supportTypo.fontFamily,
            }}
            className="min-h-[42px] px-6 py-2.5 rounded-[7px] text-[12.5px] font-semibold tracking-[0.06em] uppercase inline-flex items-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
          >
            <span>{ctaLabel}</span>
            <ArrowDown className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );

  const renderScrollCue = (tone: 'light' | 'surface') =>
    showScrollIndicator ? (
      <button
        type="button"
        data-testid="cover-scroll-indicator"
        onClick={onViewGallery}
        aria-label="Scroll to gallery photographs"
        style={{
          color: tone === 'light' ? 'rgba(255,255,255,0.85)' : defaultSupportColor,
          fontFamily: supportTypo.fontFamily,
        }}
        className="inline-flex flex-col items-center gap-1 text-[10.5px] font-medium uppercase tracking-[0.18em] opacity-85 hover:opacity-100 transition-opacity cursor-pointer"
      >
        <span>Scroll</span>
        <ChevronDown className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
      </button>
    ) : null;

  // =========================================================================
  // TEMPLATE 1: MINIMAL — Clean typography, generous whitespace & tasteful photo
  // =========================================================================
  if (template === 'minimal') {
    const minimalPhotoHeight = isCompactViewport ? '240px' : '360px';
    return (
      <section
        data-testid="gallery-cover"
        data-cover-template="minimal"
        data-cover-style="minimal"
        data-cover-height={heightSpec.heightPreset}
        data-title-alignment={textAlign}
        style={{
          backgroundColor: coverBg,
          borderColor: borderSubtle,
          minHeight: heightSpec.minHeight,
        }}
        className="w-full border-b flex flex-col justify-center"
      >
        <div
          className={`${contentWidth.className} w-full flex flex-col gap-7 sm:gap-9`}
          style={{
            paddingTop: `${padY}px`,
            paddingBottom: `${padY}px`,
            alignItems: nineFlex.horizontalAlign,
          }}
        >
          {renderTypographyBlock()}

          {displayCover && (
            <div
              style={{
                borderColor: borderSubtle,
                height: fitMode === 'original' ? undefined : minimalPhotoHeight,
              }}
              className={`relative w-full max-w-[780px] overflow-hidden rounded-[6px] border ${
                fitMode === 'original' ? 'min-h-[220px]' : ''
              }`}
            >
              {fitMode === 'original' ? (
                <InlineCoverMotionBox
                  motion={motion}
                  reducedMotion={reducedMotion}
                  coverReplayKey={coverReplayKey}
                  className="relative w-full flex items-center justify-center bg-black/[0.02]"
                >
                  <SafeImage
                    src={displayCover.previewUrl}
                    fallbackSrc={displayCover.fallbackPreviewUrl || displayCover.thumbUrl}
                    alt={displayTitle}
                    loading="eager"
                    fetchPriority="high"
                    className="max-h-[460px] w-auto max-w-full object-contain"
                  />
                </InlineCoverMotionBox>
              ) : (
                <CoverMediaLayer
                  photo={displayCover}
                  alt={displayTitle}
                  fitMode={fitMode}
                  focalX={focal.x}
                  focalY={focal.y}
                  zoom={zoom}
                  backdropColor={theme?.tilePlaceholderBg || '#141418'}
                  overlayStyle={overlay.cssStyle}
                  overlayOpacityPct={overlay.opacityPct}
                  reducedMotion={reducedMotion}
                  interactiveDragEnabled={interactiveDragEnabled}
                  dragTarget={dragTarget}
                  onDragFocalChange={onDragFocalChange}
                  motion={motion}
                  coverReplayKey={coverReplayKey}
                  userPausedCover={userPausedCover}
                  onTogglePauseCover={onTogglePauseCover}
                />
              )}
            </div>
          )}

          {showScrollIndicator && <div className="pt-1">{renderScrollCue('surface')}</div>}
        </div>
      </section>
    );
  }

  // =========================================================================
  // TEMPLATE 2: SPLIT — Photo & typography in separate columns, switchable side
  // =========================================================================
  if (template === 'split') {
    const mediaOnLeft = config.coverSplitMediaPosition === 'left';
    const splitPhotoHeight = isCompactViewport ? '300px' : heightSpec.minHeight;

    return (
      <section
        data-testid="gallery-cover"
        data-cover-template="split"
        data-cover-style="split"
        data-cover-height={heightSpec.heightPreset}
        data-split-side={mediaOnLeft ? 'left' : 'right'}
        data-title-alignment={textAlign}
        style={{
          backgroundColor: coverBg,
          borderColor: borderSubtle,
          minHeight: isCompactViewport ? undefined : heightSpec.minHeight,
        }}
        className={`w-full border-b grid ${isCompactViewport ? 'grid-cols-1' : 'grid-cols-12'}`}
      >
        {/* Text column */}
        <div
          style={{
            paddingLeft: `${padX}px`,
            paddingRight: `${padX}px`,
            paddingTop: `${padY}px`,
            paddingBottom: `${padY}px`,
            justifyContent: config.coverTextPosition ? nineFlex.verticalAlign : 'center',
            alignItems: nineFlex.horizontalAlign,
          }}
          className={`flex flex-col min-w-0 ${
            isCompactViewport
              ? 'order-2'
              : mediaOnLeft
                ? 'col-span-5 order-2'
                : 'col-span-5 order-1'
          }`}
        >
          {renderTypographyBlock()}
          {totalCovers > 1 && <div className="pt-4">{renderCarouselControls('surface')}</div>}
          {showScrollIndicator && <div className="pt-5">{renderScrollCue('surface')}</div>}
        </div>

        {/* Photograph column */}
        <div
          style={{
            minHeight: splitPhotoHeight,
            backgroundColor: theme?.tilePlaceholderBg || '#141418',
          }}
          className={`relative overflow-hidden ${
            isCompactViewport
              ? 'order-1'
              : mediaOnLeft
                ? 'col-span-7 order-1'
                : 'col-span-7 order-2'
          }`}
        >
          <CoverMediaLayer
            photo={displayCover}
            alt={displayTitle}
            fitMode={fitMode}
            focalX={focal.x}
            focalY={focal.y}
            zoom={zoom}
            backdropColor={theme?.tilePlaceholderBg || '#141418'}
            overlayStyle={overlay.cssStyle}
            overlayOpacityPct={overlay.opacityPct}
            reducedMotion={reducedMotion}
            interactiveDragEnabled={interactiveDragEnabled}
            dragTarget={dragTarget}
            onDragFocalChange={onDragFocalChange}
            motion={motion}
            coverReplayKey={coverReplayKey}
            userPausedCover={userPausedCover}
            onTogglePauseCover={onTogglePauseCover}
          />
        </div>
      </section>
    );
  }

  // =========================================================================
  // TEMPLATE 3: EDITORIAL — Magazine composition, asymmetrical offset & space
  // =========================================================================
  if (template === 'editorial') {
    return (
      <section
        data-testid="gallery-cover"
        data-cover-template="editorial"
        data-cover-style="editorial"
        data-cover-height={heightSpec.heightPreset}
        data-title-alignment={textAlign}
        style={{
          backgroundColor: coverBg,
          borderColor: borderSubtle,
          minHeight: isCompactViewport ? undefined : heightSpec.minHeight,
        }}
        className="w-full border-b flex items-center"
      >
        <div
          className={`${contentWidth.className} w-full`}
          style={{
            paddingTop: `${padY}px`,
            paddingBottom: `${padY}px`,
          }}
        >
          <div
            className={`grid gap-7 sm:gap-10 items-center ${
              isCompactViewport ? 'grid-cols-1' : 'grid-cols-12'
            }`}
          >
            <div
              className={`min-w-0 flex flex-col ${
                isCompactViewport ? 'order-1' : 'col-span-5 lg:col-span-5'
              }`}
              style={{ alignItems: nineFlex.horizontalAlign }}
            >
              <div
                aria-hidden="true"
                style={{ backgroundColor: borderSubtle }}
                className="w-10 h-px mb-5"
              />
              {renderTypographyBlock()}
              {showScrollIndicator && <div className="pt-6">{renderScrollCue('surface')}</div>}
            </div>

            <div
              className={`min-w-0 ${
                isCompactViewport ? 'order-2' : 'col-span-7 lg:col-span-6 lg:col-start-7'
              }`}
            >
              <div
                style={{
                  minHeight: isCompactViewport ? '300px' : '420px',
                  borderColor: borderSubtle,
                  backgroundColor: theme?.tilePlaceholderBg || '#141418',
                }}
                className="relative w-full overflow-hidden rounded-[4px] border"
              >
                <CoverMediaLayer
                  photo={displayCover}
                  alt={displayTitle}
                  fitMode={fitMode}
                  focalX={focal.x}
                  focalY={focal.y}
                  zoom={zoom}
                  backdropColor={theme?.tilePlaceholderBg || '#141418'}
                  overlayStyle={overlay.cssStyle}
                  overlayOpacityPct={overlay.opacityPct}
                  reducedMotion={reducedMotion}
                  interactiveDragEnabled={interactiveDragEnabled}
                  dragTarget={dragTarget}
                  onDragFocalChange={onDragFocalChange}
                  motion={motion}
                  coverReplayKey={coverReplayKey}
                  userPausedCover={userPausedCover}
                  onTogglePauseCover={onTogglePauseCover}
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // =========================================================================
  // TEMPLATE 4: FRAMED — Adjustable margins, optional thin border & custom bg
  // =========================================================================
  if (template === 'framed') {
    const rawMargin = Math.max(8, Math.min(72, config.coverFrameMarginPx ?? 28));
    const frameMargin = isNarrowPhone
      ? Math.min(rawMargin, 16)
      : isCompactViewport
        ? Math.min(rawMargin, 24)
        : rawMargin;
    const showBorder = config.coverFrameBorder !== false;

    return (
      <section
        data-testid="gallery-cover"
        data-cover-template="framed"
        data-cover-style="framed"
        data-cover-height={heightSpec.heightPreset}
        data-title-alignment={textAlign}
        style={{
          backgroundColor: coverBg,
          padding: `${frameMargin}px`,
          borderColor: borderSubtle,
        }}
        className="w-full border-b"
      >
        <div
          style={{
            minHeight: heightSpec.minHeight,
            borderColor: showBorder ? borderSubtle : 'transparent',
          }}
          className={`relative w-full overflow-hidden rounded-[4px] flex flex-col bg-[#141418] ${
            showBorder ? 'border' : ''
          }`}
        >
          <CoverMediaLayer
            photo={displayCover}
            alt={displayTitle}
            fitMode={fitMode}
            focalX={focal.x}
            focalY={focal.y}
            zoom={zoom}
            backdropColor="#141418"
            overlayStyle={overlay.cssStyle}
            overlayOpacityPct={overlay.opacityPct}
            reducedMotion={reducedMotion}
            interactiveDragEnabled={interactiveDragEnabled}
            dragTarget={dragTarget}
            onDragFocalChange={onDragFocalChange}
            motion={motion}
            coverReplayKey={coverReplayKey}
            userPausedCover={userPausedCover}
            onTogglePauseCover={onTogglePauseCover}
          />

          <div
            style={{
              paddingLeft: `${padX}px`,
              paddingRight: `${padX}px`,
              paddingTop: `${padY}px`,
              paddingBottom: `${padY}px`,
              justifyContent: nineFlex.verticalAlign,
              alignItems: nineFlex.horizontalAlign,
            }}
            className="relative z-10 flex-1 w-full flex flex-col"
          >
            {renderTypographyBlock()}
          </div>

          {showScrollIndicator && (
            <div className="relative z-10 pb-4 flex justify-center">
              {renderScrollCue('light')}
            </div>
          )}
        </div>
      </section>
    );
  }

  // =========================================================================
  // TEMPLATE 5: POSTER — Full uncropped portrait over blur / solid / gradient
  // =========================================================================
  if (template === 'poster') {
    const gradientEnd = coverBgIsDark
      ? mixHex(coverBg, '#FFFFFF', 0.14)
      : mixHex(coverBg, '#111114', 0.1);
    const posterBgStyle: React.CSSProperties =
      posterBackdrop === 'gradient'
        ? {
            backgroundImage: `linear-gradient(135deg, ${coverBg} 0%, ${gradientEnd} 100%)`,
          }
        : {
            backgroundColor: posterBackdrop === 'blur' ? '#121216' : coverBg,
          };

    return (
      <section
        data-testid="gallery-cover"
        data-cover-template="poster"
        data-cover-style="poster"
        data-poster-backdrop={posterBackdrop}
        data-cover-height={heightSpec.heightPreset}
        data-title-alignment={textAlign}
        style={{
          ...posterBgStyle,
          minHeight: heightSpec.minHeight,
          borderColor: borderSubtle,
        }}
        className="relative w-full overflow-hidden border-b flex flex-col justify-center"
      >
        {/* Blurred full-bleed copy behind the portrait poster */}
        {posterBackdrop === 'blur' && displayCover && (
          <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none">
            <SafeImage
              src={displayCover.previewUrl}
              fallbackSrc={displayCover.fallbackPreviewUrl || displayCover.thumbUrl}
              alt=""
              loading="eager"
              className="w-full h-full object-cover scale-115 blur-2xl opacity-65"
            />
            <div className="absolute inset-0 bg-black/38" />
          </div>
        )}

        {overlay.cssStyle && overlay.opacityPct > 0 && (
          <div
            data-testid="gallery-cover-scrim"
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={overlay.cssStyle}
          />
        )}

        <div
          className={`relative z-10 flex-1 flex items-center ${contentWidth.className} w-full`}
          style={{
            paddingTop: `${padY}px`,
            paddingBottom: showScrollIndicator ? `${Math.max(16, padY - 16)}px` : `${padY}px`,
          }}
        >
          <div
            className={`w-full grid gap-7 sm:gap-10 items-center ${
              isCompactViewport ? 'grid-cols-1' : 'grid-cols-12'
            }`}
          >
            {/* Uncropped portrait poster frame */}
            <div
              className={`flex justify-center ${
                isCompactViewport ? 'order-1' : 'col-span-6 lg:col-span-5'
              }`}
            >
              {displayCover && (
                <InlineCoverMotionBox
                  motion={motion}
                  reducedMotion={reducedMotion}
                  coverReplayKey={coverReplayKey}
                  style={{
                    borderColor:
                      posterBackdrop === 'blur' ? 'rgba(255,255,255,0.22)' : borderSubtle,
                  }}
                  className="relative max-w-full rounded-[6px] overflow-hidden border shadow-[0_18px_48px_rgba(0,0,0,0.24)] bg-black/15"
                >
                  <SafeImage
                    src={displayCover.previewUrl}
                    fallbackSrc={displayCover.fallbackPreviewUrl || displayCover.thumbUrl}
                    alt={displayTitle}
                    loading="eager"
                    fetchPriority="high"
                    className={`w-auto max-w-full object-contain block ${
                      isCompactViewport ? 'max-h-[380px]' : 'max-h-[540px]'
                    }`}
                  />
                </InlineCoverMotionBox>
              )}
            </div>

            {/* Clean poster typography column — never obscures faces */}
            <div
              className={`min-w-0 flex flex-col ${
                isCompactViewport ? 'order-2' : 'col-span-6 lg:col-span-7'
              }`}
              style={{ alignItems: nineFlex.horizontalAlign }}
            >
              {renderTypographyBlock()}
            </div>
          </div>
        </div>

        {showScrollIndicator && (
          <div className="relative z-10 pb-4 flex justify-center">
            {renderScrollCue(posterBackdrop === 'blur' ? 'light' : 'surface')}
          </div>
        )}
      </section>
    );
  }

  // =========================================================================
  // TEMPLATES 6, 7 & 8: CLASSIC / CINEMATIC / IMMERSIVE — Full-bleed photographic
  // =========================================================================
  const useFullEdgeToEdge = template === 'immersive';

  return (
    <section
      data-testid="gallery-cover"
      data-cover-template={template}
      data-cover-style={template}
      data-cover-height={heightSpec.heightPreset}
      data-text-position={ninePoint}
      data-title-alignment={textAlign}
      data-overlay-opacity={overlay.opacityPct}
      style={{ minHeight: heightSpec.minHeight }}
      className="relative w-full overflow-hidden bg-[#141418] flex flex-col"
    >
      <CoverMediaLayer
        photo={displayCover}
        alt={displayTitle}
        fitMode={fitMode}
        focalX={focal.x}
        focalY={focal.y}
        zoom={zoom}
        backdropColor="#141418"
        overlayStyle={overlay.cssStyle}
        overlayOpacityPct={overlay.opacityPct}
        reducedMotion={reducedMotion}
        interactiveDragEnabled={interactiveDragEnabled}
        dragTarget={dragTarget}
        onDragFocalChange={onDragFocalChange}
        motion={motion}
        coverReplayKey={coverReplayKey}
        userPausedCover={userPausedCover}
        onTogglePauseCover={onTogglePauseCover}
      />

      <div
        className={`relative z-10 flex-1 w-full flex flex-col ${
          useFullEdgeToEdge ? '' : contentWidth.className
        }`}
        style={{
          paddingLeft: useFullEdgeToEdge ? `${padX}px` : undefined,
          paddingRight: useFullEdgeToEdge ? `${padX}px` : undefined,
          paddingTop: `${padY}px`,
          paddingBottom: `${padY}px`,
          justifyContent: nineFlex.verticalAlign,
          alignItems: nineFlex.horizontalAlign,
        }}
      >
        {renderTypographyBlock(isStudioMotion || reducedMotion ? '' : 'pc-cover-title-rise')}
      </div>

      {showScrollIndicator && (
        <div className="relative z-10 pb-5 flex justify-center">
          {renderScrollCue('light')}
        </div>
      )}

      {totalCovers > 1 && (
        <div className="absolute right-4 bottom-4 z-10">
          {renderCarouselControls('light-on-dark')}
        </div>
      )}
    </section>
  );
}
