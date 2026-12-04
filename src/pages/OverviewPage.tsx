import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  ExternalLink,
  HardDrive,
  Moon,
  Palette,
  Plus,
  QrCode,
  ShieldCheck,
  Sun,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SafeImage } from '../components/SafeImage';
import { QrShareModal } from '../components/QrShareModal';
import { GalleryAccessModal } from '../components/GalleryAccessModal';
import type { GalleryRecord } from '../types/gallery';
import { daysUntilExpiration, formatEventDate } from '../utils/galleryUtils';

export function OverviewPage() {
  const {
    loading,
    error,
    galleries,
    media,
    settings,
    driveStatus,
    adminUser,
    signInAdmin,
    uiTheme,
    toggleUiTheme,
    extendGalleryExpiration,
    pushToast,
  } = useApp();

  const [shareGallery, setShareGallery] = useState<GalleryRecord | null>(null);
  const [accessGallery, setAccessGallery] = useState<GalleryRecord | null>(null);

  const stats = useMemo(() => {
    const active = galleries.filter((g) => g.status !== 'archived').length;
    const published = galleries.filter((g) => g.status === 'published').length;
    const totalPhotos = galleries.reduce((acc, g) => acc + g.photoCount, 0);
    const totalVisits = galleries.reduce((acc, g) => acc + g.visitsCount, 0);
    const totalDownloads = galleries.reduce((acc, g) => acc + g.downloadsCount, 0);
    return { active, published, totalPhotos, totalVisits, totalDownloads };
  }, [galleries]);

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
          <p className="text-xs tracking-wide text-[#6E6A67] dark:text-[#A9A4A0]">
            {settings.businessName} · Client Delivery Studio
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl font-medium tracking-tight leading-[1.08]">
            Curate &amp; deliver every event story.
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={toggleUiTheme}
            aria-label={uiTheme === 'dark' ? 'Switch to light studio theme' : 'Switch to dark studio theme'}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[#191919]/12 dark:border-white/12 hover:bg-[#191919]/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap"
          >
            {uiTheme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            {uiTheme === 'dark' ? 'Light Studio' : 'Dark Studio'}
          </button>

          {adminUser ? (
            <Link
              to="/admin/settings"
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[#191919]/12 dark:border-white/12 text-[#191919] dark:text-[#F5F3EF] whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#B98094]" />
              {adminUser.email}
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => void signInAdmin()}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[#191919]/12 dark:border-white/12 hover:bg-[#191919]/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Sign in with Google
            </button>
          )}
        </div>
      </section>

      {/* 5-Column Studio Metrics Strip */}
      <section aria-label="Studio performance summary" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-px bg-[#191919]/10 dark:bg-white/10 border border-[#191919]/10 dark:border-white/10">
        {[
          { label: 'Active galleries', value: stats.active, sub: 'Excluding archived' },
          { label: 'Published live', value: stats.published, sub: 'Accessible by link' },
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

      {/* Google Drive Status + Upcoming Expirations Row */}
      <section className="grid lg:grid-cols-12 gap-8 items-stretch">
        {/* Google Drive Connection Panel */}
        <div className="lg:col-span-7 h-full flex flex-col justify-between border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] p-6 gap-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-[#6E6A67] dark:text-[#A9A4A0]">
                <HardDrive className="w-4 h-4 text-[#B98094]" />
                <span>Google Drive Integration · Read-Only Service Account</span>
              </div>
              <h2 className="font-editorial text-2xl font-medium">
                {driveStatus.configured
                  ? 'Connected to Google Drive API v3'
                  : 'Setup required for live Google Drive sync'}
              </h2>
            </div>

            <Link
              to="/admin/settings"
              className="text-xs font-medium text-[#191919] dark:text-[#F5F3EF] underline underline-offset-4 hover:text-[#B98094] transition-colors whitespace-nowrap"
            >
              Configure Drive
            </Link>
          </div>

          <p className="text-sm text-[#6E6A67] dark:text-[#A9A4A0] leading-relaxed">
            {driveStatus.configured
              ? `Active service account (${driveStatus.serviceAccountEmailMasked}). Share private event folders as Viewer to import photo metadata directly without re-uploading.`
              : 'Demo Mode is active with sample Paper Dreams Cebu galleries. To synchronize live client folders directly from private Google Drive folders, add your read-only service account credentials in server environment secrets.'}
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-[#6E6A67] dark:text-[#A9A4A0]">
            <span>Originals stay in Drive</span>
            <span aria-hidden="true">·</span>
            <span>No Firebase Storage duplication</span>
            <span aria-hidden="true">·</span>
            <span>Manual sync ready</span>
          </div>
        </div>

        {/* Upcoming Gallery Expirations */}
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
                    className="px-3 py-1.5 text-xs font-medium border border-[#191919]/15 dark:border-white/15 hover:bg-[#191919]/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
                  >
                    +30 days
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Recently Modified Photography-Led Galleries */}
      <section className="space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-editorial text-3xl font-medium">Recently modified galleries</h2>
            <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] mt-1">
              Open the visual editor, preview client layouts, or share QR cards.
            </p>
          </div>
          <Link
            to="/admin/galleries"
            className="inline-flex items-center gap-1.5 text-xs font-medium hover:text-[#B98094] transition-colors whitespace-nowrap"
          >
            View all galleries <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentGalleries.length === 0 ? (
          <div className="border border-dashed border-[#191919]/20 dark:border-white/20 p-12 text-center space-y-4">
            <h3 className="font-editorial text-2xl">No galleries yet</h3>
            <p className="text-sm text-[#6E6A67] dark:text-[#A9A4A0] max-w-md mx-auto">
              Create your first client gallery by connecting a Google Drive folder or importing a sample photography set.
            </p>
            <Link
              to="/admin/galleries/new"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919]"
            >
              <Plus className="w-3.5 h-3.5" /> Create Gallery
            </Link>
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
                    to={`/admin/editor/${gallery.id}`}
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
                        {gallery.hasUnpublishedChanges && gallery.status === 'published' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#B98094]">Draft edits</span>
                          </>
                        )}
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
                        to={`/admin/editor/${gallery.id}`}
                        className="inline-flex items-center gap-1.5 text-xs font-medium hover:text-[#B98094] transition-colors whitespace-nowrap"
                      >
                        <Palette className="w-3.5 h-3.5" /> Edit Design
                      </Link>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setAccessGallery(gallery)}
                          aria-label={`Manage client access for ${gallery.eventName}`}
                          title="Manage client access & invitations"
                          className="w-8 h-8 flex items-center justify-center text-[#6E6A67] hover:text-[#191919] dark:hover:text-white transition-colors"
                        >
                          <Users className="w-4 h-4" />
                        </button>
                        {gallery.status === 'published' && (
                          <>
                            <button
                              type="button"
                              onClick={() => setShareGallery(gallery)}
                              aria-label={`Share QR code for ${gallery.eventName}`}
                              className="w-8 h-8 flex items-center justify-center text-[#6E6A67] hover:text-[#191919] dark:hover:text-white transition-colors"
                            >
                              <QrCode className="w-4 h-4" />
                            </button>
                            <Link
                              to={`/g/${encodeURIComponent(gallery.slug)}`}
                              aria-label={`Open public gallery ${gallery.eventName}`}
                              className="w-8 h-8 flex items-center justify-center text-[#6E6A67] hover:text-[#191919] dark:hover:text-white transition-colors"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </Link>
                          </>
                        )}
                      </div>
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

      {accessGallery && (
        <GalleryAccessModal
          gallery={accessGallery}
          onClose={() => setAccessGallery(null)}
        />
      )}
    </div>
  );
}
