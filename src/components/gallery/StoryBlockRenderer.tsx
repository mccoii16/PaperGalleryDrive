import React, { useEffect, useRef, useState } from 'react';
import { Pencil } from 'lucide-react';
import type {
  ChapterTitleStoryBlock,
  DividerStoryBlock,
  FeaturedPhotoStoryBlock,
  GalleryDesignConfig,
  PersonalMessageStoryBlock,
  PublicGalleryMediaItem,
  QuoteStoryBlock,
  SpacerStoryBlock,
  StoryBlock,
  StoryTextAlignment,
} from '../../types/gallery';
import {
  parseHexColor,
  resolveGalleryFontFamily,
} from '../../utils/galleryDesignStudio';
import { getFontSpec } from '../../utils/galleryFonts';
import {
  getStoryBlockTypeMeta,
  resolveChapterOverlineLabel,
  resolveFeaturedPhotoFrame,
  resolveSpacerHeightPx,
  resolveStorySpacingPx,
  type NonFeaturedStoryBlock,
} from '../../utils/storytellingEngine';
import { sharedGalleryObserver } from '../../utils/sharedIntersectionObserver';
import type { SharedGalleryTileContext } from './EditorialSpotlightLayouts';
import { GalleryTile } from './GalleryTile';

interface StoryMotionWrapperProps {
  blockId: string;
  blockType: StoryBlock['type'];
  ctx: SharedGalleryTileContext;
  isEditorInteractive: boolean;
  isSelectedInEditor: boolean;
  onSelectInEditor?: (blockId: string) => void;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

/**
 * Shared reveal and editor-only hover wrapper for every story block.
 * - Inherits existing Gallery Motion & Effects (no second animation engine).
 * - Respects global motion toggle and prefers-reduced-motion.
 * - Renders subtle editing indicators strictly inside the authenticated editor preview
 *   (never in Guest Preview or live published galleries).
 */
function StoryMotionWrapper({
  blockId,
  blockType,
  ctx,
  isEditorInteractive,
  isSelectedInEditor,
  onSelectInEditor,
  style,
  children,
}: StoryMotionWrapperProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const { motion, reducedMotion, scrollRoot, galleryReplayKey } = ctx;
  const lastReplayRef = useRef(galleryReplayKey);

  const isStudioMotion = motion.mode === 'studio';
  const revealDisabled =
    blockType === 'spacer' ||
    reducedMotion ||
    (isStudioMotion && (!motion.decorativeActive || motion.galleryReveal.type === 'none'));

  const [revealState, setRevealState] = useState<'idle' | 'animating' | 'done'>(() =>
    revealDisabled ? 'done' : 'idle',
  );

  const revealDurationMs = isStudioMotion
    ? Math.max(360, Math.min(680, motion.galleryReveal.durationMs))
    : 400;
  const revealClass =
    revealState === 'animating'
      ? isStudioMotion && motion.galleryReveal.type === 'soft-rise'
        ? 'pc-gr-soft-rise'
        : 'pc-gr-staggered-fade'
      : '';

  useEffect(() => {
    if (lastReplayRef.current === galleryReplayKey) return;
    lastReplayRef.current = galleryReplayKey;
    if (revealDisabled) {
      setRevealState('done');
      return;
    }
    setRevealState('idle');
  }, [galleryReplayKey, revealDisabled]);

  useEffect(() => {
    if (revealDisabled) {
      setRevealState('done');
      return;
    }
    const node = wrapperRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setRevealState('done');
      return;
    }

    return sharedGalleryObserver.observeOnce(
      node,
      () => {
        setRevealState('animating');
      },
      {
        root: scrollRoot,
        threshold: 0.05,
        rootMargin: '40px 0px',
        safetyTimeoutMs: 1400,
      },
    );
  }, [blockId, revealDisabled, scrollRoot, galleryReplayKey]);

  useEffect(() => {
    if (revealState !== 'animating') return;
    const timer = window.setTimeout(() => setRevealState('done'), revealDurationMs + 80);
    return () => window.clearTimeout(timer);
  }, [revealState, revealDurationMs]);

