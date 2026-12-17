import type {
  ChapterTitleStoryBlock,
  DividerStoryBlock,
  FeaturedPhotoStoryBlock,
  GalleryDesignConfig,
  GalleryStorytellingConfig,
  PersonalMessageStoryBlock,
  QuoteStoryBlock,
  SpacerStoryBlock,
  StoryBlock,
  StoryBlockType,
  StoryChapterNumberingMode,
  StoryChapterSize,
  StoryDividerStyle,
  StoryDividerWidth,
  StoryFeaturedWidth,
  StoryMessageWidth,
  StoryPlacementAnchor,
  StoryTextAlignment,
  StoryTextSize,
} from '../types/gallery';
import { isStudioDesignActive, parseHexColor } from './galleryDesignStudio';
import type { GallerySortOption } from './galleryGridUtils';

export interface StoryBlockTypeMeta {
  type: StoryBlockType;
  label: string;
  shortLabel: string;
  description: string;
}

export const STORY_BLOCK_TYPE_OPTIONS: readonly StoryBlockTypeMeta[] = [
  {
    type: 'featured-photo',
    label: 'Featured Photo',
    shortLabel: 'Featured',
    description: 'Showcase a chosen gallery photograph prominently in sequence.',
  },
  {
    type: 'chapter-title',
    label: 'Chapter Title',
    shortLabel: 'Chapter',
    description: 'Introduce a new part of the day with refined editorial headings.',
  },
  {
    type: 'personal-message',
    label: 'Personal Message',
    shortLabel: 'Message',
    description: 'Share a note, thank-you, or story in clean plain typography.',
  },
  {
    type: 'quote',
    label: 'Quote Block',
    shortLabel: 'Quote',
    description: 'Highlight vows, a toast, or meaningful words with generous space.',
  },
  {
    type: 'divider',
    label: 'Divider',
    shortLabel: 'Divider',
    description: 'Add a quiet horizontal rule, dots, or minimal ornament.',
  },
  {
    type: 'spacer',
    label: 'Spacer',
    shortLabel: 'Spacer',
    description: 'Create intentional vertical breathing room between moments.',
  },
] as const;

export const STORY_PLACEMENT_OPTIONS: ReadonlyArray<{
  value: StoryPlacementAnchor;
  label: string;
  description: string;
}> = [
  { value: 'start', label: 'Beginning of gallery', description: 'Appears above the first photograph' },
  { value: 'before-photo', label: 'Before a photo', description: 'Appears directly before a chosen photograph' },
  { value: 'after-photo', label: 'After a photo', description: 'Appears directly after a chosen photograph' },
  { value: 'end', label: 'End of gallery', description: 'Appears after the final photograph' },
] as const;

export const STORY_FEATURED_WIDTH_OPTIONS: ReadonlyArray<{
  value: StoryFeaturedWidth;
  label: string;
}> = [
  { value: 'full', label: 'Full' },
  { value: '85', label: '85%' },
  { value: '70', label: '70%' },
] as const;

export const STORY_ALIGNMENT_OPTIONS: ReadonlyArray<{
  value: StoryTextAlignment;
  label: string;
}> = [
  { value: 'left', label: 'Left' },
  { value: 'center', label: 'Center' },
  { value: 'right', label: 'Right' },
] as const;

export const STORY_CHAPTER_SIZE_OPTIONS: ReadonlyArray<{
  value: StoryChapterSize;
  label: string;
}> = [
  { value: 'sm', label: 'Small' },
  { value: 'md', label: 'Medium' },
  { value: 'lg', label: 'Large' },
  { value: 'display', label: 'Display' },
] as const;

export const STORY_CHAPTER_NUMBERING_OPTIONS: ReadonlyArray<{
  value: StoryChapterNumberingMode;
  label: string;
}> = [
  { value: 'roman', label: 'Roman (I, II)' },
  { value: 'numeric', label: 'Number (1, 2)' },
  { value: 'custom', label: 'Custom' },
  { value: 'hidden', label: 'Hidden' },
] as const;

export const STORY_MESSAGE_WIDTH_OPTIONS: ReadonlyArray<{
  value: StoryMessageWidth;
  label: string;
}> = [
  { value: 'narrow', label: 'Narrow' },
  { value: 'medium', label: 'Medium' },
  { value: 'wide', label: 'Wide' },
] as const;

export const STORY_TEXT_SIZE_OPTIONS: ReadonlyArray<{
  value: StoryTextSize;
  label: string;
}> = [
  { value: 'sm', label: 'Small' },
  { value: 'md', label: 'Medium' },
  { value: 'lg', label: 'Large' },
] as const;

export const STORY_DIVIDER_STYLE_OPTIONS: ReadonlyArray<{
  value: StoryDividerStyle;
  label: string;
}> = [
  { value: 'line', label: 'Thin line' },
  { value: 'short-line', label: 'Short line' },
  { value: 'dots', label: 'Three dots' },
  { value: 'diamond', label: 'Diamond' },
] as const;

export const STORY_DIVIDER_WIDTH_OPTIONS: ReadonlyArray<{
  value: StoryDividerWidth;
  label: string;
}> = [
  { value: 'narrow', label: 'Narrow' },
  { value: 'medium', label: 'Medium' },
  { value: 'wide', label: 'Wide' },
  { value: 'full', label: 'Full' },
] as const;

