import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Layers,
  Loader2,
  Lock,
  Pencil,
  Save,
  Users,
} from 'lucide-react';
import type { PlanDefinition } from '../../types/gallery';
import { SERVER_PLAN_CATALOG, formatPhp } from '../../../shared/planCatalog';

interface SuperAdminPlansSectionProps {
  plans: PlanDefinition[];
  userCountsByPlan: Record<string, number>;
  savingPlanId: string | null;
  onPlanChange: (planId: string, updater: (plan: PlanDefinition) => PlanDefinition) => void;
  onSavePlan: (plan: PlanDefinition) => Promise<void>;
}

const FEATURE_TOGGLES = [
  ['customBranding', 'Custom studio branding'],
  ['removePlatformAttribution', 'Remove Piclaya attribution'],
  ['advancedAnalytics', 'Advanced analytics'],
  ['bulkDownloads', 'Bulk ZIP downloads'],
  ['galleryExpirationControl', 'Expiration control'],
  ['customDomain', 'Custom domain'],
  ['videoSupport', 'Video support'],
] as const;

function getPlanPricingSummary(plan: PlanDefinition): { primary: string; secondary: string } {
  if (plan.id === 'free') {
    return { primary: formatPhp(0), secondary: 'Free forever · no card required' };
  }
  if (plan.id === 'freelancer') {
    const cat = SERVER_PLAN_CATALOG.freelancer;
    return {
      primary: `${formatPhp(cat.monthlyPricePhp ?? 299)}/mo`,
      secondary: `${formatPhp(cat.annualPricePhp ?? 2990)}/year prepaid`,
    };
  }
  if (plan.id === 'studio') {
    const cat = SERVER_PLAN_CATALOG.studio;
    return {
      primary: `${formatPhp(cat.monthlyPricePhp ?? 699)}/mo`,
      secondary: `${formatPhp(cat.annualPricePhp ?? 6990)}/year · planned`,
    };
  }
  if (plan.id === 'early_access') {
    return { primary: 'Free', secondary: 'Grandfathered early access' };
  }
  if (plan.priceMonthlyUsd > 0 || plan.priceAnnualUsd > 0) {
    return {
      primary: `$${plan.priceMonthlyUsd}/mo`,
      secondary: `$${plan.priceAnnualUsd}/year`,
    };
  }
  return { primary: 'Free', secondary: 'No charge configured' };
}