  const meta = getStoryBlockTypeMeta(blockType);

  return (
    <div
      ref={wrapperRef}
      data-testid="story-block"
      data-story-block-id={blockId}
      data-story-block-type={blockType}
      style={{
        ...style,
        opacity: revealState === 'idle' ? 0 : undefined,
        animationDuration: revealState === 'animating' ? `${revealDurationMs}ms` : undefined,
      }}
      className={`relative w-full ${revealClass} ${
        isEditorInteractive
          ? `group/story rounded-[10px] transition-[outline-color] duration-150 ${
              isSelectedInEditor
                ? 'outline-2 outline-[#7020F8]/75 outline-offset-4'
                : 'hover:outline-1 hover:outline-dashed hover:outline-[#7020F8]/50 hover:outline-offset-4'
            }`
          : ''
      }`}
    >
      {children}

      {/* Subtle authenticated-editor-only edit affordance (never rendered for guests) */}
      {isEditorInteractive && onSelectInEditor && (
        <button
          type="button"
          data-testid="story-block-editor-badge"
          onClick={(e) => {
            e.stopPropagation();
            onSelectInEditor(blockId);
          }}
          aria-label={`Edit ${meta.label} story block`}
          className={`absolute top-2 right-2 z-20 h-6 px-2 rounded-[6px] bg-[#111114]/88 text-white text-[10.5px] font-medium inline-flex items-center gap-1 shadow-sm border border-white/15 backdrop-blur-xs transition-opacity duration-150 cursor-pointer ${
            isSelectedInEditor
              ? 'opacity-100 ring-1 ring-[#7020F8]'
              : 'opacity-0 group-hover/story:opacity-100 focus-visible:opacity-100'
          }`}
        >
          <Pencil className="w-2.5 h-2.5 text-[#C4A1FF]" strokeWidth={2} aria-hidden="true" />
          <span>{meta.shortLabel}</span>
        </button>
      )}
    </div>
  );
}

function getAlignClasses(alignment: StoryTextAlignment): {
  text: string;
  block: string;
  flex: string;
} {
  if (alignment === 'left') {
    return { text: 'text-left', block: 'mr-auto', flex: 'justify-start' };
  }
  if (alignment === 'right') {
    return { text: 'text-right', block: 'ml-auto', flex: 'justify-end' };
  }
  return { text: 'text-center', block: 'mx-auto', flex: 'justify-center' };
}

function renderChapterTitle(
  block: ChapterTitleStoryBlock,
  config: GalleryDesignConfig,
  ctx: SharedGalleryTileContext,
  chapterNumber?: number,
) {
  const { theme, containerWidth } = ctx;
  const isMobile = containerWidth < 640;
  const isTablet = containerWidth >= 640 && containerWidth < 1024;
  const headingFont = resolveGalleryFontFamily(config.headingFont);
  const bodyFont = resolveGalleryFontFamily(config.bodyFont);
  const isSerif = getFontSpec(config.headingFont).category !== 'sans';
  const align = getAlignClasses(block.alignment);

  const titleSizePx =
    block.size === 'sm'
      ? isMobile
        ? isSerif
          ? 24
          : 20
        : isSerif
          ? 28
          : 23
      : block.size === 'md'
        ? isMobile
          ? isSerif
            ? 28
            : 24
          : isTablet
            ? isSerif
              ? 34
              : 28
            : isSerif
              ? 38
              : 30
        : block.size === 'display'
          ? isMobile
            ? isSerif
              ? 36
              : 30
            : isTablet
              ? isSerif
                ? 48
                : 38
              : isSerif
                ? 58
                : 46
          : isMobile
            ? isSerif
              ? 32
              : 26
            : isTablet
              ? isSerif
                ? 40
                : 33
              : isSerif
                ? 46
                : 36;

  const resolvedOverline = resolveChapterOverlineLabel(block, chapterNumber);
  const hasOverline = Boolean(resolvedOverline);
  const hasTitle = Boolean(block.title.trim());
  const hasSubtitle = Boolean(block.subtitle?.trim());

  if (!hasOverline && !hasTitle && !hasSubtitle) return null;

  return (
    <div className={`w-full max-w-[780px] ${align.block} ${align.text} space-y-2.5 px-1`}>
      {hasOverline && (
        <p
          data-testid="story-chapter-overline"
          style={{
            color: theme.textMuted,
            fontFamily: bodyFont,
          }}
          className="text-[11.5px] sm:text-[12px] font-medium tracking-[0.14em] uppercase break-words"
        >
          {resolvedOverline}
        </p>
      )}

      {hasTitle && (
        <h2
          style={{
            color: theme.textPrimary,
            fontFamily: headingFont,
            fontWeight: config.headingWeight || (isSerif ? 500 : 600),
            fontSize: `${titleSizePx}px`,
            lineHeight: isSerif ? 1.12 : 1.18,
            letterSpacing: isSerif ? '-0.01em' : '-0.025em',
            textWrap: 'balance',
          }}
          className="break-words"
        >
          {block.title.trim()}
        </h2>
      )}

      {block.showDecorativeLine && (
        <div className={`flex ${align.flex} pt-1`}>
          <span
            aria-hidden="true"
            style={{
              backgroundColor: theme.decorativeAccent || theme.accent,
              opacity: 0.55,
            }}
            className="block h-[1px] w-12 rounded-full"
          />
        </div>
      )}

      {hasSubtitle && (
        <p
          style={{
            color: theme.textMuted,
            fontFamily: bodyFont,
          }}
          className={`text-[14px] sm:text-[15.5px] leading-[1.65] max-w-[580px] whitespace-pre-line break-words pt-0.5 ${align.block}`}
        >
          {block.subtitle!.trim()}
        </p>
      )}
    </div>
  );
}