const VALID_PLACEMENTS: ReadonlySet<string> = new Set([
  'start',
  'before-photo',
  'after-photo',
  'end',
]);
const VALID_ALIGNMENTS: ReadonlySet<string> = new Set(['left', 'center', 'right']);
const VALID_FEATURED_WIDTHS: ReadonlySet<string> = new Set(['full', '85', '70']);
const VALID_CHAPTER_SIZES: ReadonlySet<string> = new Set(['sm', 'md', 'lg', 'display']);
const VALID_CHAPTER_NUMBERING_MODES: ReadonlySet<string> = new Set([
  'roman',
  'numeric',
  'custom',
  'hidden',
]);
const VALID_MESSAGE_WIDTHS: ReadonlySet<string> = new Set(['narrow', 'medium', 'wide']);
const VALID_TEXT_SIZES: ReadonlySet<string> = new Set(['sm', 'md', 'lg']);
const VALID_DIVIDER_STYLES: ReadonlySet<string> = new Set(['line', 'short-line', 'dots', 'diamond']);
const VALID_DIVIDER_WIDTHS: ReadonlySet<string> = new Set(['narrow', 'medium', 'wide', 'full']);

/**
 * Converts a positive integer (1..3999) into uppercase Roman numerals (I, II, III, IV...).
 */
export function toRomanNumeral(num: number): string {
  const n = Math.max(1, Math.min(3999, Math.floor(num)));
  const table: ReadonlyArray<[number, string]> = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let remaining = n;
  let result = '';
  for (const [value, symbol] of table) {
    while (remaining >= value) {
      result += symbol;
      remaining -= value;
    }
  }
  return result;
}

function clampInt(raw: unknown, min: number, max: number, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, Math.round(raw)));
}

/**
 * Sanitizes plain text fields: strips null bytes and control chars (except newlines/tabs),
 * normalizes line endings, and bounds length to keep gallery documents compact.
 */
export function sanitizeStoryPlainText(raw: unknown, maxLength: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .slice(0, maxLength);
}

function sanitizeOptionalId(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim().slice(0, 128);
  return trimmed.length > 0 ? trimmed : undefined;
}

export function generateStoryBlockId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `sb-${Date.now().toString(36)}-${rand}`;
}

export function getStoryBlockTypeMeta(type: StoryBlockType): StoryBlockTypeMeta {
  return (
    STORY_BLOCK_TYPE_OPTIONS.find((opt) => opt.type === type) || STORY_BLOCK_TYPE_OPTIONS[1]
  );
}

/**
 * Normalizes and validates a single StoryBlock, returning null if malformed.
 */
