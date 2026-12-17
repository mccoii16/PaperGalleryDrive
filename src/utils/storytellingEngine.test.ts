import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { GalleryDesignConfig, GalleryStorytellingConfig, StoryBlock } from '../types/gallery';
import {
  buildStoryGalleryStream,
  computeVisibleChapterSequenceNumbers,
  createDefaultStoryBlock,
  getSiblingsInPlacement,
  getStoryBlockSummaryText,
  getStoryPlacementBucketKey,
  getStoryPlacementLabel,
  isStoryBlockReferenceMissing,
  moveStoryBlockWithinPlacement,
  normalizeStoryBlock,
  normalizeStorytellingConfig,
  resolveChapterOverlineLabel,
  resolveFeaturedPhotoFrame,
  resolveIsolatedJustifiedPhotoDimensions,
  resolveSpacerHeightPx,
  resolveStorySpacingPx,
  sanitizeStoryPlainText,
  shouldRenderStorytelling,
  sortStoryBlocksForEditor,
  toRomanNumeral,
  updateStoryBlockPlacement,
} from './storytellingEngine';
import { buildEditorialCompositions, buildSpotlightSegments } from './editorialSpotlightEngine';
import { buildThemeConfigPatch } from './galleryThemes';

interface StubPhoto {
  id: string;
  filename: string;
  aspectRatio: number;
}

function makePhotos(count: number): StubPhoto[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `photo-${idx + 1}`,
    filename: `IMG_${String(idx + 1).padStart(4, '0')}.jpg`,
    aspectRatio: idx % 3 === 2 ? 0.67 : 1.5,
  }));
}

describe('storytellingEngine — normalization & sanitization', () => {
  it('defaults to disabled with empty blocks when missing or undefined', () => {
    assert.deepEqual(normalizeStorytellingConfig(undefined), { enabled: false, blocks: [] });
    assert.deepEqual(normalizeStorytellingConfig(null), { enabled: false, blocks: [] });
  });

  it('preserves saved blocks when storytelling is disabled', () => {
    const chapter = createDefaultStoryBlock('chapter-title', { id: 'ch-1', placement: 'start' });
    const normalized = normalizeStorytellingConfig({
      enabled: false,
      blocks: [chapter],
    });
    assert.equal(normalized.enabled, false);
    assert.equal(normalized.blocks.length, 1);
    assert.equal(normalized.blocks[0].id, 'ch-1');
  });

  it('sanitizes control characters and normalizes line endings while preserving newlines', () => {
    const cleaned = sanitizeStoryPlainText('Line 1\r\nLine\u0000 2\rLine\u0007 3', 100);
    assert.equal(cleaned, 'Line 1\nLine 2\nLine 3');
  });

  it('clamps numeric bounds, drops invalid block types, validates divider hex, and deduplicates IDs', () => {
    const raw = {
      enabled: true,
      blocks: [
        {
          id: 'dup-1',
          type: 'spacer',
          visible: true,
          placement: 'start',
          order: 0,
          desktopHeightPx: 999,
          mobileHeightPx: 1,
          autoScaleMobile: false,
        },
        {
          id: 'dup-1',
          type: 'divider',
          visible: true,
          placement: 'end',
          order: 0,
          style: 'diamond',
          width: 'wide',
          colorMode: 'custom',
          customColor: 'not-a-hex',
          opacityPct: 2,
          spacingTopPx: -10,
          spacingBottomPx: 999,
        },
        {
          id: 'invalid-1',
          type: 'video-embed',
          visible: true,
          placement: 'start',
          order: 0,
        },
        {
          id: 'div-valid',
          type: 'divider',
          visible: true,
          placement: 'end',
          order: 1,
          style: 'line',
          width: 'full',
          colorMode: 'custom',
          customColor: '#7C3AED',
          opacityPct: 60,
        },
      ],
    } as unknown as GalleryStorytellingConfig;

    const normalized = normalizeStorytellingConfig(raw);
    assert.equal(normalized.blocks.length, 3);

    const spacer = normalized.blocks[0];
    assert.equal(spacer.type, 'spacer');
    if (spacer.type === 'spacer') {
      assert.equal(spacer.desktopHeightPx, 200);
      assert.equal(spacer.mobileHeightPx, 8);
      assert.equal(spacer.autoScaleMobile, false);
    }

    const dupDivider = normalized.blocks[1];
    assert.notEqual(dupDivider.id, 'dup-1');
    assert.equal(dupDivider.type, 'divider');
    if (dupDivider.type === 'divider') {
      assert.equal(dupDivider.customColor, undefined);
      assert.equal(dupDivider.opacityPct, 10);
      assert.equal(dupDivider.spacingTopPx, 0);
      assert.equal(dupDivider.spacingBottomPx, 120);
    }

    const validDivider = normalized.blocks[2];
    if (validDivider.type === 'divider') {
      assert.equal(validDivider.customColor, '#7C3AED');
    }

    assert.equal(normalizeStoryBlock(null), null);
  });
});

