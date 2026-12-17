import React, { useMemo } from 'react';
import type {
  GalleryDesignConfig,
  GalleryLayoutMode,
  PublicGalleryMediaItem,
} from '../../types/gallery';
import { distributeMasonryColumns } from '../../utils/masonryLayout';
import { computeJustifiedRows } from '../../utils/galleryLayoutEngine';
import {
  computeVisibleChapterSequenceNumbers,
  resolveIsolatedJustifiedPhotoDimensions,
  type StoryGalleryRenderNode,
} from '../../utils/storytellingEngine';
import {
  EditorialGalleryView,
  SpotlightGalleryView,
  type SharedGalleryTileContext,
} from './EditorialSpotlightLayouts';
import { GalleryTile } from './GalleryTile';
import {
  FeaturedPhotoStoryBlockView,
  NonPhotoStoryBlockView,
} from './StoryBlockRenderer';

interface PhotoGroupLayoutViewProps {
  activeLayout: GalleryLayoutMode;
  entries: ReadonlyArray<{ item: PublicGalleryMediaItem; globalIndex: number }>;
  ctx: SharedGalleryTileContext;
}

/**
 * Renders a contiguous group of photographs between story blocks using the exact
 * selected gallery layout (Masonry, Uniform Grid, Justified, Minimal, Editorial,
 * Spotlight, or legacy Classic / Mosaic / Photostrip) while preserving every
 * photograph's true gallery sequence index for Lightbox and Slideshow navigation.
 */
