import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTIVE_GALLERY_DEFINITION,
  EVENT_PASS_COMPARISON_NOTE,
  EVENT_PASS_PACKAGE,
  FEATURE_COMPARISON_BY_TASK,
  SUBSCRIPTION_PACKAGES,
  calculateAnnualSavings,
  formatPhp,
  getBillingChangeAnnouncement,
  getPackageDisplayPrice,
} from './pricingPackages';

test('formatPhp formats Philippine Peso prices deterministically', () => {
  assert.equal(formatPhp(0), '₱0');
  assert.equal(formatPhp(149), '₱149');
  assert.equal(formatPhp(299), '₱299');
  assert.equal(formatPhp(598), '₱598');
  assert.equal(formatPhp(699), '₱699');
  assert.equal(formatPhp(1398), '₱1,398');
  assert.equal(formatPhp(2990), '₱2,990');
  assert.equal(formatPhp(6990), '₱6,990');
});

test('annual savings match exact PHP amounts compared with 12 monthly payments', () => {
  const free = SUBSCRIPTION_PACKAGES.find((p) => p.id === 'free')!;
  const freelancer = SUBSCRIPTION_PACKAGES.find((p) => p.id === 'freelancer')!;
  const studio = SUBSCRIPTION_PACKAGES.find((p) => p.id === 'studio')!;

  assert.equal(calculateAnnualSavings(free.monthlyPricePhp, free.annualPricePhp), 0);
  assert.equal(calculateAnnualSavings(freelancer.monthlyPricePhp, freelancer.annualPricePhp), 598);
  assert.equal(calculateAnnualSavings(studio.monthlyPricePhp, studio.annualPricePhp), 1398);
});

test('Monthly and Annual prepaid views display exact prices, CTA wording, access end dates, and preserve Free and Event Pass', () => {
  const refDate = new Date('2026-05-01T00:00:00.000Z');
  const free = SUBSCRIPTION_PACKAGES.find((p) => p.id === 'free')!;
  const freelancer = SUBSCRIPTION_PACKAGES.find((p) => p.id === 'freelancer')!;
  const studio = SUBSCRIPTION_PACKAGES.find((p) => p.id === 'studio')!;

  // Checkout enablement honesty: Freelancer & Event Pass enabled, Studio disabled until team tools launch
  assert.equal(free.checkoutEnabled, false);
  assert.equal(freelancer.checkoutEnabled, true);
  assert.equal(EVENT_PASS_PACKAGE.checkoutEnabled, true);
  assert.equal(studio.checkoutEnabled, false);
  assert.ok(studio.checkoutDisabledReason && studio.checkoutDisabledReason.length > 10);

  // Monthly view
  const freeMonthly = getPackageDisplayPrice(free, 'monthly', refDate);
  const freelancerMonthly = getPackageDisplayPrice(freelancer, 'monthly', refDate);
  const studioMonthly = getPackageDisplayPrice(studio, 'monthly', refDate);

  assert.equal(freeMonthly.primaryPrice, '₱0');
  assert.equal(freeMonthly.accessEndDateLabel, null);
  assert.equal(freelancerMonthly.primaryPrice, '₱299');
  assert.equal(freelancerMonthly.unitSuffix, '/month');
  assert.equal(freelancerMonthly.prepaidCtaLabel, 'Pay ₱299 for one month');
  assert.match(freelancerMonthly.billingPeriodLabel, /manual renewal/i);
  assert.ok(freelancerMonthly.accessEndDateLabel && /Jun 1, 2026/i.test(freelancerMonthly.accessEndDateLabel));

  assert.equal(studioMonthly.primaryPrice, '₱699');
  assert.equal(studioMonthly.unitSuffix, '/month');
  assert.equal(studioMonthly.prepaidCtaLabel, 'Studio coming soon');

  // Annual view
  const freeAnnual = getPackageDisplayPrice(free, 'annual', refDate);
  const freelancerAnnual = getPackageDisplayPrice(freelancer, 'annual', refDate);
  const studioAnnual = getPackageDisplayPrice(studio, 'annual', refDate);

  assert.equal(freeAnnual.primaryPrice, '₱0');
  assert.equal(freelancerAnnual.primaryPrice, '₱2,990');
  assert.equal(freelancerAnnual.unitSuffix, '/year');
  assert.equal(freelancerAnnual.prepaidCtaLabel, 'Pay ₱2,990 for one year');
  assert.equal(freelancerAnnual.savingsAmountPhp, 598);
  assert.match(freelancerAnnual.savingsText || '', /₱598/);
  assert.ok(freelancerAnnual.accessEndDateLabel && /May 1, 2027/i.test(freelancerAnnual.accessEndDateLabel));

  assert.equal(studioAnnual.primaryPrice, '₱6,990');
  assert.equal(studioAnnual.unitSuffix, '/year');
  assert.equal(studioAnnual.savingsAmountPhp, 1398);
  assert.match(studioAnnual.savingsText || '', /₱1,398/);

  // Event Pass stays identical in both billing periods
  const eventMonthly = getPackageDisplayPrice(EVENT_PASS_PACKAGE, 'monthly', refDate);
  const eventAnnual = getPackageDisplayPrice(EVENT_PASS_PACKAGE, 'annual', refDate);
  assert.deepEqual(eventMonthly, eventAnnual);
  assert.equal(eventMonthly.primaryPrice, '₱149');
  assert.equal(eventMonthly.prepaidCtaLabel, 'Pay ₱149 for 60 days');
  assert.match(eventMonthly.billingPeriodLabel, /one-time prepaid/i);
  assert.equal(eventMonthly.secondaryContext, 'Valid 60 days from activation');
  assert.equal(eventMonthly.variesByBillingPeriod, false);
  assert.ok(eventMonthly.accessEndDateLabel && /Jun 30, 2026/i.test(eventMonthly.accessEndDateLabel));
});

test('single-source config contains exact limits, examples, definition, and 4 comparison tasks', () => {
  assert.equal(
    ACTIVE_GALLERY_DEFINITION,
    'An active gallery is a published collection clients can open. Archive a completed job to free a slot.',
  );
  assert.match(EVENT_PASS_COMPARISON_NOTE, /Freelancer/i);

  assert.equal(SUBSCRIPTION_PACKAGES.length, 3);
  for (const pkg of SUBSCRIPTION_PACKAGES) {
    assert.equal(pkg.distinguishingFeatures.length, 3);
    assert.ok(pkg.example.length > 20);
  }

  assert.deepEqual(
    FEATURE_COMPARISON_BY_TASK.map((row) => row.taskTitle),
    ['Deliver photos', 'Run an event', 'Approve edits', 'Manage bookings'],
  );

  for (const row of FEATURE_COMPARISON_BY_TASK) {
    assert.ok(row.freeIncludes.length > 0);
    assert.ok(row.freelancerAdds.length > 0);
    assert.ok(row.studioAdds.length > 0);
  }
});

test('billing change announcement communicates accurate totals for screen readers', () => {
  const annualMsg = getBillingChangeAnnouncement('annual');
  assert.match(annualMsg, /₱2,990/);
  assert.match(annualMsg, /₱598/);
  assert.match(annualMsg, /₱6,990/);
  assert.match(annualMsg, /₱1,398/);
  assert.match(annualMsg, /₱149/);

  const monthlyMsg = getBillingChangeAnnouncement('monthly');
  assert.match(monthlyMsg, /₱299/);
  assert.match(monthlyMsg, /₱699/);
  assert.match(monthlyMsg, /₱149/);
});
