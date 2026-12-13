import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight, ArrowUp, BarChart3, ChevronUp, Image as ImageIcon } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SafeImage } from '../components/SafeImage';
import {
  type AnalyticsRange,
  type AnalyticsSortKey,
  computeWorkspaceAnalytics,
  formatAnalyticsShortDate,
  sortGalleryPerformanceRows,
} from '../utils/workspaceAnalytics';

const RANGE_OPTIONS: Array<{ value: AnalyticsRange; label: string }> = [
  { value: '7d', label: '7 days' },
  { value: '14d', label: '14 days' },
  { value: 'all', label: 'All time' },
];

type DailyChartMetric = 'visits' | 'photoDownloads' | 'bulkDownloads';

export function AnalyticsPage() {
  const { galleries, media, analytics, analyticsByGallery, favorites } = useApp();

  const [range, setRange] = useState<AnalyticsRange>('14d');
  const [showDailyChart, setShowDailyChart] = useState(false);
  const [chartMetric, setChartMetric] = useState<DailyChartMetric>('visits');
  const [sortKey, setSortKey] = useState<AnalyticsSortKey>('visits');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    document.title = 'Analytics · Piclaya';
  }, []);

  const vm = useMemo(
    () =>
      computeWorkspaceAnalytics({
        galleries,
        analytics,
        analyticsByGallery,
        favorites,
        range,
      }),
    [galleries, analytics, analyticsByGallery, favorites, range],
  );

  const sortedRows = useMemo(
    () => sortGalleryPerformanceRows(vm.galleryRows, sortKey, sortDir),
    [vm.galleryRows, sortKey, sortDir],
  );

  const coverThumbByGalleryId = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of galleries) {
      const items = media.filter((m) => m.galleryId === g.id && !m.hidden);
      const cover = items.find((m) => m.id === g.draftConfig.coverMediaId) || items[0];
      if (cover?.thumbUrl) map.set(g.id, cover.thumbUrl);
    }
    return map;
  }, [galleries, media]);

  const maxGalleryVisits = useMemo(
    () => Math.max(1, ...vm.galleryRows.map((r) => r.visits)),
    [vm.galleryRows],
  );

  const maxDailyValue = useMemo(
    () => Math.max(1, ...vm.dailySeries.map((pt) => pt[chartMetric] || 0)),
    [vm.dailySeries, chartMetric],
  );

  const handleSort = (key: AnalyticsSortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'eventName' || key === 'category' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (key: AnalyticsSortKey) => {
    if (sortKey !== key) return null;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 inline-block ml-1" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 inline-block ml-1" aria-hidden="true" />
    );
  };

  return (
    <div className="w-full px-4 sm:px-[4.5vw] pt-8 sm:pt-10 pb-12 space-y-7">
      {/* Header Row + Timeframe Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[38px] sm:text-[44px] font-semibold tracking-[-0.035em] leading-[1.06] text-[#111114] dark:text-[#F4F4F8]">
          Analytics
        </h1>

        <div
          role="group"
          aria-label="Analytics timeframe"
          className="inline-flex items-center gap-1"
        >
          {RANGE_OPTIONS.map((opt) => {
            const active = range === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => setRange(opt.value)}
                className={`h-10 px-4 rounded-[10px] text-[14px] transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF] font-semibold'
                    : 'text-[#111114]/80 dark:text-[#D4D4E0] hover:bg-[#F5F5F9] dark:hover:bg-[#1E1F27] font-medium'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 5-Metric Summary Card */}
      <section
        aria-label={`Analytics summary for ${vm.rangeLabel}`}
        className="rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 lg:divide-x divide-[#EFEFF5] dark:divide-[#262730]"
      >
        {[
          { label: 'Visits', value: vm.totals.visits },
          { label: 'Estimated sessions', value: vm.totals.uniqueSessions },
          { label: 'Photo downloads', value: vm.totals.photoDownloads },
          { label: 'ZIP downloads', value: vm.totals.bulkDownloads },
          { label: 'Favorites', value: vm.totals.favoritesCount },
        ].map((metric) => (
          <div key={metric.label} className="px-5 py-5 sm:px-6 sm:py-6 space-y-1.5">
            <p className="text-[13.5px] text-[#626270] dark:text-[#A1A1B2]">{metric.label}</p>
            <p className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.03em] text-[#111114] dark:text-[#F4F4F8] tabular-nums leading-none">
              {metric.value.toLocaleString()}
            </p>
          </div>
        ))}
      </section>

      {/* Visits by Gallery Bar Chart */}
      <section className="rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.025em] text-[#111114] dark:text-[#F4F4F8]">
            Visits by gallery
          </h2>
          <span className="text-[13.5px] text-[#626270] dark:text-[#A1A1B2] tabular-nums">
            {vm.rangeLabel} · {vm.totals.visits.toLocaleString()}{' '}
            {vm.totals.visits === 1 ? 'visit' : 'visits'}
          </span>
        </div>

        {vm.galleryRows.length === 0 ? (
          <div className="py-8 text-center text-[14px] text-[#626270] dark:text-[#A1A1B2]">
            Publish a gallery to track visits and downloads here.
          </div>
        ) : (
          <ul className="space-y-4">
            {vm.galleryRows.slice(0, 10).map((row) => {
              const widthPct = row.visits > 0 ? Math.max(3, Math.round((row.visits / maxGalleryVisits) * 100)) : 0;
              return (
                <li
                  key={row.galleryId}
                  className="grid grid-cols-1 sm:grid-cols-[minmax(160px,220px)_1fr_56px] items-center gap-2 sm:gap-5"
                >
                  <Link
                    to={`/editor/${row.galleryId}`}
                    className="text-[14.5px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:text-[#7020F8] dark:hover:text-[#A78BFA] truncate transition-colors"
                  >
                    {row.eventName}
                  </Link>
                  <div
                    role="img"
                    aria-label={`${row.eventName}: ${row.visits} visits in ${vm.rangeLabel}`}
                    className="h-3.5 w-full rounded-full bg-[#F3F1FA] dark:bg-[#232232] overflow-hidden"
                  >
                    <div
                      style={{ width: `${widthPct}%` }}
                      className="h-full rounded-full bg-[#7020F8] dark:bg-[#8B47FF] transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    />
                  </div>
                  <span className="text-[14.5px] font-semibold text-[#111114] dark:text-[#F4F4F8] tabular-nums sm:text-right">
                    {row.visits.toLocaleString()}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Gallery Performance Section + Expandable Daily Activity Trend */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[22px] sm:text-[24px] font-semibold tracking-[-0.025em] text-[#111114] dark:text-[#F4F4F8]">
            Gallery performance
          </h2>

          <button
            type="button"
            aria-expanded={showDailyChart}
            onClick={() => setShowDailyChart((v) => !v)}
            className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#7020F8] dark:text-[#A78BFA] hover:underline cursor-pointer"
          >
            <span>Daily activity</span>
            {showDailyChart ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Expandable Daily Activity Chart */}
        {showDailyChart && (
          <div className="pc-panel-enter rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#7020F8] dark:text-[#A78BFA]" aria-hidden="true" />
                <h3 className="text-[16px] font-semibold">Daily UTC activity ({vm.rangeLabel})</h3>
              </div>

              <div className="inline-flex items-center gap-1 rounded-[10px] p-0.5 bg-[#F5F5F9] dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] text-[12.5px]">
                {[
                  { key: 'visits' as const, label: 'Visits' },
                  { key: 'photoDownloads' as const, label: 'Photo downloads' },
                  { key: 'bulkDownloads' as const, label: 'ZIP downloads' },
                ].map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setChartMetric(m.key)}
                    className={`px-3 py-1 rounded-[8px] font-medium transition-colors cursor-pointer ${
                      chartMetric === m.key
                        ? 'bg-white dark:bg-[#22232D] text-[#7020F8] dark:text-[#D8C4FF] shadow-2xs'
                        : 'text-[#626270] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {vm.dailySeries.length === 0 ? (
              <p className="py-8 text-center text-[14px] text-[#626270] dark:text-[#A1A1B2]">
                No daily activity recorded in this timeframe yet.
              </p>
            ) : (
              <div className="space-y-2">
                <div className="w-full overflow-x-auto pb-1">
                  <div
                    role="img"
                    aria-label={`Daily ${chartMetric} bar chart over ${vm.dailySeries.length} UTC days`}
                    className="min-w-[320px] h-[168px] flex items-end gap-1.5 pt-4"
                  >
                    {vm.dailySeries.map((point) => {
                      const val = point[chartMetric] || 0;
                      const heightPct = val > 0 ? Math.max(6, Math.round((val / maxDailyValue) * 100)) : 2;
                      return (
                        <div
                          key={point.dateKey}
                          title={`${formatAnalyticsShortDate(point.dateKey)} (UTC): ${val}`}
                          className="flex-1 min-w-[14px] h-full flex flex-col justify-end items-center gap-1.5 group"
                        >
                          <span className="text-[11px] font-medium text-[#626270] dark:text-[#A1A1B2] opacity-0 group-hover:opacity-100 transition-opacity tabular-nums">
                            {val}
                          </span>
                          <div className="w-full flex-1 flex items-end">
                            <div
                              style={{ height: `${heightPct}%` }}
                              className={`w-full rounded-t-[6px] transition-all duration-200 ${
                                val > 0
                                  ? 'bg-[#7020F8] dark:bg-[#8B47FF] group-hover:bg-[#5814D4]'
                                  : 'bg-[#EFEFF5] dark:bg-[#262730]'
                              }`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="flex items-center justify-between text-[12px] text-[#626270] dark:text-[#A1A1B2] tabular-nums">
                  <span>{formatAnalyticsShortDate(vm.dailySeries[0].dateKey)}</span>
                  <span>
                    {formatAnalyticsShortDate(vm.dailySeries[vm.dailySeries.length - 1].dateKey)} (UTC)
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Sortable Gallery Performance Breakdown Table */}
        <div className="overflow-x-auto">
          {sortedRows.length === 0 ? (
            <div className="rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-[#FAFAFC] dark:bg-[#17181E] p-10 text-center text-[14.5px] text-[#626270] dark:text-[#A1A1B2]">
              No galleries to analyze yet.
            </div>
          ) : (
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E5E5EC] dark:border-[#262730] text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2]">
                  <th scope="col" className="py-3 pr-4">
                    <button
                      type="button"
                      onClick={() => handleSort('eventName')}
                      className="hover:text-[#111114] dark:hover:text-white cursor-pointer"
                    >
                      Gallery{renderSortIcon('eventName')}
                    </button>
                  </th>
                  <th scope="col" className="py-3 px-4 hidden sm:table-cell">
                    <button
                      type="button"
                      onClick={() => handleSort('category')}
                      className="hover:text-[#111114] dark:hover:text-white cursor-pointer"
                    >
                      Category{renderSortIcon('category')}
                    </button>
                  </th>
                  <th scope="col" className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('visits')}
                      className="hover:text-[#111114] dark:hover:text-white cursor-pointer"
                    >
                      Visits{renderSortIcon('visits')}
                    </button>
                  </th>
                  <th scope="col" className="py-3 px-4 text-right hidden md:table-cell">
                    <button
                      type="button"
                      onClick={() => handleSort('photoDownloads')}
                      className="hover:text-[#111114] dark:hover:text-white cursor-pointer"
                    >
                      Photo downloads{renderSortIcon('photoDownloads')}
                    </button>
                  </th>
                  <th scope="col" className="py-3 px-4 text-right hidden md:table-cell">
                    <button
                      type="button"
                      onClick={() => handleSort('bulkDownloads')}
                      className="hover:text-[#111114] dark:hover:text-white cursor-pointer"
                    >
                      ZIP downloads{renderSortIcon('bulkDownloads')}
                    </button>
                  </th>
                  <th scope="col" className="py-3 pl-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('favoritesCount')}
                      className="hover:text-[#111114] dark:hover:text-white cursor-pointer"
                    >
                      Favorites{renderSortIcon('favoritesCount')}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFF5] dark:divide-[#22232D] text-[14.5px]">
                {sortedRows.map((row) => {
                  const thumb = coverThumbByGalleryId.get(row.galleryId);
                  return (
                    <tr
                      key={row.galleryId}
                      className="hover:bg-[#FAFAFC] dark:hover:bg-[#17181E] transition-colors"
                    >
                      <td className="py-3.5 pr-4">
                        <Link
                          to={`/editor/${row.galleryId}`}
                          className="flex items-center gap-3.5 min-w-0 group"
                        >
                          <div className="w-11 h-8 rounded-[6px] overflow-hidden bg-[#F2F2F7] dark:bg-[#1E1F27] border border-[#E5E5EC] dark:border-[#2A2B35] flex items-center justify-center shrink-0">
                            {thumb ? (
                              <SafeImage
                                src={thumb}
                                alt={row.eventName}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <ImageIcon className="w-3.5 h-3.5 text-[#8E8E9E]" aria-hidden="true" />
                            )}
                          </div>
                          <span className="font-semibold text-[#111114] dark:text-[#F4F4F8] group-hover:text-[#7020F8] dark:group-hover:text-[#A78BFA] truncate transition-colors">
                            {row.eventName}
                          </span>
                        </Link>
                      </td>
                      <td className="py-3.5 px-4 text-[#626270] dark:text-[#A1A1B2] hidden sm:table-cell">
                        {row.category || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-medium tabular-nums">
                        {row.visits.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums text-[#626270] dark:text-[#C8C8D6] hidden md:table-cell">
                        {row.photoDownloads.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums text-[#626270] dark:text-[#C8C8D6] hidden md:table-cell">
                        {row.bulkDownloads.toLocaleString()}
                      </td>
                      <td className="py-3.5 pl-4 text-right tabular-nums">
                        {row.favoritesCount.toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Honest Data-Scope Disclosure */}
      <p className="text-[12.5px] text-[#626270] dark:text-[#8E8E9E] leading-relaxed">
        All totals, bars, and gallery rows above reflect the selected UTC window ({vm.rangeLabel}).{' '}
        <strong>Photo downloads</strong> counts individual photo downloads and{' '}
        <strong>ZIP downloads</strong> counts ZIP archives downloaded; Overview’s all-time{' '}
        <strong>Downloads started</strong> ({vm.allTimeOverviewDownloadsStarted.toLocaleString()}) counts total files delivered across both single photos and ZIP batches.
      </p>
    </div>
  );
}