export function SuperAdminPlansSection({
  plans,
  userCountsByPlan,
  savingPlanId,
  onPlanChange,
  onSavePlan,
}: SuperAdminPlansSectionProps) {
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);

  return (
    <div data-testid="super-admin-plans-section" className="space-y-7 pc-panel-enter">
      {/* Heading */}
      <div className="space-y-1.5">
        <h1 className="text-[36px] sm:text-[44px] font-bold tracking-[-0.04em] leading-[1.06] text-[#111114] dark:text-[#F4F4F8]">
          Plans
        </h1>
        <p className="text-[15px] text-[#60606F] dark:text-[#A1A1B2]">
          Manage pricing, limits, and available features.
        </p>
      </div>

      {/* Plans Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        {plans.map((pl) => {
          const isEditing = editingPlanId === pl.id;
          const isSaving = savingPlanId === pl.id;
          const assignedUsers = userCountsByPlan[pl.id] || 0;
          const pricing = getPlanPricingSummary(pl);
          const isPlannedStudio = pl.id === 'studio' && !SERVER_PLAN_CATALOG.studio.checkoutEnabled;
          const enabledFeatureLabels = FEATURE_TOGGLES.filter(([key]) => pl.entitlements[key]).map(
            ([, label]) => label,
          );

          return (
            <article
              key={pl.id}
              data-testid={`super-admin-plan-card-${pl.id}`}
              className={`rounded-[16px] bg-white dark:bg-[#17181E] border transition-colors shadow-[0_1px_3px_rgba(17,17,20,0.03)] ${
                isEditing
                  ? 'border-[#7020F8] dark:border-[#8B5CF6]'
                  : 'border-[#E5E5EC] dark:border-[#262730]'
              }`}
            >
              {/* Summary Header */}
              <div className="p-6 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-[21px] font-semibold tracking-[-0.02em] text-[#111114] dark:text-[#F4F4F8]">
                        {pl.name}
                      </h2>
                      {isPlannedStudio ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#FEF3C7] dark:bg-[#332409] text-[#B45309] dark:text-[#FBBF24]">
                          <Lock className="w-3 h-3" aria-hidden="true" />
                          Planned
                        </span>
                      ) : pl.active ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#ECFDF3] dark:bg-[#0F2E1E] text-[#16A34A] dark:text-[#4ADE80]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" aria-hidden="true" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#F4F4F8] dark:bg-[#22232D] text-[#60606F] dark:text-[#A1A1B2]">
                          Inactive
                        </span>
                      )}
                      {pl.isDefault && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF]">
                          Default
                        </span>
                      )}
                    </div>
                    <p className="text-[13.5px] text-[#60606F] dark:text-[#A1A1B2] leading-relaxed">
                      {pl.description || 'No plan description configured.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setEditingPlanId(isEditing ? null : pl.id)}
                    aria-expanded={isEditing}
                    className="h-10 px-3.5 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] hover:border-[#7020F8] text-[#111114] dark:text-[#F4F4F8] text-[13.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    {isEditing ? (
                      <>
                        <ChevronUp className="w-4 h-4 text-[#60606F]" aria-hidden="true" />
                        <span>Close</span>
                      </>
                    ) : (
                      <>
                        <Pencil className="w-3.5 h-3.5 text-[#60606F]" aria-hidden="true" />
                        <span>Edit</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Key Numbers Row */}
                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-[#EFEFF5] dark:border-[#262730]">
                  <div>
                    <dt className="text-[12px] text-[#858591] dark:text-[#9898A8]">Pricing</dt>
                    <dd className="mt-1 text-[16px] font-bold tabular-nums text-[#111114] dark:text-[#F4F4F8]">
                      {pricing.primary}
                    </dd>
                    <dd className="text-[11.5px] text-[#60606F] dark:text-[#A1A1B2] mt-0.5">
                      {pricing.secondary}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-[12px] text-[#858591] dark:text-[#9898A8]">
                      Active galleries
                    </dt>
                    <dd className="mt-1 text-[16px] font-bold tabular-nums text-[#111114] dark:text-[#F4F4F8]">
                      {pl.entitlements.maxGalleries === null
                        ? 'Unlimited'
                        : pl.entitlements.maxGalleries.toLocaleString()}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-[12px] text-[#858591] dark:text-[#9898A8]">
                      Photos / gallery
                    </dt>
                    <dd className="mt-1 text-[16px] font-bold tabular-nums text-[#111114] dark:text-[#F4F4F8]">
                      {pl.entitlements.maxPhotosPerGallery === null
                        ? 'Unlimited'
                        : pl.entitlements.maxPhotosPerGallery.toLocaleString()}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-[12px] text-[#858591] dark:text-[#9898A8]">
                      Assigned users
                    </dt>
                    <dd className="mt-1 inline-flex items-center gap-1.5 text-[16px] font-bold tabular-nums text-[#111114] dark:text-[#F4F4F8]">
                      <Users className="w-3.5 h-3.5 text-[#7020F8] dark:text-[#A78BFA]" aria-hidden="true" />
                      {assignedUsers.toLocaleString()}
                    </dd>
                  </div>
                </dl>

                {/* Included Features Summary (when collapsed) */}
                {!isEditing && (
                  <div className="pt-3 border-t border-[#EFEFF5] dark:border-[#262730]">
                    {enabledFeatureLabels.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {enabledFeatureLabels.map((label) => (
                          <span
                            key={label}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[#FAFAFC] dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#262730] text-[12px] font-medium text-[#111114] dark:text-[#D4D4E0]"
                          >
                            <Check className="w-3 h-3 text-[#7020F8] dark:text-[#A78BFA]" aria-hidden="true" />
                            {label}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[12.5px] text-[#858591] dark:text-[#9898A8]">
                        Core gallery delivery features only.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Expanded Grouped Editor */}
              {isEditing && (
                <div className="px-6 pb-6 pt-5 border-t border-[#E5E5EC] dark:border-[#262730] bg-[#FAFAFC] dark:bg-[#14151B] rounded-b-[15px] space-y-6 pc-panel-enter">
                  {/* Group 1: General Information */}
                  <div className="space-y-3.5">
                    <h3 className="text-[14px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                      General information
                    </h3>
                    <div className="space-y-3">
                      <label className="block space-y-1.5">
                        <span className="text-[13px] font-medium text-[#60606F] dark:text-[#A1A1B2]">
                          Plan name
                        </span>
                        <input
                          type="text"
                          value={pl.name}
                          onChange={(e) =>
                            onPlanChange(pl.id, (cur) => ({ ...cur, name: e.target.value }))
                          }
                          aria-label={`${pl.id} plan name`}
                          className="w-full h-11 px-3.5 rounded-[10px] text-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8]"
                        />
                      </label>
                      <label className="block space-y-1.5">
                        <span className="text-[13px] font-medium text-[#60606F] dark:text-[#A1A1B2]">
                          Description
                        </span>
                        <textarea
                          rows={2}
                          value={pl.description}
                          onChange={(e) =>
                            onPlanChange(pl.id, (cur) => ({ ...cur, description: e.target.value }))
                          }
                          aria-label={`${pl.id} description`}
                          className="w-full px-3.5 py-2.5 rounded-[10px] text-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8] resize-none"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Group 2: Pricing */}
                  <div className="space-y-3.5 pt-4 border-t border-[#E5E5EC] dark:border-[#262730]">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[14px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                        Pricing
                      </h3>
                      {(pl.id === 'free' || pl.id === 'freelancer' || pl.id === 'studio') && (
                        <span className="text-[12px] text-[#60606F] dark:text-[#A1A1B2]">
                          PHP checkout prices are managed by the server billing catalog.
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block space-y-1.5">
                        <span className="text-[13px] font-medium text-[#60606F] dark:text-[#A1A1B2]">
                          Monthly price (USD reference)
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={pl.priceMonthlyUsd}
                          onChange={(e) =>
                            onPlanChange(pl.id, (cur) => ({
                              ...cur,
                              priceMonthlyUsd: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-full h-11 px-3.5 rounded-[10px] text-[14px] tabular-nums bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8]"
                        />
                      </label>
                      <label className="block space-y-1.5">
                        <span className="text-[13px] font-medium text-[#60606F] dark:text-[#A1A1B2]">
                          Annual price (USD reference)
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={pl.priceAnnualUsd}
                          onChange={(e) =>
                            onPlanChange(pl.id, (cur) => ({
                              ...cur,
                              priceAnnualUsd: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-full h-11 px-3.5 rounded-[10px] text-[14px] tabular-nums bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8]"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Group 3: Usage Limits */}
                  <div className="space-y-3.5 pt-4 border-t border-[#E5E5EC] dark:border-[#262730]">
                    <h3 className="text-[14px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                      Usage limits
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block space-y-1.5">
                        <span className="text-[13px] font-medium text-[#60606F] dark:text-[#A1A1B2]">
                          Active galleries limit (blank = unlimited)
                        </span>
                        <input
                          type="number"
                          min={1}
                          value={pl.entitlements.maxGalleries ?? ''}
                          onChange={(e) =>
                            onPlanChange(pl.id, (cur) => ({
                              ...cur,
                              entitlements: {
                                ...cur.entitlements,
                                maxGalleries: e.target.value ? Number(e.target.value) : null,
                              },
                            }))
                          }
                          placeholder="Unlimited"
                          className="w-full h-11 px-3.5 rounded-[10px] text-[14px] tabular-nums bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8]"
                        />
                      </label>
                      <label className="block space-y-1.5">
                        <span className="text-[13px] font-medium text-[#60606F] dark:text-[#A1A1B2]">
                          Photos per gallery (blank = unlimited)
                        </span>
                        <input
                          type="number"
                          min={1}
                          value={pl.entitlements.maxPhotosPerGallery ?? ''}
                          onChange={(e) =>
                            onPlanChange(pl.id, (cur) => ({
                              ...cur,
                              entitlements: {
                                ...cur.entitlements,
                                maxPhotosPerGallery: e.target.value ? Number(e.target.value) : null,
                              },
                            }))
                          }
                          placeholder="Unlimited"
                          className="w-full h-11 px-3.5 rounded-[10px] text-[14px] tabular-nums bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8]"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Group 4: Included Features */}
                  <div className="space-y-3.5 pt-4 border-t border-[#E5E5EC] dark:border-[#262730]">
                    <h3 className="text-[14px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                      Included features
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {FEATURE_TOGGLES.map(([key, label]) => (
                        <label
                          key={key}
                          className="flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] text-[13.5px] font-medium text-[#111114] dark:text-[#E8E8F0] cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={pl.entitlements[key]}
                            onChange={(e) =>
                              onPlanChange(pl.id, (cur) => ({
                                ...cur,
                                entitlements: {
                                  ...cur.entitlements,
                                  [key]: e.target.checked,
                                },
                              }))
                            }
                            className="w-4 h-4 accent-[#7020F8] cursor-pointer shrink-0"
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Group 5: Availability */}
                  <div className="space-y-3 pt-4 border-t border-[#E5E5EC] dark:border-[#262730]">
                    <h3 className="text-[14px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                      Availability
                    </h3>
                    {isPlannedStudio ? (
                      <p className="text-[13px] text-[#60606F] dark:text-[#A1A1B2] p-3.5 rounded-[10px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35]">
                        Studio checkout remains disabled until multi-seat studio tools launch.
                      </p>
                    ) : (
                      <label className="flex items-center justify-between gap-4 p-3.5 rounded-[10px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] cursor-pointer">
                        <div>
                          <span className="block text-[14px] font-medium text-[#111114] dark:text-[#F4F4F8]">
                            Plan active
                          </span>
                          <span className="block text-[12.5px] text-[#60606F] dark:text-[#A1A1B2]">
                            Allow accounts to be assigned to this plan.
                          </span>
                        </div>
                        <input
                          type="checkbox"
                          checked={pl.active}
                          onChange={(e) =>
                            onPlanChange(pl.id, (cur) => ({ ...cur, active: e.target.checked }))
                          }
                          className="w-4 h-4 accent-[#7020F8] cursor-pointer shrink-0"
                        />
                      </label>
                    )}
                  </div>

                  {/* Footer Actions */}
                  <div className="pt-4 border-t border-[#E5E5EC] dark:border-[#262730] flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => setEditingPlanId(null)}
                      className="h-11 px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] text-[14px] font-medium text-[#111114] dark:text-[#F4F4F8] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => void onSavePlan(pl)}
                      className="h-11 px-5 rounded-[10px] bg-[#7020F8] hover:bg-[#5814D4] disabled:opacity-50 text-white text-[14px] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      {isSaving ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Save className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>{isSaving ? 'Saving…' : 'Save plan'}</span>
                    </button>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {plans.length === 0 && (
        <div className="rounded-[16px] border border-[#E5E5EC] dark:border-[#262730] bg-white dark:bg-[#17181E] p-10 text-center space-y-2">
          <Layers className="w-6 h-6 mx-auto text-[#858591]" aria-hidden="true" />
          <p className="text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
            No plans configured
          </p>
        </div>
      )}
    </div>
  );
}
