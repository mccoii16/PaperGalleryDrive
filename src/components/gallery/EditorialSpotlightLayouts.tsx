import React, { useMemo } from 'react';
import type { PublicGalleryMediaItem } from '../../types/gallery';
import type { ResolvedGalleryTheme } from '../../utils/galleryGridUtils';
import type { ResolvedGalleryMotion } from '../../utils/galleryMotion';
import { distributeMasonryColumns } from '../../utils/masonryLayout';
import {
  computeJustifiedRows,
  type EffectiveGalleryLayoutSettings,
} from '../../utils/galleryLayoutEngine';
import {
  buildEditorialCompositions,
  buildSpotlightSegments,
  resolveSpotlightFrameLayout,
  type EditorialCompositionBlock,
  type SpotlightSupportingSegment,
} from '../../utils/editorialSpotlightEngine';
import { GalleryTile } from './GalleryTile';

export interface SharedGalleryTileContext {
  eventName: string;
  businessName: string;
  theme: ResolvedGalleryTheme;
  favoriteSet: Set<string>;
  selectedSet: Set<string>;
  selectionMode: boolean;
  allowIndividualDownload: boolean;
  reducedMotion: boolean;
  animatedIdsRef: React.MutableRefObject<Set<string>>;
  motion: ResolvedGalleryMotion;
  galleryReplayKey: number;
  scrollRoot: HTMLElement | null;
  layoutSettings: EffectiveGalleryLayoutSettings;
  containerWidth: number;
  getEffectiveMediaItem: (item: PublicGalleryMediaItem) => PublicGalleryMediaItem;
  getItemAspectRatio: (item: PublicGalleryMediaItem) => number;
  onOpenTile: (index: number, originRect: DOMRect | null) => void;
  onToggleSelect: (mediaId: string) => void;
  onToggleFavorite?: (mediaId: string) => void;
  onDownloadSingle?: (item: PublicGalleryMediaItem) => Promise<void> | void;
  onNaturalDimensions: (mediaId: string, width: number, height: number) => void;
}

function renderSharedTile(
  ctx: SharedGalleryTileContext,
  item: PublicGalleryMediaItem,
  index: number,
  extra?: {
    aspectRatioOverride?: string;
    imageFit?: 'fill' | 'fit';
    exactDimensions?: { widthPx: number; heightPx: number };
    fillHeight?: boolean;
  },
) {
  const effectiveItem = ctx.getEffectiveMediaItem(item);
  return (
    <GalleryTile
      key={item.id}
      item={effectiveItem}
      index={index}
      eventName={ctx.eventName}
      businessName={ctx.businessName}
      theme={ctx.theme}
      isFavorite={ctx.favoriteSet.has(item.id)}
      isSelected={ctx.selectedSet.has(item.id)}
      selectionMode={ctx.selectionMode}
      allowIndividualDownload={ctx.allowIndividualDownload}
      reducedMotion={ctx.reducedMotion}
      animatedIdsRef={ctx.animatedIdsRef}
      aspectRatioOverride={extra?.aspectRatioOverride}
      imageFit={extra?.imageFit}
      exactDimensions={extra?.exactDimensions}
      fillHeight={extra?.fillHeight}
      cornerRadiusPx={ctx.layoutSettings.cornerRadiusPx}
      borderWidthPx={ctx.layoutSettings.borderWidthPx}
      borderColor={ctx.layoutSettings.borderColor}
      shadowCss={ctx.layoutSettings.shadowCss}
      motion={ctx.motion}
      galleryReplayKey={ctx.galleryReplayKey}
      scrollRoot={ctx.scrollRoot}
      onOpen={ctx.onOpenTile}
      onToggleSelect={ctx.onToggleSelect}
      onToggleFavorite={ctx.onToggleFavorite}
      onDownloadSingle={ctx.onDownloadSingle}
      onNaturalDimensions={ctx.onNaturalDimensions}
    />
  );
}

interface EditorialGalleryViewProps {
  items: PublicGalleryMediaItem[];
  ctx: SharedGalleryTileContext;
  globalIndices?: readonly number[];
}

