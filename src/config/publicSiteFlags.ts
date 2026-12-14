import { SERVER_PLAN_CATALOG } from '../../shared/planCatalog';

/**
 * Shared public-site visibility switch for Piclaya pricing, navigation labels, and public copy.
 *
 * - false: Public site shows free early access messaging and hides public pricing UI.
 * - true: Restores the original public pricing section, navigation labels, and pricing copy.
 *
 * Controls public-site visibility only — never enables checkout or changes user access/limits.
 */
export const SHOW_PUBLIC_PRICING = false;

export function getPublicPricingNavLabel(
  showPublicPricing: boolean = SHOW_PUBLIC_PRICING,
): 'Pricing' | 'Early Access' {
  return showPublicPricing ? 'Pricing' : 'Early Access';
}

export function getPublicFreeFaqAnswer(
  showPublicPricing: boolean = SHOW_PUBLIC_PRICING,
): string {
  if (showPublicPricing) {
    return 'All available features are free during early access, with no payment required today. When paid plans launch, you can continue on the Free plan or choose a prepaid Freelancer or Event Pass option.';
  }

  const limit = SERVER_PLAN_CATALOG.free?.activeGalleryLimit ?? 3;
  const noun = limit === 1 ? 'active gallery' : 'active galleries';
  return `Piclaya is free during early access, with no payment or credit card required. New accounts can publish up to ${limit} ${noun} at a time, and you can archive finished galleries to free a slot.`;
}

export function getPublicTermsAccessCopy(
  showPublicPricing: boolean = SHOW_PUBLIC_PRICING,
): string {
  if (showPublicPricing) {
    return 'Available features are free during early access. When paid plans are used, prepaid periods apply with manual renewal and no automatic recurring charges.';
  }

  return 'Piclaya is free during early access, with no payment or credit card required.';
}