export function normalizeStoryBlock(raw: unknown, fallbackOrder = 0): StoryBlock | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, unknown>;
  const id = sanitizeOptionalId(src.id) || `sb-legacy-${fallbackOrder}`;
  const visible = src.visible !== false;
  const order = clampInt(src.order, 0, 10000, fallbackOrder);
  const rawPlacement = typeof src.placement === 'string' && VALID_PLACEMENTS.has(src.placement)
    ? (src.placement as StoryPlacementAnchor)
    : 'start';
  const targetMediaId = sanitizeOptionalId(src.targetMediaId);

  switch (src.type) {
    case 'featured-photo': {
      const width: StoryFeaturedWidth =
        typeof src.width === 'string' && VALID_FEATURED_WIDTHS.has(src.width)
          ? (src.width as StoryFeaturedWidth)
          : '85';
      const alignment: StoryTextAlignment =
        typeof src.alignment === 'string' && VALID_ALIGNMENTS.has(src.alignment)
          ? (src.alignment as StoryTextAlignment)
          : 'center';
      const caption = sanitizeStoryPlainText(src.caption, 280);
      return {
        id,
        type: 'featured-photo',
        visible,
        placement: 'before-photo',
        targetMediaId: targetMediaId || '',
        order,
        width,
        alignment,
        caption: caption || undefined,
        spacingTopPx: clampInt(src.spacingTopPx, 0, 120, 24),
        spacingBottomPx: clampInt(src.spacingBottomPx, 0, 120, 24),
      };
    }

    case 'chapter-title': {
      const alignment: StoryTextAlignment =
        typeof src.alignment === 'string' && VALID_ALIGNMENTS.has(src.alignment)
          ? (src.alignment as StoryTextAlignment)
          : 'center';
      const size: StoryChapterSize =
        typeof src.size === 'string' && VALID_CHAPTER_SIZES.has(src.size)
          ? (src.size as StoryChapterSize)
          : 'lg';
      const overline = sanitizeStoryPlainText(src.overline, 80);
      const title = sanitizeStoryPlainText(src.title, 160);
      const subtitle = sanitizeStoryPlainText(src.subtitle, 320);
      const numberingMode: StoryChapterNumberingMode =
        typeof src.numberingMode === 'string' && VALID_CHAPTER_NUMBERING_MODES.has(src.numberingMode)
          ? (src.numberingMode as StoryChapterNumberingMode)
          : overline.trim().length > 0
            ? 'custom'
            : 'roman';
      return {
        id,
        type: 'chapter-title',
        visible,
        placement: rawPlacement,
        targetMediaId:
          rawPlacement === 'before-photo' || rawPlacement === 'after-photo'
            ? targetMediaId
            : undefined,
        order,
        numberingMode,
        overline: overline || undefined,
        title,
        subtitle: subtitle || undefined,
        alignment,
        size,
        showDecorativeLine: src.showDecorativeLine !== false,
        spacingTopPx: clampInt(src.spacingTopPx, 0, 160, 48),
        spacingBottomPx: clampInt(src.spacingBottomPx, 0, 160, 24),
      };
    }

    case 'personal-message': {
      const alignment: StoryTextAlignment =
        typeof src.alignment === 'string' && VALID_ALIGNMENTS.has(src.alignment)
          ? (src.alignment as StoryTextAlignment)
          : 'center';
      const containerWidth: StoryMessageWidth =
        typeof src.containerWidth === 'string' && VALID_MESSAGE_WIDTHS.has(src.containerWidth)
          ? (src.containerWidth as StoryMessageWidth)
          : 'medium';
      const textSize: StoryTextSize =
        typeof src.textSize === 'string' && VALID_TEXT_SIZES.has(src.textSize)
          ? (src.textSize as StoryTextSize)
          : 'md';
      const heading = sanitizeStoryPlainText(src.heading, 140);
      const body = sanitizeStoryPlainText(src.body, 2000);
      return {
        id,
        type: 'personal-message',
        visible,
        placement: rawPlacement,
        targetMediaId:
          rawPlacement === 'before-photo' || rawPlacement === 'after-photo'
            ? targetMediaId
            : undefined,
        order,
        heading: heading || undefined,
        body,
        alignment,
        containerWidth,
        textSize,
        spacingTopPx: clampInt(src.spacingTopPx, 0, 160, 36),
        spacingBottomPx: clampInt(src.spacingBottomPx, 0, 160, 36),
      };
    }

    case 'quote': {
      const alignment: StoryTextAlignment =
        typeof src.alignment === 'string' && VALID_ALIGNMENTS.has(src.alignment)
          ? (src.alignment as StoryTextAlignment)
          : 'center';
      const textSize: StoryTextSize =
        typeof src.textSize === 'string' && VALID_TEXT_SIZES.has(src.textSize)
          ? (src.textSize as StoryTextSize)
          : 'md';
      const fontStyle: 'regular' | 'italic' = src.fontStyle === 'regular' ? 'regular' : 'italic';
      const quote = sanitizeStoryPlainText(src.quote, 800);
      const attribution = sanitizeStoryPlainText(src.attribution, 140);
      return {
        id,
        type: 'quote',
        visible,
        placement: rawPlacement,
        targetMediaId:
          rawPlacement === 'before-photo' || rawPlacement === 'after-photo'
            ? targetMediaId
            : undefined,
        order,
        quote,
        attribution: attribution || undefined,
        fontStyle,
        showQuoteMarks: src.showQuoteMarks !== false,
        alignment,
        textSize,
        spacingTopPx: clampInt(src.spacingTopPx, 0, 160, 40),
        spacingBottomPx: clampInt(src.spacingBottomPx, 0, 160, 40),
      };
    }

    case 'divider': {
      const style: StoryDividerStyle =
        typeof src.style === 'string' && VALID_DIVIDER_STYLES.has(src.style)
          ? (src.style as StoryDividerStyle)
          : 'short-line';
      const width: StoryDividerWidth =
        typeof src.width === 'string' && VALID_DIVIDER_WIDTHS.has(src.width)
          ? (src.width as StoryDividerWidth)
          : 'medium';
      const colorMode: 'theme' | 'accent' | 'custom' =
        src.colorMode === 'accent' || src.colorMode === 'custom' ? src.colorMode : 'theme';
      const rawCustomColor = typeof src.customColor === 'string' ? src.customColor.trim() : '';
      const customColor = parseHexColor(rawCustomColor) ? rawCustomColor : undefined;
      return {
        id,
        type: 'divider',
        visible,
        placement: rawPlacement,
        targetMediaId:
          rawPlacement === 'before-photo' || rawPlacement === 'after-photo'
            ? targetMediaId
            : undefined,
        order,
        style,
        width,
        colorMode,
        customColor,
        opacityPct: clampInt(src.opacityPct, 10, 100, 45),
        spacingTopPx: clampInt(src.spacingTopPx, 0, 120, 28),
        spacingBottomPx: clampInt(src.spacingBottomPx, 0, 120, 28),
      };
    }

    case 'spacer': {
      const desktopHeightPx = clampInt(src.desktopHeightPx, 16, 200, 64);
      const mobileHeightPx = clampInt(src.mobileHeightPx, 8, 100, 32);
      return {
        id,
        type: 'spacer',
        visible,
        placement: rawPlacement,
        targetMediaId:
          rawPlacement === 'before-photo' || rawPlacement === 'after-photo'
            ? targetMediaId
            : undefined,
        order,
        desktopHeightPx,
        mobileHeightPx,
        autoScaleMobile: src.autoScaleMobile !== false,
      };
    }

    default:
      return null;
  }
}

export function normalizeStorytellingConfig(
  raw?: GalleryStorytellingConfig | null,
): GalleryStorytellingConfig {
  if (!raw || typeof raw !== 'object') {
    return { enabled: false, blocks: [] };
  }
  const seenIds = new Set<string>();
  const blocks: StoryBlock[] = [];
  if (Array.isArray(raw.blocks)) {
    raw.blocks.forEach((entry, idx) => {
      const normalized = normalizeStoryBlock(entry, idx);
      if (!normalized) return;
      if (seenIds.has(normalized.id)) {
        normalized.id = `${normalized.id}-${idx}`;
      }
      seenIds.add(normalized.id);
      blocks.push(normalized);
    });
  }
  return {
    enabled: raw.enabled === true,
    blocks,
  };
}

