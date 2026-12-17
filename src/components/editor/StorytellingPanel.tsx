import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronDown,
  Crosshair,
  Eye,
  EyeOff,
  Image as ImageIcon,
  MapPin,
  Minus,
  Pencil,
  Plus,
  Quote,
  Space,
  Trash2,
  Type,
  AlignLeft,
  X,
} from 'lucide-react';
import type {
  GalleryDesignConfig,
  GalleryStorytellingConfig,
  PublicGalleryMediaItem,
  StoryBlock,
  StoryBlockType,
  StoryPlacementAnchor,
} from '../../types/gallery';
import {
  computeVisibleChapterSequenceNumbers,
  createDefaultStoryBlock,
  getSiblingsInPlacement,
  getStoryBlockSummaryText,
  getStoryBlockTypeMeta,
  getStoryPlacementLabel,
  isStoryBlockReferenceMissing,
  moveStoryBlockWithinPlacement,
  normalizeStorytellingConfig,
  resolveChapterOverlineLabel,
  sortStoryBlocksForEditor,
  STORY_ALIGNMENT_OPTIONS,
  STORY_BLOCK_TYPE_OPTIONS,
  STORY_CHAPTER_NUMBERING_OPTIONS,
  STORY_CHAPTER_SIZE_OPTIONS,
  STORY_DIVIDER_STYLE_OPTIONS,
  STORY_DIVIDER_WIDTH_OPTIONS,
  STORY_FEATURED_WIDTH_OPTIONS,
  STORY_MESSAGE_WIDTH_OPTIONS,
  STORY_TEXT_SIZE_OPTIONS,
  updateStoryBlockPlacement,
} from '../../utils/storytellingEngine';
import { STUDIO_ACCENT_SWATCHES, STUDIO_INK_SWATCHES } from '../../utils/galleryDesignStudio';
import { SafeImage } from '../SafeImage';
import {
  ColorSwatchField,
  CompactSlider,
  SegmentedControl,
  ToggleRow,
} from './StudioControls';
import { StoryPhotoPickerModal } from './StoryPhotoPickerModal';

interface StorytellingPanelProps {
  draftConfig: GalleryDesignConfig;
  isStudio: boolean;
  galleryMedia: PublicGalleryMediaItem[];
  editingBlockId: string | null;
  onChangeEditingBlockId: (blockId: string | null) => void;
  onScrollToBlock: (blockId: string) => void;
  onPatchConfig: (patch: Partial<GalleryDesignConfig>) => void;
  onNotify: (message: string, tone?: 'success' | 'info' | 'error') => void;
}

const INPUT_CLASS =
  'w-full h-8 px-2.5 rounded-[7px] text-[12px] bg-[#FAFAFD] dark:bg-[#111216] border border-[#E2E2EC] dark:border-[#2A2B36] text-[#111114] dark:text-[#F4F4F8] placeholder:text-[#8E8EA0] focus:outline-none focus:border-[#7020F8] transition-colors';

const TEXTAREA_CLASS =
  'w-full p-2.5 rounded-[7px] text-[12px] leading-relaxed bg-[#FAFAFD] dark:bg-[#111216] border border-[#E2E2EC] dark:border-[#2A2B36] text-[#111114] dark:text-[#F4F4F8] placeholder:text-[#8E8EA0] focus:outline-none focus:border-[#7020F8] transition-colors resize-y';