describe('storytellingEngine — activation gating (shouldRenderStorytelling)', () => {
  const activeConfig: Pick<GalleryDesignConfig, 'designVersion' | 'storytelling'> = {
    designVersion: 2,
    storytelling: {
      enabled: true,
      blocks: [createDefaultStoryBlock('chapter-title', { id: 'ch-1', placement: 'start' })],
    },
  };

  it('activates only in Studio v2, enabled, All Photos, curated Gallery order, no search, and >= 1 visible block', () => {
    assert.equal(
      shouldRenderStorytelling({
        config: activeConfig,
        activeCollection: 'all',
        sortBy: 'order',
        searchQuery: '',
      }),
      true,
    );
  });

  it('pauses when filtering by collection, favorites, sort order, search query, Classic mode, or hidden blocks', () => {
    assert.equal(
      shouldRenderStorytelling({
        config: activeConfig,
        activeCollection: 'ceremony',
        sortBy: 'order',
      }),
      false,
    );
    assert.equal(
      shouldRenderStorytelling({
        config: activeConfig,
        activeCollection: 'favorites',
        sortBy: 'order',
      }),
      false,
    );
    assert.equal(
      shouldRenderStorytelling({
        config: activeConfig,
        activeCollection: 'all',
        sortBy: 'newest',
      }),
      false,
    );
    assert.equal(
      shouldRenderStorytelling({
        config: activeConfig,
        activeCollection: 'all',
        sortBy: 'order',
        searchQuery: 'bride',
      }),
      false,
    );
    assert.equal(
      shouldRenderStorytelling({
        config: { ...activeConfig, designVersion: 1 },
        activeCollection: 'all',
        sortBy: 'order',
      }),
      false,
    );
    assert.equal(
      shouldRenderStorytelling({
        config: {
          designVersion: 2,
          storytelling: {
            enabled: true,
            blocks: [{ ...activeConfig.storytelling!.blocks[0], visible: false }],
          },
        },
        activeCollection: 'all',
        sortBy: 'order',
      }),
      false,
    );
  });
});