function renderPersonalMessage(
  block: PersonalMessageStoryBlock,
  config: GalleryDesignConfig,
  ctx: SharedGalleryTileContext,
) {
  const { theme, containerWidth } = ctx;
  const isMobile = containerWidth < 640;
  const headingFont = resolveGalleryFontFamily(config.headingFont);
  const bodyFont = resolveGalleryFontFamily(config.bodyFont);
  const isSerif = getFontSpec(config.headingFont).category !== 'sans';
  const align = getAlignClasses(block.alignment);

  const maxWidthPx =
    block.containerWidth === 'narrow' ? 540 : block.containerWidth === 'wide' ? 860 : 680;
  const bodyFontSizePx =
    block.textSize === 'sm'
      ? isMobile
        ? 13.5
        : 14
      : block.textSize === 'lg'
        ? isMobile
          ? 16
          : 18
        : isMobile
          ? 14.5
          : 15.5;
  const headingFontSizePx =
    block.textSize === 'sm'
      ? isSerif
        ? 21
        : 18
      : block.textSize === 'lg'
        ? isSerif
          ? 28
          : 23
        : isSerif
          ? 24
          : 20;

  const hasHeading = Boolean(block.heading?.trim());
  const hasBody = Boolean(block.body.trim());
  if (!hasHeading && !hasBody) return null;

  return (
    <div
      style={{ maxWidth: `${maxWidthPx}px` }}
      className={`w-full ${align.block} ${align.text} space-y-3 px-1`}
    >
      {hasHeading && (
        <h3
          style={{
            color: theme.textPrimary,
            fontFamily: headingFont,
            fontWeight: config.headingWeight || 500,
            fontSize: `${headingFontSizePx}px`,
            lineHeight: 1.25,
            textWrap: 'balance',
          }}
          className="break-words"
        >
          {block.heading!.trim()}
        </h3>
      )}

      {hasBody && (
        <p
          style={{
            color: theme.textMuted,
            fontFamily: bodyFont,
            fontSize: `${bodyFontSizePx}px`,
            lineHeight: 1.75,
          }}
          className="whitespace-pre-line break-words"
        >
          {block.body.trim()}
        </p>
      )}
    </div>
  );
}