/**
 * Storytelling renders ONLY in the default "All Photos" view using the photographer's
 * curated gallery ordering, and only when Studio Design & Storytelling are both active.
 * Filtering by collection, favorites, search, or guest sort pauses storytelling cleanly.
 */
export function shouldRenderStorytelling(params: {
  config: Pick<GalleryDesignConfig, 'designVersion' | 'storytelling'>;
  activeCollection: string;
  sortBy: GallerySortOption;
  searchQuery?: string;
}): boolean {
  if (!isStudioDesignActive(params.config)) return false;
  if (!params.config.storytelling?.enabled) return false;
  if (params.activeCollection !== 'all') return false;
  if (params.sortBy !== 'order') return false;
  if (params.searchQuery && params.searchQuery.trim().length > 0) return false;
  const normalized = normalizeStorytellingConfig(params.config.storytelling);
  return normalized.blocks.some((b) => b.visible);
}

/**
 * Returns a deterministic placement bucket identifier so multiple blocks sharing
 * the same placement can be predictably ordered and reordered with Move Up / Move Down.
 */
export function getStoryPlacementBucketKey(block: StoryBlock): string {
  if (block.type === 'featured-photo') {
    return `featured:${block.targetMediaId || ''}`;
  }
  if (block.placement === 'before-photo' || block.placement === 'after-photo') {
    return `${block.placement}:${block.targetMediaId || ''}`;
  }
  return block.placement;
}

export function getNextOrderForBucket(
  blocks: readonly StoryBlock[],
  bucketKey: string,
): number {
  let maxOrder = -1;
  for (const block of blocks) {
    if (getStoryPlacementBucketKey(block) === bucketKey) {
      maxOrder = Math.max(maxOrder, block.order);
    }
  }
  return maxOrder + 1;
}

export function createDefaultStoryBlock(
  type: StoryBlockType,
  options: {
    existingBlocks?: readonly StoryBlock[];
    placement?: StoryPlacementAnchor;
    targetMediaId?: string;
    id?: string;
  } = {},
): StoryBlock {
  const id = options.id || generateStoryBlockId();
  const existing = options.existingBlocks || [];
  const placement: StoryPlacementAnchor =
    type === 'featured-photo'
      ? 'before-photo'
      : options.placement || (options.targetMediaId ? 'before-photo' : 'start');
  const targetMediaId =
    type === 'featured-photo' || placement === 'before-photo' || placement === 'after-photo'
      ? options.targetMediaId || ''
      : undefined;

  const bucketKey =
    type === 'featured-photo'
      ? `featured:${targetMediaId || ''}`
      : placement === 'before-photo' || placement === 'after-photo'
        ? `${placement}:${targetMediaId || ''}`
        : placement;
  const order = getNextOrderForBucket(existing, bucketKey);

  switch (type) {
    case 'featured-photo': {
      const block: FeaturedPhotoStoryBlock = {
        id,
        type: 'featured-photo',
        visible: true,
        placement: 'before-photo',
        targetMediaId: targetMediaId || '',
        order,
        width: '85',
        alignment: 'center',
        caption: '',
        spacingTopPx: 24,
        spacingBottomPx: 24,
      };
      return block;
    }

    case 'chapter-title': {
      const block: ChapterTitleStoryBlock = {
        id,
        type: 'chapter-title',
        visible: true,
        placement,
        targetMediaId,
        order,
        numberingMode: 'roman',
        overline: '',
        title: 'The Quiet Beginning',
        subtitle: 'Morning light and timeless details before the celebration.',
        alignment: 'center',
        size: 'lg',
        showDecorativeLine: true,
        spacingTopPx: 48,
        spacingBottomPx: 24,
      };
      return block;
    }

    case 'personal-message': {
      const block: PersonalMessageStoryBlock = {
        id,
        type: 'personal-message',
        visible: true,
        placement,
        targetMediaId,
        order,
        heading: 'A note from the celebration',
        body: 'Thank you for gathering with us and filling this day with warmth, laughter, and unforgettable memories.',
        alignment: 'center',
        containerWidth: 'medium',
        textSize: 'md',
        spacingTopPx: 36,
        spacingBottomPx: 36,
      };
      return block;
    }

    case 'quote': {
      const block: QuoteStoryBlock = {
        id,
        type: 'quote',
        visible: true,
        placement,
        targetMediaId,
        order,
        quote: 'Here is to the quiet moments we never want to forget.',
        attribution: '',
        fontStyle: 'italic',
        showQuoteMarks: true,
        alignment: 'center',
        textSize: 'md',
        spacingTopPx: 40,
        spacingBottomPx: 40,
      };
      return block;
    }

    case 'divider': {
      const block: DividerStoryBlock = {
        id,
        type: 'divider',
        visible: true,
        placement,
        targetMediaId,
        order,
        style: 'short-line',
        width: 'medium',
        colorMode: 'theme',
        opacityPct: 45,
        spacingTopPx: 28,
        spacingBottomPx: 28,
      };
      return block;
    }

    case 'spacer': {
      const block: SpacerStoryBlock = {
        id,
        type: 'spacer',
        visible: true,
        placement,
        targetMediaId,
        order,
        desktopHeightPx: 64,
        mobileHeightPx: 32,
        autoScaleMobile: true,
      };
      return block;
    }
  }
}

