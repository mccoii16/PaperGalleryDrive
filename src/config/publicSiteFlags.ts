/**
 * Unified Public Beta Mode & public-site visibility helpers.
 *
 * Single source of truth:
 * - Runtime state comes from `PlatformSettings.earlyAccessEnabled` (controlled in Super Admin
 *   Platform Settings as "Public Beta Mode" and served via `/api/public/site-info` and
 *   `/api/workspace/bootstrap`).
 * - `SHOW_PUBLIC_PRICING` remains the static initial default (`false` => Public Beta active)
 *   before the server response resolves, preventing any flash of pricing cards on load.
 *
 * Changing public visibility never activates payments, charges users, or alters entitlements.
 */
export const SHOW_PUBLIC_PRICING = false;

export const DEFAULT_PUBLIC_BETA_BANNER_TEXT =
  'Piclaya is in Public Beta! Enjoy free access while we improve the platform. Your feedback helps us make Piclaya better.';

export const PUBLIC_BETA_LIMIT_MESSAGE =
  "You've reached your current Public Beta limit. Thank you for testing Piclaya. Contact us if you need additional access.";

export const PUBLIC_BETA_DASHBOARD_MESSAGE =
  "You're part of Piclaya's Public Beta. Thank you for helping us improve the platform.";

/**
 * Resolves whether Public Beta Mode is active from the server-backed platform setting
 * (`earlyAccessEnabled`), falling back to `!SHOW_PUBLIC_PRICING` before hydration.
 */
export function resolvePublicBetaMode(earlyAccessEnabled?: boolean | null): boolean {
  if (typeof earlyAccessEnabled === 'boolean') {
    return earlyAccessEnabled;
  }
  return !SHOW_PUBLIC_PRICING;
}

/**
 * Resolves whether customer-facing pricing UI should be visible.
 * Always the exact inverse of Public Beta Mode so there is only one source of truth.
 */
export function resolveShowPublicPricing(earlyAccessEnabled?: boolean | null): boolean {
  return !resolvePublicBetaMode(earlyAccessEnabled);
}

export function getPublicPricingNavLabel(
  showPublicPricing: boolean = SHOW_PUBLIC_PRICING,
): 'Pricing' | 'Public Beta' {
  return showPublicPricing ? 'Pricing' : 'Public Beta';
}

export function getPublicBetaBannerText(configuredText?: string | null): string {
  const trimmed = (configuredText || '').trim();
  if (!trimmed) return DEFAULT_PUBLIC_BETA_BANNER_TEXT;
  // Normalize legacy default early-access copy to Public Beta banner copy automatically
  if (/^early access\s*[—–-]\s*all features are free/i.test(trimmed)) {
    return DEFAULT_PUBLIC_BETA_BANNER_TEXT;
  }
  return trimmed;
}

export function getPublicFreeFaqAnswer(
  showPublicPricing: boolean = SHOW_PUBLIC_PRICING,
): string {
  if (showPublicPricing) {
    return 'All available features are free during early access, with no payment required today. When paid plans launch, you can continue on the Free plan or choose a prepaid Freelancer or Event Pass option.';
  }

  return "Yes. Piclaya is currently free to use during our Public Beta. We're gathering feedback and improving the platform before our official launch.";
}

export function getPublicTermsAccessCopy(
  showPublicPricing: boolean = SHOW_PUBLIC_PRICING,
): string {
  if (showPublicPricing) {
    return 'Available features are free during early access. When paid plans are used, prepaid periods apply with manual renewal and no automatic recurring charges.';
  }

  return 'Piclaya is currently free to use during Public Beta, with no payment or credit card required. Any future pricing changes will be communicated in advance.';
}
