import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Clock,
  CreditCard,
  ExternalLink,
  HardDrive,
  Moon,
  Palette,
  Plus,
  QrCode,
  Shield,
  Sun,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SafeImage } from '../components/SafeImage';
import { QrShareModal } from '../components/QrShareModal';
import type { GalleryRecord } from '../types/gallery';
import { daysUntilExpiration, formatEventDate } from '../utils/galleryUtils';
import { formatAccessEndDate } from '../../shared/planCatalog';

export function OverviewPage() {
  const {
    loading,
    error,
    galleries,
    media,
    settings,
    driveStatus,
    userProfile,
    plan,
    billing,
    isSuperAdmin,
    uiTheme,
    toggleUiTheme,
    extendGalleryExpiration,
    pushToast,
  } = useApp();

  const [shareGallery, setShareGallery] = useState<GalleryRecord | null>(null);

  const stats = useMemo(() => {
    const nowMs = Date.now();
    const published = galleries.filter(
      (g) => g.status === 'published' && (Date.parse(g.expiresAt) || 0) > nowMs,
    ).length;
    const drafts = galleries.filter((g) => g.status === 'draft').length;
    const totalPhotos = galleries.reduce((acc, g) => acc + g.photoCount, 0);
    const totalVisits = galleries.reduce((acc, g) => acc + g.visitsCount, 0);
    const totalDownloads = galleries.reduce((acc, g) => acc + g.downloadsCount, 0);
    return { active: billing?.activeGalleriesCount ?? published, published, drafts, totalPhotos, totalVisits, totalDownloads };
  }, [galleries, billing]);

  const upcomingExpirations = useMemo(() => {
    return galleries
      .filter((g) => g.status === 'published')
      .map((g) => ({ gallery: g, daysLeft: daysUntilExpiration(g.expiresAt) }))
      .filter((entry) => entry.daysLeft <= 30)
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [galleries]);

  const recentGalleries = useMemo(() => {
    return [...galleries]
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
      .slice(0, 4);
  }, [galleries]);

  const getCoverUrl = (g: GalleryRecord) => {
    const galleryItems = media.filter((m) => m.galleryId === g.id);
    const cover = galleryItems.find((m) => m.id === g.draftConfig.coverMediaId) || galleryItems[0];
    return cover?.thumbUrl || '';
  };

  if (loading) {
    return (
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="h-12 w-72 bg-[#191919]/5 dark:bg-white/5 animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 bg-[#191919]/5 dark:bg-white/5 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <h1 className="font-editorial text-3xl mb-2">Studio workspace unavailable</h1>
        <p className="text-sm text-[#6E6A67] dark:text-[#A9A4A0]">{error}</p>
      </div>
    );
  }

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
      {/* Studio Heading & Utility Controls */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#191919]/10 dark:border-white/10">
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs tracking-wide text-[#6E6A67] dark:text-[#A9A4A0]">
            <span>{settings.businessName || userProfile?.fullName || 'Your Studio'}</span>
            <span aria-hidden="true">·</span>
            <Link
              to="/billing"
              data-testid="dashboard-plan-counter"
              className="font-medium text-[#195451] dark:text-[#9FD1CD] hover:underline underline-offset-4 tabular-nums"
            >
              {billing
                ? billing.activeGalleriesLimit === null
                  ? `${billing.effectivePlanName} · ${billing.activeGalleriesCount} active galleries`
                  : `${billing.effectivePlanName} · ${billing.baseActiveGalleriesCount} of ${billing.activeGalleriesLimit} active galleries`
                : `${plan?.name || 'Free'} · ${stats.published} of 3 active galleries`}
              {billing && billing.activeEventPasses.length > 0
                ? ` (+${billing.activeEventPasses.length} Event Pass)`
                : ''}
            </Link>
            {billing?.paidThroughAt && (
              <>
                <span aria-hidden="true">·</span>
                <span>Through {formatAccessEndDate(billing.paidThroughAt)}</span>
              </>
            )}
          </div>
          <h1 className="font-editorial text-4xl sm:text-5xl font-medium tracking-tight leading-[1.08]">
            Curate &amp; deliver every event story.
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/billing"
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[#195451]/30 bg-[#FAF6EE] dark:bg-[#1A1918] text-[#142D2B] dark:text-[#F5F3EF] hover:border-[#195451] transition-colors whitespace-nowrap"
          >
            <CreditCard className="w-3.5 h-3.5 text-[#195451] dark:text-[#9FD1CD]" />
            {billing?.effectivePlanId === 'free' ? 'Upgrade / Billing' : 'Billing & Plan'}
          </Link>

          <button
            type="button"
            onClick={toggleUiTheme}
            aria-label={uiTheme === 'dark' ? 'Switch to light studio theme' : 'Switch to dark studio theme'}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[#191919]/12 dark:border-white/12 hover:bg-[#191919]/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap cursor-pointer"
          >
            {uiTheme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            {uiTheme === 'dark' ? 'Light Studio' : 'Dark Studio'}
          </button>

          {isSuperAdmin && (
            <Link
              to="/super-admin"
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[#B98094]/50 text-[#191919] dark:text-[#F5F3EF] hover:bg-[#B98094]/10 transition-colors whitespace-nowrap"
            >
              <Shield className="w-3.5 h-3.5 text-[#B98094]" />
              Platform Super Admin
            </Link>
          )}
        </div>
      </section>

      {billing?.isOverFreeLimitAfterExpiry && (
        <div
          role="alert"
          className="p-4 sm:p-5 border border-[#B84634]/40 bg-[#B84634]/10 text-[#142D2B] dark:text-[#F5F3EF] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-[#B84634] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="text-sm font-semibold">
                Your Freelancer period ended — {billing.baseActiveGalleriesCount} galleries remain live on Free (limit: 3).
              </p>
              <p className="text-xs opacity-85">
                Existing galleries, photos, and client selections are safe. Archive completed shoots or renew Freelancer to publish new galleries.
              </p>
            </div>
          </div>
          <Link
            to="/billing"
            className="px-4 py-2 text-xs font-medium bg-[#B84634] text-[#FFFAF6] hover:bg-[#9E3929] whitespace-nowrap shrink-0"
          >
            Renew Freelancer
          </Link>
        </div>
      )}

      {/* 5-Column Studio Metrics Strip */}
      <section
        aria-label="Studio performance summary"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-px bg-[#191919]/10 dark:bg-white/10 border border-[#191919]/10 dark:border-white/10"
      >
        {[
          {
            label: 'Active galleries',
            value:
              billing && billing.activeGalleriesLimit !== null
                ? `${billing.baseActiveGalleriesCount} / ${billing.activeGalleriesLimit}`
                : stats.active,
            sub: 'Published · drafts excluded',
          },
          { label: 'Drafts', value: stats.drafts, sub: 'Do not count toward limit' },
          { label: 'Total photographs', value: stats.totalPhotos, sub: 'Indexed from Drive' },
          { label: 'Gallery visits', value: stats.totalVisits.toLocaleString(), sub: 'First-party views' },
          { label: 'Downloads initiated', value: stats.totalDownloads.toLocaleString(), sub: 'Single & ZIP' },
        ].map((metric) => (
          <div
            key={metric.label}
            className="bg-[#F9F8F5] dark:bg-[#121211] p-5 flex flex-col justify-between gap-2"
          >
            <span className="text-xs text-[#6E6A67] dark:text-[#A9A4A0]">{metric.label}</span>
            <span className="font-editorial text-3xl sm:text-4xl font-medium tabular-nums text-[#191919] dark:text-[#F5F3EF]">
              {metric.value}
            </span>
            <span className="text-[11px] text-[#96918E]">{metric.sub}</span>
          </div>
        ))}
      </section>

      {/* Google Drive Connection + Upcoming Expirations Row */}
      <section className="grid lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 h-full flex flex-col justify-between border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] p-6 gap-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-[#6E6A67] dark:text-[#A9A4A0]">
                <HardDrive className="w-4 h-4 text-[#B98094]" />
                <span>Google Drive Integration · Original Quality Preserved</span>
              </div>
              <h2 className="font-editorial text-2xl font-medium">
                {driveStatus.configured
                  ? 'Google Drive sync is ready'
                  : 'Google Drive credentials pending on server'}
              </h2>
            </div>

            <Link
              to="/settings"
              className="text-xs font-medium text-[#191919] dark:text-[#F5F3EF] underline underline-offset-4 hover:text-[#B98094] transition-colors whitespace-nowrap"
            >
              Workspace Settings
            </Link>
          </div>

          <p className="text-sm text-[#6E6A67] dark:text-[#A9A4A0] leading-relaxed">
            {driveStatus.configured
              ? 'Share your Google Drive event folder as Viewer with the Piclaya reader address during Step 2 of Create Gallery. Folder ownership is verified exclusively for your account so no other user can access your folders.'
              : 'Google Drive API credentials are not configured in this environment yet. You can still create galleries using the sample demo photography set while Drive is being set up.'}
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-[#6E6A67] dark:text-[#A9A4A0]">
            <span>Originals stay in your Drive</span>
            <span aria-hidden="true">·</span>
            <span>Per-account folder ownership check</span>
            <span aria-hidden="true">·</span>
            <span>No re-uploading required</span>
          </div>
        </div>

        <div className="lg:col-span-5 h-full border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#B98094]" />
              <h2 className="font-editorial text-2xl font-medium">Upcoming expirations</h2>
            </div>
            <span className="text-xs text-[#6E6A67] dark:text-[#A9A4A0]">Next 30 days</span>
          </div>

          {upcomingExpirations.length === 0 ? (
            <p className="text-sm text-[#6E6A67] dark:text-[#A9A4A0] py-4">
              No published galleries are expiring within the next 30 days.
            </p>
          ) : (
            <ul className="divide-y divide-[#191919]/8 dark:divide-white/8">
              {upcomingExpirations.map(({ gallery, daysLeft }) => (
                <li key={gallery.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{gallery.eventName}</p>
                    <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] tabular-nums">
                      {daysLeft <= 0 ? 'Expired' : `${daysLeft} days remaining`} · {formatEventDate(gallery.expiresAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void extendGalleryExpiration(gallery.id, 30)}
                    className="px-3 py-1.5 text-xs font-medium border border-[#191919]/15 dark:border-white/15 hover:bg-[#191919]/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    +30 days
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Recently Modified Galleries */}
      <section className="space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-editorial text-3xl font-medium">Your galleries</h2>
            <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] mt-1">
              Open the visual editor, customize layouts, or share links and QR cards with clients.
            </p>
          </div>
          {recentGalleries.length > 0 && (
            <Link
              to="/galleries"
              className="inline-flex items-center gap-1.5 text-xs font-medium hover:text-[#B98094] transition-colors whitespace-nowrap"
            >
              View all galleries <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        {recentGalleries.length === 0 ? (
          <div className="border border-dashed border-[#191919]/20 dark:border-white/20 bg-white dark:bg-[#1A1918] p-12 sm:p-16 text-center space-y-4">
            <h3 className="font-editorial text-3xl font-medium">Create your first gallery</h3>
            <p className="text-sm text-[#6E6A67] dark:text-[#A9A4A0] max-w-md mx-auto leading-relaxed">
              Connect a Google Drive folder, pick an editorial or photostrip layout, and publish a
              shareable link or QR code for your clients in minutes.
            </p>
            <div className="pt-2">
              <Link
                to="/galleries/new"
                className="inline-flex items-center gap-2 px-6 py-3 text-xs font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] hover:opacity-90 transition-opacity"
              >
                <Plus className="w-4 h-4" /> Create Your First Gallery
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {recentGalleries.map((gallery) => {
              const coverUrl = getCoverUrl(gallery);
              return (
                <article
                  key={gallery.id}
                  className="group flex flex-col border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] overflow-hidden"
                >
                  <Link
                    to={`/editor/${gallery.id}`}
                    className="block aspect-[4/3] overflow-hidden bg-[#EFECE6] dark:bg-[#22201E] relative"
                  >
                    <SafeImage
                      src={coverUrl}
                      alt={gallery.eventName}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </Link>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[11px] text-[#6E6A67] dark:text-[#A9A4A0] flex-wrap">
                        <span>{gallery.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize font-medium text-[#191919] dark:text-[#F5F3EF]">
                          {gallery.status}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{gallery.accessMode}</span>
                      </div>
                      <h3 className="font-editorial text-xl font-medium leading-snug line-clamp-2">
                        {gallery.eventName}
                      </h3>
                      <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] tabular-nums">
                        {formatEventDate(gallery.eventDate)} · {gallery.photoCount} photos
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#191919]/8 dark:border-white/8 flex items-center justify-between gap-2">
                      <Link
                        to={`/editor/${gallery.id}`}
                        className="inline-flex items-center gap-1.5 text-xs font-medium hover:text-[#B98094] transition-colors whitespace-nowrap"
                      >
                        <Palette className="w-3.5 h-3.5" /> Edit Design
                      </Link>
                      {gallery.status === 'published' && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setShareGallery(gallery)}
                            aria-label={`Share QR code for ${gallery.eventName}`}
                            className="w-8 h-8 flex items-center justify-center text-[#6E6A67] hover:text-[#191919] dark:hover:text-white transition-colors cursor-pointer"
                          >
                            <QrCode className="w-4 h-4" />
                          </button>
                          <Link
                            to={`/g/${encodeURIComponent(gallery.slug)}`}
                            aria-label={`Open gallery ${gallery.eventName}`}
                            className="w-8 h-8 flex items-center justify-center text-[#6E6A67] hover:text-[#191919] dark:hover:text-white transition-colors"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {shareGallery && (
        <QrShareModal
          gallery={shareGallery}
          settings={settings}
          onClose={() => setShareGallery(null)}
          onCopySuccess={(msg) => pushToast(msg, 'success')}
        />
      )}
    </div>
  );
}