/**
 * Checks whether a story block depends on a photograph ID that is currently unavailable
 * (deleted or hidden from the public gallery).
 */
export function isStoryBlockReferenceMissing(
  block: StoryBlock,
  availableMediaIds: ReadonlySet<string>,
): boolean {
  if (block.type === 'featured-photo') {
    return !block.targetMediaId || !availableMediaIds.has(block.targetMediaId);
  }
  if (block.placement === 'before-photo' || block.placement === 'after-photo') {
    return !block.targetMediaId || !availableMediaIds.has(block.targetMediaId);
  }
  return false;
}

/**
 * Returns all blocks sharing the same placement bucket as `blockId`, sorted by deterministic order.
 */
export function getSiblingsInPlacement(
  blocks: readonly StoryBlock[],
  blockId: string,
): StoryBlock[] {
  const target = blocks.find((b) => b.id === blockId);
  if (!target || target.type === 'featured-photo') return [];
  const key = getStoryPlacementBucketKey(target);
  return blocks
    .filter((b) => getStoryPlacementBucketKey(b) === key)
    .sort((a, b) => a.order - b.order);
}

/**
 * Moves a non-photo story block up or down among siblings sharing the exact same placement.
 * Returns a new blocks array with normalized consecutive order values within that bucket.
 */
export function moveStoryBlockWithinPlacement(
  blocks: readonly StoryBlock[],
  blockId: string,
  direction: 'up' | 'down',
): StoryBlock[] {
  const target = blocks.find((b) => b.id === blockId);
  if (!target || target.type === 'featured-photo') return [...blocks];

  const bucketKey = getStoryPlacementBucketKey(target);
  const siblings = blocks
    .filter((b) => getStoryPlacementBucketKey(b) === bucketKey)
    .sort((a, b) => a.order - b.order);

  const idx = siblings.findIndex((b) => b.id === blockId);
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (idx < 0 || swapIdx < 0 || swapIdx >= siblings.length) {
    return [...blocks];
  }

  const reordered = [...siblings];
  const [moved] = reordered.splice(idx, 1);
  reordered.splice(swapIdx, 0, moved);

  const nextOrderById = new Map<string, number>();
  reordered.forEach((b, i) => nextOrderById.set(b.id, i));

  return blocks.map((b) =>
    nextOrderById.has(b.id) ? { ...b, order: nextOrderById.get(b.id)! } : b,
  );
}

/**
 * Updates a block's placement anchor and target photo ID, assigning it to the end of
 * its new placement bucket so its position is always predictable.
 */
export function updateStoryBlockPlacement(
  blocks: readonly StoryBlock[],
  blockId: string,
  placement: StoryPlacementAnchor,
  targetMediaId?: string,
): StoryBlock[] {
  const nextTargetId =
    placement === 'before-photo' || placement === 'after-photo'
      ? targetMediaId || ''
      : undefined;
  const nextBucket =
    placement === 'before-photo' || placement === 'after-photo'
      ? `${placement}:${nextTargetId || ''}`
      : placement;

  const others = blocks.filter((b) => b.id !== blockId);
  const nextOrder = getNextOrderForBucket(others, nextBucket);

  return blocks.map((b) => {
    if (b.id !== blockId || b.type === 'featured-photo') return b;
    return {
      ...b,
      placement,
      targetMediaId: nextTargetId,
      order: nextOrder,
    };
  });
}

/**
 * Sorts story blocks in natural gallery reading order for the editor list:
 * Beginning -> Photo #1 (before, featured, after) -> Photo #2 ... -> End -> Missing references.
 */
export function sortStoryBlocksForEditor(
  blocks: readonly StoryBlock[],
  mediaIdsInOrder: readonly string[],
): StoryBlock[] {
  const indexMap = new Map<string, number>();
  mediaIdsInOrder.forEach((id, idx) => indexMap.set(id, idx));

  const rankOf = (block: StoryBlock): [number, number, number] => {
    if (block.type === 'featured-photo') {
      const photoIdx = block.targetMediaId ? indexMap.get(block.targetMediaId) : undefined;
      if (photoIdx === undefined) return [3, 999999, block.order];
      return [1, photoIdx * 3 + 1, block.order];
    }
    if (block.placement === 'start') {
      return [0, 0, block.order];
    }
    if (block.placement === 'end') {
      return [2, 0, block.order];
    }
    const photoIdx = block.targetMediaId ? indexMap.get(block.targetMediaId) : undefined;
    if (photoIdx === undefined) return [3, 999999, block.order];
    const subRank = block.placement === 'before-photo' ? 0 : 2;
    return [1, photoIdx * 3 + subRank, block.order];
  };

  return [...blocks].sort((a, b) => {
    const [aSec, aPos, aOrd] = rankOf(a);
    const [bSec, bPos, bOrd] = rankOf(b);
    if (aSec !== bSec) return aSec - bSec;
    if (aPos !== bPos) return aPos - bPos;
    return aOrd - bOrd;
  });
}

export type NonFeaturedStoryBlock = Exclude<StoryBlock, FeaturedPhotoStoryBlock>;

export interface StoryBlockRenderNode {
  kind: 'story-block';
  id: string;
  block: NonFeaturedStoryBlock;
}

