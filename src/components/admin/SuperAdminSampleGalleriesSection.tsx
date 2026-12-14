import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  ImageIcon,
  Loader2,
  Lock,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { SuperAdminSampleCandidate } from '../../types/gallery';
import { SafeImage } from '../SafeImage';
import {
  PUBLIC_DEMO_GALLERY_SLUG,
  SHOWCASE_COVER_IMAGE,
  SHOWCASE_EVENT_TITLE,
  SHOWCASE_PHOTOS,
  SHOWCASE_STUDIO_NAME,
} from '../../data/showcaseDemoGallery';
import { getUserInitials } from '../../utils/masonryLayout';

export type SampleUpdateActionType = 'add' | 'feature' | 'remove' | 'reset';

interface SuperAdminSampleGalleriesSectionProps {
  candidates: SuperAdminSampleCandidate[];
  featuredSampleGalleryId: string | null;
  sampleGalleryIds: string[];
  resolvedFeaturedSlug: string;
  saving: boolean;
  onUpdateSamples: (
    patch: {
      featuredSampleGalleryId?: string | null;
      sampleGalleryIds?: string[];
    },
    actionType: SampleUpdateActionType,
  ) => Promise<boolean>;
  onCopyLink: (slug: string, label?: string) => void;
}

type PendingConfirmation =
  | { type: 'add'; candidate: SuperAdminSampleCandidate }
  | { type: 'feature'; candidate: SuperAdminSampleCandidate }
  | { type: 'remove'; candidate: SuperAdminSampleCandidate }
  | { type: 'reset' };

function getPlainIneligibilityReason(c: SuperAdminSampleCandidate): string {
  if (c.status === 'draft') return 'This gallery is currently a draft.';
  if (c.status === 'archived') return 'This gallery is archived.';
  if (c.isExpired) return 'This gallery has expired.';
  if (c.accessMode === 'password') return 'This gallery is password protected.';
  if (c.accessMode === 'private') return 'This gallery is private.';
  return 'This gallery is not eligible for public display.';
}

function getAccessBadge(c: SuperAdminSampleCandidate): {
  label: string;
  tone: 'green' | 'amber' | 'neutral';
} {
  if (c.status === 'draft') return { label: 'Draft', tone: 'neutral' };
  if (c.status === 'archived') return { label: 'Archived', tone: 'neutral' };
  if (c.isExpired) return { label: 'Expired', tone: 'amber' };
  if (c.accessMode === 'password') return { label: 'Password protected', tone: 'amber' };
  if (c.accessMode === 'private') return { label: 'Private', tone: 'neutral' };
  return { label: 'Published · Unlisted', tone: 'green' };
}

