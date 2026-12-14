import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, Ticket } from 'lucide-react';
import {
  ACTIVE_GALLERY_DEFINITION,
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
import { SHOW_PUBLIC_PRICING } from '../config/publicSiteFlags';

interface PricingSectionProps {
  reducedMotion: boolean;
  isSignedIn: boolean;
  showPublicPricing?: boolean;
}

function FeatureLabel({ item }: { item: FeatureItem }) {
  return (
    <span>
      {item.label}
      {item.planned && (
        <>
          {' '}
          <span className="text-[11px] font-medium text-[#747480]">(Planned)</span>
        </>
      )}
    </span>
  );
}

export function PricingSection({
  reducedMotion,
  isSignedIn,
  showPublicPricing = SHOW_PUBLIC_PRICING,
}: PricingSectionProps) {
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>('monthly');
  const [billingAnnouncement, setBillingAnnouncement] = useState<string>('');
  const [comparisonOpen, setComparisonOpen] = useState<boolean>(false);

  const sectionRef = useRef<HTMLElement | null>(null);
  const monthlyBtnRef = useRef<HTMLButtonElement | null>(null);
  const annualBtnRef = useRef<HTMLButtonElement | null>(null);

  const sectionVisible = useRevealOnce(sectionRef, reducedMotion);
  const referenceDate = useMemo(() => new Date(), []);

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
        transitionDelay: reducedMotion ? '0ms' : `${idx * 60}ms`,
      };
    }
    return {
      opacity: 0,
      transform: 'translate3d(0, 10px, 0)',
    };
  };

  const eventPassDisplay = getPackageDisplayPrice(EVENT_PASS_PACKAGE, billingPeriod, referenceDate);
  const startDestination = isSignedIn ? '/dashboard' : '/register';

  if (!showPublicPricing) {
    return (
      <section
        id="pricing"
        ref={sectionRef}
        data-testid="public-beta-section"
        aria-labelledby="public-beta-heading"
        className="scroll-mt-24 bg-white text-[#111114] py-20 sm:py-28 px-5 sm:px-8 border-t border-[#E7E5EF]"
      >
        <div className="max-w-[920px] mx-auto">
          <div
            style={cardRevealStyle(0)}
            className="rounded-2xl bg-[#FAF9FF] border border-[#E7E5EF] px-6 py-12 sm:px-12 sm:py-16 text-center transition-[opacity,transform] duration-300 ease-out"
          >
            <h2
              id="public-beta-heading"
              className="text-[clamp(2.125rem,4vw,3.5rem)] font-bold leading-[1.06] tracking-[-0.045em] text-[#111114]"
            >
              Free during Public Beta.
            </h2>
            <p className="mt-4 text-[16px] sm:text-[18px] leading-[1.6] text-[#53535F] max-w-[600px] mx-auto">
              Create beautiful client galleries using your existing Google Drive folders. Explore
              Piclaya, share your feedback, and help us improve the experience.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3">
              <Link
                to={startDestination}
                data-testid="cta-public-beta"
                className="min-h-[48px] inline-flex items-center justify-center gap-2 px-7 py-3 rounded-[12px] bg-[#7020F8] text-white text-[15px] font-semibold shadow-[0_8px_24px_rgba(112,32,248,0.24)] hover:bg-[#5814D4] transition-colors duration-150 whitespace-nowrap"
              >
                <span>{isSignedIn ? 'Open dashboard' : 'Join the Free Beta'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <p className="text-[13px] font-normal text-[#747480]">
                No payment or credit card required.
              </p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id="pricing"
      ref={sectionRef}
      data-testid="pricing-section"
      aria-labelledby="pricing-heading"
      className="scroll-mt-24 bg-white text-[#111114] py-20 sm:py-28 px-5 sm:px-8 border-t border-[#E7E5EF]"
    >
      <div className="max-w-[1220px] mx-auto">
        {/* Section Header + Billing Toggle */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-[640px]">
            <h2
              id="pricing-heading"
              className="text-[clamp(2.125rem,4vw,3.5rem)] font-bold leading-[1.06] tracking-[-0.045em] text-[#111114]"
            >
              Simple pricing for every shoot.
            </h2>
            <p className="mt-4 text-[16px] sm:text-[17px] leading-[1.6] text-[#53535F]">
              Start free and choose a plan that fits the way you work when paid plans launch.
            </p>
          </div>

          {/* Keyboard-accessible Monthly / Annual Segmented Toggle */}
          <div className="flex flex-col items-start lg:items-end gap-2 shrink-0">
            <div
              role="radiogroup"
              aria-label="Billing period"
              data-testid="billing-toggle"
              className="inline-flex items-center p-1 bg-[#FAF9FF] border border-[#E7E5EF] rounded-[12px]"
            >
              <button
                ref={monthlyBtnRef}
                type="button"
                role="radio"
                aria-checked={billingPeriod === 'monthly'}
                tabIndex={billingPeriod === 'monthly' ? 0 : -1}
                onClick={() => handleBillingChange('monthly')}
                onKeyDown={handleToggleKeyDown}
                className={`min-h-[38px] px-4 py-1.5 text-[14px] font-medium rounded-[9px] transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                  billingPeriod === 'monthly'
                    ? 'bg-[#111114] text-white shadow-xs'
                    : 'text-[#53535F] hover:text-[#111114]'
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
                className={`min-h-[38px] px-4 py-1.5 text-[14px] font-medium rounded-[9px] transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-2 ${
                  billingPeriod === 'annual'
                    ? 'bg-[#111114] text-white shadow-xs'
                    : 'text-[#53535F] hover:text-[#111114]'
                }`}
              >
                <span>Annual</span>
                <span
                  className={`text-[12px] font-semibold ${
                    billingPeriod === 'annual' ? 'text-[#C4A6FF]' : 'text-[#7020F8]'
                  }`}
                >
                  2 months free
                </span>
              </button>
            </div>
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

        {/* Clear Early Access Notice */}
        <div className="mt-8 mb-8 rounded-2xl bg-[#F4EFFF]/80 border border-[#7020F8]/18 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[14px]">
          <p className="font-medium text-[#111114]">
            All available features are free during early access. No payment is required today.
          </p>
          <span className="text-[13px] text-[#53535F] whitespace-nowrap shrink-0">
            Prepaid PHP · Manual renewal
          </span>
        </div>

        {/* 3 Subscription Cards — Clean Light Palette with Freelancer Visually Emphasized */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {SUBSCRIPTION_PACKAGES.map((pkg, idx) => (
            <SubscriptionCard
              key={pkg.id}
              pkg={pkg}
              billingPeriod={billingPeriod}
              referenceDate={referenceDate}
              reducedMotion={reducedMotion}
              revealStyle={cardRevealStyle(idx)}
              ctaDestination={startDestination}
              isSignedIn={isSignedIn}
            />
          ))}
        </div>

        {/* Event Pass — Separate Horizontal Panel Beneath the Three Cards */}
        <article
          data-testid="pricing-card-event-pass"
          aria-label="Event Pass one-time gallery package"
          style={cardRevealStyle(3)}
          className="mt-6 rounded-2xl bg-[#FAF9FF] border border-[#E7E5EF] transition-[opacity,transform] duration-300 ease-out overflow-hidden"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left Summary */}
            <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#E7E5EF]">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-[#7020F8]">
                    <Ticket className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="text-[12px] font-semibold tracking-[0.02em]">
                      One-time add-on
                    </span>
                  </div>
                  <span className="text-[12px] font-medium text-[#747480] whitespace-nowrap">
                    No subscription
                  </span>
                </div>

                <h3 className="mt-3 text-[24px] font-bold tracking-[-0.03em] text-[#111114]">
                  {EVENT_PASS_PACKAGE.name}
                </h3>
                <p className="mt-1.5 text-[14px] leading-[1.6] text-[#53535F]">
                  {EVENT_PASS_PACKAGE.whoItSuits}
                </p>

                <div className="mt-6 pt-5 border-t border-[#E7E5EF]">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <span
                      data-testid="event-pass-price"
                      className="text-[36px] sm:text-[40px] font-bold leading-none tracking-[-0.04em] text-[#111114] tabular-nums shrink-0"
                    >
                      {eventPassDisplay.primaryPrice}
                    </span>
                    <div className="pl-4 border-l border-[#E7E5EF] space-y-0.5">
                      <p
                        data-testid="event-pass-duration"
                        className="text-[14px] font-semibold leading-tight text-[#7020F8]"
                      >
                        {EVENT_PASS_PACKAGE.durationLabel}
                      </p>
                      <p className="text-[13px] leading-tight text-[#53535F]">
                        per event · one-time
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-[#E7E5EF] flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-medium text-[#111114]">
                <span>{EVENT_PASS_PACKAGE.activeGalleriesLabel}</span>
                <span aria-hidden="true" className="text-[#747480]">
                  ·
                </span>
                <span>{EVENT_PASS_PACKAGE.seatsLabel}</span>
              </div>
            </div>

            {/* Right Features + Start Free CTA */}
            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6 bg-white">
              <div>
                <p className="text-[13px] font-semibold text-[#111114]">
                  {EVENT_PASS_PACKAGE.featuresLeadIn}
                </p>
                <ul className="mt-3.5 space-y-2.5 text-[14px] leading-[1.6] text-[#111114]">
                  {EVENT_PASS_PACKAGE.distinguishingFeatures.map((feat) => (
                    <li key={feat.label} className="flex items-start gap-2.5">
                      <Check
                        className="w-4 h-4 text-[#7020F8] shrink-0 mt-1"
                        aria-hidden="true"
                      />
                      <FeatureLabel item={feat} />
                    </li>
                  ))}
                </ul>

                {EVENT_PASS_PACKAGE.lifecycleNote && (
                  <p className="mt-4 text-[13px] leading-[1.6] text-[#53535F]">
                    {EVENT_PASS_PACKAGE.lifecycleNote}
                  </p>
                )}
              </div>

              <div className="pt-5 border-t border-[#E7E5EF] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-[13px] leading-[1.6] text-[#53535F] max-w-md">
                  {EVENT_PASS_PACKAGE.example}
                </p>
                <Link
                  to={startDestination}
                  data-testid="cta-event-pass"
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-[14px] font-semibold rounded-[10px] bg-[#111114] text-white hover:bg-[#23232A] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{isSignedIn ? 'Open dashboard' : 'Start free in early access'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </article>

        {/* Active Gallery One-Sentence Definition */}
        <p
          data-testid="active-gallery-definition"
          className="mt-6 text-[13px] sm:text-[14px] leading-[1.6] text-[#53535F] text-center max-w-2xl mx-auto"
        >
          {ACTIVE_GALLERY_DEFINITION}
        </p>

        {/* Expandable "Compare features by task" Disclosure */}
        <div className="mt-10 border-t border-[#E7E5EF] pt-8">
          <div className="flex justify-center">
            <button
              type="button"
              data-testid="compare-features-toggle"
              aria-expanded={comparisonOpen}
              aria-controls="pricing-task-comparison"
              onClick={() => setComparisonOpen((prev) => !prev)}
              className="min-h-[44px] inline-flex items-center gap-2.5 px-5 py-2.5 text-[14px] font-medium text-[#111114] bg-white border border-[#E7E5EF] rounded-[10px] hover:border-[#7020F8]/50 hover:text-[#7020F8] transition-colors duration-150 cursor-pointer whitespace-nowrap"
            >
              <span>Compare features by task</span>
              <ChevronDown
                className={`w-4 h-4 text-[#7020F8] transition-transform duration-200 ${
                  comparisonOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>
          </div>

          <div
            id="pricing-task-comparison"
            data-testid="pricing-task-comparison"
            aria-hidden={!comparisonOpen}
            className={`scroll-mt-24 grid transition-[grid-template-rows,opacity] ${
              reducedMotion ? 'duration-0' : 'duration-250 ease-out'
            } ${comparisonOpen ? 'grid-rows-[1fr] opacity-100 mt-8' : 'grid-rows-[0fr] opacity-0 mt-0'}`}
          >
            <div className="overflow-hidden">
              <div className="bg-white border border-[#E7E5EF] rounded-2xl overflow-hidden">
                <div className="px-5 sm:px-7 py-4 bg-[#FAF9FF] border-b border-[#E7E5EF] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px]">
                  <p className="font-medium text-[#111114]">{EVENT_PASS_COMPARISON_NOTE}</p>
                  <p className="text-[#747480] whitespace-nowrap shrink-0">
                    Items marked (Planned) are on our roadmap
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
                      className="grid grid-cols-12 border-b border-[#E7E5EF] bg-[#FAF9FF]/60 text-[13px] font-semibold text-[#111114]"
                    >
                      <div role="columnheader" className="col-span-3 px-6 py-4">
                        Photography task
                      </div>
                      <div
                        role="columnheader"
                        className="col-span-3 px-6 py-4 border-l border-[#E7E5EF]"
                      >
                        Free includes
                      </div>
                      <div
                        role="columnheader"
                        className="col-span-3 px-6 py-4 border-l border-[#E7E5EF] text-[#7020F8]"
                      >
                        Freelancer adds
                      </div>
                      <div
                        role="columnheader"
                        className="col-span-3 px-6 py-4 border-l border-[#E7E5EF]"
                      >
                        Studio adds
                      </div>
                    </div>

                    {FEATURE_COMPARISON_BY_TASK.map((row, rowIdx) => (
                      <div
                        key={row.id}
                        role="row"
                        className={`grid grid-cols-12 text-[13px] leading-[1.6] ${
                          rowIdx > 0 ? 'border-t border-[#E7E5EF]' : ''
                        }`}
                      >
                        <div role="rowheader" className="col-span-3 px-6 py-6">
                          <p className="text-[15px] font-semibold text-[#111114]">
                            {row.taskTitle}
                          </p>
                          <p className="mt-1.5 text-[13px] text-[#53535F]">{row.taskSummary}</p>
                        </div>

                        <div
                          role="cell"
                          className="col-span-3 px-6 py-6 border-l border-[#E7E5EF] text-[#111114]"
                        >
                          <ul className="space-y-2">
                            {row.freeIncludes.map((feat) => (
                              <li key={feat.label} className="flex items-start gap-2">
                                <Check
                                  className="w-3.5 h-3.5 text-[#53535F] shrink-0 mt-1"
                                  aria-hidden="true"
                                />
                                <FeatureLabel item={feat} />
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div
                          role="cell"
                          className="col-span-3 px-6 py-6 border-l border-[#E7E5EF] bg-[#F4EFFF]/45 text-[#111114]"
                        >
                          <ul className="space-y-2">
                            {row.freelancerAdds.map((feat) => (
                              <li key={feat.label} className="flex items-start gap-2">
                                <Check
                                  className="w-3.5 h-3.5 text-[#7020F8] shrink-0 mt-1"
                                  aria-hidden="true"
                                />
                                <FeatureLabel item={feat} />
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div
                          role="cell"
                          className="col-span-3 px-6 py-6 border-l border-[#E7E5EF] text-[#111114]"
                        >
                          <ul className="space-y-2">
                            {row.studioAdds.map((feat) => (
                              <li key={feat.label} className="flex items-start gap-2">
                                <Check
                                  className="w-3.5 h-3.5 text-[#53535F] shrink-0 mt-1"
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

                {/* Mobile Stacked Layout (< md) */}
                <div className="md:hidden divide-y divide-[#E7E5EF]">
                  {FEATURE_COMPARISON_BY_TASK.map((row) => (
                    <div key={row.id} className="p-5 space-y-5">
                      <div>
                        <h3 className="text-[16px] font-semibold text-[#111114]">
                          {row.taskTitle}
                        </h3>
                        <p className="mt-1 text-[13px] leading-[1.55] text-[#53535F]">
                          {row.taskSummary}
                        </p>
                      </div>

                      <div className="space-y-4">
                        <div>
                          <p className="text-[12px] font-semibold text-[#111114] mb-2">
                            Free includes
                          </p>
                          <ul className="space-y-1.5 text-[13px] leading-[1.55] text-[#53535F]">
                            {row.freeIncludes.map((feat) => (
                              <li key={feat.label} className="flex items-start gap-2">
                                <Check
                                  className="w-3.5 h-3.5 text-[#53535F] shrink-0 mt-1"
                                  aria-hidden="true"
                                />
                                <FeatureLabel item={feat} />
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="pt-3.5 border-t border-[#E7E5EF]">
                          <p className="text-[12px] font-semibold text-[#7020F8] mb-2">
                            Freelancer adds
                          </p>
                          <ul className="space-y-1.5 text-[13px] leading-[1.55] text-[#111114]">
                            {row.freelancerAdds.map((feat) => (
                              <li key={feat.label} className="flex items-start gap-2">
                                <Check
                                  className="w-3.5 h-3.5 text-[#7020F8] shrink-0 mt-1"
                                  aria-hidden="true"
                                />
                                <FeatureLabel item={feat} />
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="pt-3.5 border-t border-[#E7E5EF]">
                          <p className="text-[12px] font-semibold text-[#111114] mb-2">
                            Studio adds
                          </p>
                          <ul className="space-y-1.5 text-[13px] leading-[1.55] text-[#53535F]">
                            {row.studioAdds.map((feat) => (
                              <li key={feat.label} className="flex items-start gap-2">
                                <Check
                                  className="w-3.5 h-3.5 text-[#53535F] shrink-0 mt-1"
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
  referenceDate: Date;
  reducedMotion: boolean;
  revealStyle: React.CSSProperties;
  ctaDestination: string;
  isSignedIn: boolean;
}

function SubscriptionCard({
  pkg,
  billingPeriod,
  referenceDate,
  reducedMotion,
  revealStyle,
  ctaDestination,
  isSignedIn,
}: SubscriptionCardProps) {
  const isFeatured = pkg.id === 'freelancer';
  const display = getPackageDisplayPrice(pkg, billingPeriod, referenceDate);
  const priceSwapClass =
    !reducedMotion && display.variesByBillingPeriod ? 'pg-price-swap' : '';

  const ctaText =
    pkg.id === 'studio'
      ? 'Planned — start free today'
      : isSignedIn
        ? 'Open dashboard'
        : pkg.id === 'free'
          ? 'Start free'
          : 'Try free in early access';

  return (
    <article
      data-testid={`pricing-card-${pkg.id}`}
      style={revealStyle}
      className={`rounded-2xl p-7 sm:p-8 flex flex-col justify-between transition-[opacity,transform] duration-300 ease-out ${
        isFeatured
          ? 'bg-[#FAF9FF] text-[#111114] border-2 border-[#7020F8] shadow-[0_18px_48px_rgba(112,32,248,0.10)]'
          : 'bg-white text-[#111114] border border-[#E7E5EF]'
      }`}
    >
      <div>
        {/* 1. Plan name & who it suits */}
        <div className="min-h-[82px]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[24px] font-bold leading-[1.1] tracking-[-0.03em] text-[#111114]">
              {pkg.name}
            </h3>
            {isFeatured ? (
              <span className="text-[12px] font-semibold text-[#7020F8] whitespace-nowrap">
                Popular choice
              </span>
            ) : pkg.id === 'studio' ? (
              <span className="text-[12px] font-medium text-[#747480] whitespace-nowrap">
                Planned
              </span>
            ) : null}
          </div>
          <p className="mt-2 text-[14px] leading-[1.55] text-[#53535F]">{pkg.whoItSuits}</p>
        </div>

        {/* 2 & 3. Price & Billing Period */}
        <div className="mt-6 pt-5 border-t border-[#E7E5EF] min-h-[116px]">
          <div
            key={display.variesByBillingPeriod ? billingPeriod : 'static'}
            className={priceSwapClass}
          >
            <div className="flex items-baseline gap-1">
              <span
                data-testid={`price-value-${pkg.id}`}
                className="text-[38px] sm:text-[42px] font-bold leading-none tracking-[-0.04em] text-[#111114] tabular-nums"
              >
                {display.primaryPrice}
              </span>
              {display.unitSuffix && (
                <span
                  data-testid={`price-unit-${pkg.id}`}
                  className="text-[15px] font-medium text-[#53535F]"
                >
                  {display.unitSuffix}
                </span>
              )}
            </div>

            <p className="mt-2 text-[13px] text-[#53535F]">
              {pkg.id === 'free'
                ? 'Free forever · no card needed'
                : billingPeriod === 'annual'
                  ? 'Prepaid annually · manual renewal'
                  : 'Prepaid monthly · manual renewal'}
            </p>

            {display.savingsText ? (
              <p
                data-testid={`price-savings-${pkg.id}`}
                className="mt-1.5 text-[13px] font-semibold text-[#7020F8]"
              >
                {display.savingsText}
              </p>
            ) : display.secondaryContext ? (
              <p className="mt-1.5 text-[12px] text-[#747480] tabular-nums">
                {display.secondaryContext}
              </p>
            ) : null}
          </div>
        </div>

        {/* 4 & 5. Active galleries & seats */}
        <dl className="mt-5 py-4 border-y border-[#E7E5EF] grid grid-cols-2 gap-3 text-[13px]">
          <div>
            <dt className="text-[11px] font-medium text-[#747480]">Active galleries</dt>
            <dd className="mt-0.5 font-semibold text-[#111114] tabular-nums">
              {pkg.activeGalleriesLabel}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium text-[#747480]">Seats</dt>
            <dd className="mt-0.5 font-semibold text-[#111114]">{pkg.seatsLabel}</dd>
          </div>
        </dl>

        {/* 6. Key features */}
        <div className="mt-5">
          {pkg.featuresLeadIn && (
            <p className="text-[12px] font-semibold text-[#111114] mb-3">{pkg.featuresLeadIn}</p>
          )}
          <ul className="space-y-3 text-[14px] leading-[1.58] text-[#111114]">
            {pkg.distinguishingFeatures.map((feat) => (
              <li key={feat.label} className="flex items-start gap-2.5">
                <Check
                  className={`w-4 h-4 shrink-0 mt-1 ${
                    isFeatured ? 'text-[#7020F8]' : 'text-[#53535F]'
                  }`}
                  aria-hidden="true"
                />
                <FeatureLabel item={feat} />
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* 7. Action */}
      <div className="mt-7 pt-5 border-t border-[#E7E5EF]">
        <Link
          to={ctaDestination}
          data-testid={`cta-${pkg.id}`}
          className={`w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 text-[14px] font-semibold rounded-[11px] transition-colors duration-150 whitespace-nowrap ${
            isFeatured
              ? 'bg-[#7020F8] text-white hover:bg-[#5814D4] shadow-[0_6px_18px_rgba(112,32,248,0.22)]'
              : 'bg-white border border-[#E7E5EF] text-[#111114] hover:border-[#111114]/35 hover:bg-[#FAF9FF]'
          }`}
        >
          <span>{ctaText}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