export interface FeaturedPhotoRenderNode<T> {
  kind: 'featured-photo';
  id: string;
  block: FeaturedPhotoStoryBlock;
  item: T;
  globalIndex: number;
}

export interface PhotoGroupRenderNode<T> {
  kind: 'photo-group';
  id: string;
  items: Array<{
    item: T;
    globalIndex: number;
  }>;
}

export type StoryGalleryRenderNode<T> =
  | StoryBlockRenderNode
  | FeaturedPhotoRenderNode<T>
  | PhotoGroupRenderNode<T>;

/**
 * Partitions the currently displayed photographs and active story blocks into an ordered
 * stream of `story-block`, `featured-photo`, and `photo-group` nodes.
 *
 * Guarantees:
 * - Every photograph in `displayedMedia` appears strictly once, in exact original sequence (0..n-1).
 * - Manually featured photographs never duplicate in supporting photo groups.
 * - Hidden blocks (`visible: false`) and blocks referencing deleted/hidden photos are excluded.
 * - `end` blocks render only once all photographs have been loaded (`!hasMoreMedia`).
 */
export function buildStoryGalleryStream<T extends { id: string }>(
  displayedMedia: readonly T[],
  availableMediaIds: ReadonlySet<string>,
  hasMoreMedia: boolean,
  storytelling: GalleryStorytellingConfig | undefined | null,
): StoryGalleryRenderNode<T>[] {
  const normalized = normalizeStorytellingConfig(storytelling);

  if (!normalized.enabled || displayedMedia.length === 0) {
    if (displayedMedia.length === 0) return [];
    return [
      {
        kind: 'photo-group',
        id: 'photo-group-0',
        items: displayedMedia.map((item, globalIndex) => ({ item, globalIndex })),
      },
    ];
  }

  const startBlocks: NonFeaturedStoryBlock[] = [];
  const endBlocks: NonFeaturedStoryBlock[] = [];
  const beforeMap = new Map<string, NonFeaturedStoryBlock[]>();
  const afterMap = new Map<string, NonFeaturedStoryBlock[]>();
  const featuredMap = new Map<string, FeaturedPhotoStoryBlock>();

  for (const block of normalized.blocks) {
    if (!block.visible) continue;
    if (isStoryBlockReferenceMissing(block, availableMediaIds)) continue;

    if (block.type === 'featured-photo') {
      // Only one featured block can claim a given photo ID, preventing duplicate emphasis
      if (!featuredMap.has(block.targetMediaId)) {
        featuredMap.set(block.targetMediaId, block);
      }
      continue;
    }

    if (block.placement === 'start') {
      startBlocks.push(block);
    } else if (block.placement === 'end') {
      endBlocks.push(block);
    } else if (block.placement === 'before-photo' && block.targetMediaId) {
      const list = beforeMap.get(block.targetMediaId) || [];
      list.push(block);
      beforeMap.set(block.targetMediaId, list);
    } else if (block.placement === 'after-photo' && block.targetMediaId) {
      const list = afterMap.get(block.targetMediaId) || [];
      list.push(block);
      afterMap.set(block.targetMediaId, list);
    }
  }

  const byOrder = (a: StoryBlock, b: StoryBlock) => a.order - b.order;
  startBlocks.sort(byOrder);
  endBlocks.sort(byOrder);
  beforeMap.forEach((list) => list.sort(byOrder));
  afterMap.forEach((list) => list.sort(byOrder));

  const nodes: StoryGalleryRenderNode<T>[] = [];
  let pendingGroup: Array<{ item: T; globalIndex: number }> = [];
  let groupCounter = 0;

  const flushGroup = () => {
    if (pendingGroup.length === 0) return;
    nodes.push({
      kind: 'photo-group',
      id: `story-photo-group-${groupCounter}-${pendingGroup[0].item.id}`,
      items: pendingGroup,
    });
    groupCounter += 1;
    pendingGroup = [];
  };

  for (const block of startBlocks) {
    nodes.push({ kind: 'story-block', id: block.id, block });
  }

  for (let i = 0; i < displayedMedia.length; i += 1) {
    const item = displayedMedia[i];
    const beforeBlocks = beforeMap.get(item.id);
    const featuredBlock = featuredMap.get(item.id);
    const afterBlocks = afterMap.get(item.id);

    if (beforeBlocks && beforeBlocks.length > 0) {
      flushGroup();
      for (const block of beforeBlocks) {
        nodes.push({ kind: 'story-block', id: block.id, block });
      }
    }

    if (featuredBlock) {
      flushGroup();
      nodes.push({
        kind: 'featured-photo',
        id: featuredBlock.id,
        block: featuredBlock,
        item,
        globalIndex: i,
      });
    } else {
      pendingGroup.push({ item, globalIndex: i });
    }

    if (afterBlocks && afterBlocks.length > 0) {
      flushGroup();
      for (const block of afterBlocks) {
        nodes.push({ kind: 'story-block', id: block.id, block });
      }
    }
  }

  flushGroup();

  if (!hasMoreMedia) {
    for (const block of endBlocks) {
      nodes.push({ kind: 'story-block', id: block.id, block });
    }
  }

  return nodes;
}

/**
 * Scales configured vertical spacing gracefully on compact tablet and mobile widths.
 */
