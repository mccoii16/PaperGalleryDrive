import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  Archive,
  ArchiveRestore,
  Calendar,
  Check,
  Copy,
  CopyPlus,
  ExternalLink,
  Eye,
  Globe,
  GlobeLock,
  Image as ImageIcon,
  Link2,
  Lock,
  MoreHorizontal,
  Pencil,
  QrCode,
  SlidersHorizontal,
  Trash2,
  Users,
} from 'lucide-react';
import type { GalleryMediaItem, GalleryRecord } from '../../types/gallery';
import { SafeImage } from '../SafeImage';
import {
  formatGalleryExpiration,
  formatShortEventDate,
  getNormalizedAspectRatio,
} from '../../utils/masonryLayout';

interface GalleryDashboardCardProps {
  gallery: GalleryRecord;
  coverMedia: GalleryMediaItem | null;
  publicUrl: string;
  staggerIndex: number;
  reducedMotion: boolean;
  onCopyLink: (gallery: GalleryRecord, url: string) => Promise<boolean>;
  onOpenQr: (gallery: GalleryRecord) => void;
  onDuplicate: (gallery: GalleryRecord) => void;
  onTogglePublish: (gallery: GalleryRecord) => void;
  onToggleArchive: (gallery: GalleryRecord) => void;
  onRequestDelete: (gallery: GalleryRecord) => void;
  onCoverDimensionLoaded?: (galleryId: string, width: number, height: number) => void;
}

const STATUS_BADGE_MAP: Record<
  GalleryRecord['status'],
  { label: string; dotClass: string; textClass: string }
> = {
  published: {
    label: 'Published',
    dotClass: 'bg-[#16A34A]',
    textClass: 'text-[#111114]',
  },
  draft: {
    label: 'Draft',
    dotClass: 'bg-[#858591]',
    textClass: 'text-[#60606F]',
  },
  archived: {
    label: 'Archived',
    dotClass: 'bg-[#D97706]',
    textClass: 'text-[#60606F]',
  },
  expired: {
    label: 'Expired',
    dotClass: 'bg-[#DC2626]',
    textClass: 'text-[#DC2626]',
  },
};