function renderQuoteBlock(
  block: QuoteStoryBlock,
  config: GalleryDesignConfig,
  ctx: SharedGalleryTileContext,
) {
  const { theme, containerWidth } = ctx;
  const isMobile = containerWidth < 640;
  const headingFont = resolveGalleryFontFamily(config.headingFont);
  const bodyFont = resolveGalleryFontFamily(config.bodyFont);
  const isSerif = getFontSpec(config.headingFont).category !== 'sans';
  const align = getAlignClasses(block.alignment);

  const quoteFontSizePx =
    block.textSize === 'sm'
      ? isMobile
        ? 18
        : isSerif
          ? 22
          : 19
      : block.textSize === 'lg'
        ? isMobile
          ? 24
          : isSerif
            ? 34
            : 28
        : isMobile
          ? 21
          : isSerif
            ? 27
            : 23;

  const hasQuote = Boolean(block.quote.trim());
  const hasAttribution = Boolean(block.attribution?.trim());
  if (!hasQuote && !hasAttribution) return null;

  return (
    <figure className={`w-full max-w-[740px] ${align.block} ${align.text} space-y-3.5 px-2`}>
      {block.showQuoteMarks && hasQuote && (
        <div
          aria-hidden="true"
          style={{
            color: theme.decorativeAccent || theme.accent,
            fontFamily: headingFont,
            opacity: 0.45,
          }}
          className="text-[42px] sm:text-[52px] leading-[0.65] select-none"
        >
          “
        </div>
      )}

      {hasQuote && (
        <blockquote
          style={{
            color: theme.textPrimary,
            fontFamily: headingFont,
            fontSize: `${quoteFontSizePx}px`,
            fontStyle: block.fontStyle === 'italic' ? 'italic' : 'normal',
            fontWeight: isSerif ? 400 : 500,
            lineHeight: isSerif ? 1.38 : 1.45,
            textWrap: 'balance',
          }}
          className="whitespace-pre-line break-words"
        >
          {block.quote.trim()}
        </blockquote>
      )}

      {hasAttribution && (
        <figcaption
          style={{
            color: theme.textMuted,
            fontFamily: bodyFont,
          }}
          className="text-[12.5px] sm:text-[13px] tracking-[0.06em] break-words pt-0.5"
        >
          — {block.attribution!.trim()}
        </figcaption>
      )}
    </figure>
  );
}

function renderDividerBlock(
  block: DividerStoryBlock,
  ctx: SharedGalleryTileContext,
) {
  const { theme } = ctx;
  const resolvedColor =
    block.colorMode === 'accent'
      ? theme.decorativeAccent || theme.accent
      : block.colorMode === 'custom' && parseHexColor(block.customColor)
        ? block.customColor!
        : theme.textPrimary;
  const opacity = Math.max(0.1, Math.min(1, block.opacityPct / 100));

  const widthCss =
    block.width === 'narrow'
      ? '120px'
      : block.width === 'medium'
        ? '280px'
        : block.width === 'wide'
          ? '68%'
          : '100%';

  if (block.style === 'dots') {
    return (
      <div
        role="separator"
        aria-orientation="horizontal"
        style={{ opacity }}
        className="w-full flex items-center justify-center gap-3"
      >
        {[0, 1, 2].map((dot) => (
          <span
            key={dot}
            aria-hidden="true"
            style={{ backgroundColor: resolvedColor }}
            className="w-1.5 h-1.5 rounded-full"
          />
        ))}
      </div>
    );
  }

  if (block.style === 'diamond') {
    return (
      <div
        role="separator"
        aria-orientation="horizontal"
        style={{ maxWidth: widthCss, opacity }}
        className="w-full mx-auto flex items-center justify-center gap-3"
      >
        <span
          aria-hidden="true"
          style={{ backgroundColor: resolvedColor }}
          className="h-[1px] flex-1 max-w-[120px] opacity-60"
        />
        <span
          aria-hidden="true"
          style={{ backgroundColor: resolvedColor }}
          className="w-2 h-2 rotate-45 shrink-0"
        />
        <span
          aria-hidden="true"
          style={{ backgroundColor: resolvedColor }}
          className="h-[1px] flex-1 max-w-[120px] opacity-60"
        />
      </div>
    );
  }

  if (block.style === 'short-line') {
    const shortWidth =
      block.width === 'narrow'
        ? '48px'
        : block.width === 'medium'
          ? '84px'
          : block.width === 'wide'
            ? '148px'
            : '220px';
    return (
      <div role="separator" aria-orientation="horizontal" className="w-full flex justify-center">
        <span
          aria-hidden="true"
          style={{
            width: shortWidth,
            backgroundColor: resolvedColor,
            opacity,
          }}
          className="block h-[1px] rounded-full"
        />
      </div>
    );
  }

  // Thin full/proportional horizontal line
  return (
    <div role="separator" aria-orientation="horizontal" className="w-full flex justify-center">
      <span
        aria-hidden="true"
        style={{
          width: widthCss,
          maxWidth: '100%',
          backgroundColor: resolvedColor,
          opacity,
        }}
        className="block h-[1px]"
      />
    </div>
  );
}