export function resolveStorySpacingPx(configuredPx: number, containerWidth: number): number {
  const clamped = Math.max(0, Math.min(160, Math.round(configuredPx)));
  if (containerWidth < 640) {
    return Math.round(Math.min(clamped, Math.max(12, clamped * 0.58)));
  }
  if (containerWidth < 960) {
    return Math.round(Math.min(clamped, clamped * 0.8));
  }
  return clamped;
}

/**
 * Resolves Spacer block vertical height with automatic mobile scaling by default.
 */
export function resolveSpacerHeightPx(block: SpacerStoryBlock, containerWidth: number): number {
  const desktop = clampInt(block.desktopHeightPx, 16, 200, 64);
  const mobileExplicit = clampInt(block.mobileHeightPx, 8, 100, 32);
  if (containerWidth < 640) {
    if (block.autoScaleMobile) {
      return Math.max(8, Math.min(100, Math.round(desktop * 0.5)));
    }
    return mobileExplicit;
  }
  if (containerWidth < 960) {
    const mobileTarget = block.autoScaleMobile
      ? Math.max(8, Math.min(100, Math.round(desktop * 0.5)))
      : mobileExplicit;
    return Math.round((desktop + mobileTarget) / 2);
  }
  return desktop;
}

export interface FeaturedPhotoFrameMetrics {
  maxWidthPx: number;
  alignClass: 'mx-auto' | 'mr-auto' | 'ml-auto';
  isPortrait: boolean;
}

/**
 * Computes responsive width and alignment for a manually featured photograph
 * while preserving original aspect ratio and preventing oversized portrait frames.
 */
export function resolveFeaturedPhotoFrame(
  aspectRatio: number,
  widthPreset: StoryFeaturedWidth,
  alignment: StoryTextAlignment,
  innerWidthPx: number,
  containerWidth: number,
): FeaturedPhotoFrameMetrics {
  const safeRatio = Number.isFinite(aspectRatio) && aspectRatio > 0 ? aspectRatio : 4 / 3;
  const safeInner = Math.max(240, Math.round(innerWidthPx));
  const isMobile = containerWidth < 640;
  const isPortrait = safeRatio < 0.95;

  const widthFraction = isMobile
    ? 1
    : widthPreset === '70'
      ? 0.7
      : widthPreset === '85'
        ? 0.85
        : 1;

  const targetWidthPx = Math.round(safeInner * widthFraction);

  if (isPortrait) {
    const maxPortraitHeightPx = isMobile ? 520 : containerWidth < 1024 ? 580 : 680;
    const heightBoundedWidth = Math.round(maxPortraitHeightPx * safeRatio);
    const minReadableWidth = Math.min(targetWidthPx, isMobile ? 280 : 340);
    const maxWidthPx = Math.max(minReadableWidth, Math.min(targetWidthPx, heightBoundedWidth));
    const alignClass: 'mx-auto' | 'mr-auto' | 'ml-auto' =
      isMobile || alignment === 'center'
        ? 'mx-auto'
        : alignment === 'left'
          ? 'mr-auto'
          : 'ml-auto';
    return { maxWidthPx, alignClass, isPortrait: true };
  }

  const alignClass: 'mx-auto' | 'mr-auto' | 'ml-auto' =
    isMobile || widthFraction >= 0.99 || alignment === 'center'
      ? 'mx-auto'
      : alignment === 'left'
        ? 'mr-auto'
        : 'ml-auto';

  return {
    maxWidthPx: targetWidthPx,
    alignClass,
    isPortrait: false,
  };
}

/**
 * Produces a concise human-readable summary label for a story block in the sidebar list.
 */
export function getStoryBlockSummaryText(
  block: StoryBlock,
  mediaFilenameById: ReadonlyMap<string, string>,
): string {
  switch (block.type) {
    case 'featured-photo': {
      const name = block.targetMediaId ? mediaFilenameById.get(block.targetMediaId) : undefined;
      return block.caption?.trim() || name || 'Select a photograph';
    }
    case 'chapter-title':
      return block.title.trim() || block.overline?.trim() || 'Untitled chapter';
    case 'personal-message':
      return block.heading?.trim() || block.body.trim().split('\n')[0] || 'Empty personal message';
    case 'quote':
      return block.quote.trim() || 'Empty quotation';
    case 'divider': {
      const opt = STORY_DIVIDER_STYLE_OPTIONS.find((o) => o.value === block.style);
      return `${opt?.label || 'Divider'} · ${block.width}`;
    }
    case 'spacer':
      return `${block.desktopHeightPx}px desktop${block.autoScaleMobile ? ' · auto mobile' : ` · ${block.mobileHeightPx}px mobile`}`;
  }
}

export function getStoryPlacementLabel(
  block: StoryBlock,
  mediaIndexById: ReadonlyMap<string, number>,
): string {
  if (block.type === 'featured-photo') {
    const idx = block.targetMediaId ? mediaIndexById.get(block.targetMediaId) : undefined;
    return idx !== undefined ? `In place · Photo #${idx + 1}` : 'Missing photo';
  }
  if (block.placement === 'start') return 'Beginning of gallery';
  if (block.placement === 'end') return 'End of gallery';
  const idx = block.targetMediaId ? mediaIndexById.get(block.targetMediaId) : undefined;
  const prefix = block.placement === 'before-photo' ? 'Before' : 'After';
  return idx !== undefined ? `${prefix} Photo #${idx + 1}` : `${prefix} missing photo`;
}

