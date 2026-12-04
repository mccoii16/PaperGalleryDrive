import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';

type RangeKey = '7d' | '14d' | 'all';

export function AnalyticsPage() {
  const { analytics, galleries } = useApp();
  const [range, setRange] = useState<RangeKey>('14d');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const visibleSeries = useMemo(() => {
    if (range === '7d') return analytics.slice(-7);
    if (range === '14d') return analytics.slice(-14);
    return analytics;
  }, [analytics, range]);

  const totals = useMemo(() => {
    return visibleSeries.reduce(
      (acc, d) => ({
        visits: acc.visits + d.visits,
        uniqueSessions: acc.uniqueSessions + d.uniqueSessions,
        photoDownloads: acc.photoDownloads + d.photoDownloads,
        bulkDownloads: acc.bulkDownloads + d.bulkDownloads,
        favoritesCount: acc.favoritesCount + d.favoritesCount,
      }),
      { visits: 0, uniqueSessions: 0, photoDownloads: 0, bulkDownloads: 0, favoritesCount: 0 },
    );
  }, [visibleSeries]);

  const topGalleries = useMemo(() => {
    return [...galleries].sort((a, b) => b.visitsCount - a.visitsCount).slice(0, 5);
  }, [galleries]);

  const maxVisits = Math.max(10, ...visibleSeries.map((d) => Math.max(d.visits, d.photoDownloads)));
  const chartWidth = 840;
  const chartHeight = 250;
  const padL = 44;
  const padR = 20;
  const padT = 20;
  const padB = 34;
  const plotW = chartWidth - padL - padR;
  const plotH = chartHeight - padT - padB;

  const pointsVisits = visibleSeries.map((d, i) => {
    const x = padL + (visibleSeries.length <= 1 ? plotW / 2 : (i / (visibleSeries.length - 1)) * plotW);
    const y = padT + plotH - (d.visits / maxVisits) * plotH;
    return { x, y, d };
  });

  const pointsDownloads = visibleSeries.map((d, i) => {
    const x = padL + (visibleSeries.length <= 1 ? plotW / 2 : (i / (visibleSeries.length - 1)) * plotW);
    const y = padT + plotH - (d.photoDownloads / maxVisits) * plotH;
    return { x, y, d };
  });

  const visitsLinePath = pointsVisits.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const visitsAreaPath =
    pointsVisits.length > 0
      ? `${visitsLinePath} L ${pointsVisits[pointsVisits.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${pointsVisits[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';
  const downloadsLinePath = pointsDownloads
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const hovered = hoveredIdx !== null ? visibleSeries[hoveredIdx] : null;

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#191919]/10 dark:border-white/10">
        <div>
          <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] mb-1">
            First-Party Aggregated Activity · Privacy-Friendly
          </p>
          <h1 className="font-editorial text-4xl font-medium">Analytics</h1>
        </div>

        <div className="inline-flex border border-[#191919]/12 dark:border-white/12 p-0.5 bg-white dark:bg-[#1A1918]">
          {[
            { id: '7d' as RangeKey, label: '7 Days' },
            { id: '14d' as RangeKey, label: '14 Days' },
            { id: 'all' as RangeKey, label: 'All Recorded' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRange(opt.id)}
              className={`px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                range === opt.id
                  ? 'bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919]'
                  : 'text-[#6E6A67] dark:text-[#A9A4A0]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-px bg-[#191919]/10 dark:bg-white/10 border border-[#191919]/10 dark:border-white/10">
        {[
          { label: 'Gallery visits', value: totals.visits.toLocaleString() },
          { label: 'Approx. unique sessions', value: totals.uniqueSessions.toLocaleString() },
          { label: 'Photo downloads', value: totals.photoDownloads.toLocaleString() },
          { label: 'Bulk ZIP downloads', value: totals.bulkDownloads.toLocaleString() },
          { label: 'Favorites saved', value: totals.favoritesCount.toLocaleString() },
        ].map((item) => (
          <div key={item.label} className="bg-[#F9F8F5] dark:bg-[#121211] p-5 space-y-2">
            <span className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] block">{item.label}</span>
            <span className="font-editorial text-3xl sm:text-4xl font-medium tabular-nums">
              {item.value}
            </span>
          </div>
        ))}
      </div>

      {/* Daily Activity SVG Chart */}
      <section className="border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-editorial text-2xl font-medium">Daily visits &amp; downloads</h2>
            <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0]">
              Lightweight daily aggregated counters — no invasive third-party trackers or fingerprinting.
            </p>
          </div>
          <div className="flex items-center gap-5 text-xs">
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-0.5 bg-[#191919] dark:bg-[#F5F3EF] inline-block" /> Visits
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-0.5 bg-[#B98094] inline-block" /> Photo downloads
            </span>
          </div>
        </div>

        <div className="relative w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="w-full min-w-[560px] h-auto"
            role="img"
            aria-label="Daily gallery visits and photo downloads chart"
          >
            {/* Horizontal grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = padT + plotH - ratio * plotH;
              const labelVal = Math.round(ratio * maxVisits);
              return (
                <g key={ratio}>
                  <line
                    x1={padL}
                    x2={chartWidth - padR}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity={0.08}
                  />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="#96918E"
                    className="font-mono"
                  >
                    {labelVal}
                  </text>
                </g>
              );
            })}

            {/* Area fill for visits */}
            {visitsAreaPath && (
              <path d={visitsAreaPath} fill="#F3D5DE" fillOpacity={0.28} />
            )}

            {/* Visits Line */}
            {visitsLinePath && (
              <path
                d={visitsLinePath}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="text-[#191919] dark:text-[#F5F3EF]"
              />
            )}

            {/* Downloads Line */}
            {downloadsLinePath && (
              <path d={downloadsLinePath} fill="none" stroke="#B98094" strokeWidth="2" />
            )}

            {/* Interactive Points & X-axis Labels */}
            {pointsVisits.map((p, idx) => (
              <g
                key={p.d.dateKey}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={p.x - 18}
                  y={padT}
                  width={36}
                  height={plotH}
                  fill="transparent"
                />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={hoveredIdx === idx ? 4.5 : 2.5}
                  className="fill-[#191919] dark:fill-[#F5F3EF]"
                />
                <circle
                  cx={pointsDownloads[idx].x}
                  cy={pointsDownloads[idx].y}
                  r={hoveredIdx === idx ? 4.5 : 2.5}
                  fill="#B98094"
                />
                {(idx % 2 === 0 || idx === pointsVisits.length - 1) && (
                  <text
                    x={p.x}
                    y={chartHeight - 10}
                    textAnchor="middle"
                    fontSize="10"
                    fill="#96918E"
                    className="font-mono"
                  >
                    {p.d.dateKey.slice(5)}
                  </text>
                )}
              </g>
            ))}
          </svg>
        </div>

        {/* Inspect Selected Day Readout */}
        <div className="pt-3 border-t border-[#191919]/8 dark:border-white/8 flex flex-wrap items-center justify-between gap-3 text-xs text-[#6E6A67] dark:text-[#A9A4A0] tabular-nums">
          {hovered ? (
            <>
              <span className="font-medium text-[#191919] dark:text-[#F5F3EF]">
                {hovered.dateKey}
              </span>
              <div className="flex flex-wrap items-center gap-4">
                <span>{hovered.visits} visits</span>
                <span>{hovered.uniqueSessions} sessions</span>
                <span>{hovered.photoDownloads} photo downloads</span>
                <span>{hovered.bulkDownloads} ZIPs</span>
                <span>{hovered.favoritesCount} favorites</span>
              </div>
            </>
          ) : (
            <span>Hover over any day on the chart to inspect exact daily totals.</span>
          )}
        </div>
      </section>

      {/* Most Viewed Galleries Leaderboard */}
      <section className="border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] p-6 space-y-4">
        <h2 className="font-editorial text-2xl font-medium">Most viewed galleries</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#191919]/10 dark:border-white/10 text-xs text-[#6E6A67] dark:text-[#A9A4A0]">
                <th className="py-3 pr-4 font-medium">Event</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium text-right">Visits</th>
                <th className="py-3 px-4 font-medium text-right">Downloads</th>
                <th className="py-3 pl-4 font-medium text-right">Favorites</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#191919]/8 dark:divide-white/8 text-sm">
              {topGalleries.map((g) => (
                <tr key={g.id}>
                  <td className="py-3 pr-4">
                    <Link
                      to={`/admin/editor/${g.id}`}
                      className="font-medium hover:text-[#B98094] transition-colors"
                    >
                      {g.eventName}
                    </Link>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#6E6A67] dark:text-[#A9A4A0]">
                    {g.category}
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums">{g.visitsCount.toLocaleString()}</td>
                  <td className="py-3 px-4 text-right tabular-nums">{g.downloadsCount.toLocaleString()}</td>
                  <td className="py-3 pl-4 text-right tabular-nums">{g.favoritesCount.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
