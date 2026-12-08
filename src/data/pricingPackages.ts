export type BillingPeriod = 'monthly' | 'annual';

export type SubscriptionTierId = 'free' | 'freelancer' | 'studio';
export type PackageId = SubscriptionTierId | 'event-pass';
export type ComparisonTaskId = 'deliver' | 'event' | 'edits' | 'bookings';

export interface FeatureItem {
  label: string;
  /** True when the capability is planned for upcoming rollout during/after Early Access */
  planned?: boolean;
}

export interface PackageCardConfig {
  id: PackageId;
  name: string;
  /** Plain-language summary of who this package suits */
  whoItSuits: string;
  /** Short badge/descriptor for visual emphasis (rendered as quiet text, never a pill clutter) */
  emphasisNote?: string;
  /** Visual surface treatment */
  surface: 'cream' | 'teal' | 'ticket';
  /** Monthly price in PHP; null for one-time Event Pass */
  monthlyPricePhp: number | null;
  /** Annual price in PHP; null for Free / Event Pass */
  annualPricePhp: number | null;
  /** One-time price in PHP for Event Pass */
  oneTimePricePhp: number | null;
  /** Duration label displayed beside Event Pass price */
  durationLabel?: string;
  /** Active gallery slot limit label */
  activeGalleriesLabel: string;
  /** Seat / owner allowance label */
  seatsLabel: string;
  /** Lead-in line above the 3 distinguishing features (e.g. "Everything in Free, plus:") */
  featuresLeadIn?: string;
  /** Exactly three distinguishing features displayed on the card */
  distinguishingFeatures: readonly [FeatureItem, FeatureItem, FeatureItem];
  /** Short real-world Filipino photography workflow example */
  example: string;
  /** Extra expiry / lifecycle detail (used on Event Pass) */
  lifecycleNote?: string;
  /** Informational CTA label (no checkout flow active during Early Access) */
  ctaLabel: string;
}

export interface ComparisonTaskRow {
  id: ComparisonTaskId;
  taskTitle: string;
  taskSummary: string;
  freeIncludes: readonly FeatureItem[];
  freelancerAdds: readonly FeatureItem[];
  studioAdds: readonly FeatureItem[];
}

export const ACTIVE_GALLERY_DEFINITION =
  'An active gallery is a published collection clients can open. Archive a completed job to free a slot.';

export const EVENT_PASS_COMPARISON_NOTE =
  'Event Pass unlocks all Freelancer features for its single gallery during the 60-day active window.';

export const EARLY_ACCESS_PROPOSED_NOTICE =
  'Proposed packages during Early Access — no payment or checkout is collected today. Features marked Planned are on the studio roadmap while early-access accounts stay free.';

/**
 * Deterministic Philippine Peso formatter (e.g. 2990 -> "₱2,990", 0 -> "₱0").
 */
export function formatPhp(amount: number): string {
  const rounded = Math.round(amount);
  const absFormatted = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return rounded < 0 ? `-₱${absFormatted}` : `₱${absFormatted}`;
}

/**
 * Computes annual savings compared with 12 monthly payments.
 * Freelancer: (299 * 12) - 2990 = 598
 * Studio: (699 * 12) - 6990 = 1398
 */
export function calculateAnnualSavings(
  monthlyPricePhp: number | null,
  annualPricePhp: number | null,
): number {
  if (monthlyPricePhp === null || annualPricePhp === null || monthlyPricePhp <= 0) {
    return 0;
  }
  return Math.max(0, monthlyPricePhp * 12 - annualPricePhp);
}

export interface DisplayedPrice {
  primaryPrice: string;
  unitSuffix: string;
  billingPeriodLabel: string;
  savingsAmountPhp: number;
  savingsText: string | null;
  secondaryContext: string | null;
  /** Whether switching Monthly <-> Annual changes this package's price */
  variesByBillingPeriod: boolean;
}

/**
 * Resolves the exact displayed price, billing period caption, and annual savings
 * for any package under the selected billing period.
 * Free always stays ₱0; Event Pass always stays ₱149 per event (60 days).
 */