function BlockTypeDiagram({ type }: { type: StoryBlockType }) {
  if (type === 'featured-photo') {
    return (
      <svg viewBox="0 0 84 44" className="w-full h-10" fill="none" aria-hidden="true">
        <rect x="10" y="4" width="64" height="30" rx="3" className="fill-current opacity-38" />
        <rect x="26" y="37" width="32" height="2.5" rx="1.2" className="fill-current opacity-25" />
      </svg>
    );
  }
  if (type === 'chapter-title') {
    return (
      <svg viewBox="0 0 84 44" className="w-full h-10" fill="none" aria-hidden="true">
        <rect x="31" y="8" width="22" height="2.5" rx="1.2" className="fill-current opacity-30" />
        <rect x="16" y="15" width="52" height="6" rx="2" className="fill-current opacity-65" />
        <rect x="35" y="25" width="14" height="1.5" rx="0.75" className="fill-current opacity-45" />
        <rect x="22" y="31" width="40" height="2.5" rx="1.2" className="fill-current opacity-25" />
      </svg>
    );
  }
  if (type === 'personal-message') {
    return (
      <svg viewBox="0 0 84 44" className="w-full h-10" fill="none" aria-hidden="true">
        <rect x="24" y="8" width="36" height="4" rx="1.5" className="fill-current opacity-55" />
        <rect x="14" y="17" width="56" height="2.5" rx="1.2" className="fill-current opacity-30" />
        <rect x="16" y="23" width="52" height="2.5" rx="1.2" className="fill-current opacity-30" />
        <rect x="24" y="29" width="36" height="2.5" rx="1.2" className="fill-current opacity-25" />
      </svg>
    );
  }
  if (type === 'quote') {
    return (
      <svg viewBox="0 0 84 44" className="w-full h-10" fill="none" aria-hidden="true">
        <circle cx="40" cy="10" r="2" className="fill-current opacity-40" />
        <circle cx="45" cy="10" r="2" className="fill-current opacity-40" />
        <rect x="15" y="17" width="54" height="3.5" rx="1.5" className="fill-current opacity-55" />
        <rect x="21" y="24" width="42" height="3.5" rx="1.5" className="fill-current opacity-45" />
        <rect x="32" y="33" width="20" height="2" rx="1" className="fill-current opacity-28" />
      </svg>
    );
  }
  if (type === 'divider') {
    return (
      <svg viewBox="0 0 84 44" className="w-full h-10" fill="none" aria-hidden="true">
        <line x1="14" y1="22" x2="36" y2="22" className="stroke-current opacity-35" strokeWidth="1.4" />
        <rect x="40" y="19" width="5" height="5" transform="rotate(45 42.5 21.5)" className="fill-current opacity-60" />
        <line x1="48" y1="22" x2="70" y2="22" className="stroke-current opacity-35" strokeWidth="1.4" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 84 44" className="w-full h-10" fill="none" aria-hidden="true">
      <rect x="14" y="6" width="56" height="7" rx="2" className="fill-current opacity-18" />
      <line x1="42" y1="16" x2="42" y2="28" className="stroke-current opacity-50" strokeWidth="1.2" strokeDasharray="2 2" />
      <rect x="14" y="31" width="56" height="7" rx="2" className="fill-current opacity-18" />
    </svg>
  );
}

function getBlockIcon(type: StoryBlockType) {
  switch (type) {
    case 'featured-photo':
      return ImageIcon;
    case 'chapter-title':
      return Type;
    case 'personal-message':
      return AlignLeft;
    case 'quote':
      return Quote;
    case 'divider':
      return Minus;
    case 'spacer':
      return Space;
  }
}

export function StorytellingPanel({
  draftConfig,
  isStudio,
  galleryMedia,
  editingBlockId,
  onChangeEditingBlockId,
  onScrollToBlock,
  onPatchConfig,
  onNotify,
}: StorytellingPanelProps) {
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [pickerState, setPickerState] = useState<
    | null
    | { mode: 'create-featured' }
    | { mode: 'create-non-photo'; blockType: Exclude<StoryBlockType, 'featured-photo'> }
    | { mode: 'edit-featured-photo'; blockId: string }
    | { mode: 'edit-placement'; blockId: string }
  >(null);

  const storytelling = useMemo(
    () => normalizeStorytellingConfig(draftConfig.storytelling),
    [draftConfig.storytelling],
  );

  const mediaById = useMemo(() => {
    const map = new Map<string, PublicGalleryMediaItem>();
    galleryMedia.forEach((m) => map.set(m.id, m));
    return map;
  }, [galleryMedia]);

  const mediaIdSet = useMemo(() => new Set(galleryMedia.map((m) => m.id)), [galleryMedia]);

  const mediaIndexById = useMemo(() => {
    const map = new Map<string, number>();
    galleryMedia.forEach((m, idx) => map.set(m.id, idx));
    return map;
  }, [galleryMedia]);

  const mediaFilenameById = useMemo(() => {
    const map = new Map<string, string>();
    galleryMedia.forEach((m) => map.set(m.id, m.filename));
    return map;
  }, [galleryMedia]);

  const featuredMediaIds = useMemo(() => {
    const set = new Set<string>();
    storytelling.blocks.forEach((b) => {
      if (b.type === 'featured-photo' && b.targetMediaId) {
        set.add(b.targetMediaId);
      }
    });
    return set;
  }, [storytelling.blocks]);

  const sortedBlocks = useMemo(
    () =>
      sortStoryBlocksForEditor(
        storytelling.blocks,
        galleryMedia.map((m) => m.id),
      ),
    [storytelling.blocks, galleryMedia],
  );

  const chapterSequenceById = useMemo(
    () => computeVisibleChapterSequenceNumbers(sortedBlocks, mediaIdSet),
    [sortedBlocks, mediaIdSet],
  );

  const missingRefCount = useMemo(
    () =>
      storytelling.blocks.filter((b) => isStoryBlockReferenceMissing(b, mediaIdSet)).length,
    [storytelling.blocks, mediaIdSet],
  );

  const editingBlock = useMemo(
    () => storytelling.blocks.find((b) => b.id === editingBlockId) || null,
    [storytelling.blocks, editingBlockId],
  );

  const commitStorytelling = (next: GalleryStorytellingConfig) => {
    onPatchConfig({ storytelling: next });
  };

  const handleToggleEnabled = (enabled: boolean) => {
    commitStorytelling({
      ...storytelling,
      enabled,
    });
    onNotify(
      enabled
        ? 'Storytelling enabled for All Photos view.'
        : 'Storytelling paused. All saved story blocks are preserved.',
      'info',
    );
  };

  const handleUpdateBlock = (blockId: string, updater: (block: StoryBlock) => StoryBlock) => {
    const nextBlocks = storytelling.blocks.map((b) => (b.id === blockId ? updater(b) : b));
    commitStorytelling({ ...storytelling, blocks: nextBlocks });
  };

  const handleDeleteBlock = (block: StoryBlock) => {
    const nextBlocks = storytelling.blocks.filter((b) => b.id !== block.id);
    commitStorytelling({ ...storytelling, blocks: nextBlocks });
    if (editingBlockId === block.id) {
      onChangeEditingBlockId(null);
    }
    onNotify(
      block.type === 'featured-photo'
        ? 'Removed featured status and restored photograph to the gallery grid.'
        : `Deleted ${getStoryBlockTypeMeta(block.type).label.toLowerCase()} block.`,
      'info',
    );
  };

  const handleMoveBlock = (blockId: string, direction: 'up' | 'down') => {
    const nextBlocks = moveStoryBlockWithinPlacement(storytelling.blocks, blockId, direction);
    commitStorytelling({ ...storytelling, blocks: nextBlocks });
  };

  const handleChooseNewBlockType = (type: StoryBlockType) => {
    setAddModalOpen(false);
    if (type === 'featured-photo') {
      if (galleryMedia.length === 0) {
        onNotify('Sync photographs to this gallery before adding a featured photo.', 'info');
        return;
      }
      setPickerState({ mode: 'create-featured' });
      return;
    }
    setPickerState({ mode: 'create-non-photo', blockType: type });
  };

  const handlePickerConfirm = (result: {
    placement: StoryPlacementAnchor;
    targetMediaId?: string;
  }) => {
    if (!pickerState) return;

    if (pickerState.mode === 'create-featured') {
      if (!result.targetMediaId) return;
      const nextBlock = createDefaultStoryBlock('featured-photo', {
        existingBlocks: storytelling.blocks,
        targetMediaId: result.targetMediaId,
      });
      commitStorytelling({
        enabled: true,
        blocks: [...storytelling.blocks, nextBlock],
      });
      setPickerState(null);
      setAdvancedOpen(false);
      onChangeEditingBlockId(nextBlock.id);
      onScrollToBlock(nextBlock.id);
      onNotify('Featured photograph added to your story.', 'success');
      return;
    }

    if (pickerState.mode === 'create-non-photo') {
      const nextBlock = createDefaultStoryBlock(pickerState.blockType, {
        existingBlocks: storytelling.blocks,
        placement: result.placement,
        targetMediaId: result.targetMediaId,
      });
      commitStorytelling({
        enabled: true,
        blocks: [...storytelling.blocks, nextBlock],
      });
      setPickerState(null);
      setAdvancedOpen(false);
      onChangeEditingBlockId(nextBlock.id);
      onScrollToBlock(nextBlock.id);
      onNotify(`Added ${getStoryBlockTypeMeta(nextBlock.type).label} block.`, 'success');
      return;
    }

    if (pickerState.mode === 'edit-featured-photo') {
      if (!result.targetMediaId) return;
      handleUpdateBlock(pickerState.blockId, (b) =>
        b.type === 'featured-photo' ? { ...b, targetMediaId: result.targetMediaId! } : b,
      );
      setPickerState(null);
      onScrollToBlock(pickerState.blockId);
      onNotify('Updated featured photograph.', 'success');
      return;
    }

    if (pickerState.mode === 'edit-placement') {
      const nextBlocks = updateStoryBlockPlacement(
        storytelling.blocks,
        pickerState.blockId,
        result.placement,
        result.targetMediaId,
      );
      commitStorytelling({ ...storytelling, blocks: nextBlocks });
      setPickerState(null);
      onScrollToBlock(pickerState.blockId);
      onNotify('Updated block placement.', 'success');
    }
  };

  const pickerProps = useMemo(() => {
    if (!pickerState) return null;
    if (pickerState.mode === 'create-featured') {
      return {
        title: 'Choose a Featured Photograph',
        description:
          'The selected photograph stays in its exact gallery sequence and appears prominently once.',
        showPlacementModes: false,
        initialPlacement: 'before-photo' as StoryPlacementAnchor,
        selectedMediaId: '',
        disabledMediaIds: featuredMediaIds,
      };
    }
    if (pickerState.mode === 'create-non-photo') {
      const meta = getStoryBlockTypeMeta(pickerState.blockType);
      return {
        title: `Place ${meta.label}`,
        description: 'Choose where this block should appear in your gallery narrative.',
        showPlacementModes: true,
        initialPlacement: 'start' as StoryPlacementAnchor,
        selectedMediaId: galleryMedia[0]?.id || '',
        disabledMediaIds: undefined,
      };
    }
    if (pickerState.mode === 'edit-featured-photo') {
      const block = storytelling.blocks.find((b) => b.id === pickerState.blockId);
      const otherFeatured = new Set(featuredMediaIds);
      if (block?.targetMediaId) otherFeatured.delete(block.targetMediaId);
      return {
        title: 'Change Featured Photograph',
        description: 'Pick another visible photograph from this gallery.',
        showPlacementModes: false,
        initialPlacement: 'before-photo' as StoryPlacementAnchor,
        selectedMediaId: block?.targetMediaId || '',
        disabledMediaIds: otherFeatured,
      };
    }
    const block = storytelling.blocks.find((b) => b.id === pickerState.blockId);
    return {
      title: 'Edit Block Placement',
      description: 'Move this story block to another part of your gallery.',
      showPlacementModes: true,
      initialPlacement: (block?.placement || 'start') as StoryPlacementAnchor,
      selectedMediaId: block?.targetMediaId || galleryMedia[0]?.id || '',
      disabledMediaIds: undefined,
    };
  }, [pickerState, featuredMediaIds, galleryMedia, storytelling.blocks]);

  return (
    <div data-testid="storytelling-panel" className="space-y-4">
      {!isStudio && (
        <p className="text-[11px] text-[#6E6E7D] dark:text-[#9696A8] leading-relaxed p-2.5 rounded-[8px] border border-[#E5E5EC] dark:border-[#262732] bg-[#FAFAFD] dark:bg-[#111216]">
          Enable Studio Design above to add Storytelling blocks and featured photographs.
        </p>
      )}

      {/* Master Enable Storytelling Toggle */}
      <ToggleRow
        label="Enable Storytelling"
        description="Weave chapters, notes, quotes, and featured photographs into your gallery."
        checked={storytelling.enabled}
        disabled={!isStudio}
        onChange={handleToggleEnabled}
      />

      {/* Collection & Sort Scope Helper */}
      <p
        data-testid="storytelling-scope-helper"
        className="text-[11px] text-[#6E6E7D] dark:text-[#9696A8] leading-relaxed"
      >
        Story blocks appear in the <strong>All Photos</strong> view using your default curated order.
        When guests filter by collection, favorites, or sort, the regular gallery view is shown
        automatically.
      </p>

      {/* Focused Editor Sub-View */}
      {editingBlock ? (
        <div
          data-testid="story-block-editor"
          data-editing-type={editingBlock.type}
          className="space-y-3.5 pt-2 border-t border-[#ECECF2] dark:border-[#23242E]"
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setAdvancedOpen(false);
                onChangeEditingBlockId(null);
              }}
              className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#5C5C6B] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All story blocks</span>
            </button>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onScrollToBlock(editingBlock.id)}
                title="Scroll preview to this block"
                aria-label="Scroll preview to this block"
                className="h-6 px-2 rounded-[6px] border border-[#E2E2EC] dark:border-[#2A2B36] text-[10.5px] font-medium inline-flex items-center gap-1 text-[#5C5C6B] dark:text-[#A1A1B2] hover:border-[#7020F8] hover:text-[#7020F8] cursor-pointer"
              >
                <Crosshair className="w-3 h-3" />
                <span>Locate</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  handleUpdateBlock(editingBlock.id, (b) => ({ ...b, visible: !b.visible }))
                }
                aria-label={editingBlock.visible ? 'Hide story block' : 'Show story block'}
                title={editingBlock.visible ? 'Hide block' : 'Show block'}
                className="w-6 h-6 rounded-[6px] border border-[#E2E2EC] dark:border-[#2A2B36] inline-flex items-center justify-center text-[#5C5C6B] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white cursor-pointer"
              >
                {editingBlock.visible ? (
                  <Eye className="w-3 h-3" />
                ) : (
                  <EyeOff className="w-3 h-3" />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
              {getStoryBlockTypeMeta(editingBlock.type).label}
            </span>
            {!editingBlock.visible && (
              <span className="text-[10.5px] text-[#8A8A9C]">Hidden</span>
            )}
          </div>

          {/* Missing reference warning inside editor */}
          {isStoryBlockReferenceMissing(editingBlock, mediaIdSet) && (
            <div className="p-2.5 rounded-[8px] border border-amber-400/50 bg-amber-50 dark:bg-amber-500/10 space-y-2">
              <div className="flex items-start gap-2 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  The referenced photograph is no longer available. Guests will not see this block
                  until you reassign it.
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setPickerState(
                    editingBlock.type === 'featured-photo'
                      ? { mode: 'edit-featured-photo', blockId: editingBlock.id }
                      : { mode: 'edit-placement', blockId: editingBlock.id },
                  )
                }
                className="w-full h-7 rounded-[6px] bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold cursor-pointer"
              >
                Reassign photograph
              </button>
            </div>
          )}

          {/* Placement / Photo Reference Summary */}
          <div className="p-2.5 rounded-[8px] border border-[#E5E5EC] dark:border-[#262732] bg-[#FAFAFD] dark:bg-[#111216] flex items-center gap-2.5">
            {editingBlock.targetMediaId && mediaById.get(editingBlock.targetMediaId) ? (
              <div className="w-10 h-10 rounded-[6px] overflow-hidden bg-[#ECECF2] dark:bg-[#22232D] shrink-0">
                <SafeImage
                  src={mediaById.get(editingBlock.targetMediaId)!.thumbUrl}
                  alt={mediaById.get(editingBlock.targetMediaId)!.filename}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-[6px] bg-[#ECECF2] dark:bg-[#22232D] flex items-center justify-center text-[#6E6E7D] shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <span className="block text-[11px] font-semibold text-[#111114] dark:text-[#F4F4F8] truncate">
                {getStoryPlacementLabel(editingBlock, mediaIndexById)}
              </span>
              {editingBlock.targetMediaId && mediaFilenameById.get(editingBlock.targetMediaId) && (
                <span className="block text-[10.5px] text-[#707080] dark:text-[#9898A8] truncate">
                  {mediaFilenameById.get(editingBlock.targetMediaId)}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() =>
                setPickerState(
                  editingBlock.type === 'featured-photo'
                    ? { mode: 'edit-featured-photo', blockId: editingBlock.id }
                    : { mode: 'edit-placement', blockId: editingBlock.id },
                )
              }
              className="h-7 px-2 rounded-[6px] border border-[#DCDCE6] dark:border-[#2F303E] text-[11px] font-medium hover:border-[#7020F8] hover:text-[#7020F8] shrink-0 cursor-pointer"
            >
              {editingBlock.type === 'featured-photo' ? 'Change' : 'Edit Placement'}
            </button>
          </div>

          {/* Primary Block-Specific Content Fields */}
          {editingBlock.type === 'featured-photo' && (
            <div className="space-y-3">
              <SegmentedControl
                label="Display width"
                value={editingBlock.width}
                disabled={!isStudio}
                onChange={(width) =>
                  handleUpdateBlock(editingBlock.id, (b) =>
                    b.type === 'featured-photo' ? { ...b, width } : b,
                  )
                }
                options={STORY_FEATURED_WIDTH_OPTIONS}
              />

              <SegmentedControl
                label="Alignment"
                value={editingBlock.alignment}
                disabled={!isStudio}
                onChange={(alignment) =>
                  handleUpdateBlock(editingBlock.id, (b) =>
                    b.type === 'featured-photo' ? { ...b, alignment } : b,
                  )
                }
                options={STORY_ALIGNMENT_OPTIONS}
              />

              <label className="block space-y-1">
                <span className="text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                  Optional caption
                </span>
                <textarea
                  rows={2}
                  value={editingBlock.caption || ''}
                  disabled={!isStudio}
                  maxLength={280}
                  onChange={(e) =>
                    handleUpdateBlock(editingBlock.id, (b) =>
                      b.type === 'featured-photo' ? { ...b, caption: e.target.value } : b,
                    )
                  }
                  placeholder="Add a quiet caption beneath the photograph…"
                  className={TEXTAREA_CLASS}
                />
              </label>

              <p className="text-[10.5px] text-[#78788A] leading-relaxed">
                Original aspect ratio and image file are always preserved.
              </p>
            </div>
          )}

          {editingBlock.type === 'chapter-title' && (
            <div className="space-y-3">
              {(() => {
                const currentMode =
                  editingBlock.numberingMode ||
                  (editingBlock.overline?.trim() ? 'custom' : 'roman');
                const previewLabel = resolveChapterOverlineLabel(
                  editingBlock,
                  chapterSequenceById.get(editingBlock.id),
                );
                return (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                        Chapter numbering
                      </span>
                      {previewLabel && (
                        <span
                          data-testid="chapter-numbering-preview"
                          className="text-[10px] font-semibold tracking-[0.12em] uppercase text-[#7020F8] dark:text-[#B48BFF]"
                        >
                          {previewLabel}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {STORY_CHAPTER_NUMBERING_OPTIONS.map((opt) => {
                        const active = currentMode === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            disabled={!isStudio}
                            onClick={() =>
                              handleUpdateBlock(editingBlock.id, (b) =>
                                b.type === 'chapter-title'
                                  ? { ...b, numberingMode: opt.value }
                                  : b,
                              )
                            }
                            className={`h-7.5 px-2 rounded-[7px] text-[11px] font-medium border transition-colors cursor-pointer disabled:opacity-45 ${
                              active
                                ? 'bg-[#7020F8]/10 border-[#7020F8] text-[#7020F8] dark:text-[#C4A1FF]'
                                : 'bg-[#FAFAFD] dark:bg-[#111216] border-[#E2E2EC] dark:border-[#2A2B36] text-[#4C4C5B] dark:text-[#A1A1B2] hover:border-[#7020F8]/50'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    {currentMode === 'custom' ? (
                      <label className="block space-y-1 pt-0.5">
                        <span className="text-[11px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                          Custom chapter label
                        </span>
                        <input
                          type="text"
                          value={editingBlock.overline || ''}
                          disabled={!isStudio}
                          maxLength={80}
                          onChange={(e) =>
                            handleUpdateBlock(editingBlock.id, (b) =>
                              b.type === 'chapter-title' ? { ...b, overline: e.target.value } : b,
                            )
                          }
                          placeholder="e.g. Chapter I · Getting Ready"
                          className={INPUT_CLASS}
                        />
                      </label>
                    ) : currentMode !== 'hidden' ? (
                      <p className="text-[10.5px] text-[#78788A] leading-relaxed">
                        Numbers update automatically based on visible chapters in your gallery sequence.
                      </p>
                    ) : null}
                  </div>
                );
              })()}

              <label className="block space-y-1">
                <span className="text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                  Chapter title
                </span>
                <input
                  type="text"
                  value={editingBlock.title}
                  disabled={!isStudio}
                  maxLength={160}
                  onChange={(e) =>
                    handleUpdateBlock(editingBlock.id, (b) =>
                      b.type === 'chapter-title' ? { ...b, title: e.target.value } : b,
                    )
                  }
                  placeholder="Enter chapter title"
                  className={INPUT_CLASS}
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                  Subtitle (optional)
                </span>
                <textarea
                  rows={2}
                  value={editingBlock.subtitle || ''}
                  disabled={!isStudio}
                  maxLength={320}
                  onChange={(e) =>
                    handleUpdateBlock(editingBlock.id, (b) =>
                      b.type === 'chapter-title' ? { ...b, subtitle: e.target.value } : b,
                    )
                  }
                  placeholder="Add a brief introduction to this chapter…"
                  className={TEXTAREA_CLASS}
                />
              </label>
            </div>
          )}

          {editingBlock.type === 'personal-message' && (
            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                  Heading (optional)
                </span>
                <input
                  type="text"
                  value={editingBlock.heading || ''}
                  disabled={!isStudio}
                  maxLength={140}
                  onChange={(e) =>
                    handleUpdateBlock(editingBlock.id, (b) =>
                      b.type === 'personal-message' ? { ...b, heading: e.target.value } : b,
                    )
                  }
                  placeholder="A note for our guests"
                  className={INPUT_CLASS}
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                  Message content
                </span>
                <textarea
                  rows={4}
                  value={editingBlock.body}
                  disabled={!isStudio}
                  maxLength={2000}
                  onChange={(e) =>
                    handleUpdateBlock(editingBlock.id, (b) =>
                      b.type === 'personal-message' ? { ...b, body: e.target.value } : b,
                    )
                  }
                  placeholder="Write your note here. Line breaks are preserved automatically…"
                  className={TEXTAREA_CLASS}
                />
                <span className="block text-[10.5px] text-[#78788A]">
                  Plain text with natural line breaks.
                </span>
              </label>
            </div>
          )}

          {editingBlock.type === 'quote' && (
            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                  Quote text
                </span>
                <textarea
                  rows={3}
                  value={editingBlock.quote}
                  disabled={!isStudio}
                  maxLength={800}
                  onChange={(e) =>
                    handleUpdateBlock(editingBlock.id, (b) =>
                      b.type === 'quote' ? { ...b, quote: e.target.value } : b,
                    )
                  }
                  placeholder="Enter a quote, vow excerpt, or toast…"
                  className={TEXTAREA_CLASS}
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                  Author or attribution (optional)
                </span>
                <input
                  type="text"
                  value={editingBlock.attribution || ''}
                  disabled={!isStudio}
                  maxLength={140}
                  onChange={(e) =>
                    handleUpdateBlock(editingBlock.id, (b) =>
                      b.type === 'quote' ? { ...b, attribution: e.target.value } : b,
                    )
                  }
                  placeholder="e.g. Isabella & Mateo"
                  className={INPUT_CLASS}
                />
              </label>
            </div>
          )}

          {editingBlock.type === 'divider' && (
            <div className="space-y-3">
              <SegmentedControl
                label="Divider style"
                value={editingBlock.style}
                disabled={!isStudio}
                proportional
                onChange={(style) =>
                  handleUpdateBlock(editingBlock.id, (b) =>
                    b.type === 'divider' ? { ...b, style } : b,
                  )
                }
                options={STORY_DIVIDER_STYLE_OPTIONS}
              />

              <SegmentedControl
                label="Divider width"
                value={editingBlock.width}
                disabled={!isStudio}
                proportional
                onChange={(width) =>
                  handleUpdateBlock(editingBlock.id, (b) =>
                    b.type === 'divider' ? { ...b, width } : b,
                  )
                }
                options={STORY_DIVIDER_WIDTH_OPTIONS}
              />
            </div>
          )}

          {editingBlock.type === 'spacer' && (
            <div className="space-y-3">
              <CompactSlider
                label="Desktop height"
                value={editingBlock.desktopHeightPx}
                min={16}
                max={200}
                step={4}
                valueLabel={`${editingBlock.desktopHeightPx}px`}
                disabled={!isStudio}
                onChange={(desktopHeightPx) =>
                  handleUpdateBlock(editingBlock.id, (b) =>
                    b.type === 'spacer' ? { ...b, desktopHeightPx } : b,
                  )
                }
              />

              <ToggleRow
                label="Auto-scale height on mobile"
                description="Proportionally scales whitespace on compact screens."
                checked={editingBlock.autoScaleMobile}
                disabled={!isStudio}
                onChange={(autoScaleMobile) =>
                  handleUpdateBlock(editingBlock.id, (b) =>
                    b.type === 'spacer' ? { ...b, autoScaleMobile } : b,
                  )
                }
              />

              {!editingBlock.autoScaleMobile && (
                <CompactSlider
                  label="Mobile height"
                  value={editingBlock.mobileHeightPx}
                  min={8}
                  max={100}
                  step={4}
                  valueLabel={`${editingBlock.mobileHeightPx}px`}
                  disabled={!isStudio}
                  onChange={(mobileHeightPx) =>
                    handleUpdateBlock(editingBlock.id, (b) =>
                      b.type === 'spacer' ? { ...b, mobileHeightPx } : b,
                    )
                  }
                />
              )}
            </div>
          )}

          {/* Collapsible Advanced Styling (collapsed by default) */}
          {editingBlock.type !== 'spacer' && (
            <div className="border-t border-[#ECECF2] dark:border-[#23242E] pt-2.5">
              <button
                type="button"
                aria-expanded={advancedOpen}
                onClick={() => setAdvancedOpen((v) => !v)}
                className="w-full py-1 flex items-center justify-between text-[11.5px] font-semibold text-[#5C5C6B] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white cursor-pointer"
              >
                <span>Styling &amp; spacing</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${advancedOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {advancedOpen && (
                <div className="pt-3 space-y-3">
                  {editingBlock.type === 'chapter-title' && (
                    <>
                      <SegmentedControl
                        label="Alignment"
                        value={editingBlock.alignment}
                        disabled={!isStudio}
                        onChange={(alignment) =>
                          handleUpdateBlock(editingBlock.id, (b) =>
                            b.type === 'chapter-title' ? { ...b, alignment } : b,
                          )
                        }
                        options={STORY_ALIGNMENT_OPTIONS}
                      />
                      <SegmentedControl
                        label="Heading scale"
                        value={editingBlock.size}
                        disabled={!isStudio}
                        proportional
                        onChange={(size) =>
                          handleUpdateBlock(editingBlock.id, (b) =>
                            b.type === 'chapter-title' ? { ...b, size } : b,
                          )
                        }
                        options={STORY_CHAPTER_SIZE_OPTIONS}
                      />
                      <ToggleRow
                        label="Decorative accent line"
                        checked={editingBlock.showDecorativeLine}
                        disabled={!isStudio}
                        onChange={(showDecorativeLine) =>
                          handleUpdateBlock(editingBlock.id, (b) =>
                            b.type === 'chapter-title' ? { ...b, showDecorativeLine } : b,
                          )
                        }
                      />
                    </>
                  )}

                  {editingBlock.type === 'personal-message' && (
                    <>
                      <SegmentedControl
                        label="Text alignment"
                        value={editingBlock.alignment}
                        disabled={!isStudio}
                        onChange={(alignment) =>
                          handleUpdateBlock(editingBlock.id, (b) =>
                            b.type === 'personal-message' ? { ...b, alignment } : b,
                          )
                        }
                        options={STORY_ALIGNMENT_OPTIONS}
                      />
                      <SegmentedControl
                        label="Text container width"
                        value={editingBlock.containerWidth}
                        disabled={!isStudio}
                        onChange={(containerWidth) =>
                          handleUpdateBlock(editingBlock.id, (b) =>
                            b.type === 'personal-message' ? { ...b, containerWidth } : b,
                          )
                        }
                        options={STORY_MESSAGE_WIDTH_OPTIONS}
                      />
                      <SegmentedControl
                        label="Text size"
                        value={editingBlock.textSize}
                        disabled={!isStudio}
                        onChange={(textSize) =>
                          handleUpdateBlock(editingBlock.id, (b) =>
                            b.type === 'personal-message' ? { ...b, textSize } : b,
                          )
                        }
                        options={STORY_TEXT_SIZE_OPTIONS}
                      />
                    </>
                  )}

                  {editingBlock.type === 'quote' && (
                    <>
                      <SegmentedControl
                        label="Quote style"
                        value={editingBlock.fontStyle}
                        disabled={!isStudio}
                        onChange={(fontStyle) =>
                          handleUpdateBlock(editingBlock.id, (b) =>
                            b.type === 'quote' ? { ...b, fontStyle } : b,
                          )
                        }
                        options={[
                          { value: 'italic', label: 'Italic' },
                          { value: 'regular', label: 'Regular' },
                        ]}
                      />
                      <ToggleRow
                        label="Decorative quotation marks"
                        checked={editingBlock.showQuoteMarks}
                        disabled={!isStudio}
                        onChange={(showQuoteMarks) =>
                          handleUpdateBlock(editingBlock.id, (b) =>
                            b.type === 'quote' ? { ...b, showQuoteMarks } : b,
                          )
                        }
                      />
                      <SegmentedControl
                        label="Alignment"
                        value={editingBlock.alignment}
                        disabled={!isStudio}
                        onChange={(alignment) =>
                          handleUpdateBlock(editingBlock.id, (b) =>
                            b.type === 'quote' ? { ...b, alignment } : b,
                          )
                        }
                        options={STORY_ALIGNMENT_OPTIONS}
                      />
                      <SegmentedControl
                        label="Text size"
                        value={editingBlock.textSize}
                        disabled={!isStudio}
                        onChange={(textSize) =>
                          handleUpdateBlock(editingBlock.id, (b) =>
                            b.type === 'quote' ? { ...b, textSize } : b,
                          )
                        }
                        options={STORY_TEXT_SIZE_OPTIONS}
                      />
                    </>
                  )}

                  {editingBlock.type === 'divider' && (
                    <>
                      <SegmentedControl
                        label="Color"
                        value={editingBlock.colorMode}
                        disabled={!isStudio}
                        onChange={(colorMode) =>
                          handleUpdateBlock(editingBlock.id, (b) =>
                            b.type === 'divider' ? { ...b, colorMode } : b,
                          )
                        }
                        options={[
                          { value: 'theme', label: 'Theme' },
                          { value: 'accent', label: 'Accent' },
                          { value: 'custom', label: 'Custom' },
                        ]}
                      />
                      {editingBlock.colorMode === 'custom' && (
                        <ColorSwatchField
                          label="Custom divider color"
                          value={editingBlock.customColor || draftConfig.accentColor || '#7020F8'}
                          swatches={[...STUDIO_INK_SWATCHES.slice(0, 3), ...STUDIO_ACCENT_SWATCHES.slice(0, 3)]}
                          disabled={!isStudio}
                          onChange={(customColor) =>
                            handleUpdateBlock(editingBlock.id, (b) =>
                              b.type === 'divider' ? { ...b, customColor } : b,
                            )
                          }
                        />
                      )}
                      <CompactSlider
                        label="Opacity"
                        value={editingBlock.opacityPct}
                        min={10}
                        max={100}
                        step={5}
                        valueLabel={`${editingBlock.opacityPct}%`}
                        disabled={!isStudio}
                        onChange={(opacityPct) =>
                          handleUpdateBlock(editingBlock.id, (b) =>
                            b.type === 'divider' ? { ...b, opacityPct } : b,
                          )
                        }
                      />
                    </>
                  )}

                  <CompactSlider
                    label="Top spacing"
                    value={editingBlock.spacingTopPx}
                    min={0}
                    max={editingBlock.type === 'featured-photo' || editingBlock.type === 'divider' ? 120 : 160}
                    step={4}
                    valueLabel={`${editingBlock.spacingTopPx}px`}
                    disabled={!isStudio}
                    onChange={(spacingTopPx) =>
                      handleUpdateBlock(editingBlock.id, (b) =>
                        b.type !== 'spacer' ? { ...b, spacingTopPx } : b,
                      )
                    }
                  />

                  <CompactSlider
                    label="Bottom spacing"
                    value={editingBlock.spacingBottomPx}
                    min={0}
                    max={editingBlock.type === 'featured-photo' || editingBlock.type === 'divider' ? 120 : 160}
                    step={4}
                    valueLabel={`${editingBlock.spacingBottomPx}px`}
                    disabled={!isStudio}
                    onChange={(spacingBottomPx) =>
                      handleUpdateBlock(editingBlock.id, (b) =>
                        b.type !== 'spacer' ? { ...b, spacingBottomPx } : b,
                      )
                    }
                  />
                </div>
              )}
            </div>
          )}

          {/* Remove / Delete Block Action */}
          <div className="pt-2 border-t border-[#ECECF2] dark:border-[#23242E]">
            <button
              type="button"
              onClick={() => handleDeleteBlock(editingBlock)}
              className="w-full h-8 rounded-[7px] border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 text-[11.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>
                {editingBlock.type === 'featured-photo'
                  ? 'Remove featured status'
                  : 'Delete story block'}
              </span>
            </button>
          </div>
        </div>
      ) : (
        /* Block List View */
        <div className="space-y-3 pt-1">
          <button
            type="button"
            disabled={!isStudio}
            data-testid="add-story-block-btn"
            onClick={() => setAddModalOpen(true)}
            className="w-full h-8.5 rounded-[8px] bg-[#7020F8] hover:bg-[#5B15D6] text-white text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-45 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.2} />
            <span>Add Story Block</span>
          </button>

          {missingRefCount > 0 && (
            <div
              data-testid="storytelling-missing-ref-banner"
              className="p-2.5 rounded-[8px] border border-amber-400/50 bg-amber-50 dark:bg-amber-500/10 flex items-start gap-2 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                {missingRefCount} story {missingRefCount === 1 ? 'block references' : 'blocks reference'}{' '}
                a removed or hidden photo and {missingRefCount === 1 ? 'is' : 'are'} hidden from guests.
              </span>
            </div>
          )}

          {sortedBlocks.length === 0 ? (
            <div className="p-4 rounded-[9px] border border-dashed border-[#DCDCE6] dark:border-[#2C2D3A] text-center space-y-1.5">
              <p className="text-[12px] font-medium text-[#2E2E3A] dark:text-[#E2E2EC]">
                No story blocks yet
              </p>
              <p className="text-[11px] text-[#707080] dark:text-[#9696A8] leading-relaxed">
                Add chapter titles, personal notes, quotes, or manually featured photographs to pace
                your gallery like a printed album.
              </p>
            </div>
          ) : (
            <div data-testid="story-blocks-list" className="space-y-2">
              {sortedBlocks.map((block) => {
                const meta = getStoryBlockTypeMeta(block.type);
                const Icon = getBlockIcon(block.type);
                const refPhoto = block.targetMediaId ? mediaById.get(block.targetMediaId) : undefined;
                const isMissingRef = isStoryBlockReferenceMissing(block, mediaIdSet);
                const siblings = getSiblingsInPlacement(storytelling.blocks, block.id);
                const siblingIdx = siblings.findIndex((s) => s.id === block.id);
                const canReorder = siblings.length > 1;
                const summary = getStoryBlockSummaryText(block, mediaFilenameById);
                const placementLabel = getStoryPlacementLabel(block, mediaIndexById);

                return (
                  <div
                    key={block.id}
                    data-testid="story-block-list-item"
                    data-block-id={block.id}
                    data-block-type={block.type}
                    className={`rounded-[9px] border transition-colors ${
                      isMissingRef
                        ? 'border-amber-400/60 bg-amber-50/40 dark:bg-amber-500/8'
                        : block.visible
                          ? 'border-[#E5E5EC] dark:border-[#262732] bg-[#FAFAFD] dark:bg-[#111216]'
                          : 'border-[#EAEAF2] dark:border-[#22232D] bg-[#F7F7FA] dark:bg-[#101115] opacity-65'
                    }`}
                  >
                    <div className="p-2 flex items-center gap-2">
                      {/* Placement reference thumbnail or block icon */}
                      <button
                        type="button"
                        onClick={() => {
                          setAdvancedOpen(false);
                          onChangeEditingBlockId(block.id);
                          onScrollToBlock(block.id);
                        }}
                        aria-label={`Edit ${meta.label}: ${summary}`}
                        className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        {refPhoto ? (
                          <div className="w-9 h-9 rounded-[6px] overflow-hidden bg-[#ECECF2] dark:bg-[#22232D] shrink-0 border border-black/5">
                            <SafeImage
                              src={refPhoto.thumbUrl}
                              alt={refPhoto.filename}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ) : (
                          <div
                            className={`w-9 h-9 rounded-[6px] flex items-center justify-center shrink-0 ${
                              isMissingRef
                                ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300'
                                : 'bg-[#EFEFF6] dark:bg-[#1D1E28] text-[#5C5C6B] dark:text-[#A1A1B2]'
                            }`}
                          >
                            {isMissingRef ? (
                              <AlertTriangle className="w-3.5 h-3.5" />
                            ) : (
                              <Icon className="w-3.5 h-3.5" strokeWidth={1.8} />
                            )}
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <span className="block text-[11.5px] font-semibold text-[#111114] dark:text-[#F4F4F8] truncate">
                            {summary}
                          </span>
                          <span className="block text-[10.5px] text-[#6E6E7D] dark:text-[#9696A8] truncate">
                            {meta.shortLabel} · {placementLabel}
                          </span>
                        </div>
                      </button>

                      {/* Inline Quick Actions */}
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateBlock(block.id, (b) => ({ ...b, visible: !b.visible }))
                          }
                          aria-label={
                            block.visible
                              ? `Hide ${meta.label} (${summary})`
                              : `Show ${meta.label} (${summary})`
                          }
                          title={block.visible ? 'Hide block' : 'Show block'}
                          className="w-6 h-6 rounded-[5px] inline-flex items-center justify-center text-[#646474] dark:text-[#9898A8] hover:text-[#111114] dark:hover:text-white hover:bg-[#ECECF2] dark:hover:bg-[#23242E] cursor-pointer"
                        >
                          {block.visible ? (
                            <Eye className="w-3 h-3" />
                          ) : (
                            <EyeOff className="w-3 h-3" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setAdvancedOpen(false);
                            onChangeEditingBlockId(block.id);
                            onScrollToBlock(block.id);
                          }}
                          aria-label={`Edit ${meta.label} (${summary})`}
                          title="Edit block"
                          className="w-6 h-6 rounded-[5px] inline-flex items-center justify-center text-[#646474] dark:text-[#9898A8] hover:text-[#7020F8] hover:bg-[#ECECF2] dark:hover:bg-[#23242E] cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteBlock(block)}
                          aria-label={
                            block.type === 'featured-photo'
                              ? `Remove featured status for ${summary}`
                              : `Delete ${meta.label} (${summary})`
                          }
                          title={
                            block.type === 'featured-photo' ? 'Remove featured status' : 'Delete block'
                          }
                          className="w-6 h-6 rounded-[5px] inline-flex items-center justify-center text-[#646474] dark:text-[#9898A8] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Secondary Footer Row for Placement Move / Repair */}
                    {(canReorder || isMissingRef || block.type !== 'featured-photo') && (
                      <div className="px-2 py-1.5 border-t border-[#ECECF2] dark:border-[#22232D] flex items-center justify-between gap-2 text-[10.5px]">
                        {isMissingRef ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPickerState(
                                block.type === 'featured-photo'
                                  ? { mode: 'edit-featured-photo', blockId: block.id }
                                  : { mode: 'edit-placement', blockId: block.id },
                              )
                            }
                            className="font-semibold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer"
                          >
                            Reassign photograph
                          </button>
                        ) : block.type !== 'featured-photo' ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPickerState({ mode: 'edit-placement', blockId: block.id })
                            }
                            className="text-[#646474] dark:text-[#9898A8] hover:text-[#7020F8] font-medium cursor-pointer"
                          >
                            Move placement
                          </button>
                        ) : (
                          <span className="text-[#78788A]">Kept in sequence</span>
                        )}

                        {canReorder && (
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              disabled={siblingIdx <= 0}
                              onClick={() => handleMoveBlock(block.id, 'up')}
                              aria-label={`Move ${meta.label} up`}
                              title="Move up"
                              className="w-5.5 h-5.5 rounded-[4px] inline-flex items-center justify-center text-[#646474] dark:text-[#9898A8] hover:text-[#111114] dark:hover:text-white hover:bg-[#ECECF2] dark:hover:bg-[#23242E] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={siblingIdx < 0 || siblingIdx >= siblings.length - 1}
                              onClick={() => handleMoveBlock(block.id, 'down')}
                              aria-label={`Move ${meta.label} down`}
                              title="Move down"
                              className="w-5.5 h-5.5 rounded-[4px] inline-flex items-center justify-center text-[#646474] dark:text-[#9898A8] hover:text-[#111114] dark:hover:text-white hover:bg-[#ECECF2] dark:hover:bg-[#23242E] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Add Story Block Picker Modal (6 curated editorial block types) */}
      {addModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add Story Block"
          data-testid="add-story-block-modal"
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setAddModalOpen(false);
          }}
        >
          <div className="w-full max-w-[560px] rounded-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B36] shadow-2xl overflow-hidden text-[#111114] dark:text-[#F4F4F8]">
            <div className="px-5 py-4 border-b border-[#ECECF2] dark:border-[#24252E] flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold tracking-[-0.015em]">Add Story Block</h2>
                <p className="text-[12px] text-[#646474] dark:text-[#9898A8] mt-0.5">
                  Choose an editorial element to pace your gallery narrative.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                aria-label="Close Add Story Block"
                className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center text-[#646474] hover:text-[#111114] dark:hover:text-white hover:bg-[#F2F2F7] dark:hover:bg-[#242530] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {STORY_BLOCK_TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.type}
                  type="button"
                  data-testid={`story-type-option-${opt.type}`}
                  onClick={() => handleChooseNewBlockType(opt.type)}
                  className="group p-3 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B36] hover:border-[#7020F8] hover:bg-[#7020F8]/[0.04] text-left transition-all cursor-pointer space-y-2"
                >
                  <div className="rounded-[7px] bg-[#F5F5FA] dark:bg-[#111216] p-1.5 text-[#323242] dark:text-[#C8C8D8] group-hover:text-[#7020F8] transition-colors">
                    <BlockTypeDiagram type={opt.type} />
                  </div>
                  <div>
                    <span className="block text-[12.5px] font-semibold leading-snug">
                      {opt.label}
                    </span>
                    <span className="block text-[11px] text-[#6E6E7D] dark:text-[#9696A8] leading-relaxed mt-0.5">
                      {opt.description}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Visual Photograph Thumbnail & Placement Picker Modal */}
      {pickerProps && (
        <StoryPhotoPickerModal
          open={Boolean(pickerState)}
          title={pickerProps.title}
          description={pickerProps.description}
          media={galleryMedia}
          selectedMediaId={pickerProps.selectedMediaId}
          disabledMediaIds={pickerProps.disabledMediaIds}
          showPlacementModes={pickerProps.showPlacementModes}
          initialPlacement={pickerProps.initialPlacement}
          onConfirm={handlePickerConfirm}
          onClose={() => setPickerState(null)}
        />
      )}
    </div>
  );
}
