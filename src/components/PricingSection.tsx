import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, Ticket } from 'lucide-react';
import {
  ACTIVE_GALLERY_DEFINITION,
  EARLY_ACCESS_PROPOSED_NOTICE,
  EVENT_PASS_COMPARISON_NOTE,
  EVENT_PASS_PACKAGE,
  FEATURE_COMPARISON_BY_TASK,
  SUBSCRIPTION_PACKAGES,
  type BillingPeriod,
  type FeatureItem,
  type PackageCardConfig,
  getBillingChangeAnnouncement,
  getPackageDisplayPrice,
} from '../data/pricingPackages';
import { useRevealOnce } from '../hooks/useMotion';

interface PricingSectionProps {
  reducedMotion: boolean;
  isSignedIn: boolean;
}

function FeatureLabel({ item, onTeal = false }: { item: FeatureItem; onTeal?: boolean }) {
  return (
    <span>
      {item.label}
      {item.planned && (
        <>
          {' '}
          <span
            className={`text-[11px] font-medium ${
              onTeal ? 'text-[#E3DDD3]/80' : 'text-[#3B5754]/80'
            }`}
          >
            (Planned)
          </span>
        </>
      )}
    </span>
  );
}

export function PricingSection({ reducedMotion, isSignedIn }: PricingSectionProps) {
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>('monthly');
  const [billingAnnouncement, setBillingAnnouncement] = useState<string>('');
  const [comparisonOpen, setComparisonOpen] = useState<boolean>(false);

  const sectionRef = useRef<HTMLElement | null>(null);
  const monthlyBtnRef = useRef<HTMLButtonElement | null>(null);
  const annualBtnRef = useRef<HTMLButtonElement | null>(null);

  const sectionVisible = useRevealOnce(sectionRef, reducedMotion);

  const handleBillingChange = (next: BillingPeriod) => {
    if (next === billingPeriod) return;
    setBillingPeriod(next);
    setBillingAnnouncement(getBillingChangeAnnouncement(next));
  };

  const handleToggleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'End') {
      e.preventDefault();
      handleBillingChange('annual');
      annualBtnRef.current?.focus();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'Home') {
      e.preventDefault();
      handleBillingChange('monthly');
      monthlyBtnRef.current?.focus();
    }
  };

  const cardRevealStyle = (idx: number): React.CSSProperties => {
    if (reducedMotion || sectionVisible) {
      return {
        opacity: 1,
        transform: 'translate3d(0, 0, 0)',
        transitionDelay: reducedMotion ? '0ms' : `${idx * 65}ms`,
      };
    }
    return {
      opacity: 0,
      transform: 'translate3d(0, 8px, 0)',
    };
  };

  const eventPassDisplay = getPackageDisplayPrice(EVENT_PASS_PACKAGE, billingPeriod);
  const ctaDestination = isSignedIn ? '/dashboard' : '/register';

  return (
    <section
      id="pricing"
      ref={sectionRef}
      data-testid="pricing-section"
      aria-labelledby="pricing-heading"
      className="scroll-mt-20 bg-[#F3ECDF] text-[#142D2B] py-20 sm:py-28 border-t border-[#142D2B]/10"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-10">
        {/* Section Header + Billing Toggle */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-12">
          <div className="max-w-2xl">
            <p className="text-[13px] font-medium tracking-[0.04em] text-[#195451] mb-3">
              Proposed pricing for Filipino photographers
            </p>
            <h2
              id="pricing-heading"
              className="font-sans-display text-[34px] sm:text-[46px] font-semibold leading-[1.08] tracking-[-0.025em] text-[#142D2B]"
            >
              Gallery{' '}
              <span className="font-serif-accent text-[40px] sm:text-[54px] leading-none text-[#195451] font-normal">
                packages
              </span>
            </h2>
            <p className="mt-4 text-[15px] sm:text-[16px] leading-[1.65] text-[#3B5754] max-w-xl">
              Clear peso pricing built around how shoots, debuts, weddings, and school picture days
              actually run—without re-uploading files out of your Google Drive.
            </p>
          </div>

          {/* Keyboard-accessible Billing Period Segmented Control */}
          <div className="flex flex-col items-start lg:items-end gap-2 shrink-0">
            <div
              role="radiogroup"
              aria-label="Billing period"
              data-testid="billing-toggle"
              className="inline-flex items-center p-1 bg-[#FAF6EE] border border-[#142D2B]/16 rounded-full"
            >
              <button
                ref={monthlyBtnRef}
                type="button"
                role="radio"
                aria-checked={billingPeriod === 'monthly'}
                tabIndex={billingPeriod === 'monthly' ? 0 : -1}
                onClick={() => handleBillingChange('monthly')}
                onKeyDown={handleToggleKeyDown}
                className={`min-h-[40px] px-5 py-2 text-[14px] font-medium rounded-full transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0 ${
                  billingPeriod === 'monthly'
                    ? 'bg-[#195451] text-[#FFFAF6] shadow-xs'
                    : 'text-[#142D2B] hover:text-[#195451]'
                }`}
              >
                Monthly
              </button>
              <button
                ref={annualBtnRef}
                type="button"
                role="radio"
                aria-checked={billingPeriod === 'annual'}
                tabIndex={billingPeriod === 'annual' ? 0 : -1}
                onClick={() => handleBillingChange('annual')}
                onKeyDown={handleToggleKeyDown}
                className={`min-h-[40px] px-5 py-2 text-[14px] font-medium rounded-full transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-2 ${
                  billingPeriod === 'annual'
                    ? 'bg-[#195451] text-[#FFFAF6] shadow-xs'
                    : 'text-[#142D2B] hover:text-[#195451]'
                }`}
              >
                <span>Annual</span>
                <span
                  className={`text-[12px] font-medium ${
                    billingPeriod === 'annual' ? 'text-[#F3ECDF]' : 'text-[#9E3929]'
                  }`}
                >
                  2 months free
                </span>
              </button>
            </div>
            <p className="text-[12px] text-[#3B5754]">
              {billingPeriod === 'annual'
                ? 'Showing full annual charge in PHP.'
                : 'Switch to Annual to save up to ₱1,398/year.'}
            </p>
          </div>
        </div>

        {/* Screen-reader live region announcing billing period changes */}
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          data-testid="billing-announcement"
          className="sr-only"
        >
          {billingAnnouncement}
        </div>

        {/* Proposed Early Access Context Line (clean, quiet, unboxed) */}
        <div className="mb-8 pb-5 border-b border-[#142D2B]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px] text-[#3B5754]">
          <p>{EARLY_ACCESS_PROPOSED_NOTICE}</p>
          <span className="font-medium text-[#195451] whitespace-nowrap shrink-0">
            Early Access active · ₱0 today
          </span>
        </div>

        {/* 3 Subscription Cards — Side-by-Side on Desktop, Stacked on Mobile */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {SUBSCRIPTION_PACKAGES.map((pkg, idx) => (
            <SubscriptionCard
              key={pkg.id}
              pkg={pkg}
              billingPeriod={billingPeriod}
              reducedMotion={reducedMotion}
              revealStyle={cardRevealStyle(idx)}
              ctaDestination={ctaDestination}
              isSignedIn={isSignedIn}
            />
          ))}
        </div>

        {/* Event Pass — Separate Horizontal Ticket-Style Panel Beneath the Three Cards */}
        <article
          data-testid="pricing-card-event-pass"
          aria-label="Event Pass one-time gallery package"
          style={cardRevealStyle(3)}
          className="relative mt-7 bg-[#FAF6EE] border border-[#195451]/30 rounded-2xl transition-[opacity,transform] duration-300 ease-out overflow-hidden"
        >
          {/* Subtle Ticket Cutout Notches along the desktop perforation line */}
          <span
            aria-hidden="true"
            className="hidden lg:block absolute top-0 left-[41.666%] -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#F3ECDF] border border-[#195451]/30"
          />
          <span
            aria-hidden="true"
            className="hidden lg:block absolute bottom-0 left-[41.666%] -translate-x-1/2 translate-y-1/2 w-5 h-5 rounded-full bg-[#F3ECDF] border border-[#195451]/30"
          />

          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Ticket Stub (Left): Who it suits, One-Time Price + 60-Day Duration, Limits */}
            <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-dashed border-[#195451]/30 bg-[#FAF6EE]">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-[#195451]">
                    <Ticket className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="text-[12px] font-semibold tracking-[0.03em]">
                      One-time event add-on
                    </span>
                  </div>
                  <span className="text-[12px] font-medium text-[#9E3929] whitespace-nowrap">
                    No subscription required
                  </span>
                </div>

                {/* 1. Package name & who it suits */}
                <h3 className="mt-3 font-sans-display text-[24px] font-semibold tracking-[-0.02em] text-[#142D2B]">
                  {EVENT_PASS_PACKAGE.name}
                </h3>
                <p className="mt-1.5 text-[14px] leading-[1.6] text-[#3B5754]">
                  {EVENT_PASS_PACKAGE.whoItSuits}
                </p>

                {/* 2 & 3. One-time price with 60-day duration directly beside it (never changes with billing toggle) */}
                <div className="mt-6 pt-5 border-t border-[#142D2B]/10">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <span
                      data-testid="event-pass-price"
                      className="font-sans text-[38px] sm:text-[42px] font-semibold leading-none tracking-[-0.03em] text-[#142D2B] tabular-nums shrink-0"
                    >
                      {eventPassDisplay.primaryPrice}
                    </span>
                    <div className="pl-4 border-l border-[#142D2B]/16 space-y-0.5">
                      <p
                        data-testid="event-pass-duration"
                        className="text-[14px] font-semibold leading-tight text-[#9E3929]"
                      >
                        {EVENT_PASS_PACKAGE.durationLabel}
                      </p>
                      <p className="text-[13px] leading-tight text-[#3B5754]">
                        {eventPassDisplay.billingPeriodLabel}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* 4 & 5. Active gallery limit & seats */}
              <div className="mt-6 pt-4 border-t border-[#142D2B]/10 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-medium text-[#142D2B]">
                <span>{EVENT_PASS_PACKAGE.activeGalleriesLabel}</span>
                <span aria-hidden="true" className="text-[#142D2B]/35">
                  ·
                </span>
                <span>{EVENT_PASS_PACKAGE.seatsLabel}</span>
              </div>
            </div>

            {/* Ticket Main Body (Right): Freelancer tools applied, expiry archive note, example */}
            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6 bg-[#FAF6EE]">
              <div>
                <p className="text-[13px] font-semibold text-[#195451]">
                  {EVENT_PASS_PACKAGE.featuresLeadIn}
                </p>
                <ul className="mt-3.5 space-y-2.5 text-[14px] leading-[1.6] text-[#142D2B]">
                  {EVENT_PASS_PACKAGE.distinguishingFeatures.map((feat) => (
                    <li key={feat.label} className="flex items-start gap-2.5">
                      <Check
                        className="w-4 h-4 text-[#B84634] shrink-0 mt-1"
                        aria-hidden="true"
                      />
                      <FeatureLabel item={feat} />
                    </li>
                  ))}
                </ul>

                {EVENT_PASS_PACKAGE.lifecycleNote && (
                  <p className="mt-4 text-[13px] leading-[1.6] text-[#3B5754]">
                    {EVENT_PASS_PACKAGE.lifecycleNote}
                  </p>
                )}
              </div>

              {/* 7. Short Example */}
              <div className="pt-5 border-t border-[#142D2B]/10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="max-w-xl">
                  <p className="text-[12px] font-semibold text-[#195451]">Example</p>
                  <p className="mt-1 text-[13px] leading-[1.6] text-[#3B5754]">
                    {EVENT_PASS_PACKAGE.example}
                  </p>
                </div>
                <span className="text-[12px] font-medium text-[#3B5754] whitespace-nowrap shrink-0">
                  Proposed add-on · Planned
                </span>
              </div>
            </div>
          </div>
        </article>

        {/* Active Gallery One-Sentence Definition */}
        <p
          data-testid="active-gallery-definition"
          className="mt-6 text-[13px] sm:text-[14px] leading-[1.6] text-[#3B5754] text-center max-w-2xl mx-auto"
        >
          {ACTIVE_GALLERY_DEFINITION}
        </p>

        {/* Expandable "Compare features by task" Disclosure */}
        <div className="mt-10 border-t border-[#142D2B]/14 pt-8">
          <div className="flex justify-center">
            <button
              type="button"
              data-testid="compare-features-toggle"
              aria-expanded={comparisonOpen}
              aria-controls="pricing-task-comparison"
              onClick={() => setComparisonOpen((prev) => !prev)}
              className="min-h-[46px] inline-flex items-center gap-2.5 px-6 py-2.5 text-[14px] font-medium text-[#142D2B] bg-[#FAF6EE] border border-[#142D2B]/20 rounded-full hover:border-[#195451] hover:text-[#195451] transition-colors duration-200 cursor-pointer whitespace-nowrap"
            >
              <span>Compare features by task</span>
              <ChevronDown
                className={`w-4 h-4 text-[#195451] transition-transform duration-200 ${
                  comparisonOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>
          </div>

          {/* Smooth CSS Grid Expand/Collapse Container */}
          <div
            id="pricing-task-comparison"
            data-testid="pricing-task-comparison"
            aria-hidden={!comparisonOpen}
            className={`scroll-mt-24 grid transition-[grid-template-rows,opacity] ${
              reducedMotion ? 'duration-0' : 'duration-250 ease-out'
            } ${comparisonOpen ? 'grid-rows-[1fr] opacity-100 mt-8' : 'grid-rows-[0fr] opacity-0 mt-0'}`}
          >
            <div className="overflow-hidden">
              <div className="bg-[#FAF6EE] border border-[#142D2B]/14 rounded-2xl overflow-hidden">
                {/* Single explanation for Event Pass + Planned note */}
                <div className="px-5 sm:px-8 py-4 bg-[#195451] text-[#FFFAF6] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px]">
                  <p className="font-medium">{EVENT_PASS_COMPARISON_NOTE}</p>
                  <p className="text-[#E3DDD3] whitespace-nowrap shrink-0">
                    Items marked (Planned) roll out after Early Access
                  </p>
                </div>

                {/* Desktop Table Layout (>= md) */}
                <div className="hidden md:block">
                  <div
                    role="table"
                    aria-label="Package comparison grouped by photography task"
                    className="w-full"
                  >
                    <div
                      role="row"
                      className="grid grid-cols-12 border-b border-[#142D2B]/14 bg-[#F3ECDF]/65 text-[13px] font-semibold text-[#142D2B]"
                    >
                      <div role="columnheader" className="col-span-3 px-6 py-4">
                        Photography task
                      </div>
                      <div
                        role="columnheader"
                        className="col-span-3 px-6 py-4 border-l border-[#142D2B]/10"
                      >
                        Free includes
                      </div>
                      <div
                        role="columnheader"
                        className="col-span-3 px-6 py-4 border-l border-[#142D2B]/10 text-[#195451]"
                      >
                        Freelancer adds
                      </div>
                      <div
                        role="columnheader"
                        className="col-span-3 px-6 py-4 border-l border-[#142D2B]/10"
                      >
                        Studio adds
                      </div>
                    </div>

                    {FEATURE_COMPARISON_BY_TASK.map((row, rowIdx) => (
                      <div
                        key={row.id}
                        role="row"
                        className={`grid grid-cols-12 text-[13px] leading-[1.6] ${
                          rowIdx > 0 ? 'border-t border-[#142D2B]/12' : ''
                        }`}
                      >
                        <div role="rowheader" className="col-span-3 px-6 py-6">
                          <p className="text-[15px] font-semibold text-[#142D2B]">
                            {row.taskTitle}
                          </p>
                          <p className="mt-1.5 text-[13px] text-[#3B5754]">{row.taskSummary}</p>
                        </div>

                        <div
                          role="cell"
                          className="col-span-3 px-6 py-6 border-l border-[#142D2B]/10 text-[#142D2B]"
                        >
                          <ul className="space-y-2">
                            {row.freeIncludes.map((feat) => (
                              <li key={feat.label} className="flex items-start gap-2">
                                <Check
                                  className="w-3.5 h-3.5 text-[#195451] shrink-0 mt-1"
                                  aria-hidden="true"
                                />
                                <FeatureLabel item={feat} />
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div
                          role="cell"
                          className="col-span-3 px-6 py-6 border-l border-[#142D2B]/10 bg-[#195451]/[0.04] text-[#142D2B]"
                        >
                          <ul className="space-y-2">
                            {row.freelancerAdds.map((feat) => (
                              <li key={feat.label} className="flex items-start gap-2">
                                <Check
                                  className="w-3.5 h-3.5 text-[#B84634] shrink-0 mt-1"
                                  aria-hidden="true"
                                />
                                <FeatureLabel item={feat} />
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div
                          role="cell"
                          className="col-span-3 px-6 py-6 border-l border-[#142D2B]/10 text-[#142D2B]"
                        >
                          <ul className="space-y-2">
                            {row.studioAdds.map((feat) => (
                              <li key={feat.label} className="flex items-start gap-2">
                                <Check
                                  className="w-3.5 h-3.5 text-[#195451] shrink-0 mt-1"
                                  aria-hidden="true"
                                />
                                <FeatureLabel item={feat} />
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Mobile Stacked Layout (< md) — Zero Horizontal Scroll */}
                <div className="md:hidden divide-y divide-[#142D2B]/14">
                  {FEATURE_COMPARISON_BY_TASK.map((row) => (
                    <div key={row.id} className="p-5 space-y-5">
                      <div>
                        <h3 className="text-[16px] font-semibold text-[#142D2B]">
                          {row.taskTitle}
                        </h3>
                        <p className="mt-1 text-[13px] leading-[1.55] text-[#3B5754]">
                          {row.taskSummary}
                        </p>
                      </div>

                      <div className="space-y-4">
                        <div>
                          <p className="text-[12px] font-semibold text-[#142D2B] mb-2">
                            Free includes
                          </p>
                          <ul className="space-y-1.5 text-[13px] leading-[1.55] text-[#3B5754]">
                            {row.freeIncludes.map((feat) => (
                              <li key={feat.label} className="flex items-start gap-2">
                                <Check
                                  className="w-3.5 h-3.5 text-[#195451] shrink-0 mt-1"
                                  aria-hidden="true"
                                />
                                <FeatureLabel item={feat} />
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="pt-3.5 border-t border-[#142D2B]/10">
                          <p className="text-[12px] font-semibold text-[#195451] mb-2">
                            Freelancer adds
                          </p>
                          <ul className="space-y-1.5 text-[13px] leading-[1.55] text-[#142D2B]">
                            {row.freelancerAdds.map((feat) => (
                              <li key={feat.label} className="flex items-start gap-2">
                                <Check
                                  className="w-3.5 h-3.5 text-[#B84634] shrink-0 mt-1"
                                  aria-hidden="true"
                                />
                                <FeatureLabel item={feat} />
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="pt-3.5 border-t border-[#142D2B]/10">
                          <p className="text-[12px] font-semibold text-[#142D2B] mb-2">
                            Studio adds
                          </p>
                          <ul className="space-y-1.5 text-[13px] leading-[1.55] text-[#3B5754]">
                            {row.studioAdds.map((feat) => (
                              <li key={feat.label} className="flex items-start gap-2">
                                <Check
                                  className="w-3.5 h-3.5 text-[#195451] shrink-0 mt-1"
                                  aria-hidden="true"
                                />
                                <FeatureLabel item={feat} />
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

interface SubscriptionCardProps {
  pkg: PackageCardConfig;
  billingPeriod: BillingPeriod;
  reducedMotion: boolean;
  revealStyle: React.CSSProperties;
  ctaDestination: string;
  isSignedIn: boolean;
}

function SubscriptionCard({
  pkg,
  billingPeriod,
  reducedMotion,
  revealStyle,
  ctaDestination,
  isSignedIn,
}: SubscriptionCardProps) {
  const isTeal = pkg.surface === 'teal';
  const display = getPackageDisplayPrice(pkg, billingPeriod);
  const priceSwapClass =
    !reducedMotion && display.variesByBillingPeriod ? 'pg-price-swap' : '';

  return (
    <article
      data-testid={`pricing-card-${pkg.id}`}
      style={revealStyle}
      className={`rounded-2xl p-7 sm:p-8 flex flex-col justify-between transition-[opacity,transform] duration-300 ease-out ${
        isTeal
          ? 'bg-[#195451] text-[#FFFAF6] border border-[#195451] shadow-md shadow-[#142D2B]/14'
          : 'bg-[#FAF6EE] text-[#142D2B] border border-[#142D2B]/14'
      }`}
    >
      <div>
        {/* 1. Package name & who it suits */}
        <div className="min-h-[82px]">
          <div className="flex items-baseline justify-between gap-2">
            <h3
              className={`font-sans-display text-[22px] font-semibold tracking-[-0.02em] ${
                isTeal ? 'text-[#FFFAF6]' : 'text-[#142D2B]'
              }`}
            >
              {pkg.name}
            </h3>
            {pkg.emphasisNote && (
              <span
                className={`text-[12px] font-medium whitespace-nowrap ${
                  isTeal ? 'text-[#F3ECDF]' : 'text-[#9E3929]'
                }`}
              >
                {pkg.emphasisNote}
              </span>
            )}
          </div>
          <p
            className={`mt-2 text-[14px] leading-[1.55] ${
              isTeal ? 'text-[#E3DDD3]' : 'text-[#3B5754]'
            }`}
          >
            {pkg.whoItSuits}
          </p>
        </div>

        {/* 2 & 3. Price & Billing period (fixed min-height keeps all cards aligned during toggle) */}
        <div
          className={`mt-6 pt-5 border-t min-h-[112px] ${
            isTeal ? 'border-[#FFFAF6]/16' : 'border-[#142D2B]/10'
          }`}
        >
          <div
            key={display.variesByBillingPeriod ? billingPeriod : 'static'}
            className={priceSwapClass}
          >
            <div className="flex items-baseline gap-1">
              <span
                data-testid={`price-value-${pkg.id}`}
                className={`font-sans text-[38px] sm:text-[42px] font-semibold leading-none tracking-[-0.03em] tabular-nums ${
                  isTeal ? 'text-[#FFFAF6]' : 'text-[#142D2B]'
                }`}
              >
                {display.primaryPrice}
              </span>
              {display.unitSuffix && (
                <span
                  data-testid={`price-unit-${pkg.id}`}
                  className={`font-sans text-[15px] font-medium ${
                    isTeal ? 'text-[#E3DDD3]' : 'text-[#3B5754]'
                  }`}
                >
                  {display.unitSuffix}
                </span>
              )}
            </div>

            <p
              className={`mt-2 text-[13px] ${
                isTeal ? 'text-[#E3DDD3]' : 'text-[#3B5754]'
              }`}
            >
              {display.billingPeriodLabel}
            </p>

            {display.savingsText ? (
              <p
                data-testid={`price-savings-${pkg.id}`}
                className={`mt-1.5 text-[13px] font-semibold ${
                  isTeal ? 'text-[#F3ECDF] underline decoration-[#B84634] decoration-2 underline-offset-4' : 'text-[#9E3929]'
                }`}
              >
                {display.savingsText}
              </p>
            ) : display.secondaryContext ? (
              <p
                className={`mt-1.5 text-[12px] tabular-nums ${
                  isTeal ? 'text-[#E3DDD3]/80' : 'text-[#3B5754]/85'
                }`}
              >
                {display.secondaryContext}
              </p>
            ) : null}
          </div>
        </div>

        {/* 4 & 5. Active gallery limit & seats */}
        <dl
          className={`mt-5 py-4 border-y grid grid-cols-2 gap-3 text-[13px] ${
            isTeal ? 'border-[#FFFAF6]/16' : 'border-[#142D2B]/10'
          }`}
        >
          <div>
            <dt className={`text-[11px] ${isTeal ? 'text-[#E3DDD3]/80' : 'text-[#3B5754]'}`}>
              Active galleries
            </dt>
            <dd
              className={`mt-0.5 font-semibold tabular-nums ${
                isTeal ? 'text-[#FFFAF6]' : 'text-[#142D2B]'
              }`}
            >
              {pkg.activeGalleriesLabel}
            </dd>
          </div>
          <div>
            <dt className={`text-[11px] ${isTeal ? 'text-[#E3DDD3]/80' : 'text-[#3B5754]'}`}>
              Seats
            </dt>
            <dd
              className={`mt-0.5 font-semibold ${
                isTeal ? 'text-[#FFFAF6]' : 'text-[#142D2B]'
              }`}
            >
              {pkg.seatsLabel}
            </dd>
          </div>
        </dl>

        {/* 6. Three distinguishing features */}
        <div className="mt-5">
          {pkg.featuresLeadIn && (
            <p
              className={`text-[12px] font-semibold mb-3 ${
                isTeal ? 'text-[#F3ECDF]' : 'text-[#195451]'
              }`}
            >
              {pkg.featuresLeadIn}
            </p>
          )}
          <ul
            className={`space-y-3 text-[14px] leading-[1.58] ${
              isTeal ? 'text-[#FFFAF6]/95' : 'text-[#142D2B]'
            }`}
          >
            {pkg.distinguishingFeatures.map((feat) => (
              <li key={feat.label} className="flex items-start gap-2.5">
                <Check
                  className={`w-4 h-4 shrink-0 mt-1 ${
                    isTeal ? 'text-[#F3ECDF]' : 'text-[#B84634]'
                  }`}
                  aria-hidden="true"
                />
                <FeatureLabel item={feat} onTeal={isTeal} />
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* 7. One short example + Informational Early Access CTA */}
      <div className="mt-7 pt-5 border-t border-current/12 space-y-5">
        <div>
          <p
            className={`text-[12px] font-semibold ${
              isTeal ? 'text-[#F3ECDF]' : 'text-[#195451]'
            }`}
          >
            Example
          </p>
          <p
            className={`mt-1.5 text-[13px] leading-[1.6] ${
              isTeal ? 'text-[#E3DDD3]' : 'text-[#3B5754]'
            }`}
          >
            {pkg.example}
          </p>
        </div>

        <Link
          to={ctaDestination}
          className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 text-[14px] font-medium rounded-full transition-colors duration-200 whitespace-nowrap ${
            isTeal
              ? 'bg-[#B84634] text-[#FFFAF6] hover:bg-[#9E3929] focus-visible:outline-[#FFFAF6]'
              : 'border border-[#195451]/35 text-[#142D2B] hover:border-[#195451] hover:bg-[#195451] hover:text-[#FFFAF6]'
          }`}
        >
          <span>{isSignedIn ? 'Open your dashboard' : pkg.ctaLabel}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
