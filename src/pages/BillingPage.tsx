import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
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
  SERVER_PLAN_CATALOG,
  calculateAnnualSavings,
  calculatePrepaidAccessEndDate,
  formatAccessEndDate,
  formatPhp,
  resolvePrepaidOffer,
} from '../../shared/planCatalog';
import type { BillingOrder, CheckoutBillingPeriod } from '../types/gallery';
import { isSafeInternalPath } from '../utils/galleryUtils';

const PAYMENT_METHOD_LABELS = ['GCash', 'Maya', 'Credit or debit cards', 'QR Ph'] as const;

export function BillingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    billing,
    galleries,
    isPublicBetaMode,
    isSuperAdmin,
    refreshBilling,
    startBillingCheckout,
    reconcileBillingOrder,
    cancelBillingOrder,
    pushToast,
  } = useApp();

  const initialPeriod = searchParams.get('period') === 'annual' ? 'annual' : 'monthly';
  const initialGalleryParam = searchParams.get('galleryId') || '';

  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'annual'>(initialPeriod);
  const [selectedEventGalleryId, setSelectedEventGalleryId] = useState<string>(initialGalleryParam);
  const [startingTarget, setStartingTarget] = useState<'freelancer' | 'event-pass' | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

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
  const plansSectionRef = useRef<HTMLElement | null>(null);

  const betaRedirectNotifiedRef = useRef(false);

  useEffect(() => {
    if (isPublicBetaMode && !isSuperAdmin) {
      if (!betaRedirectNotifiedRef.current) {
        betaRedirectNotifiedRef.current = true;
        pushToast(
          'Piclaya is free during Public Beta — paid plans and checkout are currently paused.',
          'info',
        );
      }
      return;
    }
    document.title = 'Billing & Plans · Piclaya';
    void refreshBilling();
  }, [isPublicBetaMode, isSuperAdmin, pushToast, refreshBilling]);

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
            'Payment has not been confirmed yet. Access activates automatically once payment clears.',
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
    period: CheckoutBillingPeriod,
  ) => {
    setCheckoutError(null);
    if (packageId === 'event-pass' && !selectedEventGalleryId) {
      setCheckoutError('Choose a gallery below to activate your 60-day Event Pass.');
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
        billingPeriod: period,
        galleryId: packageId === 'event-pass' ? selectedEventGalleryId : undefined,
        returnPath,
      });
      window.location.assign(result.checkoutUrl);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to start checkout right now.';
      setCheckoutError(msg);
      pushToast(msg, 'error');
      setStartingTarget(null);
    }
  };

  const handleRefreshBilling = async () => {
    setRefreshing(true);
    try {
      await refreshBilling();
    } finally {
      setRefreshing(false);
    }
  };

  const now = new Date();
  const effectivePlanId = billing?.effectivePlanId || 'free';
  const effectivePlanName = billing?.effectivePlanName || 'Free';
  const isEarlyAccess = Boolean(billing?.isGrandfatheredEarlyAccess);
  const isFreelancerActive = effectivePlanId === 'freelancer';
  const isRenewingFreelancerEarly = Boolean(
    isFreelancerActive && billing?.paidThroughAt && Date.parse(billing.paidThroughAt) > now.getTime(),
  );

  const freelancerBaseDate =
    isRenewingFreelancerEarly && billing?.paidThroughAt ? billing.paidThroughAt : now;
  const freelancerOffer = resolvePrepaidOffer('freelancer', billingPeriod)!;
  const freelancerEndPreview = formatAccessEndDate(
    calculatePrepaidAccessEndDate(freelancerBaseDate, billingPeriod),
  );
  const freelancerAnnualSavings = calculateAnnualSavings(
    SERVER_PLAN_CATALOG.freelancer.monthlyPricePhp,
    SERVER_PLAN_CATALOG.freelancer.annualPricePhp,
  );

  const studioOffer = resolvePrepaidOffer('studio', billingPeriod)!;

  const eventPassOffer = resolvePrepaidOffer('event-pass', 'one_time_60d')!;
  const eventPassEndPreview = formatAccessEndDate(
    calculatePrepaidAccessEndDate(now, 'one_time_60d'),
  );

  const isUnlimitedGalleries = billing ? billing.activeGalleriesLimit === null : false;
  const usedBaseGalleries = billing?.baseActiveGalleriesCount ?? 0;
  const activeGalleriesCount = billing?.activeGalleriesCount ?? 0;
  const galleryLimit = billing?.activeGalleriesLimit ?? 3;
  const remainingSlots = isUnlimitedGalleries
    ? null
    : Math.max(0, galleryLimit - usedBaseGalleries);
  const usagePercent = isUnlimitedGalleries
    ? 100
    : galleryLimit > 0
      ? Math.min(100, Math.round((usedBaseGalleries / galleryLimit) * 100))
      : 0;
  const usageTone =
    !isUnlimitedGalleries && usedBaseGalleries > galleryLimit
      ? 'danger'
      : !isUnlimitedGalleries && usagePercent >= 85
        ? 'warning'
        : 'primary';

  const usageHeadline = billing
    ? isUnlimitedGalleries
      ? `${activeGalleriesCount} active ${activeGalleriesCount === 1 ? 'gallery' : 'galleries'} · Unlimited`
      : `${usedBaseGalleries} of ${galleryLimit} active galleries`
    : '0 of 3 active galleries';

  const dismissReturnBanner = () => {
    setConfirmState({ status: 'idle', order: null, message: '', returnTo: null });
    const next = new URLSearchParams(searchParams);
    next.delete('checkout');
    next.delete('orderId');
    next.delete('returnTo');
    setSearchParams(next, { replace: true });
  };

  const scrollToPlans = () => {
    plansSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (isPublicBetaMode && !isSuperAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="w-full px-4 sm:px-[4.5vw] pt-8 sm:pt-10 pb-12">
      <div className="max-w-[1200px] mx-auto space-y-9 pc-panel-enter">
        {isPublicBetaMode && isSuperAdmin && (
          <div className="p-4 rounded-[14px] border border-[#7020F8]/25 bg-[#F4EFFF]/80 dark:bg-[#221A3B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-[13.5px] text-[#2F2B3D] dark:text-[#E7E3F8]">
              <strong className="font-semibold text-[#7020F8] dark:text-[#D8C4FF]">
                Public Beta Mode is active:
              </strong>{' '}
              Customer-facing billing navigation and PayMongo checkout are temporarily paused for
              beta participants. You are viewing this page as a Super Admin.
            </p>
            <Link
              to="/super-admin"
              className="text-[13px] font-semibold text-[#7020F8] dark:text-[#C4B5FD] hover:underline whitespace-nowrap shrink-0"
            >
              Manage in Super Admin →
            </Link>
          </div>
        )}
        {/* Page Header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-[36px] sm:text-[44px] font-bold tracking-[-0.04em] leading-[1.06] text-[#111114] dark:text-[#F4F4F8]">
                Billing &amp; plans
              </h1>
              {billing?.paymongoConfigured && billing.billingMode === 'test' && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[#FEF3C7] dark:bg-[#332409] text-[#B45309] dark:text-[#FBBF24]">
                  Test mode
                </span>
              )}
            </div>
            <p className="text-[15px] text-[#60606F] dark:text-[#A1A1B2]">
              Manage your plan, gallery limits, and payments.
            </p>
          </div>
        </header>

        {/* Post-Checkout Confirmation Banner */}
        {confirmState.status !== 'idle' && (
          <section
            role="status"
            aria-live="polite"
            data-testid="checkout-status-banner"
            className={`p-5 rounded-[14px] border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              confirmState.status === 'paid'
                ? 'border-[#BBF7D0] dark:border-[#14532D] bg-[#ECFDF3] dark:bg-[#0F2E1E]/70 text-[#14532D] dark:text-[#DCFCE7]'
                : confirmState.status === 'confirming' || confirmState.status === 'pending'
                  ? 'border-[#FDE68A] dark:border-[#78350F] bg-[#FFFBEB] dark:bg-[#332409]/70 text-[#92400E] dark:text-[#FEF3C7]'
                  : 'border-[#E5E5EC] dark:border-[#2A2B35] bg-[#FAFAFC] dark:bg-[#17181E] text-[#111114] dark:text-[#F4F4F8]'
            }`}
          >
            <div className="flex items-start gap-3">
              {confirmState.status === 'confirming' && (
                <Loader2 className="w-5 h-5 animate-spin text-[#7020F8] shrink-0 mt-0.5" />
              )}
              {confirmState.status === 'paid' && (
                <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0 mt-0.5" />
              )}
              {confirmState.status === 'pending' && (
                <Clock className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
              )}
              {(confirmState.status === 'canceled' || confirmState.status === 'failed') && (
                <XCircle className="w-5 h-5 text-[#60606F] shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <p className="text-[14.5px] font-semibold">
                  {confirmState.status === 'confirming'
                    ? 'Confirming payment…'
                    : confirmState.status === 'paid'
                      ? 'Payment confirmed'
                      : confirmState.status === 'pending'
                        ? 'Awaiting payment confirmation'
                        : confirmState.status === 'canceled'
                          ? 'Checkout canceled'
                          : 'Payment not completed'}
                </p>
                <p className="text-[13.5px] opacity-90 leading-relaxed">{confirmState.message}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {confirmState.status === 'pending' && confirmState.order && (
                <button
                  type="button"
                  onClick={() =>
                    void checkOrderPayment(confirmState.order!.id, confirmState.returnTo)
                  }
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-[10px] text-[13.5px] font-semibold bg-[#7020F8] hover:bg-[#5814D4] text-white cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Check payment status</span>
                </button>
              )}
              {confirmState.status === 'paid' && confirmState.returnTo && (
                <Link
                  to={confirmState.returnTo}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-[10px] text-[13.5px] font-semibold bg-[#7020F8] hover:bg-[#5814D4] text-white"
                >
                  <span>Return &amp; finish publishing</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              )}
              {confirmState.status !== 'confirming' && (
                <button
                  type="button"
                  onClick={dismissReturnBanner}
                  className="h-10 px-3.5 rounded-[10px] text-[13.5px] font-medium border border-current/20 hover:opacity-80 cursor-pointer"
                >
                  Dismiss
                </button>
              )}
            </div>
          </section>
        )}

        {/* Over-Limit Expiry Notice */}
        {billing?.isOverFreeLimitAfterExpiry && (
          <div
            role="alert"
            className="p-5 rounded-[14px] border border-[#FDE68A] dark:border-[#78350F] bg-[#FFFBEB] dark:bg-[#332409]/70 text-[#92400E] dark:text-[#FEF3C7] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-[14.5px] font-semibold">
                  Your prepaid Freelancer period ended — you currently have{' '}
                  {billing.baseActiveGalleriesCount} active galleries on Free (limit: 3).
                </p>
                <p className="text-[13.5px] opacity-90 leading-relaxed">
                  All existing galleries, photographs, and client selections remain preserved and
                  accessible. To publish a new gallery, archive completed shoots down to 3 active
                  galleries or renew Freelancer below.
                </p>
              </div>
            </div>
            <Link
              to="/galleries"
              className="h-10 px-4 rounded-[10px] text-[13.5px] font-semibold border border-[#D97706]/40 bg-white/80 dark:bg-[#17181E] text-[#111114] dark:text-[#F4F4F8] inline-flex items-center justify-center whitespace-nowrap shrink-0"
            >
              Manage galleries
            </Link>
          </div>
        )}

        {checkoutError && (
          <div
            role="alert"
            className="p-4 rounded-[12px] border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#3A161A]/60 text-[13.5px] text-[#B91C1C] dark:text-[#FCA5A5] flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{checkoutError}</span>
          </div>
        )}

        {/* 1. Current Plan Summary Card */}
        <section
          aria-labelledby="current-plan-heading"
          className="rounded-[16px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] p-6 sm:p-7 space-y-6 shadow-[0_1px_3px_rgba(17,17,20,0.03)]"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2
                  id="current-plan-heading"
                  className="text-[24px] sm:text-[26px] font-bold tracking-[-0.03em] text-[#111114] dark:text-[#F4F4F8]"
                >
                  {effectivePlanName}
                </h2>
                {isEarlyAccess ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF]">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    Early access
                  </span>
                ) : billing?.paidThroughAt ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[#ECFDF3] dark:bg-[#0F2E1E] text-[#16A34A] dark:text-[#4ADE80]">
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    Active through {formatAccessEndDate(billing.paidThroughAt)}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[#ECFDF3] dark:bg-[#0F2E1E] text-[#16A34A] dark:text-[#4ADE80]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" aria-hidden="true" />
                    Active
                  </span>
                )}
              </div>

              <p className="text-[14px] text-[#60606F] dark:text-[#A1A1B2] max-w-2xl leading-relaxed">
                {isEarlyAccess
                  ? 'Your workspace includes Early Access benefits with unlimited active galleries. Drafts and archived galleries never count against plan limits.'
                  : 'Drafts and archived galleries never count toward your active gallery limit. Guests never need an account to view or download photos.'}
              </p>
            </div>

            {!isEarlyAccess && (
              <button
                type="button"
                onClick={scrollToPlans}
                className="h-11 px-5 rounded-[10px] bg-[#7020F8] hover:bg-[#5814D4] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{isFreelancerActive ? 'Renew plan' : 'Upgrade plan'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Gallery Usage Progress Bar */}
          <div className="p-4 sm:p-5 rounded-[12px] bg-[#FAFAFC] dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#262730] space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p
                data-testid="billing-usage-headline"
                className="text-[15px] font-semibold tabular-nums text-[#111114] dark:text-[#F4F4F8]"
              >
                {usageHeadline}
              </p>
              <span className="text-[13px] font-medium tabular-nums text-[#60606F] dark:text-[#A1A1B2]">
                {isUnlimitedGalleries
                  ? 'Unlimited active slots'
                  : remainingSlots === 0
                    ? 'Limit reached'
                    : `${remainingSlots} ${remainingSlots === 1 ? 'slot' : 'slots'} available`}
              </span>
            </div>

            <div className="h-2.5 w-full rounded-full bg-[#E9E7F2] dark:bg-[#22232D] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ease-out ${
                  isUnlimitedGalleries
                    ? 'bg-[#7020F8]/35 dark:bg-[#8B5CF6]/45'
                    : usageTone === 'danger'
                      ? 'bg-[#DC2626]'
                      : usageTone === 'warning'
                        ? 'bg-[#D97706]'
                        : 'bg-[#7020F8] dark:bg-[#8B5CF6]'
                }`}
                style={{ width: `${Math.max(isUnlimitedGalleries ? 100 : usagePercent, usedBaseGalleries > 0 ? 6 : 0)}%` }}
              />
            </div>

            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-[#E5E5EC] dark:border-[#262730] text-[13px]">
              <div>
                <dt className="text-[#60606F] dark:text-[#A1A1B2]">Published (plan)</dt>
                <dd className="mt-0.5 text-[18px] font-bold tabular-nums text-[#111114] dark:text-[#F4F4F8]">
                  {usedBaseGalleries}
                  {!isUnlimitedGalleries && (
                    <span className="text-[13.5px] font-medium text-[#858591]">
                      {' '}
                      / {galleryLimit}
                    </span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[#60606F] dark:text-[#A1A1B2]">Event Pass slots</dt>
                <dd className="mt-0.5 text-[18px] font-bold tabular-nums text-[#111114] dark:text-[#F4F4F8]">
                  {billing?.activeEventPasses.length ?? 0}
                </dd>
              </div>
              <div>
                <dt className="text-[#60606F] dark:text-[#A1A1B2]">Drafts</dt>
                <dd className="mt-0.5 text-[18px] font-bold tabular-nums text-[#111114] dark:text-[#F4F4F8]">
                  {billing?.draftGalleriesCount ?? 0}
                </dd>
              </div>
              <div>
                <dt className="text-[#60606F] dark:text-[#A1A1B2]">Archived</dt>
                <dd className="mt-0.5 text-[18px] font-bold tabular-nums text-[#111114] dark:text-[#F4F4F8]">
                  {billing?.archivedGalleriesCount ?? 0}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* 2. Available Plans */}
        <section
          id="available-plans"
          ref={plansSectionRef}
          aria-labelledby="available-plans-heading"
          className="space-y-5 scroll-mt-24"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <h2
                id="available-plans-heading"
                className="text-[22px] sm:text-[26px] font-bold tracking-[-0.03em] text-[#111114] dark:text-[#F4F4F8]"
              >
                Available plans
              </h2>
              <p className="text-[14.5px] text-[#60606F] dark:text-[#A1A1B2]">
                Choose a prepaid PHP plan that fits your shooting volume.
              </p>
            </div>

            {/* Monthly / Annual Segmented Control */}
            <div
              role="radiogroup"
              aria-label="Billing period"
              className="inline-flex items-center p-1 rounded-[12px] bg-[#F4F4F8] dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] self-start sm:self-auto"
            >
              <button
                type="button"
                role="radio"
                aria-checked={billingPeriod === 'monthly'}
                onClick={() => setBillingPeriod('monthly')}
                className={`h-9 px-4 rounded-[9px] text-[13.5px] font-semibold transition-all cursor-pointer ${
                  billingPeriod === 'monthly'
                    ? 'bg-white dark:bg-[#252632] text-[#111114] dark:text-[#F4F4F8] shadow-[0_1px_2px_rgba(17,17,20,0.08)]'
                    : 'text-[#60606F] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={billingPeriod === 'annual'}
                onClick={() => setBillingPeriod('annual')}
                className={`h-9 px-4 rounded-[9px] text-[13.5px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                  billingPeriod === 'annual'
                    ? 'bg-white dark:bg-[#252632] text-[#7020F8] dark:text-[#D8C4FF] shadow-[0_1px_2px_rgba(17,17,20,0.08)]'
                    : 'text-[#60606F] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white'
                }`}
              >
                <span>Annual</span>
                <span className="text-[11.5px] px-1.5 py-0.5 rounded-md bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF] tabular-nums">
                  Save {formatPhp(freelancerAnnualSavings)}
                </span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
            {/* Free Card */}
            <article className="rounded-[16px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] p-6 flex flex-col justify-between gap-6">
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[20px] font-bold tracking-[-0.02em] text-[#111114] dark:text-[#F4F4F8]">
                      Free
                    </h3>
                    {effectivePlanId === 'free' && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#F4F4F8] dark:bg-[#22232D] text-[#60606F] dark:text-[#A1A1B2]">
                        Current plan
                      </span>
                    )}
                  </div>
                  <p className="text-[13.5px] text-[#60606F] dark:text-[#A1A1B2] leading-relaxed">
                    {SERVER_PLAN_CATALOG.free.shortTagline}
                  </p>
                </div>

                <div className="pt-4 border-t border-[#EFEFF5] dark:border-[#262730]">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[36px] font-bold tracking-[-0.035em] tabular-nums text-[#111114] dark:text-[#F4F4F8]">
                      {formatPhp(0)}
                    </span>
                    <span className="text-[13.5px] text-[#60606F] dark:text-[#A1A1B2]">forever</span>
                  </div>
                  <p className="text-[12.5px] text-[#858591] dark:text-[#9898A8] mt-1">
                    No card or checkout required.
                  </p>
                </div>

                <ul className="space-y-2.5 text-[13.5px] text-[#111114] dark:text-[#E2E2EC]">
                  {[
                    'Up to 3 active published galleries',
                    'Unlimited drafts and archived galleries',
                    'Full-resolution Google Drive photo delivery',
                    'Client favorites, QR codes & mobile slideshow',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check
                        className="w-4 h-4 text-[#7020F8] dark:text-[#A78BFA] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled
                className="w-full h-11 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-[#FAFAFC] dark:bg-[#111216] text-[14px] font-semibold text-[#858591] cursor-not-allowed"
              >
                {effectivePlanId === 'free' ? 'Current plan' : 'Included'}
              </button>
            </article>

            {/* Freelancer Card (Highlighted Recommended) */}
            <article className="relative rounded-[16px] bg-white dark:bg-[#17181E] border-2 border-[#7020F8] dark:border-[#8B5CF6] p-6 flex flex-col justify-between gap-6 shadow-[0_12px_32px_rgba(112,32,248,0.10)]">
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[20px] font-bold tracking-[-0.02em] text-[#111114] dark:text-[#F4F4F8]">
                      Freelancer
                    </h3>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF]">
                      <Sparkles className="w-3 h-3" aria-hidden="true" />
                      Recommended
                    </span>
                  </div>
                  <p className="text-[13.5px] text-[#60606F] dark:text-[#A1A1B2] leading-relaxed">
                    {SERVER_PLAN_CATALOG.freelancer.shortTagline}
                  </p>
                </div>

                <div
                  key={billingPeriod}
                  className="pt-4 border-t border-[#EFEFF5] dark:border-[#262730] pg-price-swap"
                >
                  <div className="flex items-baseline gap-2">
                    <span className="text-[36px] font-bold tracking-[-0.035em] tabular-nums text-[#111114] dark:text-[#F4F4F8]">
                      {formatPhp(freelancerOffer.amountPhp)}
                    </span>
                    <span className="text-[13.5px] text-[#60606F] dark:text-[#A1A1B2]">
                      for {freelancerOffer.durationLabel}
                    </span>
                  </div>
                  <p className="text-[12.5px] text-[#7020F8] dark:text-[#C4B5FD] font-medium mt-1">
                    {isRenewingFreelancerEarly
                      ? `Extends access through ${freelancerEndPreview}`
                      : `Prepaid access through ${freelancerEndPreview} · manual renewal`}
                  </p>
                </div>

                <ul className="space-y-2.5 text-[13.5px] text-[#111114] dark:text-[#E2E2EC]">
                  {SERVER_PLAN_CATALOG.freelancer.implementedPaidBenefits.map((benefit) => (
                    <li key={benefit} className="flex items-start gap-2.5">
                      <Check
                        className="w-4 h-4 text-[#7020F8] dark:text-[#A78BFA] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  disabled={startingTarget !== null}
                  onClick={() => void handleCheckout('freelancer', billingPeriod)}
                  data-testid="billing-pay-freelancer"
                  className="w-full h-12 px-5 rounded-[10px] bg-[#7020F8] hover:bg-[#5814D4] disabled:opacity-50 text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {startingTarget === 'freelancer' ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <CreditCard className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {isFreelancerActive
                      ? `Renew · ${formatPhp(freelancerOffer.amountPhp)}`
                      : freelancerOffer.ctaLabel}
                  </span>
                </button>
                <p className="text-[11.5px] text-center text-[#858591] dark:text-[#9898A8]">
                  One-time prepaid payment · No automatic renewal
                </p>
              </div>
            </article>

            {/* Studio Card (Planned / Coming Soon) */}
            <article className="rounded-[16px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] p-6 flex flex-col justify-between gap-6">
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[20px] font-bold tracking-[-0.02em] text-[#111114] dark:text-[#F4F4F8]">
                      Studio
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#F4F4F8] dark:bg-[#22232D] text-[#60606F] dark:text-[#A1A1B2]">
                      Coming soon
                    </span>
                  </div>
                  <p className="text-[13.5px] text-[#60606F] dark:text-[#A1A1B2] leading-relaxed">
                    {SERVER_PLAN_CATALOG.studio.shortTagline}
                  </p>
                </div>

                <div
                  key={`studio-${billingPeriod}`}
                  className="pt-4 border-t border-[#EFEFF5] dark:border-[#262730] pg-price-swap"
                >
                  <div className="flex items-baseline gap-2">
                    <span className="text-[36px] font-bold tracking-[-0.035em] tabular-nums text-[#111114] dark:text-[#F4F4F8]">
                      {formatPhp(studioOffer.amountPhp)}
                    </span>
                    <span className="text-[13.5px] text-[#60606F] dark:text-[#A1A1B2]">
                      for {studioOffer.durationLabel}
                    </span>
                  </div>
                  <p className="text-[12.5px] text-[#858591] dark:text-[#9898A8] mt-1">
                    75 active galleries · 3 team seats
                  </p>
                </div>

                <ul className="space-y-2.5 text-[13.5px] text-[#60606F] dark:text-[#A1A1B2]">
                  {SERVER_PLAN_CATALOG.studio.plannedFeatures.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <Check
                        className="w-4 h-4 text-[#858591] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled
                className="w-full h-11 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-[#FAFAFC] dark:bg-[#111216] text-[14px] font-semibold text-[#858591] cursor-not-allowed"
              >
                Coming soon
              </button>
            </article>
          </div>
        </section>

        {/* 3. Event Pass Horizontal Card */}
        <section aria-labelledby="event-pass-heading" className="space-y-4">
          <div className="rounded-[16px] bg-[#FAF8FF] dark:bg-[#1B172B] border border-[#E4D9FF] dark:border-[#34285A] p-6 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="w-9 h-9 rounded-[10px] bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF] inline-flex items-center justify-center shrink-0">
                  <Ticket className="w-4.5 h-4.5" strokeWidth={1.85} aria-hidden="true" />
                </span>
                <h2
                  id="event-pass-heading"
                  className="text-[22px] sm:text-[24px] font-bold tracking-[-0.025em] text-[#111114] dark:text-[#F4F4F8]"
                >
                  Event Pass
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[12px] font-semibold bg-white dark:bg-[#261E42] border border-[#E4D9FF] dark:border-[#3D2E6B] text-[#7020F8] dark:text-[#D8C4FF] tabular-nums">
                  {formatPhp(eventPassOffer.amountPhp)} per event · 60 days
                </span>
              </div>

              <p className="text-[14.5px] text-[#535364] dark:text-[#C8C4DA] leading-relaxed max-w-2xl">
                Need an extra gallery for a single event? Get one additional gallery with selected
                premium features for 60 days.
              </p>

              <ul className="grid sm:grid-cols-2 gap-2 text-[13px] text-[#111114] dark:text-[#E8E6F5]">
                {SERVER_PLAN_CATALOG['event-pass'].implementedPaidBenefits.map((benefit) => (
                  <li key={benefit} className="flex items-start gap-2">
                    <Check
                      className="w-4 h-4 text-[#7020F8] dark:text-[#C4B5FD] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-5 rounded-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] p-5 space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[28px] font-bold tracking-[-0.03em] tabular-nums text-[#111114] dark:text-[#F4F4F8]">
                  {formatPhp(eventPassOffer.amountPhp)}
                </span>
                <span className="text-[12.5px] text-[#60606F] dark:text-[#A1A1B2]">
                  Active through {eventPassEndPreview}
                </span>
              </div>

              <label className="block space-y-1.5">
                <span className="text-[13.5px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                  Choose a gallery
                </span>
                {eligibleEventPassGalleries.length > 0 ? (
                  <select
                    value={selectedEventGalleryId}
                    onChange={(e) => setSelectedEventGalleryId(e.target.value)}
                    aria-label="Choose a gallery for Event Pass"
                    className="w-full h-11 px-3.5 rounded-[10px] text-[14px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8]"
                  >
                    {eligibleEventPassGalleries.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.eventName} ({g.status})
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="p-3 rounded-[10px] bg-[#FAFAFC] dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#262730] text-[13px] text-[#60606F] dark:text-[#A1A1B2]">
                    Create a gallery first to activate an Event Pass.{' '}
                    <Link
                      to="/galleries/new"
                      className="font-semibold text-[#7020F8] dark:text-[#A78BFA] hover:underline"
                    >
                      New gallery
                    </Link>
                  </div>
                )}
              </label>

              <button
                type="button"
                disabled={startingTarget !== null || !selectedEventGalleryId}
                onClick={() => void handleCheckout('event-pass', 'one_time_60d')}
                data-testid="billing-pay-event-pass"
                className="w-full h-11 px-5 rounded-[10px] bg-[#7020F8] hover:bg-[#5814D4] disabled:opacity-45 text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                {startingTarget === 'event-pass' ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Ticket className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{eventPassOffer.ctaLabel}</span>
              </button>
            </div>
          </div>

          {/* Active & Expired Event Passes */}
          {billing &&
            (billing.activeEventPasses.length > 0 || billing.expiredEventPasses.length > 0) && (
              <div className="rounded-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] divide-y divide-[#EFEFF5] dark:divide-[#262730]">
                {billing.activeEventPasses.map((pass) => {
                  const g = galleries.find((item) => item.id === pass.galleryId);
                  return (
                    <div
                      key={pass.id}
                      className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <p className="text-[14.5px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                          {g?.eventName || pass.galleryName || pass.galleryId}
                        </p>
                        <p className="text-[13px] text-[#60606F] dark:text-[#A1A1B2]">
                          Active through{' '}
                          <span className="font-semibold text-[#111114] dark:text-[#F4F4F8]">
                            {formatAccessEndDate(pass.expiresAt)}
                          </span>{' '}
                          · Studio branding unlocked · Auto-archives only this gallery at expiry
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[#ECFDF3] dark:bg-[#0F2E1E] text-[#16A34A] dark:text-[#4ADE80]">
                          Active
                        </span>
                        {g && (
                          <Link
                            to={`/editor/${g.id}`}
                            className="text-[13.5px] font-semibold text-[#7020F8] dark:text-[#A78BFA] hover:underline"
                          >
                            Open editor
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
                {billing.expiredEventPasses.map((pass) => (
                  <div
                    key={pass.id}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 opacity-80"
                  >
                    <div className="space-y-0.5">
                      <p className="text-[14.5px] font-medium text-[#111114] dark:text-[#F4F4F8]">
                        {pass.galleryName || pass.galleryId}
                      </p>
                      <p className="text-[13px] text-[#60606F] dark:text-[#A1A1B2]">
                        Expired on {formatAccessEndDate(pass.expiresAt)} · Gallery auto-archived
                        (settings and selections retained)
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[#F4F4F8] dark:bg-[#22232D] text-[#60606F] dark:text-[#A1A1B2] shrink-0">
                      Expired
                    </span>
                  </div>
                ))}
              </div>
            )}
        </section>

        {/* 4. Compact Renewal Policy & Supported Payment Methods Strip */}
        <section
          aria-label="Renewal policy and payment methods"
          className="rounded-[14px] bg-[#FAFAFC] dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
        >
          <div className="flex items-start gap-3.5 max-w-2xl">
            <span className="w-9 h-9 rounded-[10px] bg-white dark:bg-[#22232D] border border-[#E5E5EC] dark:border-[#2E303D] text-[#7020F8] dark:text-[#C4B5FD] flex items-center justify-center shrink-0 mt-0.5">
              <ShieldCheck className="w-4.5 h-4.5" strokeWidth={1.85} aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <h2 className="text-[15.5px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                No automatic charges
              </h2>
              <p className="text-[13.5px] text-[#60606F] dark:text-[#A1A1B2] leading-relaxed">
                All paid plans are prepaid. Renew whenever you&apos;re ready. Renewing early adds
                time to your existing access period.
              </p>
              {billing && !billing.paymongoConfigured && (
                <p className="text-[13px] font-medium text-[#B45309] dark:text-[#FBBF24] pt-1">
                  Payments are currently unavailable.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {PAYMENT_METHOD_LABELS.map((method) => (
              <span
                key={method}
                className="px-3 py-1.5 rounded-[8px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#262730] text-[12.5px] font-medium text-[#111114] dark:text-[#D4D4E0]"
              >
                {method}
              </span>
            ))}
          </div>
        </section>

        {/* 5. Payment History */}
        <section aria-labelledby="payment-history-heading" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2
              id="payment-history-heading"
              className="text-[22px] sm:text-[24px] font-bold tracking-[-0.025em] text-[#111114] dark:text-[#F4F4F8]"
            >
              Payment history
            </h2>
            <button
              type="button"
              onClick={() => void handleRefreshBilling()}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] hover:border-[#7020F8] text-[13px] font-medium text-[#60606F] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#7020F8]' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
          </div>

          {!billing || billing.orders.length === 0 ? (
            <div className="rounded-[16px] border border-[#E5E5EC] dark:border-[#262730] bg-white dark:bg-[#17181E] px-6 py-12 text-center space-y-2">
              <div className="w-11 h-11 mx-auto rounded-[12px] bg-[#FAFAFC] dark:bg-[#22232D] border border-[#E5E5EC] dark:border-[#2E303D] flex items-center justify-center text-[#858591]">
                <CreditCard className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <p className="text-[15.5px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                No payments yet
              </p>
              <p className="text-[14px] text-[#60606F] dark:text-[#A1A1B2]">
                Your payment history will appear here after your first purchase.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block rounded-[16px] border border-[#E5E5EC] dark:border-[#262730] bg-white dark:bg-[#17181E] overflow-hidden shadow-[0_1px_3px_rgba(17,17,20,0.03)]">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[13.5px]">
                    <thead>
                      <tr className="border-b border-[#E5E5EC] dark:border-[#262730] bg-[#FAFAFC] dark:bg-[#14151B] text-[12.5px] font-medium text-[#60606F] dark:text-[#A1A1B2]">
                        <th className="py-3.5 px-5">Date</th>
                        <th className="py-3.5 px-4">Plan or purchase</th>
                        <th className="py-3.5 px-4">Amount</th>
                        <th className="py-3.5 px-4">Access period</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-5 text-right">Reference</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEFF5] dark:divide-[#262730]">
                      {billing.orders.map((order) => (
                        <tr
                          key={order.id}
                          className="hover:bg-[#FAFAFC] dark:hover:bg-[#1C1D24] transition-colors"
                        >
                          <td className="py-3.5 px-5 tabular-nums whitespace-nowrap text-[#60606F] dark:text-[#A1A1B2]">
                            {formatAccessEndDate(order.paidAt || order.createdAt)}
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-semibold text-[#111114] dark:text-[#F4F4F8]">
                              {order.packageId === 'event-pass'
                                ? 'Event Pass (60 days)'
                                : `Freelancer (${order.billingPeriod === 'annual' ? 'Annual' : 'Monthly'})`}
                            </p>
                            {order.galleryName && (
                              <p className="text-[12px] text-[#60606F] dark:text-[#A1A1B2] mt-0.5">
                                {order.galleryName}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-semibold tabular-nums whitespace-nowrap text-[#111114] dark:text-[#F4F4F8]">
                            <span>{formatPhp(order.amountPhp)}</span>
                            {order.mode === 'test' && (
                              <span className="ml-2 px-1.5 py-0.5 rounded text-[10.5px] font-semibold bg-[#FEF3C7] dark:bg-[#332409] text-[#B45309] dark:text-[#FBBF24]">
                                Test
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap text-[#60606F] dark:text-[#A1A1B2]">
                            {order.grantedAccessEndAt
                              ? `Through ${formatAccessEndDate(order.grantedAccessEndAt)}`
                              : order.paymentMethod || '—'}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-full text-[12px] font-semibold capitalize ${
                                order.status === 'paid'
                                  ? 'bg-[#ECFDF3] dark:bg-[#0F2E1E] text-[#16A34A] dark:text-[#4ADE80]'
                                  : order.status === 'pending'
                                    ? 'bg-[#FEF3C7] dark:bg-[#332409] text-[#B45309] dark:text-[#FBBF24]'
                                    : order.status === 'failed'
                                      ? 'bg-[#FEF2F2] dark:bg-[#3A161A] text-[#DC2626] dark:text-[#F87171]'
                                      : 'bg-[#F4F4F8] dark:bg-[#22232D] text-[#60606F] dark:text-[#A1A1B2]'
                              }`}
                            >
                              {order.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            {order.status === 'pending' ? (
                              <button
                                type="button"
                                onClick={() => void checkOrderPayment(order.id, null)}
                                className="text-[13px] font-semibold text-[#7020F8] dark:text-[#A78BFA] hover:underline cursor-pointer"
                              >
                                Check status
                              </button>
                            ) : (
                              <span className="text-[12px] font-mono text-[#858591]">
                                {order.paymentId || order.id.slice(0, 12)}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile Stacked Payment Cards */}
              <div className="md:hidden space-y-3">
                {billing.orders.map((order) => (
                  <article
                    key={order.id}
                    className="rounded-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[14.5px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                          {order.packageId === 'event-pass'
                            ? 'Event Pass (60 days)'
                            : `Freelancer (${order.billingPeriod === 'annual' ? 'Annual' : 'Monthly'})`}
                        </p>
                        <p className="text-[12.5px] text-[#60606F] dark:text-[#A1A1B2] tabular-nums mt-0.5">
                          {formatAccessEndDate(order.paidAt || order.createdAt)}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold capitalize ${
                          order.status === 'paid'
                            ? 'bg-[#ECFDF3] dark:bg-[#0F2E1E] text-[#16A34A] dark:text-[#4ADE80]'
                            : order.status === 'pending'
                              ? 'bg-[#FEF3C7] dark:bg-[#332409] text-[#B45309] dark:text-[#FBBF24]'
                              : 'bg-[#F4F4F8] dark:bg-[#22232D] text-[#60606F] dark:text-[#A1A1B2]'
                        }`}
                      >
                        {order.status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[13.5px] pt-2 border-t border-[#EFEFF5] dark:border-[#262730]">
                      <span className="font-bold tabular-nums text-[#111114] dark:text-[#F4F4F8]">
                        {formatPhp(order.amountPhp)}
                        {order.mode === 'test' && (
                          <span className="ml-1.5 text-[11px] font-medium text-[#B45309] dark:text-[#FBBF24]">
                            (Test)
                          </span>
                        )}
                      </span>
                      {order.status === 'pending' ? (
                        <button
                          type="button"
                          onClick={() => void checkOrderPayment(order.id, null)}
                          className="text-[13px] font-semibold text-[#7020F8] dark:text-[#A78BFA]"
                        >
                          Check status
                        </button>
                      ) : (
                        <span className="text-[12.5px] text-[#60606F] dark:text-[#A1A1B2]">
                          {order.grantedAccessEndAt
                            ? `Through ${formatAccessEndDate(order.grantedAccessEndAt)}`
                            : order.id.slice(0, 12)}
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
