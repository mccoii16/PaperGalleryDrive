import React, { useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Download, Heart, Image as ImageIcon, X } from 'lucide-react';
import type { CoverStyle, GalleryMediaItem } from '../../types/gallery';
import { SafeImage } from '../SafeImage';
import { distributeMasonryColumns, getNormalizedAspectRatio } from '../../utils/masonryLayout';
import { useAccessibleDialog } from '../../hooks/useAccessibleDialog';

interface NewGalleryLivePreviewProps {
  title: string;
  studioName: string;
  eventDate?: string;
  media: GalleryMediaItem[];
  coverMediaId: string;
  coverStyle: CoverStyle;
  theme: 'light' | 'dark';
  allowDownloads: boolean;
  statusLabel: 'Draft' | 'Live';
  onSelectCover: (mediaId: string) => void;
}

export function NewGalleryLivePreview({
  title,
  studioName,
  eventDate,
  media,
  coverMediaId,
  coverStyle,
  theme,
  allowDownloads,
  statusLabel,
  onSelectCover,
}: NewGalleryLivePreviewProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const closePickerRef = useRef<HTMLButtonElement | null>(null);

  useAccessibleDialog(pickerOpen, () => setPickerOpen(false), closePickerRef);

  const visibleMedia = useMemo(() => media.filter((m) => !m.hidden), [media]);
  const coverPhoto = useMemo(
    () => visibleMedia.find((m) => m.id === coverMediaId) || visibleMedia[0] || null,
    [visibleMedia, coverMediaId],
  );

  // Use up to 15 photos for snappy live preview, distributed in natural-proportion masonry
  const previewPhotos = useMemo(() => visibleMedia.slice(0, 15), [visibleMedia]);
  const desktopColumns = useMemo(
    () =>
      distributeMasonryColumns(previewPhotos, 5, (photo) => {
        const ratio = getNormalizedAspectRatio(photo.width, photo.height, photo.isPhotostrip);
        return 1 / ratio;
      }).columns,
    [previewPhotos],
  );
  const mobileColumns = useMemo(
    () =>
      distributeMasonryColumns(previewPhotos, 3, (photo) => {
        const ratio = getNormalizedAspectRatio(photo.width, photo.height, photo.isPhotostrip);
        return 1 / ratio;
      }).columns,
    [previewPhotos],
  );

  const isDarkPreview = theme === 'dark';
  const displayTitle = title.trim() || 'Untitled gallery';

  return (
    <div className="space-y-3" data-testid="new-gallery-live-preview">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[15px]">
          <span className="font-semibold text-[#111114] dark:text-[#F4F4F8]">Client preview</span>
          <span className="text-[#626270] dark:text-[#A1A1B2]">·</span>
          <span className="text-[14px] text-[#626270] dark:text-[#A1A1B2]">{statusLabel}</span>
        </div>
        {visibleMedia.length > 0 && (
          <span className="text-[12.5px] text-[#626270] dark:text-[#A1A1B2] tabular-nums">
            {visibleMedia.length} {visibleMedia.length === 1 ? 'photo' : 'photos'}
          </span>
        )}
      </div>

      {/* Live Preview Stage */}
      <div
        className={`rounded-[14px] border overflow-hidden transition-colors duration-200 shadow-[0_8px_28px_rgba(17,17,20,0.06)] ${
          isDarkPreview
            ? 'bg-[#111216] text-white border-[#2A2B35]'
            : 'bg-white text-[#111114] border-[#E5E5EC]'
        }`}
      >
        {/* Cover Area */}
        {coverStyle === 'minimal' ? (
          <div
            className={`px-6 py-7 border-b ${
              isDarkPreview ? 'border-white/10 bg-[#17181E]' : 'border-[#E5E5EC] bg-[#FAFAFC]'
            }`}
          >
            {studioName && (
              <p className={`text-[11px] uppercase tracking-[0.14em] mb-1.5 ${isDarkPreview ? 'text-white/65' : 'text-[#626270]'}`}>
                {studioName}
              </p>
            )}
            <h3 className="text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] leading-tight truncate">
              {displayTitle}
            </h3>
            {eventDate && (
              <p className={`text-[12.5px] mt-1 ${isDarkPreview ? 'text-white/65' : 'text-[#626270]'}`}>
                {eventDate}
              </p>
            )}
          </div>
        ) : coverPhoto ? (
          <div
            className={`relative w-full overflow-hidden ${
              coverStyle === 'fullscreen' ? 'h-[240px] sm:h-[280px]' : 'h-[195px] sm:h-[225px]'
            }`}
          >
            <SafeImage
              src={coverPhoto.previewUrl || coverPhoto.thumbUrl}
              fallbackSrc={coverPhoto.thumbUrl}
              alt={displayTitle}
              className="w-full h-full object-cover"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent"
            />
            <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 text-white">
              {studioName && coverStyle === 'fullscreen' && (
                <p className="text-[11px] uppercase tracking-[0.16em] text-white/80 mb-1">
                  {studioName}
                </p>
              )}
              <h3 className="text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] leading-tight drop-shadow-xs truncate">
                {displayTitle}
              </h3>
              {eventDate && (
                <p className="text-[12.5px] text-white/80 mt-0.5">{eventDate}</p>
              )}
            </div>
          </div>
        ) : (
          <div
            className={`h-[190px] flex flex-col items-center justify-center gap-2 px-6 text-center ${
              isDarkPreview ? 'bg-[#17181E] text-white/70' : 'bg-[#F5F5F9] text-[#626270]'
            }`}
          >
            <ImageIcon className="w-7 h-7 opacity-50" aria-hidden="true" />
            <p className="text-[15px] font-semibold text-current">{displayTitle}</p>
            <p className="text-[12.5px] opacity-80">No photos in this folder yet</p>
          </div>
        )}

        {/* Mini Client Toolbar */}
        <div
          className={`px-4 py-2.5 border-b flex items-center justify-between text-[12.5px] ${
            isDarkPreview
              ? 'border-white/10 text-white/85'
              : 'border-[#EFEFF5] text-[#111114]'
          }`}
        >
          <span className="inline-flex items-center gap-1 font-medium">
            <span>All photos</span>
            <ChevronDown className="w-3.5 h-3.5 opacity-60" aria-hidden="true" />
          </span>
          <div className="flex items-center gap-3 opacity-75">
            <Heart className="w-3.5 h-3.5" aria-hidden="true" />
            {allowDownloads && <Download className="w-3.5 h-3.5" aria-hidden="true" />}
          </div>
        </div>

        {/* Natural-Proportion Masonry Grid */}
        <div className="p-3 sm:p-3.5">
          {previewPhotos.length > 0 ? (
            <>
              {/* Desktop 5-col preview */}
              <div className="hidden sm:grid grid-cols-5 gap-1.5 items-start">
                {desktopColumns.map((col, colIdx) => (
                  <div key={colIdx} className="flex flex-col gap-1.5 min-w-0">
                    {col.map(({ item: photo }) => {
                      const ratio = getNormalizedAspectRatio(photo.width, photo.height, photo.isPhotostrip);
                      return (
                        <div
                          key={photo.id}
                          style={{ aspectRatio: `${ratio}` }}
                          className={`pc-tile relative w-full rounded-[6px] overflow-hidden ${
                            isDarkPreview ? 'bg-[#1E1F27]' : 'bg-[#F2F2F7]'
                          }`}
                        >
                          <SafeImage
                            src={photo.thumbUrl || photo.previewUrl}
                            fallbackSrc={photo.previewUrl}
                            alt={photo.filename}
                            loading="lazy"
                            className="pc-tile-img block w-full h-full object-cover"
                          />
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>

              {/* Mobile 3-col preview */}
              <div className="grid sm:hidden grid-cols-3 gap-1.5 items-start">
                {mobileColumns.map((col, colIdx) => (
                  <div key={colIdx} className="flex flex-col gap-1.5 min-w-0">
                    {col.map(({ item: photo }) => {
                      const ratio = getNormalizedAspectRatio(photo.width, photo.height, photo.isPhotostrip);
                      return (
                        <div
                          key={photo.id}
                          style={{ aspectRatio: `${ratio}` }}
                          className={`w-full rounded-[6px] overflow-hidden ${
                            isDarkPreview ? 'bg-[#1E1F27]' : 'bg-[#F2F2F7]'
                          }`}
                        >
                          <SafeImage
                            src={photo.thumbUrl || photo.previewUrl}
                            fallbackSrc={photo.previewUrl}
                            alt={photo.filename}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div
              className={`py-10 text-center text-[13px] ${
                isDarkPreview ? 'text-white/60' : 'text-[#626270]'
              }`}
            >
              Add JPEG, PNG, or WebP photos to your Drive folder and Piclaya will populate this masonry grid automatically.
            </div>
          )}
        </div>
      </div>

      {/* Change Cover Trigger */}
      {visibleMedia.length > 1 && coverStyle !== 'minimal' && (
        <div>
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="text-[14px] font-medium text-[#7020F8] dark:text-[#A78BFA] hover:underline cursor-pointer"
          >
            Change cover
          </button>
        </div>
      )}

      {/* Cover Photo Picker Dialog */}
      {pickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose cover photo"
          className="fixed inset-0 z-50 bg-[#111114]/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPickerOpen(false);
          }}
        >
          <div className="pc-panel-enter w-full max-w-2xl bg-white dark:bg-[#17181E] text-[#111114] dark:text-[#F4F4F8] border border-[#E5E5EC] dark:border-[#2A2B35] rounded-[14px] shadow-2xl overflow-hidden max-h-[85vh] flex flex-col">
            <div className="px-5 py-4 border-b border-[#E5E5EC] dark:border-[#262730] flex items-center justify-between gap-3">
              <div>
                <h3 className="text-[17px] font-semibold">Choose cover photo</h3>
                <p className="text-[13px] text-[#626270] dark:text-[#A1A1B2]">
                  Select any photo from your connected folder.
                </p>
              </div>
              <button
                ref={closePickerRef}
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label="Close cover picker"
                className="w-9 h-9 rounded-[10px] flex items-center justify-center text-[#626270] dark:text-[#A1A1B2] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {visibleMedia.slice(0, 48).map((photo) => {
                const selected = (coverPhoto?.id || '') === photo.id;
                return (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => {
                      onSelectCover(photo.id);
                      setPickerOpen(false);
                    }}
                    className={`pc-tile relative aspect-[4/3] rounded-[10px] overflow-hidden border-2 transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#7020F8] ring-2 ring-[#7020F8]/30'
                        : 'border-transparent hover:border-[#7020F8]/60'
                    }`}
                  >
                    <SafeImage
                      src={photo.thumbUrl || photo.previewUrl}
                      fallbackSrc={photo.previewUrl}
                      alt={photo.filename}
                      loading="lazy"
                      className="pc-tile-img block w-full h-full object-cover"
                    />
                    {selected && (
                      <span className="absolute top-1.5 right-1.5 z-10 w-6 h-6 rounded-full bg-[#7020F8] text-white flex items-center justify-center shadow">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