describe('storytellingEngine — stream partitioning, placements, and photo invariants', () => {
  it('interleaves all 6 block types while rendering every photo strictly once with exact globalIndex', () => {
    const photos = makePhotos(6);
    const availableIds = new Set(photos.map((p) => p.id));

    const blocks: StoryBlock[] = [
      { ...createDefaultStoryBlock('personal-message', { id: 'start-msg', placement: 'start' }), order: 1 },
      { ...createDefaultStoryBlock('chapter-title', { id: 'start-ch', placement: 'start' }), order: 0 },
      createDefaultStoryBlock('featured-photo', { id: 'feat-1', targetMediaId: 'photo-1' }),
      createDefaultStoryBlock('featured-photo', { id: 'feat-1-dup', targetMediaId: 'photo-1' }), // duplicate should be ignored
      createDefaultStoryBlock('divider', { id: 'before-4-div', placement: 'before-photo', targetMediaId: 'photo-4' }),
      createDefaultStoryBlock('quote', { id: 'after-4-quote', placement: 'after-photo', targetMediaId: 'photo-4' }),
      createDefaultStoryBlock('spacer', { id: 'end-spacer', placement: 'end' }),
      { ...createDefaultStoryBlock('quote', { id: 'hidden-quote', placement: 'start' }), visible: false },
      createDefaultStoryBlock('chapter-title', {
        id: 'missing-ref',
        placement: 'before-photo',
        targetMediaId: 'deleted-photo-99',
      }),
    ];

    const nodes = buildStoryGalleryStream(photos, availableIds, false, {
      enabled: true,
      blocks,
    });

    // Verify start blocks respected order (start-ch before start-msg)
    assert.equal(nodes[0].kind, 'story-block');
    assert.equal(nodes[0].id, 'start-ch');
    assert.equal(nodes[1].kind, 'story-block');
    assert.equal(nodes[1].id, 'start-msg');

    // Photo #1 rendered strictly once as featured-photo
    assert.equal(nodes[2].kind, 'featured-photo');
    if (nodes[2].kind === 'featured-photo') {
      assert.equal(nodes[2].item.id, 'photo-1');
      assert.equal(nodes[2].globalIndex, 0);
    }

    // Collect every rendered photo across photo-group and featured-photo nodes
    const seenPhotos: Array<{ id: string; globalIndex: number }> = [];
    const seenBlockIds: string[] = [];
    for (const node of nodes) {
      if (node.kind === 'featured-photo') {
        seenPhotos.push({ id: node.item.id, globalIndex: node.globalIndex });
        seenBlockIds.push(node.block.id);
      } else if (node.kind === 'photo-group') {
        for (const entry of node.items) {
          seenPhotos.push({ id: entry.item.id, globalIndex: entry.globalIndex });
        }
      } else {
        seenBlockIds.push(node.block.id);
      }
    }

    assert.deepEqual(
      seenPhotos,
      photos.map((p, i) => ({ id: p.id, globalIndex: i })),
    );

    // Hidden, broken-reference, and duplicate featured blocks excluded from guest stream
    assert.equal(seenBlockIds.includes('hidden-quote'), false);
    assert.equal(seenBlockIds.includes('missing-ref'), false);
    assert.equal(seenBlockIds.includes('feat-1-dup'), false);
    assert.equal(seenBlockIds.includes('before-4-div'), true);
    assert.equal(seenBlockIds.includes('after-4-quote'), true);
    assert.equal(nodes[nodes.length - 1].id, 'end-spacer');
  });

  it('defers end-of-gallery blocks while pagination hasMoreMedia is true', () => {
    const allPhotos = makePhotos(6);
    const availableIds = new Set(allPhotos.map((p) => p.id));
    const pageOne = allPhotos.slice(0, 3);
    const config: GalleryStorytellingConfig = {
      enabled: true,
      blocks: [createDefaultStoryBlock('quote', { id: 'end-q', placement: 'end' })],
    };

    const pagedNodes = buildStoryGalleryStream(pageOne, availableIds, true, config);
    assert.equal(
      pagedNodes.some((n) => n.id === 'end-q'),
      false,
    );

    const fullNodes = buildStoryGalleryStream(allPhotos, availableIds, false, config);
    assert.equal(fullNodes[fullNodes.length - 1].id, 'end-q');
  });

  it('returns a single normal photo-group when storytelling is disabled', () => {
    const photos = makePhotos(4);
    const availableIds = new Set(photos.map((p) => p.id));
    const nodes = buildStoryGalleryStream(photos, availableIds, false, {
      enabled: false,
      blocks: [createDefaultStoryBlock('chapter-title', { id: 'ch-1', placement: 'start' })],
    });
    assert.equal(nodes.length, 1);
    assert.equal(nodes[0].kind, 'photo-group');
    if (nodes[0].kind === 'photo-group') {
      assert.equal(nodes[0].items.length, 4);
    }
  });
});