function renderSpacerBlock(
  block: SpacerStoryBlock,
  ctx: SharedGalleryTileContext,
  isEditorInteractive: boolean,
) {
  const heightPx = resolveSpacerHeightPx(block, ctx.containerWidth);
  return (
    <div
      aria-hidden="true"
      data-spacer-height={heightPx}
      style={{ height: `${heightPx}px` }}
      className={`w-full relative ${
        isEditorInteractive
          ? 'flex items-center justify-center border border-dashed border-transparent group-hover/story:border-[#7020F8]/35 rounded-[8px] transition-colors'
          : ''
      }`}
    >
      {isEditorInteractive && (
        <span className="text-[10px] font-mono tabular-nums text-[#7020F8]/75 opacity-0 group-hover/story:opacity-100 transition-opacity select-none">
          Spacer · {heightPx}px
        </span>
      )}
    </div>
  );
}

interface NonPhotoStoryBlockViewProps {
  block: NonFeaturedStoryBlock;
  chapterNumber?: number;
  config: GalleryDesignConfig;
  ctx: SharedGalleryTileContext;
  isEditorInteractive: boolean;
  selectedBlockId?: string | null;
  onSelectInEditor?: (blockId: string) => void;
}

export function NonPhotoStoryBlockView({
  block,
  chapterNumber,
  config,
  ctx,
  isEditorInteractive,
  selectedBlockId,
  onSelectInEditor,
}: NonPhotoStoryBlockViewProps) {
  const isSelected = Boolean(isEditorInteractive && selectedBlockId === block.id);

  if (block.type === 'spacer') {
    return (
      <StoryMotionWrapper
        blockId={block.id}
        blockType="spacer"
        ctx={ctx}
        isEditorInteractive={isEditorInteractive}
        isSelectedInEditor={isSelected}
        onSelectInEditor={onSelectInEditor}
      >
        {renderSpacerBlock(block, ctx, isEditorInteractive)}
      </StoryMotionWrapper>
    );
  }

  const paddingTop = resolveStorySpacingPx(block.spacingTopPx, ctx.containerWidth);
  const paddingBottom = resolveStorySpacingPx(block.spacingBottomPx, ctx.containerWidth);

  let content: React.ReactNode = null;
  if (block.type === 'chapter-title') {
    content = renderChapterTitle(block, config, ctx, chapterNumber);
  } else if (block.type === 'personal-message') {
    content = renderPersonalMessage(block, config, ctx);
  } else if (block.type === 'quote') {
    content = renderQuoteBlock(block, config, ctx);
  } else if (block.type === 'divider') {
    content = renderDividerBlock(block, ctx);
  }

  if (!content && !isEditorInteractive) {
    return null;
  }

  return (
    <StoryMotionWrapper
      blockId={block.id}
      blockType={block.type}
      ctx={ctx}
      isEditorInteractive={isEditorInteractive}
      isSelectedInEditor={isSelected}
      onSelectInEditor={onSelectInEditor}
      style={{
        paddingTop: `${paddingTop}px`,
        paddingBottom: `${paddingBottom}px`,
      }}
    >
      {content || (
        <p
          style={{ color: ctx.theme.textMuted }}
          className="text-center text-[12px] italic opacity-60 py-2"
        >
          Empty {getStoryBlockTypeMeta(block.type).label.toLowerCase()} — click to add text
        </p>
      )}
    </StoryMotionWrapper>
  );
}