export function EditorialGalleryView({ items, ctx, globalIndices }: EditorialGalleryViewProps) {
  const { layoutSettings, containerWidth, getItemAspectRatio } = ctx;
  const { normalizedConfig, gapPx, editorialSectionSpacingPx } = layoutSettings;
  const isMobile = containerWidth < 640;
  const isFill = normalizedConfig.editorialImageDisplay === 'fill';

  const blocks = useMemo(
    () =>
      buildEditorialCompositions(items, (item) => getItemAspectRatio(item), {
        style: normalizedConfig.editorialStyle,
        emphasis: normalizedConfig.editorialEmphasis,
        imageDisplay: normalizedConfig.editorialImageDisplay,
        containerWidth,
        getGlobalIndex: globalIndices
          ? (localIndex) => globalIndices[localIndex] ?? localIndex
          : undefined,
      }),
    [
      items,
      getItemAspectRatio,
      normalizedConfig.editorialStyle,
      normalizedConfig.editorialEmphasis,
      normalizedConfig.editorialImageDisplay,
      containerWidth,
      globalIndices,
    ],
  );

  const renderBlock = (block: EditorialCompositionBlock<PublicGalleryMediaItem>) => {
    // 1. FULL-WIDTH (or centered solo portrait)
    if (block.pattern === 'full-width' || block.items.length === 1) {
      const entry = block.items[0];
      const maxWidthCss = block.isSoloPortrait
        ? isMobile
          ? '100%'
          : 'min(680px, 68%)'
        : '100%';
      const fillRatio =
        !isFill
          ? undefined
          : block.isSoloPortrait
            ? '4 / 5'
            : normalizedConfig.editorialEmphasis === 'dramatic'
              ? '16 / 9'
              : '16 / 10';
      return (
        <div
          key={block.id}
          data-testid="editorial-composition-block"
          data-editorial-pattern="full-width"
          data-emphasis-side={block.emphasisSide}
          style={{ maxWidth: maxWidthCss }}
          className="w-full mx-auto"
        >
          {renderSharedTile(ctx, entry.item, entry.index, {
            aspectRatioOverride: fillRatio,
          })}
        </div>
      );
    }

    // 2. LANDSCAPE + TWO SUPPORTING BELOW
    if (block.pattern === 'landscape-plus-two' && block.items.length === 3) {
      const [lead, left, right] = block.items;
      const pairBothPortrait = left.aspectRatio < 0.92 && right.aspectRatio < 0.92;
      const pairFillRatio = isFill ? (pairBothPortrait ? '4 / 5' : '4 / 3') : undefined;
      return (
        <div
          key={block.id}
          data-testid="editorial-composition-block"
          data-editorial-pattern="landscape-plus-two"
          data-emphasis-side={block.emphasisSide}
          style={{ gap: `${gapPx}px` }}
          className="flex flex-col w-full"
        >
          <div className="w-full">
            {renderSharedTile(ctx, lead.item, lead.index, {
              aspectRatioOverride: isFill ? '16 / 10' : undefined,
            })}
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: `${gapPx}px`,
              alignItems: isFill ? 'stretch' : 'center',
            }}
          >
            <div className="min-w-0">
              {renderSharedTile(ctx, left.item, left.index, {
                aspectRatioOverride: pairFillRatio,
              })}
            </div>
            <div className="min-w-0">
              {renderSharedTile(ctx, right.item, right.index, {
                aspectRatioOverride: pairFillRatio,
              })}
            </div>
          </div>
        </div>
      );
    }

    // 3. PORTRAIT BESIDE TWO STACKED
    if (block.pattern === 'portrait-beside-two' && block.items.length === 3) {
      const [lead, stackTop, stackBottom] = block.items;

      // Mobile adapts cleanly to hero portrait on top + crisp 2-column pair below
      if (isMobile) {
        return (
          <div
            key={block.id}
            data-testid="editorial-composition-block"
            data-editorial-pattern="portrait-beside-two"
            data-emphasis-side={block.emphasisSide}
            style={{ gap: `${gapPx}px` }}
            className="flex flex-col w-full"
          >
            <div className="w-full">
              {renderSharedTile(ctx, lead.item, lead.index, {
                aspectRatioOverride: isFill ? '4 / 5' : undefined,
              })}
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: `${gapPx}px`,
                alignItems: isFill ? 'stretch' : 'center',
              }}
            >
              <div className="min-w-0">
                {renderSharedTile(ctx, stackTop.item, stackTop.index, {
                  aspectRatioOverride: isFill ? '4 / 5' : undefined,
                })}
              </div>
              <div className="min-w-0">
                {renderSharedTile(ctx, stackBottom.item, stackBottom.index, {
                  aspectRatioOverride: isFill ? '4 / 5' : undefined,
                })}
              </div>
            </div>
          </div>
        );
      }

      const leadFr = Math.round(block.primaryColumnFraction * 1000);
      const stackFr = 1000 - leadFr;
      const isRight = block.emphasisSide === 'right';
      const gridCols = isRight
        ? `minmax(0, ${stackFr}fr) minmax(0, ${leadFr}fr)`
        : `minmax(0, ${leadFr}fr) minmax(0, ${stackFr}fr)`;

      if (isFill) {
        return (
          <div
            key={block.id}
            data-testid="editorial-composition-block"
            data-editorial-pattern="portrait-beside-two"
            data-emphasis-side={block.emphasisSide}
            style={{
              display: 'grid',
              gridTemplateColumns: gridCols,
              gridTemplateRows: 'repeat(2, minmax(0, 1fr))',
              gap: `${gapPx}px`,
            }}
            className="w-full"
          >
            <div
              style={{
                gridColumn: isRight ? 2 : 1,
                gridRow: '1 / span 2',
              }}
              className="min-w-0 min-h-0"
            >
              {renderSharedTile(ctx, lead.item, lead.index, {
                fillHeight: true,
              })}
            </div>
            <div
              style={{
                gridColumn: isRight ? 1 : 2,
                gridRow: 1,
              }}
              className="min-w-0"
            >
              {renderSharedTile(ctx, stackTop.item, stackTop.index, {
                aspectRatioOverride: '4 / 3',
              })}
            </div>
            <div
              style={{
                gridColumn: isRight ? 1 : 2,
                gridRow: 2,
              }}
              className="min-w-0"
            >
              {renderSharedTile(ctx, stackBottom.item, stackBottom.index, {
                aspectRatioOverride: '4 / 3',
              })}
            </div>
          </div>
        );
      }

      // Preserve Original Ratio: mathematically harmonized columns with zero cropping
      return (
        <div
          key={block.id}
          data-testid="editorial-composition-block"
          data-editorial-pattern="portrait-beside-two"
          data-emphasis-side={block.emphasisSide}
          style={{
            display: 'grid',
            gridTemplateColumns: gridCols,
            gap: `${gapPx}px`,
            alignItems: 'center',
          }}
          className="w-full"
        >
          <div
            style={{ order: isRight ? 2 : 1 }}
            className="min-w-0"
          >
            {renderSharedTile(ctx, lead.item, lead.index)}
          </div>
          <div
            style={{ order: isRight ? 1 : 2, gap: `${gapPx}px` }}
            className="flex flex-col min-w-0"
          >
            {renderSharedTile(ctx, stackTop.item, stackTop.index)}
            {renderSharedTile(ctx, stackBottom.item, stackBottom.index)}
          </div>
        </div>
      );
    }

    // 4. TWO-THIRDS SPLIT (Alternating left/right visual emphasis)
    if (block.pattern === 'two-thirds-split' && block.items.length === 2) {
      const [first, second] = block.items;

      if (isMobile) {
        const bothPortrait = first.aspectRatio < 0.95 && second.aspectRatio < 0.95;
        return (
          <div
            key={block.id}
            data-testid="editorial-composition-block"
            data-editorial-pattern="two-thirds-split"
            data-emphasis-side={block.emphasisSide}
            style={{
              display: 'grid',
              gridTemplateColumns: bothPortrait ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)',
              gap: `${gapPx}px`,
              alignItems: isFill ? 'stretch' : 'center',
            }}
            className="w-full"
          >
            <div className="min-w-0">
              {renderSharedTile(ctx, first.item, first.index, {
                aspectRatioOverride: isFill ? (bothPortrait ? '4 / 5' : '4 / 3') : undefined,
              })}
            </div>
            <div className="min-w-0">
              {renderSharedTile(ctx, second.item, second.index, {
                aspectRatioOverride: isFill ? (bothPortrait ? '4 / 5' : '4 / 3') : undefined,
              })}
            </div>
          </div>
        );
      }

      const wideFr = Math.round(block.primaryColumnFraction * 1000);
      const narrowFr = 1000 - wideFr;
      const isRight = block.emphasisSide === 'right';
      // Keep strict sequential left-to-right reading order (first on left, second on right)
      // while alternating which side carries the wider visual column
      const gridCols = isRight
        ? `minmax(0, ${narrowFr}fr) minmax(0, ${wideFr}fr)`
        : `minmax(0, ${wideFr}fr) minmax(0, ${narrowFr}fr)`;

      if (isFill) {
        return (
          <div
            key={block.id}
            data-testid="editorial-composition-block"
            data-editorial-pattern="two-thirds-split"
            data-emphasis-side={block.emphasisSide}
            style={{
              display: 'grid',
              gridTemplateColumns: gridCols,
              gap: `${gapPx}px`,
              alignItems: 'stretch',
            }}
            className="w-full"
          >
            <div className="min-w-0 min-h-0">
              {renderSharedTile(ctx, first.item, first.index, {
                aspectRatioOverride: isRight ? undefined : '4 / 3',
                fillHeight: isRight,
              })}
            </div>
            <div className="min-w-0 min-h-0">
              {renderSharedTile(ctx, second.item, second.index, {
                aspectRatioOverride: isRight ? '4 / 3' : undefined,
                fillHeight: !isRight,
              })}
            </div>
          </div>
        );
      }

      return (
        <div
          key={block.id}
          data-testid="editorial-composition-block"
          data-editorial-pattern="two-thirds-split"
          data-emphasis-side={block.emphasisSide}
          style={{
            display: 'grid',
            gridTemplateColumns: gridCols,
            gap: `${gapPx}px`,
            alignItems: 'center',
          }}
          className="w-full"
        >
          <div className="min-w-0">{renderSharedTile(ctx, first.item, first.index)}</div>
          <div className="min-w-0">{renderSharedTile(ctx, second.item, second.index)}</div>
        </div>
      );
    }

    // 5. SIDE-BY-SIDE COMPLEMENTARY PAIR
    const [left, right] = block.items;
    const bothWide = left.aspectRatio >= 1.65 && right.aspectRatio >= 1.65;
    const bothPortrait = left.aspectRatio < 0.92 && right.aspectRatio < 0.92;
    const pairFillRatio = isFill ? (bothPortrait ? '4 / 5' : '4 / 3') : undefined;
    const cols = isMobile && bothWide ? 1 : 2;

    return (
      <div
        key={block.id}
        data-testid="editorial-composition-block"
        data-editorial-pattern="side-by-side-pair"
        data-emphasis-side={block.emphasisSide}
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gap: `${gapPx}px`,
          alignItems: isFill ? 'stretch' : 'center',
        }}
        className="w-full"
      >
        <div className="min-w-0">
          {renderSharedTile(ctx, left.item, left.index, {
            aspectRatioOverride: pairFillRatio,
          })}
        </div>
        {right && (
          <div className="min-w-0">
            {renderSharedTile(ctx, right.item, right.index, {
              aspectRatioOverride: pairFillRatio,
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      data-testid="editorial-gallery-grid"
      data-editorial-style={normalizedConfig.editorialStyle}
      data-editorial-emphasis={normalizedConfig.editorialEmphasis}
      data-editorial-display={normalizedConfig.editorialImageDisplay}
      data-editorial-blocks={blocks.length}
      style={{ gap: `${editorialSectionSpacingPx}px` }}
      className="flex flex-col w-full"
    >
      {blocks.map(renderBlock)}
    </div>
  );
}

interface SpotlightSupportingGroupViewProps {
  group: SpotlightSupportingSegment<PublicGalleryMediaItem>;
  ctx: SharedGalleryTileContext;
}

function SpotlightSupportingGroupView({ group, ctx }: SpotlightSupportingGroupViewProps) {
  const { layoutSettings } = ctx;
  const {
    normalizedConfig,
    gapPx,
    spotlightSupportingColumns,
    gridAspectRatioCss,
    gridImageFit,
    innerWidthPx,
    justifiedRowHeightPx,
  } = layoutSettings;

  const supportingLayout = normalizedConfig.spotlightSupportingLayout;

  const masonryColumns = useMemo(() => {
    if (supportingLayout !== 'masonry') return null;
    const effectiveCols = Math.min(spotlightSupportingColumns, Math.max(1, group.items.length));
    return distributeMasonryColumns(group.items, effectiveCols, (entry) => 1 / entry.aspectRatio);
  }, [supportingLayout, group.items, spotlightSupportingColumns]);

  const justifiedRows = useMemo(() => {
    if (supportingLayout !== 'justified') return null;
    return computeJustifiedRows(
      group.items,
      innerWidthPx,
      justifiedRowHeightPx,
      gapPx,
      (entry) => entry.aspectRatio,
    );
  }, [supportingLayout, group.items, innerWidthPx, justifiedRowHeightPx, gapPx]);

  if (supportingLayout === 'grid') {
    const effectiveCols = Math.min(spotlightSupportingColumns, Math.max(1, group.items.length));
    return (
      <div
        data-testid="spotlight-supporting-group"
        data-supporting-layout="grid"
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${effectiveCols}, minmax(0, 1fr))`,
          gap: `${gapPx}px`,
        }}
        className="w-full"
      >
        {group.items.map(({ item, index }) =>
          renderSharedTile(ctx, item, index, {
            aspectRatioOverride: gridAspectRatioCss,
            imageFit: gridImageFit,
          }),
        )}
      </div>
    );
  }

  if (supportingLayout === 'justified' && justifiedRows) {
    return (
      <div
        data-testid="spotlight-supporting-group"
        data-supporting-layout="justified"
        style={{ gap: `${gapPx}px` }}
        className="flex flex-col w-full"
      >
        {justifiedRows.map((row, rowIdx) => (
          <div
            key={`${group.id}-jrow-${rowIdx}`}
            data-testid="justified-gallery-row"
            data-incomplete-row={row.isIncompleteFinalRow ? 'true' : 'false'}
            data-row-height={row.heightPx}
            style={{ gap: `${gapPx}px` }}
            className={`flex flex-nowrap items-stretch ${
              justifiedRows.length === 1 && row.isIncompleteFinalRow
                ? 'justify-center'
                : 'justify-start'
            }`}
          >
            {row.items.map(({ item: entry, widthPx, heightPx }) =>
              renderSharedTile(ctx, entry.item, entry.index, {
                exactDimensions: { widthPx, heightPx },
              }),
            )}
          </div>
        ))}
      </div>
    );
  }

  // Default: Masonry supporting layout (reusing canonical shortest-column balancer)
  const columns = masonryColumns?.columns ?? [];
  return (
    <div
      data-testid="spotlight-supporting-group"
      data-supporting-layout="masonry"
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${Math.max(1, columns.length)}, minmax(0, 1fr))`,
        gap: `${gapPx}px`,
        alignItems: 'start',
      }}
      className="w-full"
    >
      {columns.map((colItems, colIdx) => (
        <div
          key={`${group.id}-mcol-${colIdx}`}
          style={{ gap: `${gapPx}px` }}
          className="flex flex-col min-w-0"
        >
          {colItems.map(({ item: entry }) => renderSharedTile(ctx, entry.item, entry.index))}
        </div>
      ))}
    </div>
  );
}

interface SpotlightGalleryViewProps {
  items: PublicGalleryMediaItem[];
  ctx: SharedGalleryTileContext;
  globalIndices?: readonly number[];
}

export function SpotlightGalleryView({ items, ctx, globalIndices }: SpotlightGalleryViewProps) {
  const { layoutSettings, containerWidth, getItemAspectRatio } = ctx;
  const { normalizedConfig, innerWidthPx, spotlightSpacingPx } = layoutSettings;

  const segments = useMemo(
    () =>
      buildSpotlightSegments(items, (item) => getItemAspectRatio(item), {
        frequency: normalizedConfig.spotlightFrequency,
        startWithSpotlight: normalizedConfig.spotlightStartWithSpotlight,
        alignment: normalizedConfig.spotlightAlignment,
        getGlobalIndex: globalIndices
          ? (localIndex) => globalIndices[localIndex] ?? localIndex
          : undefined,
      }),
    [
      items,
      getItemAspectRatio,
      normalizedConfig.spotlightFrequency,
      normalizedConfig.spotlightStartWithSpotlight,
      normalizedConfig.spotlightAlignment,
      globalIndices,
    ],
  );

  return (
    <div
      data-testid="spotlight-gallery-grid"
      data-spotlight-frequency={normalizedConfig.spotlightFrequency}
      data-spotlight-width={normalizedConfig.spotlightWidth}
      data-spotlight-alignment={normalizedConfig.spotlightAlignment}
      data-spotlight-supporting={normalizedConfig.spotlightSupportingLayout}
      data-spotlight-start={normalizedConfig.spotlightStartWithSpotlight ? 'true' : 'false'}
      style={{ gap: `${spotlightSpacingPx}px` }}
      className="flex flex-col w-full"
    >
      {segments.map((segment) => {
        if (segment.kind === 'spotlight') {
          const frame = resolveSpotlightFrameLayout(
            segment,
            normalizedConfig.spotlightWidth,
            innerWidthPx,
            containerWidth,
          );
          return (
            <div
              key={segment.id}
              data-testid="spotlight-feature-item"
              data-spotlight-index={segment.spotlightIndex}
              data-spotlight-orientation={segment.isPortrait ? 'portrait' : 'landscape'}
              data-spotlight-resolved-align={segment.resolvedAlignment}
              className="w-full"
            >
              <div
                style={{ maxWidth: `${frame.maxWidthPx}px` }}
                className={`w-full ${frame.alignClass}`}
              >
                {renderSharedTile(ctx, segment.item, segment.index)}
              </div>
            </div>
          );
        }

        return (
          <SpotlightSupportingGroupView
            key={segment.id}
            group={segment}
            ctx={ctx}
          />
        );
      })}
    </div>
  );
}
