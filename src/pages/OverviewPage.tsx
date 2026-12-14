import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, MessageSquarePlus, Plus } from 'lucide-react';
import { WorkspaceApiError, useApp } from '../context/AppContext';
import { QrShareModal } from '../components/QrShareModal';
import { UpgradeLimitModal } from '../components/UpgradeLimitModal';
import { GalleryDashboardCard } from '../components/dashboard/GalleryDashboardCard';
import { usePrefersReducedMotion } from '../hooks/useMotion';
import type { GalleryMediaItem, GalleryRecord } from '../types/gallery';
import { buildPublicGalleryUrl, daysUntilExpiration } from '../utils/galleryUtils';
import { PUBLIC_BETA_DASHBOARD_MESSAGE } from '../config/publicSiteFlags';
import {
  distributeMasonryColumns,
  getDashboardCardHeightWeight,
  getDashboardMasonryColumns,
} from '../utils/masonryLayout';

export function OverviewPage() {
  const {
    galleries,
    media,
    settings,
    driveStatus,
    billing,
    isPublicBetaMode,
    openFeedbackModal,
    publishGallery,
    updateGallery,
    duplicateGallery,
    archiveGallery,
    deleteGallery,
    extendGalleryExpiration,
    pushToast,
  } = useApp();

  const reducedMotion = usePrefersReducedMotion();

  const [shareGallery, setShareGallery] = useState<GalleryRecord | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<GalleryRecord | null>(null);
  const [limitGallery, setLimitGallery] = useState<GalleryRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [extendingId, setExtendingId] = useState<string | null>(null);
  const [coverDimCache, setCoverDimCache] = useState<Record<string, { w: number; h: number }>>({});

  const masonryRef = useRef<HTMLDivElement | null>(null);
  const [columnCount, setColumnCount] = useState<number>(() =>
    typeof window !== 'undefined' ? getDashboardMasonryColumns(window.innerWidth) : 3,
  );

  useEffect(() => {
    document.title = 'Overview · Piclaya';
  }, []);

  useEffect(() => {
    const updateCols = () => {
      const width = masonryRef.current?.clientWidth || window.innerWidth;
      setColumnCount(getDashboardMasonryColumns(width));
    };
    updateCols();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateCols);
      return () => window.removeEventListener('resize', updateCols);
    }

    const observer = new ResizeObserver(() => updateCols());
    if (masonryRef.current) observer.observe(masonryRef.current);
    window.addEventListener('resize', updateCols);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateCols);
    };
  }, []);

  const stats = useMemo(() => {
    const nowMs = Date.now();
    const activeCount = galleries.filter(
      (g) => g.status === 'published' && (Date.parse(g.expiresAt) || 0) > nowMs,
    ).length;
    const draftCount = galleries.filter((g) => g.status === 'draft').length;
    const totalPhotos = galleries.reduce((sum, g) => sum + (g.photoCount || 0), 0);
    const totalVisits = galleries.reduce((sum, g) => sum + (g.visitsCount || 0), 0);
    const downloadsStarted = galleries.reduce((sum, g) => sum + (g.downloadsCount || 0), 0);
    return { activeCount, draftCount, totalPhotos, totalVisits, downloadsStarted };
  }, [galleries]);

  const recentGalleries = useMemo(() => {
    return [...galleries]
      .sort((a, b) => Date.parse(b.updatedAt || '') - Date.parse(a.updatedAt || ''))
      .slice(0, 3);
  }, [galleries]);

  const coverByGalleryId = useMemo(() => {
    const map = new Map<string, GalleryMediaItem | null>();
    const byGallery = new Map<string, GalleryMediaItem[]>();
    for (const item of media) {
      const list = byGallery.get(item.galleryId);
      if (list) list.push(item);
      else byGallery.set(item.galleryId, [item]);
    }
    for (const g of recentGalleries) {
      const items = byGallery.get(g.id) || [];
      const cover = items.find((m) => m.id === g.draftConfig.coverMediaId) || items[0] || null;
      map.set(g.id, cover);
    }
    return map;
  }, [recentGalleries, media]);

  const masonryDistribution = useMemo(() => {
    return distributeMasonryColumns(recentGalleries, columnCount, (g) => {
      const cover = coverByGalleryId.get(g.id);
      const cached = coverDimCache[g.id];
      const w = cover?.width || cached?.w || null;
      const h = cover?.height || cached?.h || null;
      return getDashboardCardHeightWeight(w, h, Boolean(cover?.isPhotostrip));
    });
  }, [recentGalleries, columnCount, coverByGalleryId, coverDimCache]);

  const expiringSoon = useMemo(() => {
    return galleries
      .filter((g) => {
        if (g.status !== 'published') return false;
        const d = daysUntilExpiration(g.expiresAt);
        return d > 0 && d <= 30;
      })
      .sort((a, b) => Date.parse(a.expiresAt) - Date.parse(b.expiresAt));
  }, [galleries]);

  const handleCoverDimensionLoaded = useCallback((galleryId: string, w: number, h: number) => {
    setCoverDimCache((prev) => {
      const existing = prev[galleryId];
      if (existing && existing.w === w && existing.h === h) return prev;
      return { ...prev, [galleryId]: { w, h } };
    });
  }, []);

  const handleCopyLink = useCallback(
    async (gallery: GalleryRecord, url: string): Promise<boolean> => {
      try {
        await navigator.clipboard.writeText(url);
        pushToast(`Copied link for ${gallery.eventName}.`, 'success');
        return true;
      } catch {
        pushToast('Unable to copy automatically — open QR code modal to copy the link.', 'info');
        return false;
      }
    },
    [pushToast],
  );

  const handleTogglePublish = useCallback(
    async (gallery: GalleryRecord) => {
      try {
        if (gallery.status === 'published') {
          await updateGallery(gallery.id, { status: 'draft' });
          pushToast(`${gallery.eventName} unpublished to draft.`, 'info');
        } else {
          await publishGallery(gallery.id);
        }
      } catch (err) {
        if (
          err instanceof WorkspaceApiError &&
          err.code === 'ACTIVE_GALLERY_LIMIT_REACHED'
        ) {
          setLimitGallery(gallery);
        } else {
          pushToast(
            err instanceof Error ? err.message : 'Unable to update publication status.',
            'error',
          );
        }
      }
    },
    [publishGallery, updateGallery, pushToast],
  );

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const soonestExpiring = expiringSoon[0] || null;
  const soonestDays = soonestExpiring ? daysUntilExpiration(soonestExpiring.expiresAt) : null;
  const hasDriveIssue = !driveStatus.configured || Boolean(driveStatus.lastError);

  return (
    <div className="w-full px-4 sm:px-[4.5vw] pt-8 sm:pt-10 pb-12 space-y-8">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[38px] sm:text-[44px] font-semibold tracking-[-0.035em] leading-[1.06] text-[#111114] dark:text-[#F4F4F8]">
          Overview
        </h1>
        <Link
          to="/galleries/new"
          className="h-[46px] px-5 rounded-[10px] bg-[#7020F8] hover:bg-[#5814D4] active:scale-[0.98] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 transition-all duration-150 whitespace-nowrap shrink-0"
        >
          <Plus className="w-[17px] h-[17px]" strokeWidth={2.25} aria-hidden="true" />
          <span>New gallery</span>
        </Link>
      </div>

      {/* Subtle Public Beta Dashboard Notice */}
      {isPublicBetaMode && (
        <div
          data-testid="overview-beta-notice"
          className="px-4 py-3.5 sm:px-5 rounded-[14px] border border-[#7020F8]/18 dark:border-[#7020F8]/35 bg-[#F4EFFF]/65 dark:bg-[#221A3B]/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-2.5 text-[13.5px] sm:text-[14px] text-[#2F2B3D] dark:text-[#E7E3F8]">
            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#7020F8] text-white text-[11px] font-semibold tracking-[0.01em] shrink-0">
              Public Beta
            </span>
            <span>{PUBLIC_BETA_DASHBOARD_MESSAGE}</span>
          </div>
          <button
            type="button"
            onClick={() => openFeedbackModal('feedback')}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#7020F8] dark:text-[#C4B5FD] hover:underline whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Give Feedback</span>
          </button>
        </div>
      )}

      {/* Over-Limit Notice (only shown when genuinely over limit after expiry) */}
      {billing?.isOverFreeLimitAfterExpiry && (
        <div className="p-4 rounded-[14px] border border-[#FDE68A] dark:border-[#78350F] bg-[#FFFBEB] dark:bg-[#2B1F0E] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-[14px] text-[#92400E] dark:text-[#FCD34D]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {isPublicBetaMode
                ? `You've reached your current Public Beta active gallery limit (${billing.baseActiveGalleriesCount} of ${billing.activeGalleriesLimit}). Existing links still work, and you can archive a gallery to publish new ones or contact us if you need additional access.`
                : `Your workspace is over the Free active gallery limit (${billing.baseActiveGalleriesCount} of ${billing.activeGalleriesLimit}). Existing links still work, and you can renew or archive a gallery to publish new ones.`}
            </span>
          </div>
          {isPublicBetaMode ? (
            <Link
              to="/galleries"
              className="text-[13.5px] font-semibold text-[#7020F8] dark:text-[#C4B5FD] hover:underline whitespace-nowrap shrink-0"
            >
              Manage galleries →
            </Link>
          ) : (
            <Link
              to="/billing"
              className="text-[13.5px] font-semibold text-[#7020F8] dark:text-[#C4B5FD] hover:underline whitespace-nowrap shrink-0"
            >
              Renew plan →
            </Link>
          )}
        </div>
      )}

      {/* Compact 5-Metric Summary Card */}
      <section
        aria-label="Workspace summary metrics"
        className="rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 lg:divide-x divide-[#EFEFF5] dark:divide-[#262730]"
      >
        {[
          { label: 'Active galleries', value: stats.activeCount, title: 'Published galleries that have not expired' },
          { label: 'Drafts', value: stats.draftCount, title: 'Unpublished draft galleries' },
          { label: 'Photos', value: stats.totalPhotos, title: 'Total photos across your galleries' },
          { label: 'Gallery visits', value: stats.totalVisits, title: 'All-time gallery page visits' },
          {
            label: 'Downloads started',
            value: stats.downloadsStarted,
            title: 'All-time total files delivered across individual photo downloads and ZIP batches',
          },
        ].map((metric) => (
          <div key={metric.label} title={metric.title} className="px-5 py-5 sm:px-6 sm:py-6 space-y-1.5">
            <p className="text-[13.5px] text-[#626270] dark:text-[#A1A1B2]">{metric.label}</p>
            <p className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.03em] text-[#111114] dark:text-[#F4F4F8] tabular-nums leading-none">
              {metric.value.toLocaleString()}
            </p>
          </div>
        ))}
      </section>

      {/* Recent Galleries */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-[22px] sm:text-[24px] font-semibold tracking-[-0.025em] text-[#111114] dark:text-[#F4F4F8]">
            Recent galleries
          </h2>
          {galleries.length > 0 && (
            <Link
              to="/galleries"
              className="inline-flex items-center gap-1 text-[14px] font-semibold text-[#7020F8] dark:text-[#A78BFA] hover:underline whitespace-nowrap"
            >
              <span>View all galleries</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          )}
        </div>

        <div ref={masonryRef}>
          {recentGalleries.length === 0 ? (
            <div className="rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-[#FAFAFC] dark:bg-[#17181E] px-6 py-14 text-center space-y-3">
              <h3 className="text-[20px] font-semibold">No galleries yet</h3>
              <p className="text-[14.5px] text-[#626270] dark:text-[#A1A1B2] max-w-md mx-auto">
                Connect a Google Drive folder to create your first client gallery.
              </p>
              <div className="pt-1">
                <Link
                  to="/galleries/new"
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-[10px] bg-[#7020F8] hover:bg-[#5814D4] text-white text-[14px] font-semibold transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>New gallery</span>
                </Link>
              </div>
            </div>
          ) : (
            <div
              style={{
                gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
              }}
              className="grid gap-4 sm:gap-5 lg:gap-[22px] items-start"
            >
              {masonryDistribution.columns.map((colItems, colIdx) => (
                <div key={`recent-col-${colIdx}`} className="flex flex-col gap-4 sm:gap-5 min-w-0">
                  {colItems.map(({ item: gallery, index: sortIdx }) => {
                    const coverMedia = coverByGalleryId.get(gallery.id) || null;
                    const cachedDims = coverDimCache[gallery.id];
                    const effectiveCover =
                      coverMedia && cachedDims && (!coverMedia.width || !coverMedia.height)
                        ? { ...coverMedia, width: cachedDims.w, height: cachedDims.h }
                        : coverMedia;
                    const publicUrl = buildPublicGalleryUrl(
                      settings.publicBaseUrl,
                      gallery.slug,
                      origin,
                    );

                    return (
                      <GalleryDashboardCard
                        key={gallery.id}
                        gallery={gallery}
                        coverMedia={effectiveCover}
                        publicUrl={publicUrl}
                        staggerIndex={sortIdx}
                        reducedMotion={reducedMotion}
                        showStats={false}
                        onCopyLink={handleCopyLink}
                        onOpenQr={setShareGallery}
                        onDuplicate={(g) => void duplicateGallery(g.id)}
                        onTogglePublish={(g) => void handleTogglePublish(g)}
                        onToggleArchive={(g) => void archiveGallery(g.id)}
                        onRequestDelete={setConfirmDelete}
                        onCoverDimensionLoaded={handleCoverDimensionLoaded}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Compact Bottom Drive & Expiration Status Strip */}
      <section
        aria-label="Google Drive and expiration status"
        className={`rounded-[14px] px-4 sm:px-5 py-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[14px] ${
          hasDriveIssue
            ? 'bg-[#FEF2F2]/70 dark:bg-[#3A161A]/40 border-[#FECACA] dark:border-[#7F1D1D]'
            : soonestExpiring
              ? 'bg-[#FFFBEB] dark:bg-[#2B1F0E] border-[#FDE68A] dark:border-[#78350F]'
              : 'bg-[#F7F6FC] dark:bg-[#17181E] border-[#ECEAF6] dark:border-[#2A2B35]'
        }`}
      >
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
          <span
            aria-hidden="true"
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              hasDriveIssue
                ? 'bg-[#DC2626]'
                : soonestExpiring
                  ? 'bg-[#D97706]'
                  : 'bg-[#16A34A]'
            }`}
          />
          <span className="font-semibold text-[#111114] dark:text-[#F4F4F8]">
            {hasDriveIssue ? 'Google Drive needs attention' : 'Google Drive ready'}
          </span>
          <span className="text-[#626270] dark:text-[#A1A1B2]">
            {hasDriveIssue
              ? 'Google Drive is temporarily unavailable. Please try again in a moment.'
              : soonestExpiring
                ? `"${soonestExpiring.eventName}" expires in ${soonestDays} ${soonestDays === 1 ? 'day' : 'days'}${expiringSoon.length > 1 ? ` (+${expiringSoon.length - 1} more)` : ''}.`
                : 'No galleries expire in the next 30 days.'}
          </span>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          {!hasDriveIssue && soonestExpiring && (
            <button
              type="button"
              disabled={extendingId === soonestExpiring.id}
              onClick={async () => {
                setExtendingId(soonestExpiring.id);
                try {
                  await extendGalleryExpiration(soonestExpiring.id, 30);
                } finally {
                  setExtendingId(null);
                }
              }}
              className="h-9 px-3 rounded-[8px] border border-[#E5E5EC] dark:border-[#3A3B48] bg-white dark:bg-[#1E1F27] text-[13px] font-semibold text-[#111114] dark:text-[#F4F4F8] hover:border-[#7020F8] hover:text-[#7020F8] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              {extendingId === soonestExpiring.id ? 'Extending…' : '+30 days'}
            </button>
          )}
          <Link
            to="/settings?section=drive"
            className="inline-flex items-center gap-1 text-[14px] font-semibold text-[#7020F8] dark:text-[#A78BFA] hover:underline whitespace-nowrap"
          >
            <span>Manage connection</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {shareGallery && (
        <QrShareModal
          gallery={shareGallery}
          settings={settings}
          onClose={() => setShareGallery(null)}
          onCopySuccess={(msg) => pushToast(msg, 'success')}
        />
      )}

      {limitGallery && (
        <UpgradeLimitModal
          open={Boolean(limitGallery)}
          targetGalleryId={limitGallery.id}
          targetGalleryName={limitGallery.eventName}
          returnPath="/dashboard"
          onRetryPublish={async () => {
            await publishGallery(limitGallery.id);
          }}
          onClose={() => setLimitGallery(null)}
        />
      )}

      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111114]/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm gallery deletion"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) setConfirmDelete(null);
          }}
        >
          <div className="pc-menu-pop max-w-md w-full rounded-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] shadow-2xl p-6 space-y-4">
            <h2 className="text-[20px] font-semibold tracking-[-0.02em]">Delete gallery?</h2>
            <p className="text-[14.5px] text-[#626270] dark:text-[#A1A1B2] leading-relaxed">
              This removes <strong className="text-[#111114] dark:text-white">{confirmDelete.eventName}</strong> from Piclaya and deactivates its link. Your original Drive files are never modified.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDelete(null)}
                className="h-10 px-4 rounded-[10px] text-[14px] font-semibold border border-[#E5E5EC] dark:border-[#2A2B35] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={async () => {
                  const targetId = confirmDelete.id;
                  setDeleting(true);
                  try {
                    await deleteGallery(targetId);
                    setConfirmDelete(null);
                  } finally {
                    setDeleting(false);
                  }
                }}
                className="h-10 px-4 rounded-[10px] text-[14px] font-semibold bg-[#DC2626] text-white hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
              >
                {deleting ? 'Deleting…' : 'Delete gallery'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
