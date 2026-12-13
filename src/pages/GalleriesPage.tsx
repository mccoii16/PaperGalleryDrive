import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  CopyPlus,
  ExternalLink,
  LayoutGrid,
  List,
  Lock,
  Palette,
  Plus,
  QrCode,
  Search,
  Ticket,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SafeImage } from '../components/SafeImage';
import { QrShareModal } from '../components/QrShareModal';
import type { EventCategory, GalleryRecord, GalleryStatus } from '../types/gallery';
import { daysUntilExpiration, formatEventDate } from '../utils/galleryUtils';
import { formatAccessEndDate } from '../../shared/planCatalog';

const CATEGORIES: Array<'All' | EventCategory> = [
  'All',
  'Wedding',
  'Birthday',
  'Corporate event',
  'Photobooth',
  'Studio session',
  'Other',
];

const STATUSES: Array<'all' | GalleryStatus> = ['all', 'published', 'draft', 'expired', 'archived'];

export function GalleriesPage() {
  const {
    galleries,
    media,
    settings,
    billing,
    duplicateGallery,
    archiveGallery,
    deleteGallery,
    pushToast,
  } = useApp();

  const activePassByGalleryId = useMemo(() => {
    const map = new Map<string, { expiresAt: string }>();
    for (const pass of billing?.activeEventPasses || []) {
      map.set(pass.galleryId, { expiresAt: pass.expiresAt });
    }
    return map;
  }, [billing]);

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | EventCategory>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | GalleryStatus>('all');
  const [sortBy, setSortBy] = useState<'updated' | 'date' | 'visits' | 'name'>('updated');
  const [shareGallery, setShareGallery] = useState<GalleryRecord | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<GalleryRecord | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return galleries
      .filter((g) => {
        if (categoryFilter !== 'All' && g.category !== categoryFilter) return false;
        if (statusFilter !== 'all' && g.status !== statusFilter) return false;
        if (!q) return true;
        return (
          g.eventName.toLowerCase().includes(q) ||
          g.clientName.toLowerCase().includes(q) ||
          g.slug.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.eventName.localeCompare(b.eventName);
        if (sortBy === 'date') return b.eventDate.localeCompare(a.eventDate);
        if (sortBy === 'visits') return b.visitsCount - a.visitsCount;
        return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
      });
  }, [galleries, search, categoryFilter, statusFilter, sortBy]);

  const getCoverUrl = (g: GalleryRecord) => {
    const items = media.filter((m) => m.galleryId === g.id);
    const cover = items.find((m) => m.id === g.draftConfig.coverMediaId) || items[0];
    return cover?.thumbUrl || '';
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#191919]/10 dark:border-white/10">
        <div>
          <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] mb-1">
            Client Galleries · <span className="tabular-nums">{filtered.length}</span> shown
            {billing && (
              <>
                {' · '}
                <Link
                  to="/billing"
                  className="font-medium text-[#195451] dark:text-[#9FD1CD] hover:underline underline-offset-4 tabular-nums"
                >
                  {billing.activeGalleriesLimit === null
                    ? `${billing.effectivePlanName} · ${billing.activeGalleriesCount} active`
                    : `${billing.effectivePlanName} · ${billing.baseActiveGalleriesCount} of ${billing.activeGalleriesLimit} active galleries`}
                </Link>
              </>
            )}
          </p>
          <h1 className="font-editorial text-4xl font-medium">Galleries</h1>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex border border-[#191919]/12 dark:border-white/12 p-0.5 bg-white dark:bg-[#1A1918]">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
              className={`px-3 py-1.5 text-xs flex items-center gap-1.5 transition-colors ${
                viewMode === 'grid'
                  ? 'bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919]'
                  : 'text-[#6E6A67] dark:text-[#A9A4A0]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              aria-pressed={viewMode === 'list'}
              className={`px-3 py-1.5 text-xs flex items-center gap-1.5 transition-colors ${
                viewMode === 'list'
                  ? 'bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919]'
                  : 'text-[#6E6A67] dark:text-[#A9A4A0]'
              }`}
            >
              <List className="w-3.5 h-3.5" /> List
            </button>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="grid md:grid-cols-12 gap-3 items-center">
        <div className="md:col-span-5 relative">
          <Search className="w-4 h-4 text-[#96918E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by event, client, or URL slug…"
            aria-label="Search galleries"
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-white dark:bg-[#1A1918] border border-[#191919]/12 dark:border-white/12 placeholder:text-[#96918E] focus:outline-none focus:border-[#B98094]"
          />
        </div>

        <div className="md:col-span-3">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'All' | EventCategory)}
            aria-label="Filter by category"
            className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#1A1918] border border-[#191919]/12 dark:border-white/12 focus:outline-none focus:border-[#B98094]"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === 'All' ? 'All categories' : c}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | GalleryStatus)}
            aria-label="Filter by publication status"
            className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#1A1918] border border-[#191919]/12 dark:border-white/12 focus:outline-none focus:border-[#B98094] capitalize"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s === 'all' ? 'All statuses' : s}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort galleries"
            className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#1A1918] border border-[#191919]/12 dark:border-white/12 focus:outline-none focus:border-[#B98094]"
          >
            <option value="updated">Recently modified</option>
            <option value="date">Event date</option>
            <option value="visits">Most visited</option>
            <option value="name">Event name</option>
          </select>
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] p-12 text-center space-y-4">
          <h2 className="font-editorial text-3xl">No matching galleries</h2>
          <p className="text-sm text-[#6E6A67] dark:text-[#A9A4A0] max-w-md mx-auto">
            Try adjusting your search or filters, or create a new client gallery.
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategoryFilter('All');
                setStatusFilter('all');
              }}
              className="px-4 py-2 text-xs font-medium border border-[#191919]/15 dark:border-white/15"
            >
              Reset filters
            </button>
            <Link
              to="/galleries/new"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919]"
            >
              <Plus className="w-3.5 h-3.5" /> Create Gallery
            </Link>
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {filtered.map((gallery) => {
            const coverUrl = getCoverUrl(gallery);
            const daysLeft = daysUntilExpiration(gallery.expiresAt);
            return (
              <article
                key={gallery.id}
                className="group border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] flex flex-col overflow-hidden"
              >
                <Link
                  to={`/editor/${gallery.id}`}
                  className="block aspect-[16/10] bg-[#EFECE6] dark:bg-[#22201E] overflow-hidden relative"
                >
                  <SafeImage
                    src={coverUrl}
                    alt={gallery.eventName}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </Link>

                <div className="p-5 flex-1 flex flex-col justify-between gap-5">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs text-[#6E6A67] dark:text-[#A9A4A0] flex-wrap">
                      <span>{gallery.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize font-medium text-[#191919] dark:text-[#F5F3EF]">
                        {gallery.status}
                      </span>
                      {gallery.accessMode === 'password' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Lock className="w-3 h-3" /> Password
                          </span>
                        </>
                      )}
                      {gallery.accessMode === 'private' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Lock className="w-3 h-3" /> Private
                          </span>
                        </>
                      )}
                      {gallery.isSampleDemo && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Demo sample</span>
                        </>
                      )}
                      {activePassByGalleryId.has(gallery.id) && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-medium text-[#195451] dark:text-[#9FD1CD]">
                            <Ticket className="w-3 h-3" />
                            Event Pass through{' '}
                            {formatAccessEndDate(activePassByGalleryId.get(gallery.id)?.expiresAt)}
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="font-editorial text-2xl font-medium leading-tight">
                      {gallery.eventName}
                    </h2>

                    <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0]">
                      {gallery.clientName} · {formatEventDate(gallery.eventDate)}
                    </p>

                    <div className="flex items-center gap-3 text-xs text-[#6E6A67] dark:text-[#A9A4A0] tabular-nums pt-1">
                      <span>{gallery.photoCount} photos</span>
                      <span aria-hidden="true">·</span>
                      <span>{gallery.visitsCount} visits</span>
                      <span aria-hidden="true">·</span>
                      <span>{daysLeft > 0 ? `${daysLeft}d left` : 'Expired'}</span>
                    </div>
                  </div>

                  {/* Contextual Actions */}
                  <div className="pt-4 border-t border-[#191919]/8 dark:border-white/8 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <Link
                        to={`/editor/${gallery.id}`}
                        className="inline-flex items-center gap-1.5 text-xs font-medium hover:text-[#B98094] transition-colors whitespace-nowrap"
                      >
                        <Palette className="w-3.5 h-3.5" /> Live Editor
                      </Link>
                      {gallery.status === 'published' && (
                        <Link
                          to={`/g/${encodeURIComponent(gallery.slug)}`}
                          className="inline-flex items-center gap-1 text-xs text-[#6E6A67] dark:text-[#A9A4A0] hover:text-[#191919] dark:hover:text-white transition-colors whitespace-nowrap"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> View
                        </Link>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      {gallery.status === 'published' && (
                        <button
                          type="button"
                          onClick={() => setShareGallery(gallery)}
                          aria-label={`Share ${gallery.eventName}`}
                          className="w-8 h-8 flex items-center justify-center text-[#6E6A67] hover:text-[#191919] dark:hover:text-white transition-colors"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void duplicateGallery(gallery.id)}
                        aria-label={`Duplicate ${gallery.eventName}`}
                        className="w-8 h-8 flex items-center justify-center text-[#6E6A67] hover:text-[#191919] dark:hover:text-white transition-colors"
                      >
                        <CopyPlus className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void archiveGallery(gallery.id)}
                        aria-label={
                          gallery.status === 'archived'
                            ? `Restore ${gallery.eventName}`
                            : `Archive ${gallery.eventName}`
                        }
                        className="w-8 h-8 flex items-center justify-center text-[#6E6A67] hover:text-[#191919] dark:hover:text-white transition-colors"
                      >
                        <Archive className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(gallery)}
                        aria-label={`Delete ${gallery.eventName}`}
                        className="w-8 h-8 flex items-center justify-center text-[#6E6A67] hover:text-red-600 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#191919]/10 dark:border-white/10 text-xs text-[#6E6A67] dark:text-[#A9A4A0]">
                <th className="py-3.5 px-4 font-medium">Gallery</th>
                <th className="py-3.5 px-4 font-medium">Category</th>
                <th className="py-3.5 px-4 font-medium">Date</th>
                <th className="py-3.5 px-4 font-medium text-right">Photos</th>
                <th className="py-3.5 px-4 font-medium text-right">Visits</th>
                <th className="py-3.5 px-4 font-medium">Status</th>
                <th className="py-3.5 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#191919]/8 dark:divide-white/8 text-sm">
              {filtered.map((gallery) => (
                <tr
                  key={gallery.id}
                  className="hover:bg-[#191919]/[0.02] dark:hover:bg-white/[0.02] transition-colors"
                >
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3 min-w-[220px]">
                      <div className="w-12 h-9 overflow-hidden bg-[#EFECE6] shrink-0">
                        <SafeImage
                          src={getCoverUrl(gallery)}
                          alt={gallery.eventName}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium truncate">{gallery.eventName}</p>
                        <p className="text-xs font-mono text-[#6E6A67] dark:text-[#A9A4A0] truncate">
                          /g/{gallery.slug}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#6E6A67] dark:text-[#A9A4A0] whitespace-nowrap">
                    {gallery.category}
                  </td>
                  <td className="py-3 px-4 text-xs tabular-nums whitespace-nowrap">
                    {formatEventDate(gallery.eventDate)}
                  </td>
                  <td className="py-3 px-4 text-xs text-right tabular-nums">{gallery.photoCount}</td>
                  <td className="py-3 px-4 text-xs text-right tabular-nums">{gallery.visitsCount}</td>
                  <td className="py-3 px-4 text-xs capitalize whitespace-nowrap">{gallery.status}</td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2.5">
                      <Link
                        to={`/editor/${gallery.id}`}
                        className="text-xs font-medium underline underline-offset-4 hover:text-[#B98094]"
                      >
                        Edit
                      </Link>
                      {gallery.status === 'published' && (
                        <button
                          type="button"
                          onClick={() => setShareGallery(gallery)}
                          className="text-xs text-[#6E6A67] hover:text-[#191919] dark:hover:text-white"
                        >
                          QR
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(gallery)}
                        className="text-xs text-[#6E6A67] hover:text-red-600"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Share / QR Modal */}
      {shareGallery && (
        <QrShareModal
          gallery={shareGallery}
          settings={settings}
          onClose={() => setShareGallery(null)}
          onCopySuccess={(msg) => pushToast(msg, 'success')}
        />
      )}

      {/* Non-Destructive Delete Confirmation Modal */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm gallery deletion"
        >
          <div className="max-w-md w-full bg-[#F9F8F5] dark:bg-[#1A1918] border border-[#191919]/15 dark:border-white/15 p-6 space-y-4">
            <h2 className="font-editorial text-2xl font-medium">Delete gallery record?</h2>
            <p className="text-sm text-[#6E6A67] dark:text-[#A9A4A0] leading-relaxed">
              This removes <strong>{confirmDelete.eventName}</strong> from Piclaya and deactivates its link.{' '}
              <strong>Your original photographs inside Google Drive will never be deleted or modified.</strong>
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-xs font-medium border border-[#191919]/15 dark:border-white/15"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const targetId = confirmDelete.id;
                  setConfirmDelete(null);
                  await deleteGallery(targetId);
                }}
                className="px-4 py-2 text-xs font-medium bg-red-700 text-white hover:bg-red-800 transition-colors"
              >
                Delete record
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
