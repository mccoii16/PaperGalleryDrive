import React, { useState } from 'react';
import {
  Camera,
  ChevronDown,
  CreditCard,
  Database,
  Eye,
  HardDrive,
  Images,
  MessageSquare,
  Server,
  Sparkles,
  UserPlus,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type {
  DriveProviderStatus,
  PersistenceStatus,
  SuperAdminOverview,
  SuperAdminPaymentGatewayStatus,
} from '../../types/gallery';

interface PlanBreakdownRow {
  planId: string;
  planName: string;
  userCount: number;
}

interface SuperAdminOverviewSectionProps {
  overview: SuperAdminOverview;
  driveStatus: DriveProviderStatus | null;
  persistence: PersistenceStatus | null;
  paymentGateway: SuperAdminPaymentGatewayStatus | null;
  planBreakdown: PlanBreakdownRow[];
}

export function SuperAdminOverviewSection({
  overview,
  driveStatus,
  persistence,
  paymentGateway,
  planBreakdown,
}: SuperAdminOverviewSectionProps) {
  const [techDetailsOpen, setTechDetailsOpen] = useState(false);

  const metrics = [
    {
      label: 'Total users',
      value: overview.totalUsers,
      sub: `${overview.activeUsers.toLocaleString()} active · ${overview.suspendedUsers.toLocaleString()} suspended`,
      icon: Users,
    },
    {
      label: 'Total galleries',
      value: overview.totalGalleries,
      sub: `${overview.publishedGalleries.toLocaleString()} published · ${overview.draftGalleries.toLocaleString()} ${overview.draftGalleries === 1 ? 'draft' : 'drafts'}`,
      icon: Images,
    },
    {
      label: 'Total photos',
      value: overview.totalPhotos,
      sub: `${overview.verifiedDriveFolders.toLocaleString()} verified Drive ${overview.verifiedDriveFolders === 1 ? 'folder' : 'folders'}`,
      icon: Camera,
    },
    {
      label: 'Platform visits',
      value: overview.totalVisits,
      sub: `${overview.totalDownloads.toLocaleString()} downloads · ${overview.totalFavorites.toLocaleString()} favorites`,
      icon: Eye,
    },
  ];

  const totalPlanUsers = Math.max(
    overview.totalUsers,
    planBreakdown.reduce((acc, row) => acc + row.userCount, 0),
  );

  const statusRows: Array<{
    label: string;
    value: string;
    tone: 'success' | 'warning' | 'neutral';
    icon: LucideIcon;
  }> = [
    {
      label: 'Google Drive API',
      value: driveStatus?.configured ? 'Connected' : 'Setup required',
      tone: driveStatus?.configured ? 'success' : 'warning',
      icon: HardDrive,
    },
    {
      label: 'Database connection',
      value:
        persistence?.mode === 'redis'
          ? 'Connected'
          : persistence?.persistent
            ? 'Connected'
            : 'Local file',
      tone: persistence?.persistent ? 'success' : 'neutral',
      icon: Database,
    },
    {
      label: 'Storage',
      value: persistence?.persistent ? 'Persistent' : 'Local / Ephemeral',
      tone: persistence?.persistent ? 'success' : 'warning',
      icon: Server,
    },
    {
      label: 'User registration',
      value: overview.registrationOpen ? 'Open' : 'Paused',
      tone: overview.registrationOpen ? 'success' : 'warning',
      icon: UserPlus,
    },
    {
      label: 'Public Beta Mode',
      value: overview.earlyAccessEnabled ? 'Active' : 'Off',
      tone: overview.earlyAccessEnabled ? 'success' : 'neutral',
      icon: Sparkles,
    },
    ...(typeof overview.totalFeedbackCount === 'number'
      ? [
          {
            label: 'User feedback',
            value: `${overview.openFeedbackCount ?? 0} open · ${overview.totalFeedbackCount} total`,
            tone: (overview.openFeedbackCount ?? 0) > 0 ? ('warning' as const) : ('neutral' as const),
            icon: MessageSquare,
          },
        ]
      : []),
  ];

  if (paymentGateway) {
    statusRows.push({
      label: 'Payment gateway',
      value: !paymentGateway.configured
        ? 'Not configured'
        : paymentGateway.mode === 'live'
          ? 'Live'
          : 'Test mode',
      tone: !paymentGateway.configured
        ? 'warning'
        : paymentGateway.mode === 'live'
          ? 'success'
          : 'neutral',
      icon: CreditCard,
    });
  }

  return (
    <div data-testid="super-admin-overview-section" className="space-y-8 pc-panel-enter">
      {/* Page Heading */}
      <div className="space-y-1.5">
        <h1 className="text-[36px] sm:text-[44px] font-bold tracking-[-0.04em] leading-[1.06] text-[#111114] dark:text-[#F4F4F8]">
          Platform overview
        </h1>
        <p className="text-[15px] text-[#60606F] dark:text-[#A1A1B2]">
          Monitor users, galleries, and platform activity.
        </p>
      </div>

      {/* 4 Key Metric Cards */}
      <section aria-label="Platform metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <div
              key={metric.label}
              className="rounded-[16px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] p-5 sm:p-6 shadow-[0_1px_2px_rgba(17,17,20,0.03)] transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13.5px] font-medium text-[#60606F] dark:text-[#A1A1B2]">
                  {metric.label}
                </p>
                <span className="w-8 h-8 rounded-[10px] bg-[#F4EFFF] dark:bg-[#2C1F52]/70 text-[#7020F8] dark:text-[#C4B5FD] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" strokeWidth={1.85} aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-[34px] sm:text-[38px] font-bold tracking-[-0.035em] leading-none tabular-nums text-[#111114] dark:text-[#F4F4F8]">
                {metric.value.toLocaleString()}
              </p>
              <p className="mt-2.5 text-[12.5px] text-[#858591] dark:text-[#9898A8] leading-snug">
                {metric.sub}
              </p>
            </div>
          );
        })}
      </section>

      {/* Two-Column Split: Platform Status & Users by Plan */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Platform status */}
        <section
          aria-labelledby="platform-status-heading"
          className="lg:col-span-6 rounded-[16px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] p-6 space-y-5 shadow-[0_1px_2px_rgba(17,17,20,0.03)]"
        >
          <div className="space-y-1">
            <h2
              id="platform-status-heading"
              className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.025em] text-[#111114] dark:text-[#F4F4F8]"
            >
              Platform status
            </h2>
            <p className="text-[13.5px] text-[#60606F] dark:text-[#A1A1B2]">
              Live health of connected services and account access.
            </p>
          </div>

          <dl className="divide-y divide-[#EFEFF5] dark:divide-[#262730]">
            {statusRows.map((row) => {
              const Icon = row.icon;
              const badgeClasses =
                row.tone === 'success'
                  ? 'bg-[#ECFDF3] dark:bg-[#0F2E1E] text-[#16A34A] dark:text-[#4ADE80]'
                  : row.tone === 'warning'
                    ? 'bg-[#FEF3C7] dark:bg-[#332409] text-[#B45309] dark:text-[#FBBF24]'
                    : 'bg-[#F4F4F8] dark:bg-[#22232D] text-[#60606F] dark:text-[#C4C4D4]';
              const dotClass =
                row.tone === 'success'
                  ? 'bg-[#16A34A]'
                  : row.tone === 'warning'
                    ? 'bg-[#D97706]'
                    : 'bg-[#858591]';

              return (
                <div
                  key={row.label}
                  className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-4"
                >
                  <dt className="inline-flex items-center gap-2.5 text-[14px] font-medium text-[#111114] dark:text-[#E8E8F0]">
                    <Icon
                      className="w-4 h-4 text-[#60606F] dark:text-[#A1A1B2] shrink-0"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>{row.label}</span>
                  </dt>
                  <dd>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold ${badgeClasses}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} aria-hidden="true" />
                      {row.value}
                    </span>
                  </dd>
                </div>
              );
            })}
          </dl>

          {/* Collapsible Technical Details */}
          <div className="pt-3 border-t border-[#EFEFF5] dark:border-[#262730]">
            <button
              type="button"
              aria-expanded={techDetailsOpen}
              onClick={() => setTechDetailsOpen((v) => !v)}
              className="w-full flex items-center justify-between text-[13px] font-medium text-[#60606F] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white transition-colors cursor-pointer"
            >
              <span>Technical details</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${
                  techDetailsOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {techDetailsOpen && (
              <div className="mt-3 p-3.5 rounded-[12px] bg-[#FAFAFC] dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#262730] space-y-2 text-[12.5px] pc-panel-enter">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-[#60606F] dark:text-[#A1A1B2]">Storage provider</span>
                  <span className="font-mono text-[#111114] dark:text-[#F4F4F8]">
                    {persistence?.provider || persistence?.mode || 'local_file'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-[#60606F] dark:text-[#A1A1B2]">Drive mode</span>
                  <span className="font-mono text-[#111114] dark:text-[#F4F4F8]">
                    {driveStatus?.mode || 'unconfigured'}
                  </span>
                </div>
                {paymentGateway && (
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[#60606F] dark:text-[#A1A1B2]">PayMongo mode</span>
                    <span className="font-mono text-[#111114] dark:text-[#F4F4F8]">
                      {paymentGateway.configured ? paymentGateway.mode : 'unconfigured'}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Right: Users by plan */}
        <section
          aria-labelledby="users-by-plan-heading"
          className="lg:col-span-6 rounded-[16px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] p-6 space-y-5 shadow-[0_1px_2px_rgba(17,17,20,0.03)]"
        >
          <div className="flex items-baseline justify-between gap-3">
            <div className="space-y-1">
              <h2
                id="users-by-plan-heading"
                className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.025em] text-[#111114] dark:text-[#F4F4F8]"
              >
                Users by plan
              </h2>
              <p className="text-[13.5px] text-[#60606F] dark:text-[#A1A1B2]">
                Distribution of active and suspended accounts across plans.
              </p>
            </div>
            <span className="text-[13px] font-medium tabular-nums text-[#858591] dark:text-[#9898A8] shrink-0">
              {totalPlanUsers.toLocaleString()} total
            </span>
          </div>

          {planBreakdown.length === 0 ? (
            <div className="py-10 text-center text-[14px] text-[#60606F] dark:text-[#A1A1B2]">
              No plan distribution data yet.
            </div>
          ) : (
            <div className="space-y-4">
              {planBreakdown.map((row) => {
                const pct =
                  totalPlanUsers > 0 ? Math.round((row.userCount / totalPlanUsers) * 100) : 0;
                const barWidth =
                  totalPlanUsers > 0 && row.userCount > 0 ? Math.max(4, (row.userCount / totalPlanUsers) * 100) : 0;

                return (
                  <div key={row.planId} className="space-y-2">
                    <div className="flex items-center justify-between gap-3 text-[14px]">
                      <span className="font-semibold text-[#111114] dark:text-[#F4F4F8]">
                        {row.planName}
                      </span>
                      <div className="flex items-center gap-2 tabular-nums">
                        <span className="font-semibold text-[#111114] dark:text-[#F4F4F8]">
                          {row.userCount.toLocaleString()}
                        </span>
                        <span className="text-[12.5px] text-[#858591] dark:text-[#9898A8] min-w-[38px] text-right">
                          {pct}%
                        </span>
                      </div>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[#F4EFFF] dark:bg-[#22232D] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#7020F8] dark:bg-[#8B5CF6] transition-all duration-500 ease-out"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
