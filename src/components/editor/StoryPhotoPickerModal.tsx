import React, { useEffect, useMemo, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import type { PublicGalleryMediaItem, StoryPlacementAnchor } from '../../types/gallery';
import { STORY_PLACEMENT_OPTIONS } from '../../utils/storytellingEngine';
import { SafeImage } from '../SafeImage';

interface StoryPhotoPickerModalProps {
  open: boolean;
  title: string;
  description?: string;
  media: PublicGalleryMediaItem[];
  selectedMediaId?: string;
  /** Optional set of photo IDs already featured by another block (preventing duplicates). */
  disabledMediaIds?: ReadonlySet<string>;
  /** When true, also shows the 4 placement anchor choices (Beginning / Before / After / End). */
  showPlacementModes?: boolean;
  initialPlacement?: StoryPlacementAnchor;
  onConfirm: (result: { placement: StoryPlacementAnchor; targetMediaId?: string }) => void;
  onClose: () => void;
}

export function StoryPhotoPickerModal({
  open,
  title,
  description,
  media,
  selectedMediaId = '',
  disabledMediaIds,
  showPlacementModes = false,
  initialPlacement = 'before-photo',
  onConfirm,
  onClose,
}: StoryPhotoPickerModalProps) {
  const [placement, setPlacement] = useState<StoryPlacementAnchor>(initialPlacement);
  const [chosenMediaId, setChosenMediaId] = useState<string>(selectedMediaId);
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(48);

  useEffect(() => {
    if (!open) return;
    setPlacement(initialPlacement);
    setChosenMediaId(selectedMediaId);
    setSearch('');
    setLimit(48);
  }, [open, initialPlacement, selectedMediaId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const indexedMedia = useMemo(
    () => media.map((item, idx) => ({ item, number: idx + 1 })),
    [media],
  );

  const filteredMedia = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return indexedMedia;
    return indexedMedia.filter(
      ({ item, number }) =>
        item.filename.toLowerCase().includes(q) || `#${number}` === q || String(number) === q,
    );
  }, [indexedMedia, search]);

  if (!open) return null;

  const needsPhoto =
    !showPlacementModes || placement === 'before-photo' || placement === 'after-photo';
  const canConfirm = !needsPhoto || Boolean(chosenMediaId);

  const handleConfirm = () => {
    if (!canConfirm) return;
    onConfirm({
      placement: showPlacementModes ? placement : 'before-photo',
      targetMediaId: needsPhoto ? chosenMediaId : undefined,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid="story-photo-picker-modal"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[680px] max-h-[86vh] rounded-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B36] shadow-2xl flex flex-col overflow-hidden text-[#111114] dark:text-[#F4F4F8]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#ECECF2] dark:border-[#24252E] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0 space-y-0.5">
            <h2 className="text-[15px] font-semibold tracking-[-0.015em]">{title}</h2>
            {description && (
              <p className="text-[12px] text-[#646474] dark:text-[#9898A8] leading-relaxed">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close photo picker"
            className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center text-[#646474] hover:text-[#111114] dark:hover:text-white hover:bg-[#F2F2F7] dark:hover:bg-[#242530] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {showPlacementModes && (
            <div className="space-y-2">
              <span className="block text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                Placement in gallery
              </span>
              <div className="grid grid-cols-2 gap-2">
                {STORY_PLACEMENT_OPTIONS.map((opt) => {
                  const active = placement === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setPlacement(opt.value)}
                      className={`p-2.5 rounded-[9px] border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#7020F8] bg-[#7020F8]/8'
                          : 'border-[#E5E5EC] dark:border-[#2A2B36] hover:border-[#C8C8D6] dark:hover:border-[#3A3C4C]'
                      }`}
                    >
                      <span className="block text-[12px] font-semibold leading-snug">
                        {opt.label}
                      </span>
                      <span className="block text-[11px] text-[#6E6E7D] dark:text-[#9696A8] mt-0.5">
                        {opt.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {needsPhoto && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11.5px] font-medium text-[#5C5C6B] dark:text-[#A1A1B2]">
                  {showPlacementModes
                    ? placement === 'before-photo'
                      ? 'Choose photograph this block appears before'
                      : 'Choose photograph this block appears after'
                    : 'Choose a gallery photograph'}
                </span>
                <span className="text-[11px] text-[#78788A] tabular-nums">
                  {filteredMedia.length} photo{filteredMedia.length === 1 ? '' : 's'}
                </span>
              </div>

              {media.length > 8 && (
                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-[#8A8A9C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter by filename or photo number (e.g. #4)…"
                    aria-label="Filter gallery photographs"
                    className="w-full h-9 pl-8 pr-3 rounded-[8px] text-[12.5px] bg-[#FAFAFD] dark:bg-[#111216] border border-[#E2E2EC] dark:border-[#2A2B36] focus:outline-none focus:border-[#7020F8]"
                  />
                </div>
              )}

              {filteredMedia.length === 0 ? (
                <div className="py-10 text-center text-[12.5px] text-[#707080] dark:text-[#9696A8] border border-dashed border-[#DCDCE6] dark:border-[#2C2D3A] rounded-[10px]">
                  {media.length === 0
                    ? 'No visible photographs available in this gallery.'
                    : 'No photographs match your search.'}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                    {filteredMedia.slice(0, limit).map(({ item, number }) => {
                      const isSelected = chosenMediaId === item.id;
                      const isDisabled = Boolean(disabledMediaIds?.has(item.id) && !isSelected);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={isDisabled}
                          aria-pressed={isSelected}
                          aria-label={`Select photograph #${number}: ${item.filename}${isDisabled ? ' (already featured)' : ''}`}
                          onClick={() => setChosenMediaId(item.id)}
                          className={`group relative rounded-[8px] overflow-hidden border text-left transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                            isSelected
                              ? 'border-[#7020F8] ring-2 ring-[#7020F8]/35'
                              : 'border-[#E5E5EC] dark:border-[#2A2B36] hover:border-[#7020F8]/55'
                          }`}
                        >
                          <div className="aspect-[4/3] bg-[#F2F2F7] dark:bg-[#22232D] overflow-hidden">
                            <SafeImage
                              src={item.thumbUrl || item.previewUrl}
                              alt={item.filename}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="px-2 py-1.5 bg-white dark:bg-[#15161C] flex items-center justify-between gap-1">
                            <span className="text-[10.5px] font-medium truncate text-[#363644] dark:text-[#D4D4E0]">
                              <span className="tabular-nums text-[#78788A]">#{number}</span>{' '}
                              {item.filename}
                            </span>
                            {isSelected && (
                              <span className="w-4 h-4 rounded-full bg-[#7020F8] text-white inline-flex items-center justify-center shrink-0">
                                <Check className="w-2.5 h-2.5" strokeWidth={2.5} aria-hidden="true" />
                              </span>
                            )}
                          </div>
                          {isDisabled && (
                            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 text-white text-[9.5px] font-medium">
                              Featured
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {limit < filteredMedia.length && (
                    <div className="pt-1 flex justify-center">
                      <button
                        type="button"
                        onClick={() => setLimit((prev) => prev + 48)}
                        className="h-8 px-4 rounded-[8px] border border-[#DCDCE6] dark:border-[#2E2F3C] text-[12px] font-medium hover:bg-[#F4F4F9] dark:hover:bg-[#22232E] cursor-pointer"
                      >
                        Show more ({filteredMedia.length - limit} remaining)
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#ECECF2] dark:border-[#24252E] bg-[#FAFAFD] dark:bg-[#13141A] flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3.5 rounded-[8px] border border-[#DCDCE6] dark:border-[#2E2F3C] text-[12px] font-medium hover:bg-[#F2F2F7] dark:hover:bg-[#22232E] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={handleConfirm}
            data-testid="story-photo-picker-confirm"
            className="h-8 px-4 rounded-[8px] bg-[#7020F8] hover:bg-[#5B15D6] text-white text-[12px] font-semibold transition-colors disabled:opacity-45 cursor-pointer"
          >
            Confirm selection
          </button>
        </div>
      </div>
    </div>
  );
}