export function GalleryDashboardCard({
  gallery,
  coverMedia,
  publicUrl,
  staggerIndex,
  reducedMotion,
  onCopyLink,
  onOpenQr,
  onDuplicate,
  onTogglePublish,
  onToggleArchive,
  onRequestDelete,
  onCoverDimensionLoaded,
}: GalleryDashboardCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [menuCoords, setMenuCoords] = useState<{ top: number; left: number; openUp: boolean }>({
    top: 0,
    left: 0,
    openUp: false,
  });

  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const menuPanelRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Compute viewport-aware floating coordinates so the three-dot menu is never clipped
  useLayoutEffect(() => {
    if (!menuOpen) return;

    const updatePosition = () => {
      const btn = menuButtonRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const menuWidth = 224;
      const estimatedMenuHeight = 360;
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUp = spaceBelow < estimatedMenuHeight && rect.top > spaceBelow;

      const clampedLeft = Math.max(
        12,
        Math.min(window.innerWidth - menuWidth - 12, rect.right - menuWidth),
      );
      const top = openUp ? Math.max(12, rect.top - 6) : Math.min(window.innerHeight - 12, rect.bottom + 6);

      setMenuCoords({ top, left: clampedLeft, openUp });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [menuOpen]);

  // Close menu on outside click or Escape key
  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuPanelRef.current?.contains(target) ||
        menuButtonRef.current?.contains(target)
      ) {
        return;
      }
      setMenuOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const handleCopyAction = async () => {
    const ok = await onCopyLink(gallery, publicUrl);
    if (ok) {
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const statusMeta = STATUS_BADGE_MAP[gallery.status] || STATUS_BADGE_MAP.draft;
  const expiration = formatGalleryExpiration(gallery.expiresAt, gallery.status);
  const formattedDate = formatShortEventDate(gallery.eventDate);
  const rawAspect = getNormalizedAspectRatio(
    coverMedia?.width,
    coverMedia?.height,
    coverMedia?.isPhotostrip,
  );
  // Keep natural portrait vs landscape proportion while preventing extreme slivers
  const cardCoverAspect = Math.max(0.62, Math.min(1.85, rawAspect));
  const revealDelayMs = reducedMotion ? 0 : Math.min(300, staggerIndex * 60);

  return (
    <article
      data-gallery-card-id={gallery.id}
      data-testid="gallery-dashboard-card"
      style={
        reducedMotion
          ? undefined
          : {
              animationDelay: `${revealDelayMs}ms`,
            }
      }
      className={`${
        reducedMotion ? '' : 'pc-card-rise'
      } group relative bg-white border border-[#E5E5EC] rounded-[16px] flex flex-col transition-[transform,box-shadow,border-color] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[3px] hover:shadow-[0_14px_34px_rgba(17,17,20,0.08)] hover:border-[#D4D4E0]`}
    >
      {/* Natural Aspect Ratio Cover Media Frame */}
      <Link
        to={`/editor/${gallery.id}`}
        aria-label={`Open ${gallery.eventName} in live editor`}
        style={{ aspectRatio: String(cardCoverAspect) }}
        className="relative block w-full rounded-t-[15px] overflow-hidden bg-[#F4F3F8]"
      >
        {coverMedia?.thumbUrl ? (
          <SafeImage
            src={coverMedia.thumbUrl}
            fallbackSrc={coverMedia.previewUrl}
            alt={gallery.eventName}
            loading={staggerIndex < 6 ? 'eager' : 'lazy'}
            onLoad={(e) => {
              const img = e.currentTarget;
              if (
                onCoverDimensionLoaded &&
                img.naturalWidth > 0 &&
                img.naturalHeight > 0 &&
                (!coverMedia.width || !coverMedia.height)
              ) {
                onCoverDimensionLoaded(gallery.id, img.naturalWidth, img.naturalHeight);
              }
            }}
            className="w-full h-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.035]"
            style={{
              objectPosition:
                rawAspect < 0.95 ? '50% 24%' : '50% 42%',
            }}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#858591]">
            <ImageIcon className="w-7 h-7 opacity-55" strokeWidth={1.5} aria-hidden="true" />
            <span className="text-[12px] font-medium">No cover photo</span>
          </div>
        )}

        {/* Compact Status Pill — Upper Left */}
        <span
          className={`absolute top-3.5 left-3.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-xs shadow-[0_2px_10px_rgba(17,17,20,0.12)] text-[12px] font-semibold leading-none ${statusMeta.textClass}`}
        >
          <span
            aria-hidden="true"
            className={`w-2 h-2 rounded-full shrink-0 ${statusMeta.dotClass}`}
          />
          <span>{statusMeta.label}</span>
        </span>
      </Link>

      {/* Card Info Body */}
      <div className="px-5 pt-4 pb-4 flex flex-col">
        {/* Title + Overflow Three-Dot Menu */}
        <div className="flex items-start justify-between gap-2">
          <h2 className="min-w-0 flex-1 text-[20px] sm:text-[21px] font-semibold tracking-[-0.025em] leading-[1.24] text-[#111114]">
            <Link
              to={`/editor/${gallery.id}`}
              className="block truncate hover:text-[#7020F8] transition-colors"
            >
              {gallery.eventName}
            </Link>
          </h2>

          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={`More actions for ${gallery.eventName}`}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            data-testid={`gallery-menu-btn-${gallery.id}`}
            className="w-8 h-8 -mr-1.5 -mt-0.5 rounded-lg flex items-center justify-center text-[#111114]/75 hover:text-[#111114] hover:bg-[#F4F4F8] transition-colors shrink-0 cursor-pointer"
          >
            <MoreHorizontal className="w-[18px] h-[18px]" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        {/* Category · Event Date */}
        <p className="mt-1 text-[13.5px] text-[#60606F] flex items-center gap-1.5 flex-wrap">
          <span>{gallery.category}</span>
          {formattedDate && (
            <>
              <span aria-hidden="true">·</span>
              <span>{formattedDate}</span>
            </>
          )}
          {gallery.accessMode === 'password' && (
            <span
              title="Password protected"
              className="inline-flex items-center text-[#858591]"
            >
              <Lock className="w-3 h-3 ml-0.5" strokeWidth={1.75} aria-label="Password protected" />
            </span>
          )}
          {gallery.accessMode === 'private' && (
            <span
              title="Private (owner only)"
              className="inline-flex items-center text-[#858591]"
            >
              <GlobeLock className="w-3 h-3 ml-0.5" strokeWidth={1.75} aria-label="Private gallery" />
            </span>
          )}
        </p>

        {/* Horizontal Stats Row */}
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-[#3B3B47] tabular-nums">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <ImageIcon className="w-[15px] h-[15px] text-[#60606F]" strokeWidth={1.75} aria-hidden="true" />
            <span>
              {gallery.photoCount} {gallery.photoCount === 1 ? 'photo' : 'photos'}
            </span>
          </span>

          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <Users className="w-[15px] h-[15px] text-[#60606F]" strokeWidth={1.75} aria-hidden="true" />
            <span>
              {gallery.visitsCount} {gallery.visitsCount === 1 ? 'visit' : 'visits'}
            </span>
          </span>

          <span
            className={`inline-flex items-center gap-1.5 whitespace-nowrap ${
              expiration.tone === 'expired'
                ? 'text-[#DC2626] font-medium'
                : expiration.tone === 'warning'
                  ? 'text-[#D97706] font-medium'
                  : ''
            }`}
          >
            <Calendar
              className={`w-[15px] h-[15px] ${
                expiration.tone === 'expired'
                  ? 'text-[#DC2626]'
                  : expiration.tone === 'warning'
                    ? 'text-[#D97706]'
                    : 'text-[#60606F]'
              }`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>{expiration.label}</span>
          </span>
        </div>
      </div>

      {/* Card Footer Actions */}
      <div className="px-5 py-3.5 border-t border-[#E5E5EC]/85 flex items-center justify-between gap-2">
        <div className="flex items-center gap-5 min-w-0">
          <Link
            to={`/editor/${gallery.id}`}
            className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#7020F8] hover:text-[#5814D4] transition-colors whitespace-nowrap"
          >
            <Pencil className="w-[15px] h-[15px]" strokeWidth={1.8} aria-hidden="true" />
            <span>Live editor</span>
          </Link>

          {gallery.status === 'published' ? (
            <Link
              to={`/g/${encodeURIComponent(gallery.slug)}`}
              className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#111114] hover:text-[#7020F8] transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-[15px] h-[15px]" strokeWidth={1.8} aria-hidden="true" />
              <span>View</span>
            </Link>
          ) : (
            <Link
              to={`/editor/${gallery.id}`}
              className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#60606F] hover:text-[#111114] transition-colors whitespace-nowrap"
            >
              <Eye className="w-[15px] h-[15px]" strokeWidth={1.8} aria-hidden="true" />
              <span>Preview</span>
            </Link>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onOpenQr(gallery)}
            aria-label={`QR code for ${gallery.eventName}`}
            title="QR code & share card"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#111114]/80 hover:text-[#7020F8] hover:bg-[#F4EFFF] transition-colors cursor-pointer"
          >
            <QrCode className="w-[17px] h-[17px]" strokeWidth={1.75} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => void handleCopyAction()}
            aria-label={`Copy link for ${gallery.eventName}`}
            title={copied ? 'Copied!' : 'Copy gallery link'}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
              copied
                ? 'text-[#16A34A] bg-[#DCFCE7]'
                : 'text-[#111114]/80 hover:text-[#7020F8] hover:bg-[#F4EFFF]'
            }`}
          >
            {copied ? (
              <Check className="w-[17px] h-[17px]" strokeWidth={2.25} aria-hidden="true" />
            ) : (
              <Link2 className="w-[17px] h-[17px]" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Portal-Mounted Three-Dot Overflow Menu (Never Clipped by Cards) */}
      {menuOpen &&
        createPortal(
          <div
            ref={menuPanelRef}
            role="menu"
            aria-label={`Actions for ${gallery.eventName}`}
            data-testid={`gallery-menu-panel-${gallery.id}`}
            style={{
              position: 'fixed',
              top: menuCoords.openUp ? undefined : `${menuCoords.top}px`,
              bottom: menuCoords.openUp ? `${window.innerHeight - menuCoords.top}px` : undefined,
              left: `${menuCoords.left}px`,
              width: '224px',
            }}
            className="pc-menu-pop z-50 rounded-2xl bg-white border border-[#E5E5EC] shadow-[0_18px_46px_rgba(17,17,20,0.14)] py-1.5 text-[13px]"
          >
            <Link
              role="menuitem"
              to={`/editor/${gallery.id}`}
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2.5 px-3.5 py-2 font-medium text-[#111114] hover:bg-[#F7F7FA] transition-colors"
            >
              <SlidersHorizontal className="w-4 h-4 text-[#60606F]" strokeWidth={1.75} aria-hidden="true" />
              <span>Edit gallery</span>
            </Link>

            <Link
              role="menuitem"
              to={`/editor/${gallery.id}`}
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2.5 px-3.5 py-2 font-medium text-[#111114] hover:bg-[#F7F7FA] transition-colors"
            >
              <Pencil className="w-4 h-4 text-[#7020F8]" strokeWidth={1.75} aria-hidden="true" />
              <span>Open live editor</span>
            </Link>

            <Link
              role="menuitem"
              to={
                gallery.status === 'published'
                  ? `/g/${encodeURIComponent(gallery.slug)}`
                  : `/editor/${gallery.id}`
              }
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2.5 px-3.5 py-2 font-medium text-[#111114] hover:bg-[#F7F7FA] transition-colors"
            >
              <ExternalLink className="w-4 h-4 text-[#60606F]" strokeWidth={1.75} aria-hidden="true" />
              <span>Preview gallery</span>
            </Link>

            <div className="my-1 border-t border-[#E5E5EC]" />

            <button
              role="menuitem"
              type="button"
              onClick={() => {
                setMenuOpen(false);
                void handleCopyAction();
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 font-medium text-[#111114] hover:bg-[#F7F7FA] transition-colors cursor-pointer"
            >
              <Copy className="w-4 h-4 text-[#60606F]" strokeWidth={1.75} aria-hidden="true" />
              <span>Copy gallery link</span>
            </button>

            <button
              role="menuitem"
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onOpenQr(gallery);
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 font-medium text-[#111114] hover:bg-[#F7F7FA] transition-colors cursor-pointer"
            >
              <QrCode className="w-4 h-4 text-[#60606F]" strokeWidth={1.75} aria-hidden="true" />
              <span>Download QR code</span>
            </button>

            <button
              role="menuitem"
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onDuplicate(gallery);
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 font-medium text-[#111114] hover:bg-[#F7F7FA] transition-colors cursor-pointer"
            >
              <CopyPlus className="w-4 h-4 text-[#60606F]" strokeWidth={1.75} aria-hidden="true" />
              <span>Duplicate gallery</span>
            </button>

            <div className="my-1 border-t border-[#E5E5EC]" />

            <button
              role="menuitem"
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onTogglePublish(gallery);
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 font-medium text-[#111114] hover:bg-[#F7F7FA] transition-colors cursor-pointer"
            >
              {gallery.status === 'published' ? (
                <>
                  <GlobeLock className="w-4 h-4 text-[#60606F]" strokeWidth={1.75} aria-hidden="true" />
                  <span>Unpublish</span>
                </>
              ) : (
                <>
                  <Globe className="w-4 h-4 text-[#16A34A]" strokeWidth={1.75} aria-hidden="true" />
                  <span>Publish</span>
                </>
              )}
            </button>

            <button
              role="menuitem"
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onToggleArchive(gallery);
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 font-medium text-[#111114] hover:bg-[#F7F7FA] transition-colors cursor-pointer"
            >
              {gallery.status === 'archived' ? (
                <>
                  <ArchiveRestore className="w-4 h-4 text-[#60606F]" strokeWidth={1.75} aria-hidden="true" />
                  <span>Restore gallery</span>
                </>
              ) : (
                <>
                  <Archive className="w-4 h-4 text-[#60606F]" strokeWidth={1.75} aria-hidden="true" />
                  <span>Archive</span>
                </>
              )}
            </button>

            <div className="my-1 border-t border-[#E5E5EC]" />

            <button
              role="menuitem"
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onRequestDelete(gallery);
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 font-medium text-[#DC2626] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Delete gallery</span>
            </button>
          </div>,
          document.body,
        )}
    </article>
  );
}