interface FeaturedPhotoStoryBlockViewProps {
  block: FeaturedPhotoStoryBlock;
  item: PublicGalleryMediaItem;
  globalIndex: number;
  config: GalleryDesignConfig;
  ctx: SharedGalleryTileContext;
  isEditorInteractive: boolean;
  selectedBlockId?: string | null;
  onSelectInEditor?: (blockId: string) => void;
}

export function FeaturedPhotoStoryBlockView({
  block,
  item,
  globalIndex,
  config,
  ctx,
  isEditorInteractive,
  selectedBlockId,
  onSelectInEditor,
}: FeaturedPhotoStoryBlockViewProps) {
  const { layoutSettings, containerWidth, theme, getEffectiveMediaItem, getItemAspectRatio } = ctx;
  const effectiveItem = getEffectiveMediaItem(item);
  const aspectRatio = getItemAspectRatio(effectiveItem);
  const frame = resolveFeaturedPhotoFrame(
    aspectRatio,
    block.width,
    block.alignment,
    layoutSettings.innerWidthPx,
    containerWidth,
  );
  const paddingTop = resolveStorySpacingPx(block.spacingTopPx, containerWidth);
  const paddingBottom = resolveStorySpacingPx(block.spacingBottomPx, containerWidth);
  const caption = block.caption?.trim() || '';
  const bodyFont = resolveGalleryFontFamily(config.bodyFont);
  const isSelected = Boolean(isEditorInteractive && selectedBlockId === block.id);
  const captionAlignClass =
    block.alignment === 'left'
      ? 'text-left'
      : block.alignment === 'right'
        ? 'text-right'
        : 'text-center';

  return (
    <StoryMotionWrapper
      blockId={block.id}
      blockType="featured-photo"
      ctx={ctx}
      isEditorInteractive={isEditorInteractive}
      isSelectedInEditor={isSelected}
      onSelectInEditor={onSelectInEditor}
      style={{
        paddingTop: `${paddingTop}px`,
        paddingBottom: `${paddingBottom}px`,
      }}
    >
      <div
        data-testid="story-featured-photo"
        data-featured-width={block.width}
        data-featured-align={block.alignment}
        data-featured-orientation={frame.isPortrait ? 'portrait' : 'landscape'}
        style={{ maxWidth: `${frame.maxWidthPx}px` }}
        className={`w-full ${frame.alignClass}`}
      >
        <GalleryTile
          item={effectiveItem}
          index={globalIndex}
          eventName={ctx.eventName}
          businessName={ctx.businessName}
          theme={theme}
          isFavorite={ctx.favoriteSet.has(item.id)}
          isSelected={ctx.selectedSet.has(item.id)}
          selectionMode={ctx.selectionMode}
          allowIndividualDownload={ctx.allowIndividualDownload}
          reducedMotion={ctx.reducedMotion}
          animatedIdsRef={ctx.animatedIdsRef}
          cornerRadiusPx={layoutSettings.cornerRadiusPx}
          borderWidthPx={layoutSettings.borderWidthPx}
          borderColor={layoutSettings.borderColor}
          shadowCss={layoutSettings.shadowCss}
          motion={ctx.motion}
          galleryReplayKey={ctx.galleryReplayKey}
          scrollRoot={ctx.scrollRoot}
          onOpen={ctx.onOpenTile}
          onToggleSelect={ctx.onToggleSelect}
          onToggleFavorite={ctx.onToggleFavorite}
          onDownloadSingle={ctx.onDownloadSingle}
          onNaturalDimensions={ctx.onNaturalDimensions}
        />

        {caption && (
          <p
            data-testid="story-featured-caption"
            style={{
              color: theme.textMuted,
              fontFamily: bodyFont,
            }}
            className={`mt-3 text-[13px] sm:text-[13.5px] leading-relaxed whitespace-pre-line break-words ${captionAlignClass}`}
          >
            {caption}
          </p>
        )}
      </div>
    </StoryMotionWrapper>
  );
}
