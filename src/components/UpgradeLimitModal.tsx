import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Archive,
  ArrowRight,
  Check,
  Loader2,
  Sparkles,
  Ticket,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import {
  calculatePrepaidAccessEndDate,
  formatAccessEndDate,
  formatPhp,
  resolvePrepaidOffer,
} from '../../shared/planCatalog';
import type { BillingPeriod } from '../data/pricingPackages';

interface UpgradeLimitModalProps {
  open: boolean;
  onClose: () => void;
  /** Target gallery ID the user was trying to publish (must be saved as a draft so Event Pass binds to it) */
  targetGalleryId: string | null;
  targetGalleryName?: string;
  /** Safe internal return path after checkout completes (e.g. /editor/:id?resumePublish=1) */
  returnPath?: string;
  /** Optional callback triggered when the user archives a gallery and clicks "Publish now" */
  onRetryPublish?: () => Promise<void> | void;
}

export function UpgradeLimitModal({
  open,
  onClose,
  targetGalleryId,
  targetGalleryName,
  returnPath,
  onRetryPublish,
}: UpgradeLimitModalProps) {
  const {
    billing,
    galleries,
    archiveGallery,
    startBillingCheckout,
    pushToast,
  } = useApp();

  const [freelancerPeriod, setFreelancerPeriod] = useState<BillingPeriod>('monthly');
  const [archivingId, setArchivingId] = useState<string | null>(null);
  const [startingCheckout, setStartingCheckout] = useState<'event-pass' | 'freelancer' | null>(null);
  const [retryingPublish, setRetryingPublish] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useAccessibleDialog(open, onClose, closeBtnRef);

  const activePassIds = useMemo(
    () => new Set((billing?.activeEventPasses || []).map((p) => p.galleryId)),
    [billing],
  );

  const publishedGalleries = useMemo(() => {
    const nowMs = Date.now();
    return galleries.filter(
      (g) =>
        g.status === 'published' &&
        (Date.parse(g.expiresAt) || 0) > nowMs &&
        !activePassIds.has(g.id),
    );
  }, [galleries, activePassIds]);

  if (!open) return null;

  const limit = billing?.activeGalleriesLimit ?? 3;
  const activeCount = billing?.baseActiveGalleriesCount ?? publishedGalleries.length;
  const planName = billing?.effectivePlanName || 'Free';
  const hasFreeSlotNow = limit === null || activeCount < limit;

  const freelancerOffer = resolvePrepaidOffer('freelancer', freelancerPeriod)!;
  const eventPassOffer = resolvePrepaidOffer('event-pass', 'one_time_60d')!;

  const now = new Date();
  const freelancerBaseDate =
    billing?.effectivePlanId === 'freelancer' &&
    billing.paidThroughAt &&
    Date.parse(billing.paidThroughAt) > now.getTime()
      ? billing.paidThroughAt
      : now;
  const freelancerEndDate = formatAccessEndDate(
    calculatePrepaidAccessEndDate(freelancerBaseDate, freelancerPeriod),
  );
  const eventPassEndDate = formatAccessEndDate(
    calculatePrepaidAccessEndDate(now, 'one_time_60d'),
  );

  const handleArchiveSlot = async (galleryId: string) => {
    setCheckoutError(null);
    setArchivingId(galleryId);
    try {
      await archiveGallery(galleryId);
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Unable to archive gallery.');
    } finally {
      setArchivingId(null);
    }
  };

  const handleStartEventPass = async () => {
    if (!targetGalleryId) {
      setCheckoutError('Save this gallery as a draft first so the Event Pass can bind to it.');
      return;
    }
    setCheckoutError(null);
    setStartingCheckout('event-pass');
    try {
      const result = await startBillingCheckout({
        packageId: 'event-pass',
        billingPeriod: 'one_time_60d',
        galleryId: targetGalleryId,
        returnPath: returnPath || `/editor/${encodeURIComponent(targetGalleryId)}?resumePublish=1`,
      });
      window.location.assign(result.checkoutUrl);
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Unable to start PayMongo checkout.');
      setStartingCheckout(null);
    }
  };

  const handleStartFreelancer = async () => {
    setCheckoutError(null);
    setStartingCheckout('freelancer');
    try {
      const result = await startBillingCheckout({
        packageId: 'freelancer',
        billingPeriod: freelancerPeriod,
        returnPath:
          returnPath ||
          (targetGalleryId ? `/editor/${encodeURIComponent(targetGalleryId)}?resumePublish=1` : '/dashboard'),
      });
      window.location.assign(result.checkoutUrl);
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Unable to start PayMongo checkout.');
      setStartingCheckout(null);
    }
  };

  const handleRetry = async () => {
    if (!onRetryPublish) {
      onClose();
      return;
    }
    setRetryingPublish(true);
    try {
      await onRetryPublish();
      onClose();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to publish yet.', 'error');
    } finally {
      setRetryingPublish(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-limit-title"
      className="fixed inset-0 z-50 bg-[#101D17]/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-[#FCF8F2] text-[#201D1A] border border-[#201D1A]/15 rounded-2xl shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="pg-surface-forest px-6 py-5 bg-[#172820] text-[#FFFBF5] flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#F3AE93]">
              {planName} · {activeCount} of {limit} active galleries
            </p>
            <h2
              id="upgrade-limit-title"
              className="font-editorial text-[28px] sm:text-[32px] font-normal leading-tight"
            >
              You’re using all {limit} {planName} galleries.
            </h2>
            <p className="text-[13px] text-[#CFC8BC] leading-relaxed">
              {targetGalleryName
                ? `"${targetGalleryName}" is safely saved as a draft. Choose how you want to publish it:`
                : 'Your draft is preserved. Choose how you want to free or add an active gallery slot:'}
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close upgrade options"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#CFC8BC] hover:text-[#FFFBF5] hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[78vh] overflow-y-auto">
          {checkoutError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-xl border border-[#A33F30]/35 bg-[#A33F30]/10 text-[13px] text-[#8A3326]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{checkoutError}</span>
            </div>
          )}

          {/* If user just freed a slot by archiving, surface instant publish */}
          {hasFreeSlotNow && onRetryPublish && (
            <div className="p-4 rounded-xl bg-[#172820]/8 border border-[#172820]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-[13px] font-medium text-[#201D1A]">
                <Check className="w-4 h-4 text-[#172820] shrink-0" aria-hidden="true" />
                <span>A gallery slot is now free ({activeCount} of {limit} active).</span>
              </div>
              <button
                type="button"
                disabled={retryingPublish}
                onClick={() => void handleRetry()}
                className="px-5 py-2.5 text-xs font-medium rounded-full bg-[#A33F30] text-[#FFFBF5] hover:bg-[#8A3326] disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {retryingPublish ? 'Publishing…' : 'Publish gallery now'}
              </button>
            </div>
          )}

          {/* Option 1: Archive an existing gallery */}
          <section className="p-4 sm:p-5 rounded-xl bg-[#F7F1E7] border border-[#201D1A]/12 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Archive className="w-4 h-4 text-[#172820]" aria-hidden="true" />
                <h3 className="text-[15px] font-semibold">1. Archive a completed gallery</h3>
              </div>
              <span className="text-[12px] font-medium text-[#172820]">₱0 · Instant</span>
            </div>
            <p className="text-[13px] text-[#554F47] leading-relaxed">
              Archived galleries do not count against your active limit and keep all settings and
              selections intact.
            </p>
            {publishedGalleries.length > 0 ? (
              <ul className="divide-y divide-[#201D1A]/10 border-t border-[#201D1A]/10 pt-1">
                {publishedGalleries.slice(0, 5).map((g) => (
                  <li key={g.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium truncate">{g.eventName}</p>
                      <p className="text-[11px] text-[#554F47] truncate">
                        {g.clientName} · {g.photoCount} photos
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={archivingId === g.id}
                      onClick={() => void handleArchiveSlot(g.id)}
                      className="px-3.5 py-1.5 text-xs font-medium rounded-full border border-[#201D1A]/25 text-[#201D1A] hover:bg-[#172820] hover:text-[#FFFBF5] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {archivingId === g.id ? 'Archiving…' : 'Archive'}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[12px] text-[#554F47]">
                No active galleries to archive. You can publish immediately.
              </p>
            )}
          </section>

          {/* Option 2: Buy a ₱149 Event Pass for this event */}
          <section className="p-4 sm:p-5 rounded-xl bg-[#FFFBF5] border border-[#201D1A]/16 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Ticket className="w-4 h-4 text-[#A33F30]" aria-hidden="true" />
                <h3 className="text-[15px] font-semibold">
                  2. Buy a {formatPhp(eventPassOffer.amountPhp)} Event Pass for this event
                </h3>
              </div>
              <span className="text-[12px] font-medium text-[#A33F30]">One-time · 60 days</span>
            </div>
            <p className="text-[13px] text-[#554F47] leading-relaxed">
              Adds 1 dedicated active slot bound to{' '}
              <strong>{targetGalleryName || 'this gallery'}</strong> with Freelancer studio branding
              until <strong>{eventPassEndDate}</strong>. Manual renewal — no recurring charge. At
              expiry, only this gallery archives automatically while retaining its settings and
              selections.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-[12px] text-[#554F47]">
                PayMongo Hosted Checkout · GCash, Maya, Cards &amp; QRPh
              </span>
              <button
                type="button"
                disabled={startingCheckout !== null || !targetGalleryId}
                onClick={() => void handleStartEventPass()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium rounded-full bg-[#172820] text-[#FFFBF5] hover:bg-[#101D17] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                {startingCheckout === 'event-pass' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{eventPassOffer.ctaLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </section>

          {/* Option 3: Upgrade to Freelancer */}
          <section className="pg-surface-forest p-4 sm:p-5 rounded-xl bg-[#172820] text-[#FFFBF5] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#F3AE93]" aria-hidden="true" />
                <h3 className="text-[15px] font-semibold">
                  3. Upgrade to Freelancer (20 active galleries)
                </h3>
              </div>
              <div className="inline-flex p-0.5 rounded-full bg-white/10 border border-white/15 text-[11px]">
                <button
                  type="button"
                  onClick={() => setFreelancerPeriod('monthly')}
                  className={`px-3 py-1 rounded-full font-medium cursor-pointer transition-colors ${
                    freelancerPeriod === 'monthly'
                      ? 'bg-[#FFFBF5] text-[#172820]'
                      : 'text-[#CFC8BC] hover:text-white'
                  }`}
                >
                  ₱299 / month
                </button>
                <button
                  type="button"
                  onClick={() => setFreelancerPeriod('annual')}
                  className={`px-3 py-1 rounded-full font-medium cursor-pointer transition-colors ${
                    freelancerPeriod === 'annual'
                      ? 'bg-[#FFFBF5] text-[#172820]'
                      : 'text-[#CFC8BC] hover:text-white'
                  }`}
                >
                  ₱2,990 / year
                </button>
              </div>
            </div>
            <p className="text-[13px] text-[#CFC8BC] leading-relaxed">
              Publish up to 20 active galleries with custom studio branding and no Piclaya
              attribution. Prepaid period active through{' '}
              <strong className="text-[#FFFBF5]">{freelancerEndDate}</strong> — manual renewal, no
              auto-charge.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <Link
                to="/billing"
                onClick={onClose}
                className="text-[12px] text-[#F3AE93] underline underline-offset-4 hover:text-[#FFFBF5]"
              >
                Compare all plans in Billing
              </Link>
              <button
                type="button"
                disabled={startingCheckout !== null}
                onClick={() => void handleStartFreelancer()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-full bg-[#F3AE93] text-[#172820] hover:bg-[#ECA082] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                {startingCheckout === 'freelancer' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{freelancerOffer.ctaLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
