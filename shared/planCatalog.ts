/**
 * Single server-owned plan & prepaid package catalog for Piclaya.
 * Shared cleanly between server entitlement enforcement, PayMongo checkout,
 * and client pricing/billing UI so prices, limits, and live vs. planned features
 * never drift.
 */

export type BillingPeriod = 'monthly' | 'annual';
export type CheckoutBillingPeriod = 'monthly' | 'annual' | 'one_time_60d';
export type CatalogPackageId = 'free' | 'freelancer' | 'studio' | 'event-pass';
export type PlanId = CatalogPackageId | 'early_access';

export interface CatalogFeatureFlag {
  id: string;
  label: string;
  implemented: boolean;
}

export interface PrepaidOffer {
  packageId: Exclude<CatalogPackageId, 'free'>;
  billingPeriod: CheckoutBillingPeriod;
  amountPhp: number;
  amountCentavos: number;
  currency: 'PHP';
  durationLabel: string;
  ctaLabel: string;
  shortDescription: string;
  checkoutEnabled: boolean;
}

export interface PlanCatalogEntry {
  id: CatalogPackageId;
  name: string;
  shortTagline: string;
  activeGalleryLimit: number;
  isAddOn: boolean;
  seats: number;
  monthlyPricePhp: number | null;
  annualPricePhp: number | null;
  oneTimePricePhp: number | null;
  eventPassDurationDays: number | null;
  /** True only when advertised paid benefits are actually implemented and enforceable today */
  checkoutEnabled: boolean;
  checkoutDisabledReason?: string;
  implementedPaidBenefits: readonly string[];
  plannedFeatures: readonly string[];
}

export const ROLLOUT_POLICY = {
  newSignupsDefaultPlanId: 'free' as const,
  existingEarlyAccessPolicy:
    'Existing early-access workspaces and published client links remain active on Early Access until a scheduled rollout notice. All new photographer signups start on the Free plan (3 active galleries) with no card required.',
  prepaidRenewalPolicy:
    'Prepaid periods only — no automatic recurring charges. Renew manually anytime before or after your access end date.',
} as const;

export const SERVER_PLAN_CATALOG: Readonly<Record<CatalogPackageId, PlanCatalogEntry>> = {
  free: {
    id: 'free',
    name: 'Free',
    shortTagline: 'Start delivering shoots with zero card or checkout required.',
    activeGalleryLimit: 3,
    isAddOn: false,
    seats: 1,
    monthlyPricePhp: 0,
    annualPricePhp: 0,
    oneTimePricePhp: null,
    eventPassDurationDays: null,
    checkoutEnabled: false,
    implementedPaidBenefits: [],
    plannedFeatures: [
      'Exact filename export for Lightroom culling',
      'Editable English & Filipino delivery messages',
      'Event presets, sneak peeks & photo-number lookup',
    ],
  },
  freelancer: {
    id: 'freelancer',
    name: 'Freelancer',
    shortTagline: '20 active galleries plus full studio branding for busy solo photographers.',
    activeGalleryLimit: 20,
    isAddOn: false,
    seats: 1,
    monthlyPricePhp: 299,
    annualPricePhp: 2990,
    oneTimePricePhp: null,
    eventPassDurationDays: null,
    checkoutEnabled: true,
    implementedPaidBenefits: [
      'Up to 20 active published galleries (vs. 3 on Free)',
      'Custom studio branding logo & footer across every gallery',
      'Remove "Powered by Piclaya" attribution on client galleries',
      'Extended gallery expiration control & live Google Drive auto-sync',
    ],
    plannedFeatures: [
      'Per-photo editing notes, revision tracking & album proof approval',
      'Scheduled gallery releases, chapter-specific QR codes & Drive access alerts',
      'Reusable shoot packages, gallery-specific booking offers & private deposit/balance records',
    ],
  },
  studio: {
    id: 'studio',
    name: 'Studio',
    shortTagline: '75 active galleries and 3 team seats for multi-shooter studios.',
    activeGalleryLimit: 75,
    isAddOn: false,
    seats: 3,
    monthlyPricePhp: 699,
    annualPricePhp: 6990,
    oneTimePricePhp: null,
    eventPassDurationDays: null,
    checkoutEnabled: false,
    checkoutDisabledReason:
      'Studio team seats, class rosters, bulk QR claim cards, and shared inbox are still in development. Checkout opens once these Studio tools launch.',
    implementedPaidBenefits: [],
    plannedFeatures: [
      '3 team seats with roles, job assignments & second-shooter review',
      'Roster-based individual student galleries, bulk QR claim cards & print-lab order exports',
      'Shared inquiry inbox, deadline calendar & monthly studio reports',
    ],
  },
  'event-pass': {
    id: 'event-pass',
    name: 'Event Pass',
    shortTagline: '1 additional active gallery with Freelancer branding tools for 60 days.',
    activeGalleryLimit: 1,
    isAddOn: true,
    seats: 1,
    monthlyPricePhp: null,
    annualPricePhp: null,
    oneTimePricePhp: 149,
    eventPassDurationDays: 60,
    checkoutEnabled: true,
    implementedPaidBenefits: [
      'Adds 1 dedicated active gallery slot bound to this event for 60 days',
      'Unlocks Freelancer studio branding & attribution removal for that gallery',
      'Auto-archives only this gallery after 60 days while retaining settings, selections, and order records',
    ],
    plannedFeatures: [
      'Scheduled gallery reveal & chapter-specific QR codes',
      'Per-photo editing notes, album proof approval & extra-retouch orders',
      'Drive access alerts & private deposit/balance records',
    ],
  },
};

export function formatPhp(amount: number): string {
  const rounded = Math.round(amount);
  const absFormatted = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return rounded < 0 ? `-₱${absFormatted}` : `₱${absFormatted}`;
}