describe('storytellingEngine — editor ordering, movement, and missing-photo detection', () => {
  it('moves blocks up/down within the same placement bucket and ignores out-of-bounds moves', () => {
    const b1 = { ...createDefaultStoryBlock('chapter-title', { id: 'b1', placement: 'start' }), order: 0 };
    const b2 = { ...createDefaultStoryBlock('personal-message', { id: 'b2', placement: 'start' }), order: 1 };
    const b3 = { ...createDefaultStoryBlock('divider', { id: 'b3', placement: 'start' }), order: 2 };
    const endBlock = { ...createDefaultStoryBlock('quote', { id: 'e1', placement: 'end' }), order: 0 };

    const initial = [b1, b2, b3, endBlock];
    assert.equal(getStoryPlacementBucketKey(b1), 'start');
    assert.equal(getSiblingsInPlacement(initial, 'b2').length, 3);

    // Move b2 up -> [b2, b1, b3]
    const movedUp = moveStoryBlockWithinPlacement(initial, 'b2', 'up');
    assert.deepEqual(
      getSiblingsInPlacement(movedUp, 'b2').map((b) => b.id),
      ['b2', 'b1', 'b3'],
    );

    // Boundary move up on b2 is a no-op
    const stillTop = moveStoryBlockWithinPlacement(movedUp, 'b2', 'up');
    assert.deepEqual(
      getSiblingsInPlacement(stillTop, 'b2').map((b) => b.id),
      ['b2', 'b1', 'b3'],
    );

    // Move b2 down -> [b1, b2, b3]
    const movedDown = moveStoryBlockWithinPlacement(movedUp, 'b2', 'down');
    assert.deepEqual(
      getSiblingsInPlacement(movedDown, 'b2').map((b) => b.id),
      ['b1', 'b2', 'b3'],
    );
  });

  it('updates block placement, assigns next bucket order, and sorts editor list in natural gallery order', () => {
    const mediaIds = ['photo-1', 'photo-2', 'photo-3'];
    const endQ = createDefaultStoryBlock('quote', { id: 'end-q', placement: 'end' });
    const after2 = createDefaultStoryBlock('divider', {
      id: 'after-2',
      placement: 'after-photo',
      targetMediaId: 'photo-2',
    });
    const feat1 = createDefaultStoryBlock('featured-photo', { id: 'feat-1', targetMediaId: 'photo-1' });
    const before1 = createDefaultStoryBlock('chapter-title', {
      id: 'before-1',
      placement: 'before-photo',
      targetMediaId: 'photo-1',
    });
    const startCh = createDefaultStoryBlock('chapter-title', { id: 'start-ch', placement: 'start' });
    const broken = createDefaultStoryBlock('personal-message', {
      id: 'broken',
      placement: 'before-photo',
      targetMediaId: 'deleted-photo',
    });

    const sorted = sortStoryBlocksForEditor([endQ, after2, feat1, before1, startCh, broken], mediaIds);
    assert.deepEqual(
      sorted.map((b) => b.id),
      ['start-ch', 'before-1', 'feat-1', 'after-2', 'end-q', 'broken'],
    );

    const available = new Set(mediaIds);
    assert.equal(isStoryBlockReferenceMissing(broken, available), true);
    assert.equal(isStoryBlockReferenceMissing(feat1, available), false);
    assert.equal(isStoryBlockReferenceMissing(startCh, available), false);

    // Reassign broken block to end
    const reassigned = updateStoryBlockPlacement(sorted, 'broken', 'end');
    const updatedBroken = reassigned.find((b) => b.id === 'broken')!;
    assert.equal(updatedBroken.placement, 'end');
    assert.equal(updatedBroken.targetMediaId, undefined);
    assert.equal(updatedBroken.order, 1);

    const indexMap = new Map(mediaIds.map((id, i) => [id, i]));
    const nameMap = new Map([['photo-1', 'Ceremony_01.jpg']]);
    assert.equal(getStoryPlacementLabel(feat1, indexMap), 'In place · Photo #1');
    assert.equal(getStoryBlockSummaryText(feat1, nameMap), 'Ceremony_01.jpg');
  });
});