function PhotoGroupLayoutView({ activeLayout, entries, ctx }: PhotoGroupLayoutViewProps) {
  const { layoutSettings, getEffectiveMediaItem, getItemAspectRatio, theme } = ctx;
  const { gapPx, cornerRadiusPx, columns } = layoutSettings;

  const rawItems = useMemo(() => entries.map((e) => e.item), [entries]);
  const globalIndices = useMemo(() => entries.map((e) => e.globalIndex), [entries]);

  const masonryColumns = useMemo(() => {
    if (activeLayout !== 'masonry' && activeLayout !== 'photostrip') return null;
    const effectiveCols = Math.min(columns, Math.max(1, entries.length));
    return distributeMasonryColumns(entries, effectiveCols, (entry) => {
      const ratio = getItemAspectRatio(entry.item);
      return 1 / ratio;
    });
  }, [activeLayout, entries, columns, getItemAspectRatio]);

  const justifiedRows = useMemo(() => {
    if (activeLayout !== 'justified') return null;
    return computeJustifiedRows(
      entries,
      layoutSettings.innerWidthPx,
      layoutSettings.justifiedRowHeightPx,
      gapPx,
      (entry) => getItemAspectRatio(entry.item),
    );
  }, [
    activeLayout,
    entries,
    layoutSettings.innerWidthPx,
    layoutSettings.justifiedRowHeightPx,
    gapPx,
    getItemAspectRatio,
  ]);

  const renderTile = (
    item: PublicGalleryMediaItem,
    globalIndex: number,
    extra?: {
      aspectRatioOverride?: string;
      forceContain?: boolean;
      imageFit?: 'fill' | 'fit';
      exactDimensions?: { widthPx: number; heightPx: number };
    },
  ) => (
    <GalleryTile
      key={item.id}
      item={getEffectiveMediaItem(item)}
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
      aspectRatioOverride={extra?.aspectRatioOverride}
      forceContain={extra?.forceContain}
      imageFit={extra?.imageFit}
      exactDimensions={extra?.exactDimensions}
      cornerRadiusPx={cornerRadiusPx}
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
  );

  if (activeLayout === 'editorial') {
    return (
      <EditorialGalleryView
        items={rawItems}
        ctx={ctx}
        globalIndices={globalIndices}
      />
    );
  }

  if (activeLayout === 'spotlight') {
    return (
      <SpotlightGalleryView
        items={rawItems}
        ctx={ctx}
        globalIndices={globalIndices}
      />
    );
  }

  if (activeLayout === 'masonry' || activeLayout === 'photostrip') {
    const cols = masonryColumns?.columns ?? [];
    return (
      <div
        data-testid="masonry-gallery-columns"
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${Math.max(1, cols.length)}, minmax(0, 1fr))`,
          gap: `${gapPx}px`,
          alignItems: 'start',
        }}
      >
        {cols.map((colItems, colIdx) => (
          <div
            key={`story-mcol-${colIdx}`}
            style={{ gap: `${gapPx}px` }}
            className="flex flex-col min-w-0"
          >
            {colItems.map(({ item: entry }) =>
              renderTile(entry.item, entry.globalIndex, {
                forceContain: activeLayout === 'photostrip' && Boolean(entry.item.isPhotostrip),
              }),
            )}
          </div>
        ))}
      </div>
    );
  }

  if (activeLayout === 'grid') {
    const effectiveCols = Math.min(columns, Math.max(1, entries.length));
    return (
      <div
        data-testid="uniform-gallery-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${effectiveCols}, minmax(0, 1fr))`,
          gap: `${gapPx}px`,
        }}
      >
        {entries.map(({ item, globalIndex }) =>
          renderTile(item, globalIndex, {
            aspectRatioOverride: layoutSettings.gridAspectRatioCss,
            imageFit: layoutSettings.gridImageFit,
          }),
        )}
      </div>
    );
  }

  if (activeLayout === 'justified' && justifiedRows) {
    // Phase 4C refinement: when storytelling isolates a single photograph between story blocks
    // in Justified layout, present it centered at a balanced, larger-than-row-height scale while
    // preserving exact aspect ratio and keeping manually Featured Photos more prominent.
    if (entries.length === 1) {
      const onlyEntry = entries[0];
      const effectiveItem = getEffectiveMediaItem(onlyEntry.item);
      const ratio = getItemAspectRatio(onlyEntry.item);
      const dims = resolveIsolatedJustifiedPhotoDimensions({
        aspectRatio: ratio,
        naturalWidth: effectiveItem.width,
        naturalHeight: effectiveItem.height,
        innerWidthPx: layoutSettings.innerWidthPx,
        containerWidth: ctx.containerWidth,
        targetRowHeightPx: layoutSettings.justifiedRowHeightPx,
      });

      return (
        <div
          data-testid="justified-gallery-grid"
          data-isolated-justified="true"
          className="flex flex-col w-full"
        >
          <div
            data-testid="justified-gallery-row"
            data-isolated-justified-row="true"
            data-incomplete-row="true"
            data-row-height={dims.heightPx}
            className="flex flex-nowrap items-center justify-center w-full"
          >
            {renderTile(onlyEntry.item, onlyEntry.globalIndex, {
              exactDimensions: { widthPx: dims.widthPx, heightPx: dims.heightPx },
            })}
          </div>
        </div>
      );
    }

    return (
      <div
        data-testid="justified-gallery-grid"
        style={{ gap: `${gapPx}px` }}
        className="flex flex-col w-full"
      >
        {justifiedRows.map((row, rowIdx) => (
          <div
            key={`story-jrow-${rowIdx}-${row.items[0]?.item.item.id ?? rowIdx}`}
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
              renderTile(entry.item, entry.globalIndex, {
                exactDimensions: { widthPx, heightPx },
              }),
            )}
          </div>
        ))}
      </div>
    );
  }

  if (activeLayout === 'minimal') {
    return (
      <div
        data-testid="minimal-gallery-stream"
        style={{
          maxWidth: `${layoutSettings.minimalMaxWidthPx}px`,
          gap: `${layoutSettings.minimalGapPx}px`,
        }}
        className="w-full mx-auto flex flex-col"
      >
        {entries.map(({ item, globalIndex }) => renderTile(item, globalIndex))}
      </div>
    );
  }

  if (activeLayout === 'classic') {
    const effectiveCols = Math.min(columns, Math.max(1, entries.length));
    return (
      <div
        data-testid="classic-gallery-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${effectiveCols}, minmax(0, 1fr))`,
          gap: `${gapPx}px`,
        }}
      >
        {entries.map(({ item, globalIndex }) =>
          renderTile(item, globalIndex, { aspectRatioOverride: '4 / 3' }),
        )}
      </div>
    );
  }

  // Mosaic fallback
  const effectiveCols = Math.min(columns, Math.max(1, entries.length));
  return (
    <div
      data-testid="mosaic-gallery-grid"
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${effectiveCols}, minmax(0, 1fr))`,
        gridAutoFlow: 'dense',
        gap: `${gapPx}px`,
      }}
    >
      {entries.map(({ item, globalIndex }, localIdx) => {
        const isFeaturedSpan = effectiveCols >= 3 && localIdx % 5 === 0;
        return (
          <div
            key={item.id}
            style={isFeaturedSpan ? { gridColumn: 'span 2 / span 2' } : undefined}
            className="min-w-0"
          >
            {renderTile(item, globalIndex, {
              aspectRatioOverride: isFeaturedSpan ? '8 / 5' : '4 / 5',
            })}
          </div>
        );
      })}
    </div>
  );
}

interface StorytellingGalleryStreamProps {
  nodes: readonly StoryGalleryRenderNode<PublicGalleryMediaItem>[];
  activeLayout: GalleryLayoutMode;
  config: GalleryDesignConfig;
  ctx: SharedGalleryTileContext;
  isEditorInteractive: boolean;
  selectedStoryBlockId?: string | null;
  onSelectStoryBlock?: (blockId: string) => void;
}

export function StorytellingGalleryStream({
  nodes,
  activeLayout,
  config,
  ctx,
  isEditorInteractive,
  selectedStoryBlockId,
  onSelectStoryBlock,
}: StorytellingGalleryStreamProps) {
  const { layoutSettings } = ctx;
  const groupGapPx =
    activeLayout === 'editorial'
      ? Math.min(layoutSettings.editorialSectionSpacingPx, 24)
      : activeLayout === 'spotlight'
        ? Math.min(layoutSettings.spotlightSpacingPx, 24)
        : Math.max(12, layoutSettings.gapPx);

  const chapterNumberByBlockId = useMemo(
    () => computeVisibleChapterSequenceNumbers(nodes),
    [nodes],
  );

  return (
    <div
      data-testid="storytelling-gallery-stream"
      style={{ gap: `${groupGapPx}px` }}
      className="flex flex-col w-full"
    >
      {nodes.map((node) => {
        if (node.kind === 'story-block') {
          return (
            <NonPhotoStoryBlockView
              key={node.id}
              block={node.block}
              chapterNumber={chapterNumberByBlockId.get(node.block.id)}
              config={config}
              ctx={ctx}
              isEditorInteractive={isEditorInteractive}
              selectedBlockId={selectedStoryBlockId}
              onSelectInEditor={onSelectStoryBlock}
            />
          );
        }

        if (node.kind === 'featured-photo') {
          return (
            <FeaturedPhotoStoryBlockView
              key={node.id}
              block={node.block}
              item={node.item}
              globalIndex={node.globalIndex}
              config={config}
              ctx={ctx}
              isEditorInteractive={isEditorInteractive}
              selectedBlockId={selectedStoryBlockId}
              onSelectInEditor={onSelectStoryBlock}
            />
          );
        }

        return (
          <div key={node.id} data-testid="story-photo-group" className="w-full">
            <PhotoGroupLayoutView
              activeLayout={activeLayout}
              entries={node.items}
              ctx={ctx}
            />
          </div>
        );
      })}
    </div>
  );
}
