import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PUBLIC_BETA_BANNER_TEXT,
  SHOW_PUBLIC_PRICING,
  getPublicBetaBannerText,
  getPublicFreeFaqAnswer,
  getPublicPricingNavLabel,
  getPublicTermsAccessCopy,
  resolvePublicBetaMode,
  resolveShowPublicPricing,
} from './publicSiteFlags';
import { formatFreePlanSubtitle, formatPublicSignupSubtitle } from '../utils/authValidation';

test('SHOW_PUBLIC_PRICING defaults to false so Public Beta Mode is active before hydration', () => {
  assert.equal(SHOW_PUBLIC_PRICING, false);
  assert.equal(resolvePublicBetaMode(undefined), true);
  assert.equal(resolvePublicBetaMode(null), true);
  assert.equal(resolveShowPublicPricing(undefined), false);
  assert.equal(resolveShowPublicPricing(null), false);
});

test('resolvePublicBetaMode and resolveShowPublicPricing act as one consistent inverse source of truth', () => {
  assert.equal(resolvePublicBetaMode(true), true);
  assert.equal(resolveShowPublicPricing(true), false);

  assert.equal(resolvePublicBetaMode(false), false);
  assert.equal(resolveShowPublicPricing(false), true);
});

test('navigation label switches cleanly between Public Beta and Pricing', () => {
  assert.equal(getPublicPricingNavLabel(false), 'Public Beta');
  assert.equal(getPublicPricingNavLabel(true), 'Pricing');
});

test('getPublicBetaBannerText falls back and normalizes legacy early-access default banner text', () => {
  assert.equal(getPublicBetaBannerText(undefined), DEFAULT_PUBLIC_BETA_BANNER_TEXT);
  assert.equal(getPublicBetaBannerText('   '), DEFAULT_PUBLIC_BETA_BANNER_TEXT);
  assert.equal(
    getPublicBetaBannerText('Early Access — All features are free while we shape Piclaya.'),
    DEFAULT_PUBLIC_BETA_BANNER_TEXT,
  );
  assert.equal(
    getPublicBetaBannerText('Custom beta message from Super Admin'),
    'Custom beta message from Super Admin',
  );
});

test('public FAQ, Terms, and signup copy reflect Public Beta without paid-plan promotions when pricing is hidden', () => {
  const faq = getPublicFreeFaqAnswer(false);
  const terms = getPublicTermsAccessCopy(false);
  const signup = formatPublicSignupSubtitle(false);

  for (const copy of [faq, terms, signup]) {
    assert.doesNotMatch(copy, /Freelancer|Event Pass|Studio|paid plan|₱|free forever/i);
    assert.match(copy, /Public Beta/i);
  }

  assert.match(terms, /no payment or credit card required/i);
  assert.match(signup, /no payment or credit card required/i);
});

test('public FAQ, Terms, and signup copy restore original pricing wording when pricing is shown', () => {
  assert.match(getPublicFreeFaqAnswer(true), /Freelancer|Event Pass/);
  assert.match(getPublicTermsAccessCopy(true), /paid plans/i);
  assert.equal(formatPublicSignupSubtitle(true), formatFreePlanSubtitle());
});
