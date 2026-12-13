import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Download, FolderOpen, Heart } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SafeImage } from '../components/SafeImage';
import { buildFavoritesCsv, formatEventDate } from '../utils/galleryUtils';

export function CollectionsPage() {
  const { galleries, collections, media, favorites, pushToast } = useApp();
  const [activeTab, setActiveTab] = useState<'favorites' | 'collections'>('favorites');
  const [galleryFilter, setGalleryFilter] = useState<string>('all');

  useEffect(() => {
    document.title = 'Collections · Piclaya';
  }, []);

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

  const exportCsv = (
    rows: Array<{ filename: string; galleryName: string; guestName?: string; submittedAt?: string }>,
    filename: string,
  ) => {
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
    exportCsv(rows, 'piclaya-favorites-export.csv');
  };

  return (
    <div className="w-full px-4 sm:px-[4.5vw] pt-8 sm:pt-10 pb-12 space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-[38px] sm:text-[44px] font-semibold tracking-[-0.035em] leading-[1.06] text-[#111114] dark:text-[#F4F4F8]">
            Collections
          </h1>
          <p className="text-[15px] text-[#626270] dark:text-[#A1A1B2]">
            Review guest favorite shortlists for CSV export and browse chapters organized inside your galleries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="relative min-w-[190px]">
            <select
              value={galleryFilter}
              onChange={(e) => setGalleryFilter(e.target.value)}
              aria-label="Filter by gallery"
              className="w-full h-[46px] pl-3.5 pr-9 rounded-[10px] text-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8] appearance-none focus:outline-none focus:border-[#7020F8] cursor-pointer"
            >
              <option value="all">All galleries</option>
              {galleries.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.eventName}
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-4 h-4 text-[#626270] dark:text-[#A1A1B2] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
          </div>

          {activeTab === 'favorites' && (
            <button
              type="button"
              onClick={handleExportAll}
              className="inline-flex items-center gap-2 h-[46px] px-4 rounded-[10px] text-[14px] font-semibold bg-[#7020F8] hover:bg-[#5814D4] text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Export all CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-6 border-b border-[#E5E5EC] dark:border-[#262730]">
        <button
          type="button"
          onClick={() => setActiveTab('favorites')}
          className={`inline-flex items-center gap-2 pb-3 text-[14.5px] font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'favorites'
              ? 'border-[#7020F8] text-[#7020F8] dark:text-[#A78BFA] font-semibold'
              : 'border-transparent text-[#626270] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white'
          }`}
        >
          <Heart className="w-4 h-4" aria-hidden="true" />
          <span>Guest favorites</span>
          <span className="tabular-nums text-[13px] opacity-75">({filteredFavorites.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('collections')}
          className={`inline-flex items-center gap-2 pb-3 text-[14.5px] font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'collections'
              ? 'border-[#7020F8] text-[#7020F8] dark:text-[#A78BFA] font-semibold'
              : 'border-transparent text-[#626270] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white'
          }`}
        >
          <FolderOpen className="w-4 h-4" aria-hidden="true" />
          <span>Gallery chapters</span>
          <span className="tabular-nums text-[13px] opacity-75">({collectionsWithCounts.length})</span>
        </button>
      </div>

      {/* Tab Panel */}
      {activeTab === 'favorites' ? (
        filteredFavorites.length === 0 ? (
          <div className="rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-[#FAFAFC] dark:bg-[#17181E] px-6 py-14 text-center space-y-2">
            <h2 className="text-[20px] font-semibold">No favorites submitted yet</h2>
            <p className="text-[14.5px] text-[#626270] dark:text-[#A1A1B2] max-w-lg mx-auto">
              When guests heart photos or submit print requests inside a shared gallery, their shortlists appear here ready for CSV export.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredFavorites.map((sub) => (
              <article
                key={sub.id}
                className="rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-[13px] text-[#626270] dark:text-[#A1A1B2] flex-wrap">
                      <span className="font-semibold text-[#111114] dark:text-[#F4F4F8]">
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
                    <h2 className="text-[20px] font-semibold tracking-[-0.02em]">
                      {sub.galleryName}
                    </h2>
                    {sub.note && (
                      <p className="text-[14px] text-[#626270] dark:text-[#A1A1B2] max-w-2xl">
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
                    className="inline-flex items-center gap-1.5 h-10 px-4 rounded-[10px] text-[13.5px] font-semibold border border-[#E5E5EC] dark:border-[#2A2B35] hover:border-[#7020F8] hover:text-[#7020F8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    <span>Export {sub.filenames.length} CSV</span>
                  </button>
                </div>

                <div className="pt-3 border-t border-[#EFEFF5] dark:border-[#262730]">
                  <p className="text-[12.5px] font-medium text-[#626270] dark:text-[#A1A1B2] mb-2">
                    Selected filenames (<span className="tabular-nums">{sub.filenames.length}</span>)
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] font-mono text-[#111114] dark:text-[#E4E4EE]">
                    {sub.filenames.map((fn) => (
                      <span key={fn}>{fn}</span>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )
      ) : collectionsWithCounts.length === 0 ? (
        <div className="rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-[#FAFAFC] dark:bg-[#17181E] px-6 py-14 text-center space-y-2">
          <h2 className="text-[20px] font-semibold">No gallery chapters yet</h2>
          <p className="text-[14.5px] text-[#626270] dark:text-[#A1A1B2] max-w-lg mx-auto">
            Create chapters inside any gallery’s Live editor to group photos by ceremony, reception, or session.
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {collectionsWithCounts.map(({ col, gallery, count, coverUrl }) => (
            <article
              key={col.id}
              className="group rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] overflow-hidden flex flex-col"
            >
              <div className="aspect-[16/10] bg-[#F4F3F8] dark:bg-[#1E1F27] overflow-hidden">
                {coverUrl ? (
                  <SafeImage
                    src={coverUrl}
                    alt={col.name}
                    className="pc-cover-zoom w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[#8E8E9E]">
                    <FolderOpen className="w-6 h-6 opacity-50" aria-hidden="true" />
                  </div>
                )}
              </div>
              <div className="p-5 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[12.5px] text-[#626270] dark:text-[#A1A1B2] truncate">
                    {gallery?.eventName || 'Gallery'}
                  </p>
                  <h2 className="text-[19px] font-semibold tracking-[-0.02em] truncate">
                    {col.name}
                  </h2>
                  <p className="text-[13px] text-[#626270] dark:text-[#A1A1B2] tabular-nums mt-0.5">
                    {count} {count === 1 ? 'photo' : 'photos'}
                  </p>
                </div>
                {gallery && (
                  <Link
                    to={`/editor/${gallery.id}`}
                    className="text-[13.5px] font-semibold text-[#7020F8] dark:text-[#A78BFA] hover:underline whitespace-nowrap shrink-0"
                  >
                    Live editor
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