/**
 * Computes sequential 1-based chapter numbers for visible Chapter Title blocks
 * in exact rendered gallery order. Hidden chapters and chapters referencing
 * unavailable photographs are excluded automatically so numbering never leaves gaps.
 */
export function computeVisibleChapterSequenceNumbers<T>(
  source: readonly StoryGalleryRenderNode<T>[] | readonly StoryBlock[],
  availableMediaIds?: ReadonlySet<string>,
): Map<string, number> {
  const result = new Map<string, number>();
  let seq = 0;

  for (const entry of source) {
    const block: StoryBlock | null =
      'kind' in entry
        ? entry.kind === 'story-block'
          ? entry.block
          : null
        : entry;

    if (!block || block.type !== 'chapter-title') continue;
    if (!block.visible) continue;
    if (availableMediaIds && isStoryBlockReferenceMissing(block, availableMediaIds)) continue;

    const mode: StoryChapterNumberingMode =
      block.numberingMode || (block.overline?.trim() ? 'custom' : 'roman');
    if (mode === 'hidden') continue;

    seq += 1;
    result.set(block.id, seq);
  }

  return result;
}

/**
 * Resolves the final chapter overline string (e.g. "CHAPTER I", "CHAPTER 2", custom label, or null).
 */
export function resolveChapterOverlineLabel(
  block: ChapterTitleStoryBlock,
  sequenceNumber?: number,
): string | null {
  const mode: StoryChapterNumberingMode =
    block.numberingMode || (block.overline?.trim() ? 'custom' : 'roman');

  if (mode === 'hidden') return null;
  if (mode === 'custom') {
    const trimmed = block.overline?.trim() || '';
    return trimmed.length > 0 ? trimmed : null;
  }

  const num = sequenceNumber && sequenceNumber > 0 ? sequenceNumber : 1;
  if (mode === 'numeric') {
    return `Chapter ${num}`;
  }
  return `Chapter ${toRomanNumeral(num)}`;
}

export interface IsolatedJustifiedPhotoDimensions {
  widthPx: number;
  heightPx: number;
}

/**
 * Computes refined, balanced dimensions for an isolated single photograph appearing
 * between storytelling blocks in Justified layout.
 *
 * Design guarantees:
 * - Centered presentation larger than a standard justified row height so it never looks tiny.
 * - Preserves exact original aspect ratio without cropping.
 * - Stays visibly subordinate to manually Featured Photographs (portrait cap <= 520px vs 680px,
 *   landscape width <= 72% / 840px vs full/85% featured).
 * - Protects low-resolution originals from excessive upscaling (capped at ~1.2x natural width).
 */
export function resolveIsolatedJustifiedPhotoDimensions(params: {
  aspectRatio: number;
  naturalWidth?: number;
  naturalHeight?: number;
  innerWidthPx: number;
  containerWidth: number;
  targetRowHeightPx: number;
}): IsolatedJustifiedPhotoDimensions {
  const safeRatio =
    Number.isFinite(params.aspectRatio) && params.aspectRatio > 0
      ? Math.max(0.35, Math.min(3.5, params.aspectRatio))
      : 4 / 3;
  const safeInner = Math.max(240, Math.round(params.innerWidthPx));
  const isMobile = params.containerWidth < 640;
  const isTablet = params.containerWidth >= 640 && params.containerWidth < 1024;
  const isPortrait = safeRatio < 0.95;

  // Responsive maximum presentation bounds (deliberately subordinate to Featured Photo blocks)
  const maxWidthByViewport = isMobile
    ? safeInner
    : isTablet
      ? Math.min(safeInner * 0.84, 680)
      : Math.min(safeInner * 0.72, 840);

  const maxHeightByViewport = isMobile
    ? isPortrait
      ? 440
      : 340
    : isTablet
      ? isPortrait
        ? 480
        : 430
      : isPortrait
        ? 520
        : 520;

  // Target enlarged height relative to standard justified row height (1.42x..1.65x)
  const desiredHeight = Math.min(
    maxHeightByViewport,
    Math.max(
      Math.round(params.targetRowHeightPx * (isPortrait ? 1.55 : 1.48)),
      isMobile ? 240 : 320,
    ),
  );

  let widthPx = desiredHeight * safeRatio;
  let heightPx = desiredHeight;

  if (widthPx > maxWidthByViewport) {
    widthPx = maxWidthByViewport;
    heightPx = widthPx / safeRatio;
  }

  if (heightPx > maxHeightByViewport) {
    heightPx = maxHeightByViewport;
    widthPx = heightPx * safeRatio;
  }

  // Prevent excessive enlargement of genuinely low-resolution photographs
  const hasNaturalWidth =
    typeof params.naturalWidth === 'number' &&
    Number.isFinite(params.naturalWidth) &&
    params.naturalWidth > 0;
  if (hasNaturalWidth) {
    const maxSafeNaturalWidth = Math.max(240, Math.round(params.naturalWidth! * 1.2));
    if (widthPx > maxSafeNaturalWidth) {
      widthPx = Math.min(maxWidthByViewport, maxSafeNaturalWidth);
      heightPx = widthPx / safeRatio;
    }
  }

  return {
    widthPx: Math.max(160, Math.round(widthPx)),
    heightPx: Math.max(120, Math.round(heightPx)),
  };
}