export function getPackageDisplayPrice(
  pkg: PackageCardConfig,
  billingPeriod: BillingPeriod,
): DisplayedPrice {
  if (pkg.id === 'event-pass' && pkg.oneTimePricePhp !== null) {
    return {
      primaryPrice: formatPhp(pkg.oneTimePricePhp),
      unitSuffix: '',
      billingPeriodLabel: 'per event · one-time',
      savingsAmountPhp: 0,
      savingsText: null,
      secondaryContext: pkg.durationLabel || '60 days from activation',
      variesByBillingPeriod: false,
    };
  }

  if (pkg.monthlyPricePhp === 0 || pkg.monthlyPricePhp === null) {
    return {
      primaryPrice: formatPhp(0),
      unitSuffix: '',
      billingPeriodLabel: 'Free forever · no card needed',
      savingsAmountPhp: 0,
      savingsText: null,
      secondaryContext: null,
      variesByBillingPeriod: false,
    };
  }

  const savings = calculateAnnualSavings(pkg.monthlyPricePhp, pkg.annualPricePhp);

  if (billingPeriod === 'annual' && pkg.annualPricePhp !== null) {
    return {
      primaryPrice: formatPhp(pkg.annualPricePhp),
      unitSuffix: '/year',
      billingPeriodLabel: 'billed annually',
      savingsAmountPhp: savings,
      savingsText:
        savings > 0 ? `Save ${formatPhp(savings)} vs. 12 monthly payments` : null,
      secondaryContext: `12 × ${formatPhp(pkg.monthlyPricePhp)} = ${formatPhp(pkg.monthlyPricePhp * 12)}/year`,
      variesByBillingPeriod: true,
    };
  }

  return {
    primaryPrice: formatPhp(pkg.monthlyPricePhp),
    unitSuffix: '/month',
    billingPeriodLabel: 'billed monthly',
    savingsAmountPhp: 0,
    savingsText: null,
    secondaryContext:
      pkg.annualPricePhp !== null && savings > 0
        ? `Or ${formatPhp(pkg.annualPricePhp)}/year (save ${formatPhp(savings)})`
        : null,
    variesByBillingPeriod: true,
  };
}

/**
 * Single source of truth for all four PaperGallery packages.
 */
export const SUBSCRIPTION_PACKAGES: readonly PackageCardConfig[] = [
  {
    id: 'free',
    name: 'Free',
    whoItSuits: 'For a photographer delivering a few shoots at a time.',
    surface: 'cream',
    monthlyPricePhp: 0,
    annualPricePhp: 0,
    oneTimePricePhp: null,
    activeGalleriesLabel: '3 active galleries',
    seatsLabel: '1 owner',
    featuresLeadIn: 'Included essentials:',
    distinguishingFeatures: [
      {
        label: 'Google Drive sync, original downloads, password protection, gallery QR sharing, Data Saver, and guest preview',
      },
      {
        label: 'Client photo selections with exact filename export for editing',
        planned: true,
      },
      {
        label: 'Editable English & Filipino delivery messages, event presets, sneak peeks, photo-number lookup, custom album order, and booking link',
        planned: true,
      },
    ],
    example:
      'A graduation client chooses 10 portraits on their phone. The photographer exports the filenames and starts editing.',
    ctaLabel: 'Start free in early access',
  },
  {
    id: 'freelancer',
    name: 'Freelancer',
    whoItSuits: 'For active solo photographers managing busy portrait and event seasons.',
    emphasisNote: 'Most versatile for solo pros',
    surface: 'teal',
    monthlyPricePhp: 299,
    annualPricePhp: 2990,
    oneTimePricePhp: null,
    activeGalleriesLabel: '20 active galleries',
    seatsLabel: '1 owner',
    featuresLeadIn: 'Everything in Free, plus:',
    distinguishingFeatures: [
      {
        label: 'Per-photo editing notes, revision tracking, album proof approval, and extra-retouch orders',
        planned: true,
      },
      {
        label: 'Studio branding, scheduled releases, chapter-specific QR codes, and Drive access alerts',
        planned: true,
      },
      {
        label: 'Reusable shoot packages, gallery-specific booking offers, and private deposit & balance records',
        planned: true,
      },
    ],
    example:
      'A portrait package includes 10 edits. The client chooses 13 at ₱100 per extra and confirms the additional ₱300 before editing begins.',
    ctaLabel: 'Explore in early access',
  },
  {
    id: 'studio',
    name: 'Studio',
    whoItSuits: 'For multi-shooter teams, editors, and high-volume school or event studios.',
    surface: 'cream',
    monthlyPricePhp: 699,
    annualPricePhp: 6990,
    oneTimePricePhp: null,
    activeGalleriesLabel: '75 active galleries',
    seatsLabel: '3 seats total (including owner)',
    featuresLeadIn: 'Everything in Freelancer, plus:',
    distinguishingFeatures: [
      {
        label: 'Team roles, job assignments, second-shooter review, shared deadline calendar, and delivery dashboard',
        planned: true,
      },
      {
        label: 'Roster-based individual student galleries, bulk QR claim cards, and print-lab order exports',
        planned: true,
      },
      {
        label: 'Shared inquiry inbox and monthly studio reports',
        planned: true,
      },
    ],
    example:
      'For school picture day, the owner imports a class roster, an editor prepares the portraits, and a teammate distributes individual claim cards.',
    ctaLabel: 'Start with early access',
  },
] as const;

export const EVENT_PASS_PACKAGE: PackageCardConfig = {
  id: 'event-pass',
  name: 'Event Pass',
  whoItSuits: 'Add one full-featured event gallery whenever you need it—no monthly commitment.',
  emphasisNote: 'One-time add-on · Freelancer tools included',
  surface: 'ticket',
  monthlyPricePhp: null,
  annualPricePhp: null,
  oneTimePricePhp: 149,
  durationLabel: 'Valid 60 days from activation',
  activeGalleriesLabel: '1 additional gallery',
  seatsLabel: '1 owner',
  featuresLeadIn: 'Applies Freelancer tools to that event gallery:',
  distinguishingFeatures: [
    {
      label: 'Scheduled gallery reveal, chapter-specific QR codes, and studio branding for one event',
      planned: true,
    },
    {
      label: 'Per-photo editing notes, album proof approval, and extra-retouch order confirmation',
      planned: true,
    },
    {
      label: 'Drive access alerts, gallery-specific booking offers, and private deposit & balance records',
      planned: true,
    },
  ],
  lifecycleNote:
    'At expiry, the gallery archives and retains its settings, selections, and order records.',
  example:
    'A photographer covering one debut schedules a gallery reveal and prints separate QR codes for the ceremony and photobooth.',
  ctaLabel: 'Available after early access',
};