describe('storytellingEngine — Spotlight priority, responsive sizing, and theme preservation', () => {
  it('avoids duplicate Spotlight emphasis right after a manually Featured Photo #1', () => {
    const photos = makePhotos(8);
    // Suppose photo-1 (globalIndex 0) was rendered as a manual Featured Photo,
    // so the next photo-group contains photos 2..8 (globalIndex 1..7)
    const groupItems = photos.slice(1).map((item, idx) => ({ item, globalIndex: idx + 1 }));
    const segments = buildSpotlightSegments(
      groupItems.map((entry) => entry.item),
      (item) => item.aspectRatio,
      {
        frequency: 4,
        startWithSpotlight: true,
        alignment: 'center',
        getGlobalIndex: (localIdx) => groupItems[localIdx].globalIndex,
      },
    );

    // First segment should be supporting (global indices 1, 2, 3), NOT spotlight!
    assert.equal(segments[0].kind, 'supporting');
    if (segments[0].kind === 'supporting') {
      assert.deepEqual(
        segments[0].items.map((x) => x.index),
        [1, 2, 3],
      );
    }
    // Next segment is spotlight at global index 4 (Photo #5)
    assert.equal(segments[1].kind, 'spotlight');
    if (segments[1].kind === 'spotlight') {
      assert.equal(segments[1].index, 4);
    }

    // Editorial compositions also preserve exact global indices
    const editorialBlocks = buildEditorialCompositions(
      groupItems.map((entry) => entry.item),
      (item) => item.aspectRatio,
      {
        style: 'balanced',
        emphasis: 'moderate',
        imageDisplay: 'preserve',
        containerWidth: 1200,
        getGlobalIndex: (localIdx) => groupItems[localIdx].globalIndex,
      },
    );
    const flatEditorialIndices = editorialBlocks.flatMap((block) => block.items.map((it) => it.index));
    assert.deepEqual(flatEditorialIndices, [1, 2, 3, 4, 5, 6, 7]);
  });

  it('scales spacing, spacer heights, and featured photo frames responsively', () => {
    assert.equal(resolveStorySpacingPx(60, 1280), 60);
    assert.equal(resolveStorySpacingPx(60, 800), 48);
    assert.equal(resolveStorySpacingPx(60, 390), 35);

    const autoSpacer = createDefaultStoryBlock('spacer', { id: 'sp-1' });
    if (autoSpacer.type === 'spacer') {
      assert.equal(resolveSpacerHeightPx(autoSpacer, 1280), 64);
      assert.equal(resolveSpacerHeightPx(autoSpacer, 390), 32);

      const explicitSpacer = { ...autoSpacer, desktopHeightPx: 120, mobileHeightPx: 20, autoScaleMobile: false };
      assert.equal(resolveSpacerHeightPx(explicitSpacer, 390), 20);
    }

    const landscape85 = resolveFeaturedPhotoFrame(1.5, '85', 'left', 1000, 1280);
    assert.equal(landscape85.maxWidthPx, 850);
    assert.equal(landscape85.alignClass, 'mr-auto');
    assert.equal(landscape85.isPortrait, false);

    const portraitCap = resolveFeaturedPhotoFrame(0.66, 'full', 'right', 1200, 1280);
    assert.equal(portraitCap.isPortrait, true);
    assert.ok(portraitCap.maxWidthPx < 600, 'Portrait featured photo height must be capped gracefully');
    assert.equal(portraitCap.alignClass, 'ml-auto');

    const mobileFrame = resolveFeaturedPhotoFrame(1.5, '70', 'right', 360, 390);
    assert.equal(mobileFrame.maxWidthPx, 360);
    assert.equal(mobileFrame.alignClass, 'mx-auto');
  });

  it('preserves saved storytelling configuration when applying a theme preset', () => {
    const baseConfig = {
      designVersion: 2,
      layout: 'masonry',
      storytelling: {
        enabled: true,
        blocks: [createDefaultStoryBlock('chapter-title', { id: 'keep-me', placement: 'start' })],
      },
    } as GalleryDesignConfig;
    const { patch } = buildThemeConfigPatch(baseConfig, 'noir', 'full');
    assert.equal('storytelling' in patch, false);
    const merged: GalleryDesignConfig = { ...baseConfig, ...patch };
    assert.equal(merged.storytelling?.enabled, true);
    assert.equal(merged.storytelling?.blocks[0].id, 'keep-me');
  });
});

