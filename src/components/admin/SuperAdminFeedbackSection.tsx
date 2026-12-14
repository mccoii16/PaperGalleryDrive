import React, { useMemo, useRef, useState } from 'react';
import {
  Bug,
  Calendar,
  Eye,
  Lightbulb,
  Loader2,
  MessageSquare,
  Search,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type {
  FeedbackCategory,
  FeedbackStatus,
  FeedbackSubmission,
} from '../../types/gallery';
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_STATUSES,
  getFeedbackCategoryLabel,
  getFeedbackStatusLabel,
} from '../../utils/feedbackUtils';
import { useAccessibleDialog } from '../../hooks/useAccessibleDialog';

interface SuperAdminFeedbackSectionProps {
  items: FeedbackSubmission[];
  busyFeedbackId: string | null;
  onUpdateStatus: (feedbackId: string, status: FeedbackStatus) => Promise<boolean>;
}

function formatDateTime(iso: string): string {
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return iso;
  return new Date(parsed).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getCategoryBadgeClasses(category: FeedbackCategory): string {
  switch (category) {
    case 'bug':
      return 'bg-[#FEF2F2] dark:bg-[#3A161A] text-[#DC2626] dark:text-[#FCA5A5]';
    case 'feature':
      return 'bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF]';
    case 'feedback':
      return 'bg-[#EFF6FF] dark:bg-[#172554] text-[#2563EB] dark:text-[#93C5FD]';
    default:
      return 'bg-[#F4F4F8] dark:bg-[#22232D] text-[#53535F] dark:text-[#C4C4D4]';
  }
}

function getStatusBadgeClasses(status: FeedbackStatus): string {
  switch (status) {
    case 'new':
      return 'bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF]';
    case 'under_review':
      return 'bg-[#FEF3C7] dark:bg-[#332409] text-[#B45309] dark:text-[#FBBF24]';
    case 'in_progress':
      return 'bg-[#EFF6FF] dark:bg-[#172554] text-[#2563EB] dark:text-[#93C5FD]';
    case 'resolved':
      return 'bg-[#ECFDF3] dark:bg-[#0F2E1E] text-[#16A34A] dark:text-[#4ADE80]';
    case 'closed':
      return 'bg-[#F4F4F8] dark:bg-[#22232D] text-[#60606F] dark:text-[#A1A1B2]';
  }
}

function CategoryIcon({ category }: { category: FeedbackCategory }) {
  if (category === 'bug') return <Bug className="w-3.5 h-3.5" aria-hidden="true" />;
  if (category === 'feature') return <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />;
  if (category === 'feedback') return <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />;
  return <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />;
}

export function SuperAdminFeedbackSection({
  items,
  busyFeedbackId,
  onUpdateStatus,
}: SuperAdminFeedbackSectionProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | FeedbackCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | FeedbackStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const detailCloseRef = useRef<HTMLButtonElement | null>(null);
  const selectedItem = useMemo(
    () => items.find((item) => item.id === selectedItemId) || null,
    [items, selectedItemId],
  );

  useAccessibleDialog(Boolean(selectedItem), () => setSelectedItemId(null), detailCloseRef);

  const stats = useMemo(() => {
    const open = items.filter(
      (i) => i.status === 'new' || i.status === 'under_review' || i.status === 'in_progress',
    ).length;
    const bugs = items.filter((i) => i.category === 'bug').length;
    const resolved = items.filter((i) => i.status === 'resolved' || i.status === 'closed').length;
    return { total: items.length, open, bugs, resolved };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (q) {
        const hay = `${item.subject} ${item.description} ${item.userName} ${item.userEmail} ${item.pagePath}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, categoryFilter, statusFilter, searchQuery]);

  const hasActiveFilters =
    categoryFilter !== 'all' || statusFilter !== 'all' || searchQuery.trim().length > 0;

  return (
    <div data-testid="super-admin-feedback-section" className="space-y-7 pc-panel-enter">
      {/* Header */}
      <div className="space-y-1.5">
        <h1 className="text-[36px] sm:text-[44px] font-bold tracking-[-0.04em] leading-[1.06] text-[#111114] dark:text-[#F4F4F8]">
          User feedback
        </h1>
        <p className="text-[15px] text-[#60606F] dark:text-[#A1A1B2]">
          Review bug reports, feature suggestions, and Public Beta feedback from signed-in users.
        </p>
      </div>

      {/* Summary Metrics */}
      <section
        aria-label="Feedback summary"
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        {[
          { label: 'Total submissions', value: stats.total },
          { label: 'Open / active', value: stats.open },
          { label: 'Bug reports', value: stats.bugs },
          { label: 'Resolved / closed', value: stats.resolved },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-[16px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] p-5"
          >
            <p className="text-[13px] font-medium text-[#60606F] dark:text-[#A1A1B2]">{card.label}</p>
            <p className="mt-2 text-[30px] font-bold tracking-[-0.03em] tabular-nums leading-none text-[#111114] dark:text-[#F4F4F8]">
              {card.value.toLocaleString()}
            </p>
          </div>
        ))}
      </section>

      {/* Filters Toolbar */}
      <div className="rounded-[16px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_200px_200px] gap-3">
          <label className="relative block">
            <span className="sr-only">Search feedback</span>
            <Search
              className="w-4 h-4 text-[#858591] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search subject, details, user, or page…"
              className="w-full h-11 pl-10 pr-4 rounded-[10px] bg-[#FAFAFC] dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] text-[14px] text-[#111114] dark:text-[#F4F4F8] placeholder:text-[#858591] focus:outline-none focus:border-[#7020F8]"
            />
          </label>

          <label className="block">
            <span className="sr-only">Filter by category</span>
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | FeedbackCategory)}
              className="w-full h-11 px-3.5 rounded-[10px] bg-[#FAFAFC] dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] text-[14px] text-[#111114] dark:text-[#F4F4F8] focus:outline-none focus:border-[#7020F8]"
            >
              <option value="all">All categories</option>
              {FEEDBACK_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="sr-only">Filter by status</span>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | FeedbackStatus)}
              className="w-full h-11 px-3.5 rounded-[10px] bg-[#FAFAFC] dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] text-[14px] text-[#111114] dark:text-[#F4F4F8] focus:outline-none focus:border-[#7020F8]"
            >
              <option value="all">All statuses</option>
              {FEEDBACK_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex items-center justify-between gap-3 text-[13px] text-[#60606F] dark:text-[#A1A1B2]">
          <span>
            Showing <strong className="text-[#111114] dark:text-[#F4F4F8]">{filteredItems.length}</strong>{' '}
            of {items.length} {items.length === 1 ? 'submission' : 'submissions'}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('all');
                setStatusFilter('all');
                setSearchQuery('');
              }}
              className="text-[#7020F8] dark:text-[#C4B5FD] font-medium hover:underline cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Feedback List */}
      {filteredItems.length === 0 ? (
        <div className="rounded-[16px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] px-6 py-16 text-center space-y-2.5">
          <div className="w-11 h-11 rounded-full bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF] mx-auto flex items-center justify-center">
            <MessageSquare className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="text-[18px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
            {items.length === 0 ? 'No feedback submitted yet' : 'No matching feedback'}
          </h2>
          <p className="text-[14px] text-[#60606F] dark:text-[#A1A1B2] max-w-md mx-auto">
            {items.length === 0
              ? 'Submissions from signed-in users via the Give Feedback button will appear here.'
              : 'Try adjusting your category, status, or search filter.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            const isBusy = busyFeedbackId === item.id;
            return (
              <article
                key={item.id}
                data-testid={`feedback-row-${item.id}`}
                className="rounded-[16px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] p-5 sm:p-6 transition-colors hover:border-[#7020F8]/35"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold ${getCategoryBadgeClasses(
                          item.category,
                        )}`}
                      >
                        <CategoryIcon category={item.category} />
                        <span>{getFeedbackCategoryLabel(item.category)}</span>
                      </span>
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-[12px] font-semibold ${getStatusBadgeClasses(
                          item.status,
                        )}`}
                      >
                        {getFeedbackStatusLabel(item.status)}
                      </span>
                      <span className="text-[12px] font-mono text-[#858591] dark:text-[#9898A8] px-2 py-0.5 rounded-md bg-[#F7F7FA] dark:bg-[#111216] border border-[#EFEFF5] dark:border-[#262730]">
                        {item.pagePath}
                      </span>
                    </div>

                    <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-[#111114] dark:text-[#F4F4F8]">
                      {item.subject}
                    </h2>

                    <p className="text-[14px] leading-[1.6] text-[#53535F] dark:text-[#C4C4D4] line-clamp-3 whitespace-pre-wrap break-words">
                      {item.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-[12.5px] text-[#60606F] dark:text-[#A1A1B2]">
                      <span className="inline-flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5" aria-hidden="true" />
                        <strong className="font-medium text-[#111114] dark:text-[#E8E8F0]">
                          {item.userName}
                        </strong>
                        <span>({item.userEmail})</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{formatDateTime(item.createdAt)}</span>
                      </span>
                    </div>
                  </div>

                  {/* Right controls: Read full + Status selector */}
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedItemId(item.id)}
                      className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] text-[13px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:border-[#7020F8] hover:text-[#7020F8] dark:hover:text-[#C4B5FD] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>View details</span>
                    </button>

                    <div className="relative flex items-center">
                      <label className="sr-only" htmlFor={`feedback-status-${item.id}`}>
                        Status for {item.subject}
                      </label>
                      <select
                        id={`feedback-status-${item.id}`}
                        value={item.status}
                        disabled={isBusy}
                        onChange={(e) =>
                          void onUpdateStatus(item.id, e.target.value as FeedbackStatus)
                        }
                        className="h-10 pl-3 pr-8 rounded-[10px] bg-[#FAFAFC] dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] text-[13px] font-medium text-[#111114] dark:text-[#F4F4F8] focus:outline-none focus:border-[#7020F8] disabled:opacity-50 cursor-pointer"
                      >
                        {FEEDBACK_STATUSES.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                      {isBusy && (
                        <Loader2
                          className="w-3.5 h-3.5 animate-spin text-[#7020F8] absolute right-2.5 pointer-events-none"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Full Feedback Detail Modal */}
      {selectedItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="feedback-detail-title"
          className="fixed inset-0 z-50 bg-[#111114]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedItemId(null);
          }}
        >
          <div className="pc-panel-enter w-full max-w-2xl rounded-[16px] bg-white dark:bg-[#17181E] text-[#111114] dark:text-[#F4F4F8] border border-[#E5E5EC] dark:border-[#2A2B35] shadow-2xl overflow-hidden my-auto">
            <div className="px-6 py-5 border-b border-[#E5E5EC] dark:border-[#262730] flex items-start justify-between gap-4">
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold ${getCategoryBadgeClasses(
                      selectedItem.category,
                    )}`}
                  >
                    <CategoryIcon category={selectedItem.category} />
                    <span>{getFeedbackCategoryLabel(selectedItem.category)}</span>
                  </span>
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-full text-[12px] font-semibold ${getStatusBadgeClasses(
                      selectedItem.status,
                    )}`}
                  >
                    {getFeedbackStatusLabel(selectedItem.status)}
                  </span>
                </div>
                <h2
                  id="feedback-detail-title"
                  className="text-[20px] font-semibold tracking-[-0.02em] break-words"
                >
                  {selectedItem.subject}
                </h2>
              </div>

              <button
                ref={detailCloseRef}
                type="button"
                onClick={() => setSelectedItemId(null)}
                aria-label="Close feedback details"
                className="w-9 h-9 rounded-[10px] flex items-center justify-center text-[#60606F] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              <div className="p-4 rounded-[12px] bg-[#FAFAFC] dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#262730] text-[14.5px] leading-[1.68] text-[#111114] dark:text-[#E8E8F0] whitespace-pre-wrap break-words">
                {selectedItem.description}
              </div>

              <dl className="grid sm:grid-cols-2 gap-3 text-[13px] pt-1">
                <div className="p-3 rounded-[10px] bg-[#FAFAFC] dark:bg-[#111216] border border-[#EFEFF5] dark:border-[#262730]">
                  <dt className="text-[#60606F] dark:text-[#A1A1B2]">Submitted by</dt>
                  <dd className="mt-0.5 font-semibold text-[#111114] dark:text-[#F4F4F8] break-words">
                    {selectedItem.userName}
                  </dd>
                  <dd className="text-[#60606F] dark:text-[#A1A1B2] break-all">
                    {selectedItem.userEmail}
                  </dd>
                </div>
                <div className="p-3 rounded-[10px] bg-[#FAFAFC] dark:bg-[#111216] border border-[#EFEFF5] dark:border-[#262730]">
                  <dt className="text-[#60606F] dark:text-[#A1A1B2]">Context</dt>
                  <dd className="mt-0.5 font-mono text-[12.5px] text-[#111114] dark:text-[#F4F4F8] break-all">
                    {selectedItem.pagePath}
                  </dd>
                  <dd className="text-[#60606F] dark:text-[#A1A1B2]">
                    {formatDateTime(selectedItem.createdAt)}
                  </dd>
                </div>
              </dl>

              <div className="pt-2 border-t border-[#E5E5EC] dark:border-[#262730] flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2.5 text-[13.5px] font-medium">
                  <span>Status:</span>
                  <select
                    value={selectedItem.status}
                    disabled={busyFeedbackId === selectedItem.id}
                    onChange={(e) =>
                      void onUpdateStatus(selectedItem.id, e.target.value as FeedbackStatus)
                    }
                    className="h-10 px-3 rounded-[10px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] text-[13.5px] font-medium text-[#111114] dark:text-[#F4F4F8] focus:outline-none focus:border-[#7020F8] cursor-pointer"
                  >
                    {FEEDBACK_STATUSES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="button"
                  onClick={() => setSelectedItemId(null)}
                  className="h-10 px-4 rounded-[10px] bg-[#111114] dark:bg-white text-white dark:text-[#111114] text-[13.5px] font-semibold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
