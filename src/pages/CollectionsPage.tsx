import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, FolderOpen, Heart } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SafeImage } from '../components/SafeImage';
import { buildFavoritesCsv, formatEventDate } from '../utils/galleryUtils';

export function CollectionsPage() {
  const { galleries, collections, media, favorites, pushToast } = useApp();
  const [activeTab, setActiveTab] = useState<'favorites' | 'collections'>('favorites');
  const [galleryFilter, setGalleryFilter] = useState<string>('all');

  const filteredFavorites = useMemo(() => {
    if (galleryFilter === 'all') return favorites;
    return favorites.filter((f) => f.galleryId === galleryFilter);
  }, [favorites, galleryFilter]);

  const collectionsWithCounts = useMemo(() => {
    return collections
      .filter((c) => galleryFilter === 'all' || c.galleryId === galleryFilter)
      .map((col) => {
        const gallery = galleries.find((g) => g.id === col.galleryId);
        const items = media.filter((m) => m.collectionId === col.id && !m.hidden);
        return {
          col,
          gallery,
          count: items.length,
          coverUrl: items[0]?.thumbUrl || '',
        };
      });
  }, [collections, galleries, media, galleryFilter]);

  const exportCsv = (rows: Array<{ filename: string; galleryName: string; guestName?: string; submittedAt?: string }>, filename: string) => {
    const csv = buildFavoritesCsv(rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    pushToast(`Exported ${rows.length} filenames to ${filename}.`, 'success');
  };

  const handleExportAll = () => {
    const rows = filteredFavorites.flatMap((sub) =>
      sub.filenames.map((fn) => ({
        filename: fn,
        galleryName: sub.galleryName,
        guestName: sub.guestName,
        submittedAt: sub.createdAt.slice(0, 10),
      })),
    );
    if (rows.length === 0) {
      pushToast('No favorite filenames available to export.', 'info');
      return;
    }
    exportCsv(rows, 'papergallery-favorites-export.csv');
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#191919]/10 dark:border-white/10">
        <div>
          <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] mb-1">
            Curation &amp; Client Shortlists
          </p>
          <h1 className="font-editorial text-4xl font-medium">Collections &amp; Favorites</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={galleryFilter}
            onChange={(e) => setGalleryFilter(e.target.value)}
            aria-label="Filter by gallery"
            className="px-3.5 py-2 text-xs bg-white dark:bg-[#1A1918] border border-[#191919]/12 dark:border-white/12 focus:outline-none"
          >
            <option value="all">All galleries</option>
            {galleries.map((g) => (
              <option key={g.id} value={g.id}>
                {g.eventName}
              </option>
            ))}
          </select>

          {activeTab === 'favorites' && (
            <button
              type="button"
              onClick={handleExportAll}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" /> Export All CSV
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-[#191919]/10 dark:border-white/10">
        <button
          type="button"
          onClick={() => setActiveTab('favorites')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'favorites'
              ? 'border-[#191919] dark:border-[#F5F3EF] text-[#191919] dark:text-[#F5F3EF]'
              : 'border-transparent text-[#6E6A67] dark:text-[#A9A4A0]'
          }`}
        >
          <Heart className="w-3.5 h-3.5" /> Guest Favorites &amp; Print Inquiries (
          <span className="tabular-nums">{filteredFavorites.length}</span>)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('collections')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'collections'
              ? 'border-[#191919] dark:border-[#F5F3EF] text-[#191919] dark:text-[#F5F3EF]'
              : 'border-transparent text-[#6E6A67] dark:text-[#A9A4A0]'
          }`}
        >
          <FolderOpen className="w-3.5 h-3.5" /> Gallery Chapters (
          <span className="tabular-nums">{collectionsWithCounts.length}</span>)
        </button>
      </div>

      {activeTab === 'favorites' ? (
        filteredFavorites.length === 0 ? (
          <div className="border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] p-12 text-center space-y-2">
            <h2 className="font-editorial text-2xl">No favorites submitted yet</h2>
            <p className="text-sm text-[#6E6A67] dark:text-[#A9A4A0]">
              When clients heart photos or submit print requests inside a public gallery, their selections appear here ready for CSV export.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredFavorites.map((sub) => (
              <article
                key={sub.id}
                className="border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-[#6E6A67] dark:text-[#A9A4A0] flex-wrap">
                      <span className="font-medium text-[#191919] dark:text-[#F5F3EF]">
                        {sub.guestName || 'Anonymous guest'}
                      </span>
                      {sub.guestEmail && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{sub.guestEmail}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{sub.isPrintInquiry ? 'Print inquiry' : 'Favorites shortlist'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatEventDate(sub.createdAt)}</span>
                    </div>
                    <h2 className="font-editorial text-2xl font-medium">{sub.galleryName}</h2>
                    {sub.note && (
                      <p className="text-sm text-[#6E6A67] dark:text-[#A9A4A0] max-w-2xl">
                        “{sub.note}”
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      exportCsv(
                        sub.filenames.map((fn) => ({
                          filename: fn,
                          galleryName: sub.galleryName,
                          guestName: sub.guestName,
                          submittedAt: sub.createdAt.slice(0, 10),
                        })),
                        `${sub.id}-favorites.csv`,
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#191919]/15 dark:border-white/15 hover:bg-[#191919]/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" /> Export {sub.filenames.length} CSV
                  </button>
                </div>

                <div className="pt-3 border-t border-[#191919]/8 dark:border-white/8">
                  <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] mb-2">
                    Selected filenames (<span className="tabular-nums">{sub.filenames.length}</span>)
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-mono text-[#191919] dark:text-[#F5F3EF]">
                    {sub.filenames.map((fn) => (
                      <span key={fn}>{fn}</span>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {collectionsWithCounts.map(({ col, gallery, count, coverUrl }) => (
            <article
              key={col.id}
              className="border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] overflow-hidden flex flex-col"
            >
              <div className="aspect-[16/10] bg-[#EFECE6] dark:bg-[#22201E] overflow-hidden">
                <SafeImage src={coverUrl} alt={col.name} className="w-full h-full object-cover" />
              </div>
              <div className="p-5 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] truncate">
                    {gallery?.eventName || 'Gallery'}
                  </p>
                  <h2 className="font-editorial text-2xl font-medium truncate">{col.name}</h2>
                  <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] tabular-nums mt-0.5">
                    {count} photographs
                  </p>
                </div>
                {gallery && (
                  <Link
                    to={`/admin/editor/${gallery.id}`}
                    className="text-xs font-medium underline underline-offset-4 hover:text-[#B98094] whitespace-nowrap shrink-0"
                  >
                    Open Editor
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