export function SuperAdminSampleGalleriesSection({
  candidates,
  featuredSampleGalleryId,
  sampleGalleryIds,
  resolvedFeaturedSlug,
  saving,
  onUpdateSamples,
  onCopyLink,
}: SuperAdminSampleGalleriesSectionProps) {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'eligible' | 'selected'>('all');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<PendingConfirmation | null>(null);

  const manageSectionRef = useRef<HTMLElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const featuredCandidate = useMemo(
    () => candidates.find((c) => c.id === featuredSampleGalleryId && c.eligibleAsSample) || null,
    [candidates, featuredSampleGalleryId],
  );

  const selectedCandidates = useMemo(() => {
    const map = new Map(candidates.map((c) => [c.id, c]));
    return sampleGalleryIds
      .map((id) => map.get(id))
      .filter((c): c is SuperAdminSampleCandidate => Boolean(c));
  }, [candidates, sampleGalleryIds]);

  const eligibleCount = useMemo(
    () => candidates.filter((c) => c.eligibleAsSample).length,
    [candidates],
  );

  const filteredCandidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates.filter((c) => {
      if (filterMode === 'eligible' && !c.eligibleAsSample) return false;
      if (filterMode === 'selected' && !c.isSample) return false;
      if (!q) return true;
      return (
        c.eventName.toLowerCase().includes(q) ||
        c.clientName.toLowerCase().includes(q) ||
        c.ownerEmail.toLowerCase().includes(q) ||
        c.ownerName.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      );
    });
  }, [candidates, filterMode, search]);

  // Close menus & dialogs on Escape or outside click
  useEffect(() => {
    if (!openMenuId && !confirmAction) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenuId(null);
        if (!saving) setConfirmAction(null);
      }
    };
    const handleMouseDown = (e: MouseEvent) => {
      if (openMenuId && !(e.target as HTMLElement).closest('[data-sample-menu-root]')) {
        setOpenMenuId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, [openMenuId, confirmAction, saving]);

  const handleCopy = (slug: string, label?: string) => {
    onCopyLink(slug, label);
    setCopiedSlug(slug);
    window.setTimeout(() => {
      setCopiedSlug((prev) => (prev === slug ? null : prev));
    }, 1800);
  };

  const handleScrollToManage = () => {
    manageSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 320);
  };

  const executeConfirmedAction = async () => {
    if (!confirmAction || saving) return;
    let ok = false;

    if (confirmAction.type === 'add') {
      const c = confirmAction.candidate;
      const nextIds = sampleGalleryIds.includes(c.id)
        ? sampleGalleryIds
        : [...sampleGalleryIds, c.id];
      const nextFeatured = featuredSampleGalleryId || c.id;
      ok = await onUpdateSamples(
        {
          sampleGalleryIds: nextIds,
          featuredSampleGalleryId: nextFeatured,
        },
        'add',
      );
    } else if (confirmAction.type === 'feature') {
      const c = confirmAction.candidate;
      const nextIds = sampleGalleryIds.includes(c.id)
        ? sampleGalleryIds
        : [c.id, ...sampleGalleryIds];
      ok = await onUpdateSamples(
        {
          featuredSampleGalleryId: c.id,
          sampleGalleryIds: nextIds,
        },
        'feature',
      );
    } else if (confirmAction.type === 'remove') {
      const c = confirmAction.candidate;
      const nextIds = sampleGalleryIds.filter((id) => id !== c.id);
      const nextFeatured =
        featuredSampleGalleryId === c.id ? nextIds[0] || null : featuredSampleGalleryId;
      ok = await onUpdateSamples(
        {
          sampleGalleryIds: nextIds,
          featuredSampleGalleryId: nextFeatured,
        },
        'remove',
      );
    } else if (confirmAction.type === 'reset') {
      ok = await onUpdateSamples(
        {
          featuredSampleGalleryId: null,
          sampleGalleryIds: [],
        },
        'reset',
      );
    }

    if (ok) {
      setConfirmAction(null);
    }
  };

  const isUsingBuiltinDefault = !featuredCandidate;
  const featuredCoverUrl = featuredCandidate?.coverUrl || SHOWCASE_COVER_IMAGE;
  const featuredTitle = featuredCandidate ? featuredCandidate.eventName : SHOWCASE_EVENT_TITLE;
  const featuredCategory = featuredCandidate ? featuredCandidate.category || 'Event' : 'Wedding';
  const featuredOwner = featuredCandidate ? featuredCandidate.ownerName : SHOWCASE_STUDIO_NAME;
  const featuredPhotoCount = featuredCandidate
    ? featuredCandidate.photoCount
    : SHOWCASE_PHOTOS.length + 1;
  const featuredSlug = featuredCandidate ? featuredCandidate.slug : resolvedFeaturedSlug || PUBLIC_DEMO_GALLERY_SLUG;
  const publicSharePath = `/g/${encodeURIComponent(featuredSlug)}`;
  const hasCustomSelection = Boolean(featuredSampleGalleryId || sampleGalleryIds.length > 0);

  return (
    <div data-testid="super-admin-samples-section" className="space-y-9 pc-panel-enter">
      {/* Page Heading Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-[36px] sm:text-[44px] font-bold tracking-[-0.04em] leading-[1.06] text-[#111114] dark:text-[#F4F4F8]">
            Sample galleries
          </h1>
          <p className="text-[15px] text-[#60606F] dark:text-[#A1A1B2]">
            Choose the galleries visitors can explore on your homepage.
          </p>
        </div>

        <a
          href={publicSharePath}
          target="_blank"
          rel="noopener noreferrer"
          className="h-11 px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] hover:border-[#7020F8] text-[#111114] dark:text-[#F4F4F8] text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <span>Open live demo</span>
          <ExternalLink className="w-4 h-4 text-[#60606F] dark:text-[#A1A1B2]" aria-hidden="true" />
        </a>
      </div>

      {/* 1. Featured Gallery Card */}
      <section aria-labelledby="featured-gallery-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2
            id="featured-gallery-heading"
            className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.025em] text-[#111114] dark:text-[#F4F4F8]"
          >
            Featured gallery
          </h2>
          {hasCustomSelection && (
            <button
              type="button"
              disabled={saving}
              onClick={() => setConfirmAction({ type: 'reset' })}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#60606F] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white disabled:opacity-45 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset to default</span>
            </button>
          )}
        </div>

        <div
          data-testid="featured-sample-card"
          className="rounded-[16px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] overflow-hidden shadow-[0_2px_10px_rgba(17,17,20,0.04)] grid grid-cols-1 lg:grid-cols-12"
        >
          {/* Left: Actual Cover Preview with Crossfade */}
          <div className="lg:col-span-5 relative aspect-[16/10] lg:aspect-auto lg:min-h-[270px] bg-[#F4F4F8] dark:bg-[#22232D] overflow-hidden">
            {featuredCoverUrl ? (
              <SafeImage
                key={featuredCoverUrl}
                src={featuredCoverUrl}
                alt={`${featuredTitle} cover preview`}
                className="w-full h-full object-cover pg-preview-swap"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#858591]">
                <ImageIcon className="w-8 h-8 opacity-60" aria-hidden="true" />
                <span className="text-[13px]">Cover preview unavailable</span>
              </div>
            )}
          </div>

          {/* Right: Metadata & Actions */}
          <div className="lg:col-span-7 p-6 sm:p-7 flex flex-col justify-between gap-6">
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center gap-2">
                {isUsingBuiltinDefault ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF]">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    Default sample
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF]">
                    <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    Featured
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium bg-[#ECFDF3] dark:bg-[#0F2E1E] text-[#16A34A] dark:text-[#4ADE80]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" aria-hidden="true" />
                  Published · Unlisted
                </span>
              </div>

              <div className="space-y-1.5">
                <h3 className="text-[24px] sm:text-[26px] font-semibold tracking-[-0.025em] text-[#111114] dark:text-[#F4F4F8] leading-tight">
                  {featuredTitle}
                </h3>
                <p className="text-[14px] text-[#60606F] dark:text-[#A1A1B2] flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>{featuredCategory}</span>
                  <span aria-hidden="true">·</span>
                  <span>{featuredOwner}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {featuredPhotoCount.toLocaleString()}{' '}
                    {featuredPhotoCount === 1 ? 'photo' : 'photos'}
                  </span>
                </p>
              </div>

              <p className="text-[13.5px] text-[#60606F] dark:text-[#A1A1B2] leading-relaxed">
                {isUsingBuiltinDefault
                  ? 'Visitors currently see the built-in Piclaya showcase when they explore the live demo. Choose any eligible gallery below to feature your own work.'
                  : 'This gallery opens directly when visitors click Explore live gallery on your homepage.'}
              </p>

              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[10px] bg-[#FAFAFC] dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#262730] text-[12.5px] text-[#60606F] dark:text-[#A1A1B2] max-w-full">
                <span className="font-mono truncate">{publicSharePath}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#EFEFF5] dark:border-[#262730]">
              <a
                href={publicSharePath}
                target="_blank"
                rel="noopener noreferrer"
                className="h-11 px-4.5 rounded-[10px] bg-[#7020F8] hover:bg-[#5814D4] text-white text-[14px] font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <span>Preview gallery</span>
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>

              <button
                type="button"
                onClick={handleScrollToManage}
                className="h-11 px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] hover:border-[#7020F8] text-[#111114] dark:text-[#F4F4F8] text-[14px] font-medium transition-colors cursor-pointer"
              >
                Change featured gallery
              </button>

              <button
                type="button"
                onClick={() => handleCopy(featuredSlug, featuredTitle)}
                className="h-11 px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] hover:border-[#7020F8] text-[#111114] dark:text-[#F4F4F8] text-[14px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedSlug === featuredSlug ? (
                  <>
                    <Check className="w-4 h-4 text-[#16A34A]" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#60606F] dark:text-[#A1A1B2]" aria-hidden="true" />
                    <span>Copy link</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Homepage Samples Grid */}
      <section aria-labelledby="homepage-samples-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2.5">
              <h2
                id="homepage-samples-heading"
                className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.025em] text-[#111114] dark:text-[#F4F4F8]"
              >
                Homepage samples
              </h2>
              <span className="px-2 py-0.5 rounded-md text-[12px] font-semibold tabular-nums bg-[#F4F4F8] dark:bg-[#22232D] text-[#60606F] dark:text-[#A1A1B2]">
                {selectedCandidates.length}
              </span>
            </div>
            <p className="text-[14px] text-[#60606F] dark:text-[#A1A1B2]">
              These galleries are available for visitors to explore.
            </p>
          </div>
        </div>

        {selectedCandidates.length === 0 ? (
          <div className="rounded-[16px] border border-dashed border-[#D8D8E4] dark:border-[#2E303D] bg-[#FAFAFC] dark:bg-[#17181E]/60 px-6 py-12 text-center space-y-2.5">
            <div className="w-11 h-11 mx-auto rounded-[12px] bg-white dark:bg-[#22232D] border border-[#E5E5EC] dark:border-[#2E303D] flex items-center justify-center text-[#858591]">
              <ImageIcon className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <p className="text-[15.5px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
              No custom samples yet.
            </p>
            <p className="text-[14px] text-[#60606F] dark:text-[#A1A1B2] max-w-md mx-auto">
              Choose a gallery below to showcase it on your homepage.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {selectedCandidates.map((item) => {
              const menuKey = `card-${item.id}`;
              const isMenuOpen = openMenuId === menuKey;
              return (
                <article
                  key={item.id}
                  className="pc-tile group rounded-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] overflow-visible shadow-[0_1px_3px_rgba(17,17,20,0.03)] flex flex-col"
                >
                  <div className="relative aspect-[4/3] rounded-t-[13px] overflow-hidden bg-[#F4F4F8] dark:bg-[#22232D]">
                    {item.coverUrl ? (
                      <SafeImage
                        src={item.coverUrl}
                        alt={`${item.eventName} thumbnail`}
                        className="pc-tile-img w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#858591]">
                        <ImageIcon className="w-6 h-6 opacity-60" aria-hidden="true" />
                      </div>
                    )}
                    {item.isFeaturedSample && (
                      <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/95 dark:bg-[#17181E]/95 text-[#7020F8] dark:text-[#D8C4FF] shadow-sm">
                        <Star className="w-3 h-3 fill-current" aria-hidden="true" />
                        Featured
                      </span>
                    )}
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-[14.5px] font-semibold text-[#111114] dark:text-[#F4F4F8] truncate">
                          {item.eventName}
                        </h3>
                        <p className="text-[12.5px] text-[#60606F] dark:text-[#A1A1B2] mt-0.5 tabular-nums truncate">
                          {item.category || 'Event'} · {item.photoCount.toLocaleString()}{' '}
                          {item.photoCount === 1 ? 'photo' : 'photos'}
                        </p>
                      </div>

                      <div className="relative shrink-0" data-sample-menu-root>
                        <button
                          type="button"
                          onClick={() => setOpenMenuId(isMenuOpen ? null : menuKey)}
                          aria-label={`Actions for ${item.eventName}`}
                          aria-haspopup="menu"
                          aria-expanded={isMenuOpen}
                          className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#60606F] dark:text-[#A1A1B2] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] hover:text-[#111114] dark:hover:text-white cursor-pointer"
                        >
                          <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
                        </button>

                        {isMenuOpen && (
                          <div
                            role="menu"
                            className="pc-menu-pop absolute right-0 mt-1.5 w-48 rounded-[12px] bg-white dark:bg-[#1D1E26] border border-[#E5E5EC] dark:border-[#2E303D] shadow-[0_14px_36px_rgba(17,17,20,0.14)] py-1.5 z-40"
                          >
                            <a
                              role="menuitem"
                              href={`/g/${encodeURIComponent(item.slug)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => setOpenMenuId(null)}
                              className="flex items-center gap-2.5 px-3.5 py-2 text-[13px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#272833]"
                            >
                              <ExternalLink className="w-3.5 h-3.5 text-[#60606F]" aria-hidden="true" />
                              <span>Preview</span>
                            </a>
                            {!item.isFeaturedSample && (
                              <button
                                role="menuitem"
                                type="button"
                                disabled={saving}
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setConfirmAction({ type: 'feature', candidate: item });
                                }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[13px] font-medium text-[#7020F8] dark:text-[#C4B5FD] hover:bg-[#F4EFFF] dark:hover:bg-[#2C1F52]/50 cursor-pointer"
                              >
                                <Star className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Set as featured</span>
                              </button>
                            )}
                            <button
                              role="menuitem"
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                handleCopy(item.slug, item.eventName);
                              }}
                              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[13px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#272833] cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5 text-[#60606F]" aria-hidden="true" />
                              <span>Copy gallery link</span>
                            </button>
                            <div className="my-1 border-t border-[#EFEFF5] dark:border-[#2E303D]" />
                            <button
                              role="menuitem"
                              type="button"
                              disabled={saving}
                              onClick={() => {
                                setOpenMenuId(null);
                                setConfirmAction({ type: 'remove', candidate: item });
                              }}
                              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[13px] font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#3A161A]/60 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Remove from samples</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-[#EFEFF5] dark:border-[#262730] flex items-center justify-between text-[13px]">
                      <a
                        href={`/g/${encodeURIComponent(item.slug)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-[#7020F8] dark:text-[#A78BFA] hover:underline inline-flex items-center gap-1"
                      >
                        <span>Preview</span>
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                      {!item.isFeaturedSample && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => setConfirmAction({ type: 'feature', candidate: item })}
                          className="text-[12.5px] font-medium text-[#60606F] dark:text-[#A1A1B2] hover:text-[#7020F8] dark:hover:text-[#A78BFA] cursor-pointer disabled:opacity-45"
                        >
                          Set as featured
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Manage Galleries Table / Mobile Cards */}
      <section
        id="manage-galleries-section"
        ref={manageSectionRef}
        aria-labelledby="manage-galleries-heading"
        className="space-y-4 scroll-mt-24"
      >
        <div className="space-y-0.5">
          <h2
            id="manage-galleries-heading"
            className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.025em] text-[#111114] dark:text-[#F4F4F8]"
          >
            Manage galleries
          </h2>
          <p className="text-[14px] text-[#60606F] dark:text-[#A1A1B2]">
            Only published, unlisted galleries that have not expired can appear publicly on the homepage.
          </p>
        </div>

        {/* Search + Segmented Filter Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-[#858591] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search galleries, events, or owners"
              aria-label="Search galleries, events, or owners"
              className="w-full h-11 pl-10 pr-4 rounded-[10px] text-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8] placeholder:text-[#858591] focus:border-[#7020F8]"
            />
          </div>

          <div
            role="tablist"
            aria-label="Filter galleries by eligibility"
            className="inline-flex items-center p-1 rounded-[12px] bg-[#F4F4F8] dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] self-start sm:self-auto"
          >
            {(
              [
                { id: 'all', label: 'All', count: candidates.length },
                { id: 'eligible', label: 'Eligible', count: eligibleCount },
                { id: 'selected', label: 'Selected', count: selectedCandidates.length },
              ] as const
            ).map((tab) => {
              const active = filterMode === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setFilterMode(tab.id)}
                  className={`h-9 px-3.5 rounded-[9px] text-[13.5px] font-medium inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#252632] text-[#7020F8] dark:text-[#D8C4FF] shadow-[0_1px_2px_rgba(17,17,20,0.08)] font-semibold'
                      : 'text-[#60606F] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="text-[12px] tabular-nums opacity-75">{tab.count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Empty State */}
        {filteredCandidates.length === 0 ? (
          <div className="rounded-[16px] border border-[#E5E5EC] dark:border-[#262730] bg-white dark:bg-[#17181E] p-10 text-center space-y-1.5">
            <p className="text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
              No matching galleries found
            </p>
            <p className="text-[13.5px] text-[#60606F] dark:text-[#A1A1B2]">
              {search.trim()
                ? 'Try a different search term or clear your active filter.'
                : 'Publish a gallery with unlisted access to make it available as a homepage sample.'}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block rounded-[16px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] overflow-visible shadow-[0_1px_3px_rgba(17,17,20,0.03)]">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E5EC] dark:border-[#262730] bg-[#FAFAFC] dark:bg-[#14151B] text-[12.5px] font-medium text-[#60606F] dark:text-[#A1A1B2]">
                      <th className="py-3.5 px-5 first:rounded-tl-[15px]">Gallery</th>
                      <th className="py-3.5 px-4">Owner</th>
                      <th className="py-3.5 px-4">Access</th>
                      <th className="py-3.5 px-4">Sample status</th>
                      <th className="py-3.5 px-5 text-right last:rounded-tr-[15px]">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFF5] dark:divide-[#262730] text-[13.5px]">
                    {filteredCandidates.map((c) => {
                      const accessBadge = getAccessBadge(c);
                      const menuKey = `row-${c.id}`;
                      const isMenuOpen = openMenuId === menuKey;
                      const ownerInitials = getUserInitials(c.ownerName, c.ownerEmail);

                      return (
                        <tr
                          key={c.id}
                          data-testid={`sample-candidate-row-${c.slug}`}
                          className="hover:bg-[#FAFAFC] dark:hover:bg-[#1C1D24] transition-colors"
                        >
                          {/* Gallery column: 64x48 thumbnail + title + category/photo count */}
                          <td className="py-3.5 px-5 align-middle">
                            <div className="flex items-center gap-3.5 min-w-[220px]">
                              <div className="w-16 h-12 rounded-[8px] overflow-hidden bg-[#F4F4F8] dark:bg-[#22232D] border border-[#E5E5EC] dark:border-[#2A2B35] shrink-0 flex items-center justify-center">
                                {c.eligibleAsSample && c.coverUrl ? (
                                  <SafeImage
                                    src={c.coverUrl}
                                    alt=""
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <Lock
                                    className="w-4 h-4 text-[#858591]"
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                  />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="font-semibold text-[14px] text-[#111114] dark:text-[#F4F4F8] truncate max-w-[260px]">
                                  {c.eventName}
                                </p>
                                <p className="text-[12.5px] text-[#60606F] dark:text-[#A1A1B2] tabular-nums mt-0.5 truncate">
                                  {c.category || 'Event'} · {c.photoCount.toLocaleString()}{' '}
                                  {c.photoCount === 1 ? 'photo' : 'photos'}
                                </p>
                              </div>
                            </div>
                          </td>

                          {/* Owner column */}
                          <td className="py-3.5 px-4 align-middle">
                            <div className="flex items-center gap-2.5 min-w-[160px]">
                              <span className="w-8 h-8 rounded-full bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF] text-[11.5px] font-semibold flex items-center justify-center shrink-0">
                                {ownerInitials}
                              </span>
                              <div className="min-w-0">
                                <p className="font-medium text-[#111114] dark:text-[#F4F4F8] truncate max-w-[180px]">
                                  {c.ownerName}
                                </p>
                                {c.ownerEmail && (
                                  <p className="text-[12px] text-[#858591] dark:text-[#9898A8] truncate max-w-[180px]">
                                    {c.ownerEmail}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* Access column */}
                          <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium ${
                                accessBadge.tone === 'green'
                                  ? 'bg-[#ECFDF3] dark:bg-[#0F2E1E] text-[#16A34A] dark:text-[#4ADE80]'
                                  : accessBadge.tone === 'amber'
                                    ? 'bg-[#FEF3C7] dark:bg-[#332409] text-[#B45309] dark:text-[#FBBF24]'
                                    : 'bg-[#F4F4F8] dark:bg-[#22232D] text-[#60606F] dark:text-[#A1A1B2]'
                              }`}
                            >
                              {accessBadge.label}
                            </span>
                          </td>

                          {/* Sample status column */}
                          <td className="py-3.5 px-4 align-middle">
                            {c.isFeaturedSample ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF] whitespace-nowrap">
                                <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                                Featured
                              </span>
                            ) : c.isSample ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[#ECFDF3] dark:bg-[#0F2E1E] text-[#16A34A] dark:text-[#4ADE80] whitespace-nowrap">
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                Selected
                              </span>
                            ) : c.eligibleAsSample ? (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[12px] font-medium bg-[#F4F4F8] dark:bg-[#22232D] text-[#60606F] dark:text-[#A1A1B2] whitespace-nowrap">
                                Available
                              </span>
                            ) : (
                              <div className="space-y-0.5 max-w-[220px]">
                                <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#858591] dark:text-[#9898A8]">
                                  <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                                  Ineligible
                                </span>
                                <p className="text-[12px] text-[#858591] dark:text-[#9898A8] leading-snug">
                                  {getPlainIneligibilityReason(c)}
                                </p>
                              </div>
                            )}
                          </td>

                          {/* Actions column: compact controls + 3-dot menu */}
                          <td className="py-3.5 px-5 align-middle text-right whitespace-nowrap">
                            {c.eligibleAsSample ? (
                              <div className="inline-flex items-center justify-end gap-1.5">
                                {c.isSample ? (
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => setConfirmAction({ type: 'remove', candidate: c })}
                                    className="h-9 px-3 rounded-[9px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] hover:border-[#DC2626] hover:text-[#DC2626] text-[#111114] dark:text-[#F4F4F8] text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45"
                                  >
                                    <Check className="w-3.5 h-3.5 text-[#16A34A]" aria-hidden="true" />
                                    <span>Selected</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => setConfirmAction({ type: 'add', candidate: c })}
                                    className="h-9 px-3 rounded-[9px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] hover:border-[#7020F8] hover:text-[#7020F8] text-[#111114] dark:text-[#F4F4F8] text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45"
                                  >
                                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Add sample</span>
                                  </button>
                                )}

                                {!c.isFeaturedSample && (
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => setConfirmAction({ type: 'feature', candidate: c })}
                                    title="Set as featured gallery"
                                    aria-label={`Set ${c.eventName} as featured gallery`}
                                    className="w-9 h-9 rounded-[9px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] hover:border-[#7020F8] hover:text-[#7020F8] hover:bg-[#F4EFFF] dark:hover:bg-[#2C1F52]/50 text-[#60606F] dark:text-[#A1A1B2] inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-45"
                                  >
                                    <Star className="w-4 h-4" aria-hidden="true" />
                                  </button>
                                )}

                                <a
                                  href={`/g/${encodeURIComponent(c.slug)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Preview gallery"
                                  aria-label={`Preview ${c.eventName}`}
                                  className="w-9 h-9 rounded-[9px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] hover:border-[#7020F8] hover:text-[#7020F8] text-[#60606F] dark:text-[#A1A1B2] inline-flex items-center justify-center transition-colors"
                                >
                                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                                </a>

                                <div className="relative" data-sample-menu-root>
                                  <button
                                    type="button"
                                    onClick={() => setOpenMenuId(isMenuOpen ? null : menuKey)}
                                    aria-label={`More actions for ${c.eventName}`}
                                    aria-haspopup="menu"
                                    aria-expanded={isMenuOpen}
                                    className="w-9 h-9 rounded-[9px] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] text-[#60606F] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white inline-flex items-center justify-center cursor-pointer"
                                  >
                                    <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
                                  </button>

                                  {isMenuOpen && (
                                    <div
                                      role="menu"
                                      className="pc-menu-pop absolute right-0 mt-1.5 w-48 rounded-[12px] bg-white dark:bg-[#1D1E26] border border-[#E5E5EC] dark:border-[#2E303D] shadow-[0_14px_36px_rgba(17,17,20,0.14)] py-1.5 z-40 text-left"
                                    >
                                      <a
                                        role="menuitem"
                                        href={`/g/${encodeURIComponent(c.slug)}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() => setOpenMenuId(null)}
                                        className="flex items-center gap-2.5 px-3.5 py-2 text-[13px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#272833]"
                                      >
                                        <ExternalLink className="w-3.5 h-3.5 text-[#60606F]" aria-hidden="true" />
                                        <span>Preview</span>
                                      </a>
                                      {!c.isFeaturedSample && (
                                        <button
                                          role="menuitem"
                                          type="button"
                                          disabled={saving}
                                          onClick={() => {
                                            setOpenMenuId(null);
                                            setConfirmAction({ type: 'feature', candidate: c });
                                          }}
                                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[13px] font-medium text-[#7020F8] dark:text-[#C4B5FD] hover:bg-[#F4EFFF] dark:hover:bg-[#2C1F52]/50 cursor-pointer"
                                        >
                                          <Star className="w-3.5 h-3.5" aria-hidden="true" />
                                          <span>Set as featured</span>
                                        </button>
                                      )}
                                      <button
                                        role="menuitem"
                                        type="button"
                                        onClick={() => {
                                          setOpenMenuId(null);
                                          handleCopy(c.slug, c.eventName);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[13px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#272833] cursor-pointer"
                                      >
                                        <Copy className="w-3.5 h-3.5 text-[#60606F]" aria-hidden="true" />
                                        <span>Copy gallery link</span>
                                      </button>
                                      {c.isSample && (
                                        <>
                                          <div className="my-1 border-t border-[#EFEFF5] dark:border-[#2E303D]" />
                                          <button
                                            role="menuitem"
                                            type="button"
                                            disabled={saving}
                                            onClick={() => {
                                              setOpenMenuId(null);
                                              setConfirmAction({ type: 'remove', candidate: c });
                                            }}
                                            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[13px] font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#3A161A]/60 cursor-pointer"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                            <span>Remove from samples</span>
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <span className="text-[12.5px] text-[#858591] dark:text-[#9898A8]">
                                Unavailable
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="md:hidden space-y-3">
              {filteredCandidates.map((c) => {
                const accessBadge = getAccessBadge(c);
                return (
                  <article
                    key={c.id}
                    className="rounded-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] p-4 space-y-3.5"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-16 h-12 rounded-[8px] overflow-hidden bg-[#F4F4F8] dark:bg-[#22232D] border border-[#E5E5EC] dark:border-[#2A2B35] shrink-0 flex items-center justify-center">
                        {c.eligibleAsSample && c.coverUrl ? (
                          <SafeImage
                            src={c.coverUrl}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Lock className="w-4 h-4 text-[#858591]" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8] truncate">
                          {c.eventName}
                        </h3>
                        <p className="text-[12.5px] text-[#60606F] dark:text-[#A1A1B2] mt-0.5">
                          {c.ownerName} · {c.photoCount.toLocaleString()}{' '}
                          {c.photoCount === 1 ? 'photo' : 'photos'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-medium ${
                          accessBadge.tone === 'green'
                            ? 'bg-[#ECFDF3] dark:bg-[#0F2E1E] text-[#16A34A] dark:text-[#4ADE80]'
                            : accessBadge.tone === 'amber'
                              ? 'bg-[#FEF3C7] dark:bg-[#332409] text-[#B45309] dark:text-[#FBBF24]'
                              : 'bg-[#F4F4F8] dark:bg-[#22232D] text-[#60606F] dark:text-[#A1A1B2]'
                        }`}
                      >
                        {accessBadge.label}
                      </span>

                      {c.isFeaturedSample && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF]">
                          <Star className="w-3 h-3 fill-current" aria-hidden="true" />
                          Featured
                        </span>
                      )}
                      {!c.isFeaturedSample && c.isSample && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#ECFDF3] dark:bg-[#0F2E1E] text-[#16A34A] dark:text-[#4ADE80]">
                          Selected
                        </span>
                      )}
                    </div>

                    {!c.eligibleAsSample ? (
                      <p className="text-[12.5px] text-[#858591] dark:text-[#9898A8]">
                        {getPlainIneligibilityReason(c)}
                      </p>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EFEFF5] dark:border-[#262730]">
                        {c.isSample ? (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => setConfirmAction({ type: 'remove', candidate: c })}
                            className="h-10 px-3.5 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] text-[13px] font-medium text-[#DC2626] dark:text-[#F87171] cursor-pointer"
                          >
                            Remove
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => setConfirmAction({ type: 'add', candidate: c })}
                            className="h-10 px-3.5 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] text-[13px] font-semibold text-[#111114] dark:text-[#F4F4F8] cursor-pointer"
                          >
                            Add sample
                          </button>
                        )}
                        {!c.isFeaturedSample && (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => setConfirmAction({ type: 'feature', candidate: c })}
                            className="h-10 px-3.5 rounded-[10px] bg-[#7020F8] text-white text-[13px] font-semibold cursor-pointer"
                          >
                            Set as featured
                          </button>
                        )}
                        <a
                          href={`/g/${encodeURIComponent(c.slug)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-10 px-3 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] text-[13px] font-medium text-[#60606F] dark:text-[#A1A1B2] inline-flex items-center gap-1"
                        >
                          <span>Preview</span>
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Confirmation Dialog */}
      {confirmAction && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sample-confirm-title"
          data-testid="sample-confirmation-modal"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111114]/45 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setConfirmAction(null);
          }}
        >
          <div className="pc-menu-pop w-full max-w-[440px] rounded-[16px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] shadow-[0_24px_60px_rgba(17,17,20,0.22)] p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1.5">
                <h3
                  id="sample-confirm-title"
                  className="text-[19px] font-semibold tracking-[-0.02em] text-[#111114] dark:text-[#F4F4F8]"
                >
                  {confirmAction.type === 'remove'
                    ? 'Remove from homepage samples?'
                    : confirmAction.type === 'reset'
                      ? 'Reset to default sample?'
                      : 'Feature this gallery publicly?'}
                </h3>
                <p className="text-[14px] text-[#60606F] dark:text-[#A1A1B2] leading-relaxed">
                  {confirmAction.type === 'remove'
                    ? 'This only removes the gallery from your public homepage samples. The original gallery and its photos remain untouched.'
                    : confirmAction.type === 'reset'
                      ? 'Visitors will return to seeing the built-in Piclaya showcase on your homepage. Your workspace galleries will remain untouched.'
                      : 'This gallery will be visible to anyone visiting the Piclaya homepage. Confirm that you have permission to showcase these photographs publicly.'}
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmAction(null)}
                aria-label="Close confirmation dialog"
                className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#60606F] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {confirmAction.type !== 'reset' && (
              <div className="flex items-center gap-3.5 p-3 rounded-[12px] bg-[#FAFAFC] dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#262730]">
                <div className="w-16 h-12 rounded-[8px] overflow-hidden bg-[#ECECF2] dark:bg-[#22232D] shrink-0 flex items-center justify-center">
                  {confirmAction.candidate.coverUrl ? (
                    <SafeImage
                      src={confirmAction.candidate.coverUrl}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="w-4 h-4 text-[#858591]" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-[#111114] dark:text-[#F4F4F8] truncate">
                    {confirmAction.candidate.eventName}
                  </p>
                  <p className="text-[12.5px] text-[#60606F] dark:text-[#A1A1B2] truncate">
                    {confirmAction.candidate.ownerName} ·{' '}
                    {confirmAction.candidate.photoCount.toLocaleString()}{' '}
                    {confirmAction.candidate.photoCount === 1 ? 'photo' : 'photos'}
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmAction(null)}
                className="h-11 px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] text-[14px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] cursor-pointer disabled:opacity-45"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void executeConfirmedAction()}
                data-testid="sample-confirm-submit"
                className={`h-11 px-5 rounded-[10px] text-white text-[14px] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 ${
                  confirmAction.type === 'remove'
                    ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                    : 'bg-[#7020F8] hover:bg-[#5814D4]'
                }`}
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>
                  {confirmAction.type === 'remove'
                    ? 'Remove'
                    : confirmAction.type === 'reset'
                      ? 'Reset to default'
                      : 'Confirm'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