export function calculateAnnualSavings(
  monthlyPricePhp: number | null,
  annualPricePhp: number | null,
): number {
  if (monthlyPricePhp === null || annualPricePhp === null || monthlyPricePhp <= 0) {
    return 0;
  }
  return Math.max(0, monthlyPricePhp * 12 - annualPricePhp);
}

/**
 * Deterministic prepaid period end-date calculation:
 * - monthly: adds 1 calendar month (clamping month-end safely, e.g. Jan 31 -> Feb 28/29)
 * - annual: adds 1 calendar year
 * - one_time_60d: adds exactly 60 * 24h (60 days)
 */
export function calculatePrepaidAccessEndDate(
  baseDate: Date | string,
  billingPeriod: CheckoutBillingPeriod,
): string {
  const start = typeof baseDate === 'string' ? new Date(baseDate) : new Date(baseDate.getTime());
  if (Number.isNaN(start.getTime())) {
    throw new Error('Invalid base date for prepaid period calculation.');
  }

  if (billingPeriod === 'one_time_60d') {
    return new Date(start.getTime() + 60 * 86_400_000).toISOString();
  }

  const next = new Date(start.getTime());
  const originalDay = next.getUTCDate();

  if (billingPeriod === 'monthly') {
    next.setUTCDate(1);
    next.setUTCMonth(next.getUTCMonth() + 1);
    const daysInTargetMonth = new Date(
      Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0),
    ).getUTCDate();
    next.setUTCDate(Math.min(originalDay, daysInTargetMonth));
    return next.toISOString();
  }

  // annual
  next.setUTCDate(1);
  next.setUTCFullYear(next.getUTCFullYear() + 1);
  const daysInTargetMonth = new Date(
    Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0),
  ).getUTCDate();
  next.setUTCDate(Math.min(originalDay, daysInTargetMonth));
  return next.toISOString();
}

export function formatAccessEndDate(iso: string | null | undefined): string {
  if (!iso) return 'No expiry';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'Asia/Manila',
  });
}

/**
 * Resolves the authoritative server-side checkout offer for a given package + period.
 * Returns null if the combination is invalid.
 */
export function resolvePrepaidOffer(
  packageId: string,
  billingPeriod: string,
): PrepaidOffer | null {
  if (packageId === 'freelancer') {
    const entry = SERVER_PLAN_CATALOG.freelancer;
    if (billingPeriod === 'monthly' && entry.monthlyPricePhp !== null) {
      return {
        packageId: 'freelancer',
        billingPeriod: 'monthly',
        amountPhp: entry.monthlyPricePhp,
        amountCentavos: entry.monthlyPricePhp * 100,
        currency: 'PHP',
        durationLabel: 'one month',
        ctaLabel: `Pay ${formatPhp(entry.monthlyPricePhp)} for one month`,
        shortDescription: 'Piclaya Freelancer — 1 month prepaid (manual renewal)',
        checkoutEnabled: entry.checkoutEnabled,
      };
    }
    if (billingPeriod === 'annual' && entry.annualPricePhp !== null) {
      return {
        packageId: 'freelancer',
        billingPeriod: 'annual',
        amountPhp: entry.annualPricePhp,
        amountCentavos: entry.annualPricePhp * 100,
        currency: 'PHP',
        durationLabel: 'one year',
        ctaLabel: `Pay ${formatPhp(entry.annualPricePhp)} for one year`,
        shortDescription: 'Piclaya Freelancer — 1 year prepaid (manual renewal)',
        checkoutEnabled: entry.checkoutEnabled,
      };
    }
    return null;
  }

  if (packageId === 'studio') {
    const entry = SERVER_PLAN_CATALOG.studio;
    if (billingPeriod === 'monthly' && entry.monthlyPricePhp !== null) {
      return {
        packageId: 'studio',
        billingPeriod: 'monthly',
        amountPhp: entry.monthlyPricePhp,
        amountCentavos: entry.monthlyPricePhp * 100,
        currency: 'PHP',
        durationLabel: 'one month',
        ctaLabel: `Pay ${formatPhp(entry.monthlyPricePhp)} for one month`,
        shortDescription: 'Piclaya Studio — 1 month prepaid (manual renewal)',
        checkoutEnabled: entry.checkoutEnabled,
      };
    }
    if (billingPeriod === 'annual' && entry.annualPricePhp !== null) {
      return {
        packageId: 'studio',
        billingPeriod: 'annual',
        amountPhp: entry.annualPricePhp,
        amountCentavos: entry.annualPricePhp * 100,
        currency: 'PHP',
        durationLabel: 'one year',
        ctaLabel: `Pay ${formatPhp(entry.annualPricePhp)} for one year`,
        shortDescription: 'Piclaya Studio — 1 year prepaid (manual renewal)',
        checkoutEnabled: entry.checkoutEnabled,
      };
    }
    return null;
  }

  if (packageId === 'event-pass') {
    const entry = SERVER_PLAN_CATALOG['event-pass'];
    if (
      (billingPeriod === 'one_time_60d' || billingPeriod === 'one_time' || billingPeriod === 'monthly') &&
      entry.oneTimePricePhp !== null
    ) {
      return {
        packageId: 'event-pass',
        billingPeriod: 'one_time_60d',
        amountPhp: entry.oneTimePricePhp,
        amountCentavos: entry.oneTimePricePhp * 100,
        currency: 'PHP',
        durationLabel: '60 days',
        ctaLabel: `Pay ${formatPhp(entry.oneTimePricePhp)} for 60 days`,
        shortDescription: 'Piclaya Event Pass — 1 additional gallery for 60 days',
        checkoutEnabled: entry.checkoutEnabled,
      };
    }
    return null;
  }

  return null;
}
