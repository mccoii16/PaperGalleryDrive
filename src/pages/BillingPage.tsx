import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Ticket,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ROLLOUT_POLICY,
  SERVER_PLAN_CATALOG,
  calculateAnnualSavings,
  calculatePrepaidAccessEndDate,
  formatAccessEndDate,
  formatPhp,
  resolvePrepaidOffer,
} from '../../shared/planCatalog';
import type { BillingOrder, CheckoutBillingPeriod } from '../types/gallery';
import { isSafeInternalPath } from '../utils/galleryUtils';

export function BillingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    billing,
    galleries,
    refreshBilling,
    startBillingCheckout,
    reconcileBillingOrder,
    cancelBillingOrder,
    pushToast,
  } = useApp();

  const initialPeriod = searchParams.get('period') === 'annual' ? 'annual' : 'monthly';
  const initialGalleryParam = searchParams.get('galleryId') || '';

  const [freelancerPeriod, setFreelancerPeriod] = useState<'monthly' | 'annual'>(initialPeriod);
  const [selectedEventGalleryId, setSelectedEventGalleryId] = useState<string>(initialGalleryParam);
  const [startingTarget, setStartingTarget] = useState<'freelancer' | 'event-pass' | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  // Post-checkout confirmation state
  const [confirmState, setConfirmState] = useState<{
    status: 'idle' | 'confirming' | 'paid' | 'pending' | 'canceled' | 'failed';
    order: BillingOrder | null;
    message: string;
    returnTo: string | null;
  }>({
    status: 'idle',
    order: null,
    message: '',
    returnTo: null,
  });

  const handledReturnKeyRef = useRef<string | null>(null);

  useEffect(() => {
    document.title = 'Billing & Packages · Piclaya';
    void refreshBilling();
  }, [refreshBilling]);

  // Select a sensible default gallery for Event Pass if none selected
  const eligibleEventPassGalleries = useMemo(() => {
    const activePassIds = new Set((billing?.activeEventPasses || []).map((p) => p.galleryId));
    return galleries.filter((g) => !activePassIds.has(g.id));
  }, [galleries, billing]);

  useEffect(() => {
    if (!selectedEventGalleryId && eligibleEventPassGalleries.length > 0) {
      const draftFirst =
        eligibleEventPassGalleries.find((g) => g.status === 'draft') ||
        eligibleEventPassGalleries[0];
      if (draftFirst) setSelectedEventGalleryId(draftFirst.id);
    }
  }, [eligibleEventPassGalleries, selectedEventGalleryId]);

  const checkOrderPayment = useCallback(
    async (orderId: string, returnTo: string | null, silent = false) => {
      if (!silent) {
        setConfirmState((prev) => ({
          ...prev,
          status: 'confirming',
          message: 'Confirming payment with PayMongo…',
          returnTo,
        }));
      }
      try {
        const res = await reconcileBillingOrder(orderId);
        if (res.order.status === 'paid') {
          setConfirmState({
            status: 'paid',
            order: res.order,
            message:
              res.order.packageId === 'event-pass'
                ? `Event Pass activated through ${formatAccessEndDate(res.order.grantedAccessEndAt)}.`
                : `Freelancer activated through ${formatAccessEndDate(res.order.grantedAccessEndAt)}.`,
            returnTo,
          });
          return 'paid';
        }
        if (res.order.status === 'canceled') {
          setConfirmState({
            status: 'canceled',
            order: res.order,
            message: 'Checkout was canceled. Your current plan and galleries were not changed.',
            returnTo,
          });
          return 'canceled';
        }
        if (res.order.status === 'failed' || res.order.status === 'expired') {
          setConfirmState({
            status: 'failed',
            order: res.order,
            message: 'Payment did not complete. No access changes were made.',
            returnTo,
          });
          return 'failed';
        }
        setConfirmState({
          status: 'pending',
          order: res.order,
          message:
            res.message ||
            'Payment has not been confirmed by PayMongo yet. Access activates automatically once PayMongo confirms the payment.',
          returnTo,
        });
        return 'pending';
      } catch (err) {
        setConfirmState({
          status: 'failed',
          order: null,
          message:
            err instanceof Error ? err.message : 'Unable to confirm payment status right now.',
          returnTo,
        });
        return 'failed';
      }
    },
    [reconcileBillingOrder],
  );

  // Handle PayMongo redirect returns (?checkout=success|cancel&orderId=...)
  useEffect(() => {
    const checkoutParam = searchParams.get('checkout');
    const orderId = searchParams.get('orderId');
    const safeReturnTo = isSafeInternalPath(searchParams.get('returnTo'));

    if (!checkoutParam || !orderId) return;
    const key = `${checkoutParam}:${orderId}`;
    if (handledReturnKeyRef.current === key) return;
    handledReturnKeyRef.current = key;

    let cancelled = false;

    if (checkoutParam === 'cancel') {
      setConfirmState({
        status: 'confirming',
        order: null,
        message: 'Recording canceled checkout…',
        returnTo: safeReturnTo,
      });
      void cancelBillingOrder(orderId)
        .then((res) => {
          if (cancelled) return;
          setConfirmState({
            status: 'canceled',
            order: res.order,
            message:
              'Checkout canceled — your current plan, active galleries, and billing dates were not changed.',
            returnTo: safeReturnTo,
          });
        })
        .catch(() => {
          if (cancelled) return;
          setConfirmState({
            status: 'canceled',
            order: null,
            message: 'Checkout canceled — your current plan and galleries were not changed.',
            returnTo: safeReturnTo,
          });
        });
      return () => {
        cancelled = true;
      };
    }

    if (checkoutParam === 'success') {
      void (async () => {
        // Poll server reconciliation cleanly (never grant access from URL params alone)
        for (let attempt = 0; attempt < 4; attempt += 1) {
          if (cancelled) return;
          const result = await checkOrderPayment(orderId, safeReturnTo, attempt > 0);
          if (result !== 'pending') return;
          await new Promise((resolve) => window.setTimeout(resolve, 2500));
        }
      })();
      return () => {
        cancelled = true;
      };
    }
  }, [searchParams, cancelBillingOrder, checkOrderPayment]);

  const handleCheckout = async (
    packageId: 'freelancer' | 'event-pass',
    billingPeriod: CheckoutBillingPeriod,
  ) => {
    setCheckoutError(null);
    if (packageId === 'event-pass' && !selectedEventGalleryId) {
      setCheckoutError('Select a gallery below to bind your 60-day Event Pass.');
      return;
    }

    setStartingTarget(packageId);
    try {
      const safeReturnTo = isSafeInternalPath(searchParams.get('returnTo'));
      const returnPath =
        safeReturnTo ||
        (packageId === 'event-pass' && selectedEventGalleryId
          ? `/editor/${encodeURIComponent(selectedEventGalleryId)}?resumePublish=1`
          : '/dashboard');

      const result = await startBillingCheckout({
        packageId,
        billingPeriod,
        galleryId: packageId === 'event-pass' ? selectedEventGalleryId : undefined,
        returnPath,
      });
      window.location.assign(result.checkoutUrl);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to start PayMongo checkout.';
      setCheckoutError(msg);
      pushToast(msg, 'error');
      setStartingTarget(null);
    }
  };

  const now = new Date();
  const isRenewingFreelancerEarly = Boolean(
    billing?.effectivePlanId === 'freelancer' &&
      billing.paidThroughAt &&
      Date.parse(billing.paidThroughAt) > now.getTime(),
  );
  const freelancerBaseDate = isRenewingFreelancerEarly && billing?.paidThroughAt ? billing.paidThroughAt : now;
  const freelancerOffer = resolvePrepaidOffer('freelancer', freelancerPeriod)!;
  const freelancerEndPreview = formatAccessEndDate(
    calculatePrepaidAccessEndDate(freelancerBaseDate, freelancerPeriod),
  );
  const freelancerAnnualSavings = calculateAnnualSavings(
    SERVER_PLAN_CATALOG.freelancer.monthlyPricePhp,
    SERVER_PLAN_CATALOG.freelancer.annualPricePhp,
  );

  const eventPassOffer = resolvePrepaidOffer('event-pass', 'one_time_60d')!;
  const eventPassEndPreview = formatAccessEndDate(
    calculatePrepaidAccessEndDate(now, 'one_time_60d'),
  );

  const usageHeadline = billing
    ? billing.activeGalleriesLimit === null
      ? `${billing.effectivePlanName} · ${billing.activeGalleriesCount} active galleries`
      : `${billing.effectivePlanName} · ${billing.baseActiveGalleriesCount} of ${billing.activeGalleriesLimit} active galleries`
    : 'Free · 0 of 3 active galleries';

  const dismissReturnBanner = () => {
    setConfirmState({ status: 'idle', order: null, message: '', returnTo: null });
    const next = new URLSearchParams(searchParams);
    next.delete('checkout');
    next.delete('orderId');
    next.delete('returnTo');
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#191919]/10 dark:border-white/10">
        <div>
          <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] mb-1">
            Prepaid PHP Packages · Manual Renewal
          </p>
          <h1 className="font-editorial text-4xl font-medium">Billing &amp; Plan</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          {billing && (
            <span
              className={`px-3 py-1.5 border font-medium ${
                billing.billingMode === 'live'
                  ? 'border-[#195451]/30 bg-[#195451]/10 text-[#195451] dark:text-[#9FD1CD]'
                  : 'border-[#B84634]/35 bg-[#B84634]/10 text-[#9E3929] dark:text-[#F3B5A9]'
              }`}
            >
              PayMongo {billing.billingMode === 'live' ? 'Live mode' : 'Test mode'}
              {!billing.paymongoConfigured ? ' · Keys pending' : ''}
            </span>
          )}
          <Link
            to="/dashboard"
            className="px-3.5 py-1.5 border border-[#191919]/15 dark:border-white/15 hover:bg-[#191919]/5 dark:hover:bg-white/5"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>

      {/* Post-Checkout Confirmation Banner */}
      {confirmState.status !== 'idle' && (
        <section
          role="status"
          aria-live="polite"
          data-testid="checkout-status-banner"
          className={`p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            confirmState.status === 'paid'
              ? 'border-[#195451]/40 bg-[#195451]/10 text-[#142D2B] dark:text-[#F5F3EF]'
              : confirmState.status === 'confirming' || confirmState.status === 'pending'
                ? 'border-[#B84634]/35 bg-[#FAF6EE] dark:bg-[#1A1918] text-[#142D2B] dark:text-[#F5F3EF]'
                : 'border-[#191919]/20 dark:border-white/20 bg-white dark:bg-[#1A1918]'
          }`}
        >
          <div className="flex items-start gap-3">
            {confirmState.status === 'confirming' && (
              <Loader2 className="w-5 h-5 animate-spin text-[#195451] shrink-0 mt-0.5" />
            )}
            {confirmState.status === 'paid' && (
              <CheckCircle2 className="w-5 h-5 text-[#195451] shrink-0 mt-0.5" />
            )}
            {confirmState.status === 'pending' && (
              <Clock className="w-5 h-5 text-[#B84634] shrink-0 mt-0.5" />
            )}
            {(confirmState.status === 'canceled' || confirmState.status === 'failed') && (
              <XCircle className="w-5 h-5 text-[#6E6A67] shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <p className="text-sm font-semibold">
                {confirmState.status === 'confirming'
                  ? 'Confirming payment…'
                  : confirmState.status === 'paid'
                    ? 'Payment confirmed'
                    : confirmState.status === 'pending'
                      ? 'Awaiting PayMongo confirmation'
                      : confirmState.status === 'canceled'
                        ? 'Checkout canceled'
                        : 'Payment not completed'}
              </p>
              <p className="text-xs opacity-85 leading-relaxed">{confirmState.message}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {confirmState.status === 'pending' && confirmState.order && (
              <button
                type="button"
                onClick={() =>
                  void checkOrderPayment(confirmState.order!.id, confirmState.returnTo)
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#195451] text-[#FFFAF6] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Check payment status
              </button>
            )}
            {confirmState.status === 'paid' && confirmState.returnTo && (
              <Link
                to={confirmState.returnTo}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#B84634] text-[#FFFAF6] hover:bg-[#9E3929]"
              >
                Return &amp; finish publishing <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
            {confirmState.status !== 'confirming' && (
              <button
                type="button"
                onClick={dismissReturnBanner}
                className="px-3 py-2 text-xs border border-current/20 hover:opacity-80 cursor-pointer"
              >
                Dismiss
              </button>
            )}
          </div>
        </section>
      )}

      {/* Over-limit Expiry Notice */}
      {billing?.isOverFreeLimitAfterExpiry && (
        <div
          role="alert"
          className="p-5 border border-[#B84634]/45 bg-[#B84634]/10 text-[#142D2B] dark:text-[#F5F3EF] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-[#B84634] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-semibold">
                Your prepaid Freelancer period ended — you currently have {billing.baseActiveGalleriesCount} active galleries on Free (limit: 3).
              </p>
              <p className="text-xs opacity-85 leading-relaxed">
                All existing galleries, photographs, and client selections remain preserved and accessible. To publish a new gallery, archive completed shoots down to 3 active galleries or renew Freelancer below.
              </p>
            </div>
          </div>
          <Link
            to="/galleries"
            className="px-4 py-2 text-xs font-medium border border-[#142D2B]/25 dark:border-white/25 whitespace-nowrap shrink-0"
          >
            Manage galleries
          </Link>
        </div>
      )}

      {checkoutError && (
        <div
          role="alert"
          className="p-4 border border-red-600/35 bg-red-50 dark:bg-red-950/30 text-xs text-red-800 dark:text-red-200 flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{checkoutError}</span>
        </div>
      )}

      {/* Current Workspace Plan Summary */}
      <section className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#6E6A67] dark:text-[#A9A4A0]">
                Current package
              </p>
              <h2
                data-testid="billing-usage-headline"
                className="font-editorial text-3xl font-medium mt-1"
              >
                {usageHeadline}
              </h2>
            </div>
            {billing?.paidThroughAt ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-[#195451] text-[#FFFAF6]">
                <Calendar className="w-3.5 h-3.5" />
                Active through {formatAccessEndDate(billing.paidThroughAt)}
              </span>
            ) : (
              <span className="px-3 py-1 text-xs font-medium border border-[#191919]/15 dark:border-white/15">
                {billing?.isGrandfatheredEarlyAccess ? 'Early Access' : 'No card required'}
              </span>
            )}
          </div>

          <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] leading-relaxed">
            {billing?.isGrandfatheredEarlyAccess
              ? ROLLOUT_POLICY.existingEarlyAccessPolicy
              : 'Drafts and archived galleries never count toward your active limit. Gallery guests never need a paid Piclaya account to view or download originals.'}
          </p>

          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#191919]/8 dark:border-white/8 text-xs">
            <div>
              <dt className="text-[#6E6A67] dark:text-[#A9A4A0]">Published (plan)</dt>
              <dd className="font-semibold text-base tabular-nums mt-0.5">
                {billing?.baseActiveGalleriesCount ?? 0}
                {billing?.activeGalleriesLimit !== null && billing?.activeGalleriesLimit !== undefined
                  ? ` / ${billing.activeGalleriesLimit}`
                  : ''}
              </dd>
            </div>
            <div>
              <dt className="text-[#6E6A67] dark:text-[#A9A4A0]">Event Pass slots</dt>
              <dd className="font-semibold text-base tabular-nums mt-0.5">
                {billing?.activeEventPasses.length ?? 0}
              </dd>
            </div>
            <div>
              <dt className="text-[#6E6A67] dark:text-[#A9A4A0]">Drafts</dt>
              <dd className="font-semibold text-base tabular-nums mt-0.5">
                {billing?.draftGalleriesCount ?? 0}
              </dd>
            </div>
            <div>
              <dt className="text-[#6E6A67] dark:text-[#A9A4A0]">Archived</dt>
              <dd className="font-semibold text-base tabular-nums mt-0.5">
                {billing?.archivedGalleriesCount ?? 0}
              </dd>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-5 border border-[#191919]/10 dark:border-white/10 bg-[#FAF6EE] dark:bg-[#1A1918] text-[#142D2B] dark:text-[#F5F3EF] p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#195451] dark:text-[#9FD1CD]">
              <ShieldCheck className="w-4 h-4" />
              <span>Prepaid manual renewal policy</span>
            </div>
            <p className="text-xs text-[#3B5754] dark:text-[#C8C1B8] leading-relaxed">
              {ROLLOUT_POLICY.prepaidRenewalPolicy}
            </p>
            <p className="text-xs text-[#3B5754] dark:text-[#C8C1B8] leading-relaxed">
              Renewing Freelancer early adds the new prepaid month or year onto your existing access
              end date so you never lose paid days.
            </p>
          </div>
          <div className="text-[11px] text-[#3B5754] dark:text-[#A9A4A0] pt-3 border-t border-[#142D2B]/12 dark:border-white/10">
            Payments are processed via PayMongo Hosted Checkout in PHP. Access is confirmed strictly
            by verified server webhooks.
          </div>
        </div>
      </section>

      {/* Prepaid Upgrade & Renewal Cards */}
      <section className="space-y-4">
        <h2 className="font-editorial text-2xl font-medium">Upgrade or renew prepaid access</h2>

        <div className="grid lg:grid-cols-12 gap-6 items-stretch">
          {/* Freelancer Prepaid Card */}
          <div className="lg:col-span-7 rounded-2xl bg-[#195451] text-[#FFFAF6] p-6 sm:p-7 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs text-[#F3ECDF] font-medium">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{isRenewingFreelancerEarly ? 'Extend Freelancer early' : 'Most popular for solo photographers'}</span>
                  </div>
                  <h3 className="font-sans-display text-2xl font-semibold mt-1">Freelancer</h3>
                </div>

                {/* One month / One year toggle */}
                <div
                  role="radiogroup"
                  aria-label="Freelancer prepaid period"
                  className="inline-flex p-1 rounded-full bg-white/10 border border-white/15 text-xs"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={freelancerPeriod === 'monthly'}
                    onClick={() => setFreelancerPeriod('monthly')}
                    className={`px-3.5 py-1.5 rounded-full font-medium cursor-pointer transition-colors ${
                      freelancerPeriod === 'monthly'
                        ? 'bg-[#FFFAF6] text-[#142D2B]'
                        : 'text-[#E3DDD3] hover:text-white'
                    }`}
                  >
                    One month
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={freelancerPeriod === 'annual'}
                    onClick={() => setFreelancerPeriod('annual')}
                    className={`px-3.5 py-1.5 rounded-full font-medium cursor-pointer transition-colors ${
                      freelancerPeriod === 'annual'
                        ? 'bg-[#FFFAF6] text-[#142D2B]'
                        : 'text-[#E3DDD3] hover:text-white'
                    }`}
                  >
                    One year (save {formatPhp(freelancerAnnualSavings)})
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-baseline gap-2 pt-2 border-t border-white/15">
                <span className="text-4xl font-semibold tabular-nums">
                  {formatPhp(freelancerOffer.amountPhp)}
                </span>
                <span className="text-sm text-[#E3DDD3]">
                  for {freelancerOffer.durationLabel} · manual renewal
                </span>
              </div>

              <p className="text-xs text-[#F3ECDF]">
                {isRenewingFreelancerEarly
                  ? `Extends your current Freelancer access through ${freelancerEndPreview}.`
                  : `Prepaid access through ${freelancerEndPreview}. No automatic renewal charge.`}
              </p>

              <ul className="space-y-2 text-xs text-[#FFFAF6]/95 pt-1">
                {SERVER_PLAN_CATALOG.freelancer.implementedPaidBenefits.map((benefit) => (
                  <li key={benefit} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#F3ECDF] shrink-0 mt-0.5" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] text-[#E3DDD3]">
                PayMongo Checkout · GCash, Maya, Cards, QRPh
              </span>
              <button
                type="button"
                disabled={startingTarget !== null}
                onClick={() => void handleCheckout('freelancer', freelancerPeriod)}
                data-testid="billing-pay-freelancer"
                className="inline-flex items-center gap-2 px-6 py-3 text-xs font-medium rounded-full bg-[#B84634] text-[#FFFAF6] hover:bg-[#9E3929] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {startingTarget === 'freelancer' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CreditCard className="w-4 h-4" />
                )}
                <span>{freelancerOffer.ctaLabel}</span>
              </button>
            </div>
          </div>

          {/* Event Pass Prepaid Card */}
          <div className="lg:col-span-5 rounded-2xl bg-[#FAF6EE] dark:bg-[#1A1918] text-[#142D2B] dark:text-[#F5F3EF] border border-[#195451]/30 p-6 sm:p-7 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#195451] dark:text-[#9FD1CD]">
                  <Ticket className="w-4 h-4" /> One-time add-on
                </span>
                <span className="text-xs font-medium text-[#9E3929] dark:text-[#F3B5A9]">
                  60 days · Manual renewal
                </span>
              </div>

              <div>
                <h3 className="font-sans-display text-2xl font-semibold">Event Pass</h3>
                <div className="flex items-baseline gap-2 mt-2">
                  <span className="text-3xl font-semibold tabular-nums">
                    {formatPhp(eventPassOffer.amountPhp)}
                  </span>
                  <span className="text-xs text-[#3B5754] dark:text-[#A9A4A0]">
                    once · active through {eventPassEndPreview}
                  </span>
                </div>
              </div>

              <p className="text-xs text-[#3B5754] dark:text-[#C8C1B8] leading-relaxed">
                Unlocks 1 dedicated active gallery slot plus Freelancer studio branding bound to the
                selected gallery below. After 60 days, only that gallery archives automatically
                while retaining its settings, selections, and order records.
              </p>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#142D2B] dark:text-[#F5F3EF]">
                  Bind Event Pass to gallery
                </span>
                {eligibleEventPassGalleries.length > 0 ? (
                  <select
                    value={selectedEventGalleryId}
                    onChange={(e) => setSelectedEventGalleryId(e.target.value)}
                    aria-label="Select gallery for Event Pass"
                    className="w-full px-3 py-2.5 text-xs bg-white dark:bg-[#141413] border border-[#142D2B]/20 dark:border-white/20 rounded-lg"
                  >
                    {eligibleEventPassGalleries.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.eventName} ({g.status})
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-xs text-[#3B5754] dark:text-[#A9A4A0] p-3 bg-white dark:bg-[#141413] border border-[#142D2B]/15 rounded-lg">
                    Create a gallery draft first so you can bind an Event Pass to it.{' '}
                    <Link to="/galleries/new" className="underline underline-offset-4 font-medium">
                      Create Gallery
                    </Link>
                  </p>
                )}
              </label>
            </div>

            <button
              type="button"
              disabled={startingTarget !== null || !selectedEventGalleryId}
              onClick={() => void handleCheckout('event-pass', 'one_time_60d')}
              data-testid="billing-pay-event-pass"
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-medium rounded-full bg-[#195451] text-[#FFFAF6] hover:bg-[#144340] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {startingTarget === 'event-pass' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Ticket className="w-4 h-4" />
              )}
              <span>{eventPassOffer.ctaLabel}</span>
            </button>
          </div>
        </div>

        {/* Studio Honest Coming Soon Notice */}
        <div className="p-5 border border-[#191919]/12 dark:border-white/12 bg-white dark:bg-[#1A1918] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold">Studio — ₱699/month or ₱6,990/year (75 galleries, 3 seats)</h3>
              <span className="text-[11px] font-medium px-2 py-0.5 bg-[#F3ECDF] text-[#142D2B]">
                Planned · Checkout disabled
              </span>
            </div>
            <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] leading-relaxed">
              {SERVER_PLAN_CATALOG.studio.checkoutDisabledReason}
            </p>
          </div>
          <span className="text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0] whitespace-nowrap shrink-0">
            Opening soon
          </span>
        </div>
      </section>

      {/* Active Event Passes */}
      {billing && (billing.activeEventPasses.length > 0 || billing.expiredEventPasses.length > 0) && (
        <section className="space-y-3">
          <h2 className="font-editorial text-2xl font-medium">Event Passes</h2>
          <div className="border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] divide-y divide-[#191919]/8 dark:divide-white/8">
            {billing.activeEventPasses.map((pass) => {
              const g = galleries.find((item) => item.id === pass.galleryId);
              return (
                <div
                  key={pass.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="font-semibold text-sm">
                      {g?.eventName || pass.galleryName || pass.galleryId}
                    </p>
                    <p className="text-[#6E6A67] dark:text-[#A9A4A0]">
                      Active through <strong>{formatAccessEndDate(pass.expiresAt)}</strong> ·
                      Freelancer tools unlocked · Auto-archives only this gallery at expiry
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="px-2.5 py-1 bg-[#195451]/10 text-[#195451] dark:text-[#9FD1CD] font-medium">
                      Active
                    </span>
                    {g && (
                      <Link
                        to={`/editor/${g.id}`}
                        className="underline underline-offset-4 font-medium"
                      >
                        Open Editor
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
            {billing.expiredEventPasses.map((pass) => (
              <div
                key={pass.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs opacity-75"
              >
                <div className="space-y-0.5">
                  <p className="font-medium text-sm">
                    {pass.galleryName || pass.galleryId}
                  </p>
                  <p className="text-[#6E6A67] dark:text-[#A9A4A0]">
                    Expired on {formatAccessEndDate(pass.expiresAt)} · Gallery auto-archived (settings &amp; selections retained)
                  </p>
                </div>
                <span className="px-2.5 py-1 border border-[#191919]/15 dark:border-white/15">
                  Expired
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Payment History */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-editorial text-2xl font-medium">Payment history</h2>
          <button
            type="button"
            onClick={() => void refreshBilling()}
            className="inline-flex items-center gap-1.5 text-xs text-[#6E6A67] dark:text-[#A9A4A0] hover:text-[#191919] dark:hover:text-white cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>

        {!billing || billing.orders.length === 0 ? (
          <div className="border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] p-8 text-center text-xs text-[#6E6A67] dark:text-[#A9A4A0]">
            No prepaid orders yet. Your Free workspace includes 3 active galleries with no card required.
          </div>
        ) : (
          <div className="border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#191919]/10 dark:border-white/10 text-[#6E6A67] dark:text-[#A9A4A0]">
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Package</th>
                  <th className="py-3 px-4 font-medium">Amount</th>
                  <th className="py-3 px-4 font-medium">Access period</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#191919]/8 dark:divide-white/8">
                {billing.orders.map((order) => (
                  <tr key={order.id}>
                    <td className="py-3 px-4 tabular-nums whitespace-nowrap">
                      {formatAccessEndDate(order.paidAt || order.createdAt)}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium capitalize">
                        {order.packageId === 'event-pass' ? 'Event Pass (60 days)' : `Freelancer (${order.billingPeriod})`}
                      </p>
                      {order.galleryName && (
                        <p className="text-[11px] text-[#6E6A67] dark:text-[#A9A4A0]">
                          Gallery: {order.galleryName}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 font-medium tabular-nums whitespace-nowrap">
                      {formatPhp(order.amountPhp)}
                      <span className="text-[10px] text-[#6E6A67] dark:text-[#A9A4A0] ml-1 uppercase">
                        {order.mode}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {order.grantedAccessEndAt ? `Through ${formatAccessEndDate(order.grantedAccessEndAt)}` : '—'}
                    </td>
                    <td className="py-3 px-4 capitalize whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 font-medium ${
                          order.status === 'paid'
                            ? 'bg-[#195451]/12 text-[#195451] dark:text-[#9FD1CD]'
                            : order.status === 'pending'
                              ? 'bg-[#B84634]/12 text-[#9E3929] dark:text-[#F3B5A9]'
                              : 'bg-[#191919]/6 dark:bg-white/10 text-[#6E6A67] dark:text-[#A9A4A0]'
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {order.status === 'pending' ? (
                        <button
                          type="button"
                          onClick={() => void checkOrderPayment(order.id, null)}
                          className="underline underline-offset-4 hover:text-[#195451] cursor-pointer"
                        >
                          Check status
                        </button>
                      ) : (
                        <span className="text-[#96918E]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
