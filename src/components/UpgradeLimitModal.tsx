import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Archive,
  ArrowRight,
  Check,
  Loader2,
  MessageSquarePlus,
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
import { PUBLIC_BETA_LIMIT_MESSAGE } from '../config/publicSiteFlags';

interface UpgradeLimitModalProps {
  open: boolean;
  onClose: () => void;
  targetGalleryId: string | null;
  targetGalleryName?: string;
  returnPath?: string;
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
    isPublicBetaMode,
    publicSiteInfo,
    openFeedbackModal,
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
      className="fixed inset-0 z-50 bg-[#111114]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pc-panel-enter w-full max-w-2xl bg-white dark:bg-[#17181E] text-[#111114] dark:text-[#F4F4F8] border border-[#E5E5EC] dark:border-[#2A2B35] rounded-[14px] shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#E5E5EC] dark:border-[#262730] flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[12px] font-medium text-[#7020F8] dark:text-[#A78BFA]">
              {isPublicBetaMode
                ? `Public Beta · ${activeCount} of ${limit} active galleries`
                : `${planName} · ${activeCount} of ${limit} active galleries`}
            </p>
            <h2
              id="upgrade-limit-title"
              className="text-[22px] sm:text-[24px] font-semibold tracking-[-0.025em] leading-snug"
            >
              {isPublicBetaMode
                ? 'Public Beta gallery limit reached'
                : `You’re using all ${limit} ${planName} galleries`}
            </h2>
            <p className="text-[14px] text-[#626270] dark:text-[#A1A1B2] leading-relaxed">
              {isPublicBetaMode
                ? PUBLIC_BETA_LIMIT_MESSAGE
                : targetGalleryName
                  ? `"${targetGalleryName}" is saved as a private draft. Free a slot or upgrade to publish it.`
                  : 'Your draft is preserved. Free an active slot or add capacity to publish.'}
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close upgrade options"
            className="w-9 h-9 rounded-[10px] flex items-center justify-center text-[#626270] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[78vh] overflow-y-auto">
          {checkoutError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-[10px] border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#3A161A]/60 text-[13.5px] text-[#B91C1C] dark:text-[#FCA5A5]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{checkoutError}</span>
            </div>
          )}

          {hasFreeSlotNow && onRetryPublish && (
            <div className="p-4 rounded-[12px] bg-[#ECFDF5] dark:bg-[#0F2E22] border border-[#A7F3D0] dark:border-[#166534] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-[14px] font-medium text-[#065F46] dark:text-[#6EE7B7]">
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>A gallery slot is now free ({activeCount} of {limit} active).</span>
              </div>
              <button
                type="button"
                disabled={retryingPublish}
                onClick={() => void handleRetry()}
                className="h-10 px-4 text-[13.5px] font-semibold rounded-[10px] bg-[#7020F8] text-white hover:bg-[#5814D4] disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {retryingPublish ? 'Publishing…' : 'Publish gallery now'}
              </button>
            </div>
          )}

          {/* Option 1: Archive an existing gallery */}
          <section className="p-4 sm:p-5 rounded-[14px] bg-[#FAFAFC] dark:bg-[#1E1F27] border border-[#E5E5EC] dark:border-[#2A2B35] space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Archive className="w-4 h-4 text-[#626270] dark:text-[#A1A1B2]" aria-hidden="true" />
                <h3 className="text-[15px] font-semibold">
                  {isPublicBetaMode
                    ? 'Archive a completed gallery to free a slot'
                    : '1. Archive a completed gallery'}
                </h3>
              </div>
              <span className="text-[12px] font-medium text-[#626270] dark:text-[#A1A1B2]">
                {isPublicBetaMode ? 'Instant' : '₱0 · Instant'}
              </span>
            </div>
            <p className="text-[13.5px] text-[#626270] dark:text-[#A1A1B2] leading-relaxed">
              Archived galleries do not count against your active limit and keep all settings and selections intact.
            </p>
            {publishedGalleries.length > 0 ? (
              <ul className="divide-y divide-[#E5E5EC] dark:divide-[#2A2B35] border-t border-[#E5E5EC] dark:border-[#2A2B35] pt-1">
                {publishedGalleries.slice(0, 5).map((g) => (
                  <li key={g.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-medium truncate">{g.eventName}</p>
                      <p className="text-[12px] text-[#626270] dark:text-[#A1A1B2] truncate">
                        {g.clientName ? `${g.clientName} · ` : ''}{g.photoCount} photos
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={archivingId === g.id}
                      onClick={() => void handleArchiveSlot(g.id)}
                      className="h-9 px-3.5 text-[13px] font-medium rounded-[10px] border border-[#E5E5EC] dark:border-[#343642] bg-white dark:bg-[#17181E] hover:border-[#7020F8] hover:text-[#7020F8] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {archivingId === g.id ? 'Archiving…' : 'Archive'}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-[#626270] dark:text-[#A1A1B2]">
                No active galleries to archive. You can publish immediately.
              </p>
            )}
          </section>

          {isPublicBetaMode ? (
            <section className="p-4 sm:p-5 rounded-[14px] bg-[#F4EFFF]/60 dark:bg-[#221A3B] border border-[#7020F8]/20 dark:border-[#7020F8]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-[15px] font-semibold">Need more active galleries for testing?</h3>
                <p className="text-[13.5px] text-[#4C4C5C] dark:text-[#D4D4E0] leading-relaxed">
                  {targetGalleryName
                    ? `"${targetGalleryName}" is safely saved as a draft. Let us know if you need additional access during Public Beta.`
                    : 'Your draft is safely saved. Let us know if you need additional access during Public Beta.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openFeedbackModal('other');
                  }}
                  className="inline-flex items-center gap-2 h-10 px-4 text-[13.5px] font-semibold rounded-[10px] bg-[#7020F8] text-white hover:bg-[#5814D4] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
                  <span>Contact via feedback</span>
                </button>
                {publicSiteInfo.supportEmail && (
                  <a
                    href={`mailto:${publicSiteInfo.supportEmail}?subject=${encodeURIComponent('Piclaya Public Beta access request')}`}
                    className="inline-flex items-center h-10 px-3.5 text-[13px] font-medium rounded-[10px] border border-[#E5E5EC] dark:border-[#343642] bg-white dark:bg-[#17181E] hover:border-[#7020F8] transition-colors whitespace-nowrap"
                  >
                    Email support
                  </a>
                )}
              </div>
            </section>
          ) : (
            <>
              {/* Option 2: Event Pass */}
              <section className="p-4 sm:p-5 rounded-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Ticket className="w-4 h-4 text-[#7020F8] dark:text-[#A78BFA]" aria-hidden="true" />
                    <h3 className="text-[15px] font-semibold">
                      2. Buy a {formatPhp(eventPassOffer.amountPhp)} Event Pass for this gallery
                    </h3>
                  </div>
                  <span className="text-[12px] font-medium text-[#7020F8] dark:text-[#A78BFA]">One-time · 60 days</span>
                </div>
                <p className="text-[13.5px] text-[#626270] dark:text-[#A1A1B2] leading-relaxed">
                  Adds 1 dedicated active slot for <strong className="text-[#111114] dark:text-white">{targetGalleryName || 'this gallery'}</strong> with Freelancer studio branding until <strong className="text-[#111114] dark:text-white">{eventPassEndDate}</strong>. Manual renewal — no recurring charge.
                </p>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="text-[12px] text-[#626270] dark:text-[#A1A1B2]">
                    PayMongo Checkout · GCash, Maya, Cards &amp; QRPh
                  </span>
                  <button
                    type="button"
                    disabled={startingCheckout !== null || !targetGalleryId}
                    onClick={() => void handleStartEventPass()}
                    className="inline-flex items-center gap-2 h-10 px-4 text-[13.5px] font-semibold rounded-[10px] border border-[#111114] dark:border-[#E5E5EC] bg-[#111114] dark:bg-white text-white dark:text-[#111114] hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer whitespace-nowrap"
                  >
                    {startingCheckout === 'event-pass' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{eventPassOffer.ctaLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </section>

              {/* Option 3: Upgrade to Freelancer */}
              <section className="p-4 sm:p-5 rounded-[14px] bg-[#F4EFFF]/60 dark:bg-[#221A3B] border border-[#7020F8]/25 dark:border-[#7020F8]/40 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#7020F8] dark:text-[#C4B5FD]" aria-hidden="true" />
                    <h3 className="text-[15px] font-semibold">
                      3. Upgrade to Freelancer (20 active galleries)
                    </h3>
                  </div>
                  <div className="inline-flex p-0.5 rounded-[10px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] text-[12px]">
                    <button
                      type="button"
                      onClick={() => setFreelancerPeriod('monthly')}
                      className={`px-3 py-1 rounded-[8px] font-medium cursor-pointer transition-colors ${
                        freelancerPeriod === 'monthly'
                          ? 'bg-[#7020F8] text-white'
                          : 'text-[#626270] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white'
                      }`}
                    >
                      ₱299 / month
                    </button>
                    <button
                      type="button"
                      onClick={() => setFreelancerPeriod('annual')}
                      className={`px-3 py-1 rounded-[8px] font-medium cursor-pointer transition-colors ${
                        freelancerPeriod === 'annual'
                          ? 'bg-[#7020F8] text-white'
                          : 'text-[#626270] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white'
                      }`}
                    >
                      ₱2,990 / year
                    </button>
                  </div>
                </div>
                <p className="text-[13.5px] text-[#4C4C5C] dark:text-[#D4D4E0] leading-relaxed">
                  Publish up to 20 active galleries with custom studio branding and no Piclaya attribution. Active through <strong className="text-[#111114] dark:text-white">{freelancerEndDate}</strong> — manual renewal, no auto-charge.
                </p>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <Link
                    to="/billing"
                    onClick={onClose}
                    className="text-[13px] font-medium text-[#7020F8] dark:text-[#C4B5FD] hover:underline"
                  >
                    Compare all plans in Billing
                  </Link>
                  <button
                    type="button"
                    disabled={startingCheckout !== null}
                    onClick={() => void handleStartFreelancer()}
                    className="inline-flex items-center gap-2 h-10 px-4 text-[13.5px] font-semibold rounded-[10px] bg-[#7020F8] text-white hover:bg-[#5814D4] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {startingCheckout === 'freelancer' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{freelancerOffer.ctaLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