/**
 * Task-grouped comparison derived from the same package definitions above.
 * Grouped into exactly four tasks: Deliver photos, Run an event, Approve edits, Manage bookings.
 */
export const FEATURE_COMPARISON_BY_TASK: readonly ComparisonTaskRow[] = [
  {
    id: 'deliver',
    taskTitle: 'Deliver photos',
    taskSummary: 'Sync from Drive and hand over originals smoothly on mobile or desktop.',
    freeIncludes: [
      { label: 'Google Drive sync & original downloads' },
      { label: 'Password protection & guest preview' },
      { label: 'Data Saver browsing for mobile data' },
      { label: 'Editable English & Filipino delivery messages', planned: true },
      { label: 'Custom album order & photo-number lookup', planned: true },
    ],
    freelancerAdds: [
      { label: 'Custom studio branding across every gallery' },
      { label: 'Scheduled gallery releases', planned: true },
      { label: 'Google Drive access alerts', planned: true },
    ],
    studioAdds: [
      { label: 'Studio delivery dashboard & shared deadline calendar', planned: true },
      { label: 'Roster-based creation of individual student galleries', planned: true },
      { label: 'Print-lab order exports', planned: true },
    ],
  },
  {
    id: 'event',
    taskTitle: 'Run an event',
    taskSummary: 'Share live moments at weddings, debuts, school days, and photobooths.',
    freeIncludes: [
      { label: 'Gallery QR sharing' },
      { label: 'Event presets', planned: true },
      { label: 'Sneak peeks', planned: true },
    ],
    freelancerAdds: [
      { label: 'Chapter-specific QR codes (e.g. ceremony & photobooth)', planned: true },
    ],
    studioAdds: [
      { label: 'Bulk QR claim cards for classes & large guest lists', planned: true },
      { label: 'Team roles, job assignments & second-shooter review', planned: true },
    ],
  },
  {
    id: 'edits',
    taskTitle: 'Approve edits',
    taskSummary: 'Collect client picks, retouch instructions, and extra-photo approvals cleanly.',
    freeIncludes: [
      { label: 'Client photo selections' },
      { label: 'Exact filename export for Lightroom or culling', planned: true },
    ],
    freelancerAdds: [
      { label: 'Per-photo editing notes & revision tracking', planned: true },
      { label: 'Album proof approval', planned: true },
      { label: 'Extra-retouch orders with upfront client confirmation', planned: true },
    ],
    studioAdds: [
      { label: 'Assign editing & proofing stages across 3 studio seats', planned: true },
    ],
  },
  {
    id: 'bookings',
    taskTitle: 'Manage bookings',
    taskSummary: 'Keep inquiries, shoot packages, and client balances organized alongside galleries.',
    freeIncludes: [
      { label: 'Booking link inside every gallery' },
    ],
    freelancerAdds: [
      { label: 'Reusable shoot packages', planned: true },
      { label: 'Gallery-specific booking offers', planned: true },
      { label: 'Private deposit and balance records', planned: true },
    ],
    studioAdds: [
      { label: 'Shared inquiry inbox for the team', planned: true },
      { label: 'Monthly studio reports', planned: true },
    ],
  },
] as const;

/**
 * Generates an accessible aria-live announcement when the billing toggle changes.
 */
export function getBillingChangeAnnouncement(billingPeriod: BillingPeriod): string {
  const freelancer = SUBSCRIPTION_PACKAGES.find((p) => p.id === 'freelancer')!;
  const studio = SUBSCRIPTION_PACKAGES.find((p) => p.id === 'studio')!;

  if (billingPeriod === 'annual') {
    const fSavings = calculateAnnualSavings(freelancer.monthlyPricePhp, freelancer.annualPricePhp);
    const sSavings = calculateAnnualSavings(studio.monthlyPricePhp, studio.annualPricePhp);
    return `Annual billing selected. Freelancer is ${formatPhp(freelancer.annualPricePhp!)} per year, saving ${formatPhp(fSavings)}. Studio is ${formatPhp(studio.annualPricePhp!)} per year, saving ${formatPhp(sSavings)}. Free stays ${formatPhp(0)} and Event Pass stays ${formatPhp(EVENT_PASS_PACKAGE.oneTimePricePhp!)} per event.`;
  }

  return `Monthly billing selected. Freelancer is ${formatPhp(freelancer.monthlyPricePhp!)} per month and Studio is ${formatPhp(studio.monthlyPricePhp!)} per month. Free stays ${formatPhp(0)} and Event Pass stays ${formatPhp(EVENT_PASS_PACKAGE.oneTimePricePhp!)} per event.`;
}
