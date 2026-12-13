import {
  ROLLOUT_POLICY,
  SERVER_PLAN_CATALOG,
  calculateAnnualSavings,
  calculatePrepaidAccessEndDate,
  formatAccessEndDate,
  formatPhp,
  resolvePrepaidOffer,
} from '../../shared/planCatalog';

export {
  ROLLOUT_POLICY,
  calculateAnnualSavings,
  calculatePrepaidAccessEndDate,
  formatAccessEndDate,
  formatPhp,
};

export type BillingPeriod = 'monthly' | 'annual';

export type SubscriptionTierId = 'free' | 'freelancer' | 'studio';
export type PackageId = SubscriptionTierId | 'event-pass';
export type ComparisonTaskId = 'deliver' | 'event' | 'edits' | 'bookings';

export interface FeatureItem {
  label: string;
  /** True when the capability is planned on the studio roadmap */
  planned?: boolean;
}

export interface PackageCardConfig {
  id: PackageId;
  name: string;
  /** Plain-language summary of who this package suits */
  whoItSuits: string;
  /** Short badge/descriptor for visual emphasis */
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
  /** Lead-in line above the 3 distinguishing features */
  featuresLeadIn?: string;
  /** Exactly three distinguishing features displayed on the card */
  distinguishingFeatures: readonly [FeatureItem, FeatureItem, FeatureItem];
  /** Short real-world Filipino photography workflow example */
  example: string;
  /** Extra expiry / lifecycle detail (used on Event Pass) */
  lifecycleNote?: string;
  /** Whether PayMongo checkout is currently enabled for this package */
  checkoutEnabled: boolean;
  /** Plain-language reason when checkout is disabled (e.g. Studio planned tools) */
  checkoutDisabledReason?: string;
  /** Default CTA label */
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
  'Event Pass unlocks Freelancer tools for its single bound gallery during the 60-day active window.';

export const EARLY_ACCESS_PROPOSED_NOTICE = `${ROLLOUT_POLICY.prepaidRenewalPolicy} ${ROLLOUT_POLICY.existingEarlyAccessPolicy}`;

export interface DisplayedPrice {
  primaryPrice: string;
  unitSuffix: string;
  billingPeriodLabel: string;
  savingsAmountPhp: number;
  savingsText: string | null;
  secondaryContext: string | null;
  /** Whether switching Monthly <-> Annual changes this package's price */
  variesByBillingPeriod: boolean;
  /** Action label showing exact prepaid price & period (e.g. "Pay ₱299 for one month") */
  prepaidCtaLabel: string;
  /** Formatted projected access end date if purchased today (null for Free) */
  accessEndDateLabel: string | null;
}

/**
 * Resolves the exact displayed price, prepaid billing period caption, annual savings,
 * prepaid CTA label, and projected access end date for any package.
 * Free always stays ₱0; Event Pass always stays ₱149 per event (60 days).
 */
export function getPackageDisplayPrice(
  pkg: PackageCardConfig,
  billingPeriod: BillingPeriod,
  referenceDate: Date = new Date(),
): DisplayedPrice {
  if (pkg.id === 'event-pass' && pkg.oneTimePricePhp !== null) {
    const offer = resolvePrepaidOffer('event-pass', 'one_time_60d');
    const endIso = calculatePrepaidAccessEndDate(referenceDate, 'one_time_60d');
    return {
      primaryPrice: formatPhp(pkg.oneTimePricePhp),
      unitSuffix: '',
      billingPeriodLabel: 'per event · one-time prepaid · manual renewal',
      savingsAmountPhp: 0,
      savingsText: null,
      secondaryContext: pkg.durationLabel || 'Valid 60 days from activation',
      variesByBillingPeriod: false,
      prepaidCtaLabel: offer?.ctaLabel || `Pay ${formatPhp(pkg.oneTimePricePhp)} for 60 days`,
      accessEndDateLabel: formatAccessEndDate(endIso),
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
      prepaidCtaLabel: pkg.ctaLabel,
      accessEndDateLabel: null,
    };
  }

  const savings = calculateAnnualSavings(pkg.monthlyPricePhp, pkg.annualPricePhp);
  const offer = resolvePrepaidOffer(pkg.id, billingPeriod);
  const endIso = calculatePrepaidAccessEndDate(referenceDate, billingPeriod);

  if (billingPeriod === 'annual' && pkg.annualPricePhp !== null) {
    return {
      primaryPrice: formatPhp(pkg.annualPricePhp),
      unitSuffix: '/year',
      billingPeriodLabel: 'prepaid for one year · manual renewal',
      savingsAmountPhp: savings,
      savingsText:
        savings > 0 ? `Save ${formatPhp(savings)} vs. 12 monthly payments` : null,
      secondaryContext: `12 × ${formatPhp(pkg.monthlyPricePhp)} = ${formatPhp(pkg.monthlyPricePhp * 12)}/year`,
      variesByBillingPeriod: true,
      prepaidCtaLabel: pkg.checkoutEnabled
        ? offer?.ctaLabel || `Pay ${formatPhp(pkg.annualPricePhp)} for one year`
        : pkg.ctaLabel,
      accessEndDateLabel: formatAccessEndDate(endIso),
    };
  }

  return {
    primaryPrice: formatPhp(pkg.monthlyPricePhp),
    unitSuffix: '/month',
    billingPeriodLabel: 'prepaid for one month · manual renewal',
    savingsAmountPhp: 0,
    savingsText: null,
    secondaryContext:
      pkg.annualPricePhp !== null && savings > 0
        ? `Or ${formatPhp(pkg.annualPricePhp)} for one year (save ${formatPhp(savings)})`
        : null,
    variesByBillingPeriod: true,
    prepaidCtaLabel: pkg.checkoutEnabled
      ? offer?.ctaLabel || `Pay ${formatPhp(pkg.monthlyPricePhp)} for one month`
      : pkg.ctaLabel,
    accessEndDateLabel: formatAccessEndDate(endIso),
  };
}

/**
 * Single source of truth for all four Piclaya packages,
 * synchronized with SERVER_PLAN_CATALOG.
 */
export const SUBSCRIPTION_PACKAGES: readonly PackageCardConfig[] = [
  {
    id: 'free',
    name: SERVER_PLAN_CATALOG.free.name,
    whoItSuits: 'For a photographer delivering a few shoots at a time.',
    surface: 'cream',
    monthlyPricePhp: SERVER_PLAN_CATALOG.free.monthlyPricePhp,
    annualPricePhp: SERVER_PLAN_CATALOG.free.annualPricePhp,
    oneTimePricePhp: SERVER_PLAN_CATALOG.free.oneTimePricePhp,
    activeGalleriesLabel: `${SERVER_PLAN_CATALOG.free.activeGalleryLimit} active galleries`,
    seatsLabel: `${SERVER_PLAN_CATALOG.free.seats} owner`,
    featuresLeadIn: 'Included essentials:',
    distinguishingFeatures: [
      {
        label: 'Google Drive sync, original downloads, password protection, gallery QR sharing, Data Saver, and guest preview',
      },
      {
        label: 'Client photo selections & booking inquiry link inside every gallery',
      },
      {
        label: 'Exact filename export, editable English & Filipino delivery messages, event presets, sneak peeks, and photo-number lookup',
        planned: true,
      },
    ],
    example:
      'A graduation client chooses 10 portraits on their phone. You deliver originals directly from Google Drive without paying a monthly fee.',
    checkoutEnabled: SERVER_PLAN_CATALOG.free.checkoutEnabled,
    ctaLabel: 'Start Free — no card needed',
  },
  {
    id: 'freelancer',
    name: SERVER_PLAN_CATALOG.freelancer.name,
    whoItSuits: 'For active solo photographers managing busy portrait and event seasons.',
    emphasisNote: 'Most versatile for solo pros',
    surface: 'teal',
    monthlyPricePhp: SERVER_PLAN_CATALOG.freelancer.monthlyPricePhp,
    annualPricePhp: SERVER_PLAN_CATALOG.freelancer.annualPricePhp,
    oneTimePricePhp: SERVER_PLAN_CATALOG.freelancer.oneTimePricePhp,
    activeGalleriesLabel: `${SERVER_PLAN_CATALOG.freelancer.activeGalleryLimit} active galleries`,
    seatsLabel: `${SERVER_PLAN_CATALOG.freelancer.seats} owner`,
    featuresLeadIn: 'Everything in Free, plus:',
    distinguishingFeatures: [
      {
        label: '20 active published galleries with custom studio logo, branded footer, and removal of Piclaya attribution',
      },
      {
        label: 'Per-photo editing notes, revision tracking, album proof approval, and extra-retouch orders',
        planned: true,
      },
      {
        label: 'Scheduled releases, chapter-specific QR codes, Drive access alerts, reusable shoot packages, and private deposit & balance records',
        planned: true,
      },
    ],
    example:
      'A solo wedding photographer keeps 14 client events live at once with their own studio header and zero platform attribution.',
    checkoutEnabled: SERVER_PLAN_CATALOG.freelancer.checkoutEnabled,
    ctaLabel: 'Pay ₱299 for one month',
  },
  {
    id: 'studio',
    name: SERVER_PLAN_CATALOG.studio.name,
    whoItSuits: 'For multi-shooter teams, editors, and high-volume school or event studios.',
    emphasisNote: 'Team tools planned',
    surface: 'cream',
    monthlyPricePhp: SERVER_PLAN_CATALOG.studio.monthlyPricePhp,
    annualPricePhp: SERVER_PLAN_CATALOG.studio.annualPricePhp,
    oneTimePricePhp: SERVER_PLAN_CATALOG.studio.oneTimePricePhp,
    activeGalleriesLabel: `${SERVER_PLAN_CATALOG.studio.activeGalleryLimit} active galleries`,
    seatsLabel: `${SERVER_PLAN_CATALOG.studio.seats} seats total (including owner)`,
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
    checkoutEnabled: SERVER_PLAN_CATALOG.studio.checkoutEnabled,
    checkoutDisabledReason: SERVER_PLAN_CATALOG.studio.checkoutDisabledReason,
    ctaLabel: 'Studio coming soon',
  },
] as const;

export const EVENT_PASS_PACKAGE: PackageCardConfig = {
  id: 'event-pass',
  name: SERVER_PLAN_CATALOG['event-pass'].name,
  whoItSuits: 'Add one full-featured event gallery whenever you need it—no monthly commitment.',
  emphasisNote: 'One-time add-on · Freelancer tools included',
  surface: 'ticket',
  monthlyPricePhp: null,
  annualPricePhp: null,
  oneTimePricePhp: SERVER_PLAN_CATALOG['event-pass'].oneTimePricePhp,
  durationLabel: 'Valid 60 days from activation',
  activeGalleriesLabel: '1 additional gallery',
  seatsLabel: '1 owner',
  featuresLeadIn: 'Applies Freelancer tools to that bound event gallery:',
  distinguishingFeatures: [
    {
      label: 'Adds 1 dedicated active gallery slot beyond your Free limit plus custom studio branding & attribution removal for 60 days',
    },
    {
      label: 'Scheduled gallery reveal, chapter-specific QR codes, and Drive access alerts',
      planned: true,
    },
    {
      label: 'Per-photo editing notes, album proof approval, extra-retouch orders, and private deposit & balance records',
      planned: true,
    },
  ],
  lifecycleNote:
    'Bound to one chosen gallery. At expiry, that gallery archives automatically and retains its settings, selections, and order records.',
  example:
    'A photographer on Free already has 3 live shoots. They buy a ₱149 Event Pass for a Saturday debut so it publishes right away with their studio branding.',
  checkoutEnabled: SERVER_PLAN_CATALOG['event-pass'].checkoutEnabled,
  ctaLabel: 'Pay ₱149 for 60 days',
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
      { label: 'Up to 3 active published galleries (drafts & archived do not count)' },
      { label: 'Google Drive sync & original downloads' },
      { label: 'Password protection & guest preview' },
      { label: 'Data Saver browsing for mobile data' },
      { label: 'Editable English & Filipino delivery messages', planned: true },
      { label: 'Custom album order & photo-number lookup', planned: true },
    ],
    freelancerAdds: [
      { label: 'Up to 20 active published galleries' },
      { label: 'Custom studio branding & remove "Powered by Piclaya" attribution' },
      { label: 'Scheduled gallery releases', planned: true },
      { label: 'Google Drive access alerts', planned: true },
    ],
    studioAdds: [
      { label: 'Up to 75 active galleries across 3 seats', planned: true },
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
    return `Annual prepaid billing selected. Freelancer is ${formatPhp(freelancer.annualPricePhp!)} for one year, saving ${formatPhp(fSavings)}. Studio is ${formatPhp(studio.annualPricePhp!)} for one year (coming soon), saving ${formatPhp(sSavings)}. Free stays ${formatPhp(0)} and Event Pass stays ${formatPhp(EVENT_PASS_PACKAGE.oneTimePricePhp!)} for 60 days.`;
  }

  return `Monthly prepaid billing selected. Freelancer is ${formatPhp(freelancer.monthlyPricePhp!)} for one month and Studio is ${formatPhp(studio.monthlyPricePhp!)} for one month (coming soon). Free stays ${formatPhp(0)} and Event Pass stays ${formatPhp(EVENT_PASS_PACKAGE.oneTimePricePhp!)} for 60 days.`;
}
