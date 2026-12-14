import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SHOW_PUBLIC_PRICING,
  getPublicFreeFaqAnswer,
  getPublicPricingNavLabel,
  getPublicTermsAccessCopy,
} from './publicSiteFlags';
import { formatFreePlanSubtitle, formatPublicSignupSubtitle } from '../utils/authValidation';

test('SHOW_PUBLIC_PRICING defaults to false for free early access', () => {
  assert.equal(SHOW_PUBLIC_PRICING, false);
});

test('navigation label switches cleanly between Early Access and Pricing', () => {
  assert.equal(getPublicPricingNavLabel(false), 'Early Access');
  assert.equal(getPublicPricingNavLabel(true), 'Pricing');
});

test('public FAQ, Terms, and signup copy remove paid-plan promotions when SHOW_PUBLIC_PRICING is false', () => {
  const faq = getPublicFreeFaqAnswer(false);
  const terms = getPublicTermsAccessCopy(false);
  const signup = formatPublicSignupSubtitle(false);

  for (const copy of [faq, terms, signup]) {
    assert.doesNotMatch(copy, /Freelancer|Event Pass|Studio|paid plan|₱|free forever/i);
    assert.match(copy, /early access/i);
  }

  // Enforced 3-gallery limit is accurately reflected without promising free forever
  assert.match(faq, /3 active galleries/i);
  assert.match(signup, /3 active galleries/i);
});

test('public FAQ, Terms, and signup copy restore original pricing wording when SHOW_PUBLIC_PRICING is true', () => {
  assert.match(getPublicFreeFaqAnswer(true), /Freelancer|Event Pass/);
  assert.match(getPublicTermsAccessCopy(true), /paid plans/i);
  assert.equal(formatPublicSignupSubtitle(true), formatFreePlanSubtitle());
});