describe('storytellingEngine — Phase 4C refinements (isolated Justified photo & automatic chapter numbering)', () => {
  it('sizes isolated single Justified photos larger than normal rows, preserves aspect ratio, stays subordinate to Featured Photos, and avoids low-res upscaling', () => {
    // High-res landscape photo (3:2) in 1200px inner width with 260px target row height
    const landscape = resolveIsolatedJustifiedPhotoDimensions({
      aspectRatio: 1.5,
      naturalWidth: 2400,
      naturalHeight: 1600,
      innerWidthPx: 1200,
      containerWidth: 1280,
      targetRowHeightPx: 260,
    });
    assert.ok(landscape.heightPx > 260, 'Isolated Justified photo should be noticeably taller than standard row height');
    const featuredLarge = resolveFeaturedPhotoFrame(1.5, '85', 'center', 1200, 1280);
    assert.ok(
      landscape.widthPx < featuredLarge.maxWidthPx,
      'Isolated Justified photo must remain visually subordinate to a Featured Photo',
    );
    const renderedRatio = landscape.widthPx / landscape.heightPx;
    assert.ok(Math.abs(renderedRatio - 1.5) < 0.03, 'Exact aspect ratio must be preserved');

    // Portrait photo (2:3) stays tall and balanced without extreme vertical stretch
    const portrait = resolveIsolatedJustifiedPhotoDimensions({
      aspectRatio: 2 / 3,
      naturalWidth: 1600,
      naturalHeight: 2400,
      innerWidthPx: 1200,
      containerWidth: 1280,
      targetRowHeightPx: 260,
    });
    assert.ok(portrait.heightPx > 260);
    assert.ok(Math.abs(portrait.widthPx / portrait.heightPx - 2 / 3) < 0.03);

    // Low-resolution source protection: 420x280 image must not upscale excessively (capped at 1.2x)
    const lowRes = resolveIsolatedJustifiedPhotoDimensions({
      aspectRatio: 1.5,
      naturalWidth: 420,
      naturalHeight: 280,
      innerWidthPx: 1200,
      containerWidth: 1280,
      targetRowHeightPx: 260,
    });
    assert.ok(lowRes.widthPx <= Math.round(420 * 1.2) + 2, 'Low-resolution photo must not be excessively upscaled');
    assert.ok(Math.abs(lowRes.widthPx / lowRes.heightPx - 1.5) < 0.03);
  });

  it('automatically numbers visible chapters dynamically across Roman, Numeric, Custom, and Hidden modes', () => {
    assert.equal(toRomanNumeral(1), 'I');
    assert.equal(toRomanNumeral(4), 'IV');
    assert.equal(toRomanNumeral(9), 'IX');
    assert.equal(toRomanNumeral(14), 'XIV');

    const ch1 = createDefaultStoryBlock('chapter-title', { id: 'ch-1', placement: 'start' });
    const ch2 = {
      ...createDefaultStoryBlock('chapter-title', {
        id: 'ch-2',
        placement: 'before-photo',
        targetMediaId: 'photo-3',
      }),
      numberingMode: 'numeric' as const,
    };
    const ch3 = {
      ...createDefaultStoryBlock('chapter-title', {
        id: 'ch-3',
        placement: 'before-photo',
        targetMediaId: 'photo-5',
      }),
      numberingMode: 'roman' as const,
    };
    const chCustom = {
      ...createDefaultStoryBlock('chapter-title', {
        id: 'ch-custom',
        placement: 'end',
      }),
      numberingMode: 'custom' as const,
      overline: 'EPILOGUE',
    };
    const chHiddenLabel = {
      ...createDefaultStoryBlock('chapter-title', {
        id: 'ch-nolabel',
        placement: 'end',
      }),
      numberingMode: 'hidden' as const,
    };

    const photos = makePhotos(6);
    const availableIds = new Set(photos.map((p) => p.id));
    const stream = buildStoryGalleryStream(photos, availableIds, false, {
      enabled: true,
      blocks: [ch1, ch2, ch3, chCustom, chHiddenLabel],
    });
    const seq = computeVisibleChapterSequenceNumbers(stream);

    assert.equal(seq.get('ch-1'), 1);
    assert.equal(seq.get('ch-2'), 2);
    assert.equal(seq.get('ch-3'), 3);
    assert.equal(seq.get('ch-custom'), 4);
    assert.equal(seq.has('ch-nolabel'), false);

    if (ch1.type === 'chapter-title') {
      assert.equal(resolveChapterOverlineLabel(ch1, seq.get('ch-1')), 'Chapter I');
    }
    if (ch2.type === 'chapter-title') {
      assert.equal(resolveChapterOverlineLabel(ch2, seq.get('ch-2')), 'Chapter 2');
    }
    if (ch3.type === 'chapter-title') {
      assert.equal(resolveChapterOverlineLabel(ch3, seq.get('ch-3')), 'Chapter III');
    }
    if (chCustom.type === 'chapter-title') {
      assert.equal(resolveChapterOverlineLabel(chCustom, seq.get('ch-custom')), 'EPILOGUE');
    }
    if (chHiddenLabel.type === 'chapter-title') {
      assert.equal(resolveChapterOverlineLabel(chHiddenLabel, seq.get('ch-nolabel')), null);
    }

    // Hiding Chapter 2 automatically renumbers Chapter 3 from III -> II
    const streamWithCh2Hidden = buildStoryGalleryStream(photos, availableIds, false, {
      enabled: true,
      blocks: [ch1, { ...ch2, visible: false }, ch3],
    });
    const renumberedSeq = computeVisibleChapterSequenceNumbers(streamWithCh2Hidden);
    assert.equal(renumberedSeq.has('ch-2'), false);
    assert.equal(renumberedSeq.get('ch-3'), 2);
    if (ch3.type === 'chapter-title') {
      assert.equal(resolveChapterOverlineLabel(ch3, renumberedSeq.get('ch-3')), 'Chapter II');
    }

    // Legacy chapter with explicit custom overline and NO numberingMode preserves custom label
    const legacy = normalizeStoryBlock({
      id: 'legacy-ch',
      type: 'chapter-title',
      visible: true,
      placement: 'start',
      order: 0,
      overline: 'MORNING PREP',
      title: 'Getting Ready',
      alignment: 'center',
      titleSize: 'medium',
      spacingTopPx: 48,
      spacingBottomPx: 28,
    });
    assert.ok(legacy && legacy.type === 'chapter-title');
    if (legacy && legacy.type === 'chapter-title') {
      assert.equal(legacy.numberingMode, 'custom');
      assert.equal(resolveChapterOverlineLabel(legacy, 1), 'MORNING PREP');
    }
  });
});

