import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Loader2, ShieldAlert, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BrandLoadingIndicator } from '../components/PiclayaLogo';
import { SuperAdminNavbar, type SuperAdminSection } from '../components/admin/SuperAdminNavbar';
import { SuperAdminOverviewSection } from '../components/admin/SuperAdminOverviewSection';
import {
  SuperAdminSampleGalleriesSection,
  type SampleUpdateActionType,
} from '../components/admin/SuperAdminSampleGalleriesSection';
import { SuperAdminUsersSection } from '../components/admin/SuperAdminUsersSection';
import { SuperAdminPlansSection } from '../components/admin/SuperAdminPlansSection';
import { SuperAdminSettingsSection } from '../components/admin/SuperAdminSettingsSection';
import { SuperAdminFeedbackSection } from '../components/admin/SuperAdminFeedbackSection';
import { buildPublicGalleryUrl } from '../utils/galleryUtils';
import type {
  DriveProviderStatus,
  FeedbackStatus,
  FeedbackSubmission,
  PersistenceStatus,
  PlanDefinition,
  PlatformSettings,
  SuperAdminOverview,
  SuperAdminPaymentGatewayStatus,
  SuperAdminSampleCandidate,
  SuperAdminUserSummary,
} from '../types/gallery';

export function SuperAdminPage() {
  const navigate = useNavigate();
  const {
    authReady,
    currentUser,
    userProfile,
    isSuperAdmin,
    getAuthHeaders,
    pushToast,
    toasts,
    dismissToast,
    refreshPublicSiteInfo,
    refreshBootstrap,
    uiTheme,
    toggleUiTheme,
    signOutAccount,
  } = useApp();

  const isDark = uiTheme === 'dark';

  const [section, setSection] = useState<SuperAdminSection>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [overview, setOverview] = useState<SuperAdminOverview | null>(null);
  const [driveStatus, setDriveStatus] = useState<DriveProviderStatus | null>(null);
  const [persistence, setPersistence] = useState<PersistenceStatus | null>(null);
  const [paymentGateway, setPaymentGateway] = useState<SuperAdminPaymentGatewayStatus | null>(null);
  const [users, setUsers] = useState<SuperAdminUserSummary[]>([]);
  const [plans, setPlans] = useState<PlanDefinition[]>([]);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings | null>(null);
  const [sampleCandidates, setSampleCandidates] = useState<SuperAdminSampleCandidate[]>([]);
  const [featuredSampleId, setFeaturedSampleId] = useState<string | null>(null);
  const [sampleGalleryIds, setSampleGalleryIds] = useState<string[]>([]);
  const [resolvedFeaturedSlug, setResolvedFeaturedSlug] = useState<string>('cebu-garden-wedding');
  const [feedbackItems, setFeedbackItems] = useState<FeedbackSubmission[]>([]);

  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [busyFeedbackId, setBusyFeedbackId] = useState<string | null>(null);
  const [savingPlanId, setSavingPlanId] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingSamples, setSavingSamples] = useState(false);

  useEffect(() => {
    document.title = 'Super Admin · Piclaya';
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!currentUser) {
      navigate('/login?next=%2Fsuper-admin', { replace: true });
      return;
    }
    if (!currentUser.emailVerified && !userProfile?.emailVerified) {
      navigate('/verify-email?next=%2Fsuper-admin', { replace: true });
    }
  }, [authReady, currentUser, userProfile, navigate]);

  const loadAll = useCallback(async () => {
    if (!currentUser || !isSuperAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const headers = await getAuthHeaders();
      const [ovRes, usrRes, plRes, setRes, sampleRes, fbRes] = await Promise.all([
        fetch('/api/super-admin/overview', { headers, cache: 'no-store' }),
        fetch('/api/super-admin/users', { headers, cache: 'no-store' }),
        fetch('/api/super-admin/plans', { headers, cache: 'no-store' }),
        fetch('/api/super-admin/settings', { headers, cache: 'no-store' }),
        fetch('/api/super-admin/sample-galleries', { headers, cache: 'no-store' }),
        fetch('/api/super-admin/feedback', { headers, cache: 'no-store' }),
      ]);

      if (!ovRes.ok || !usrRes.ok || !plRes.ok || !setRes.ok || !sampleRes.ok || !fbRes.ok) {
        throw new Error('Unable to load Super Admin console data.');
      }

      const [ovData, usrData, plData, setData, sampleData, fbData] = await Promise.all([
        ovRes.json(),
        usrRes.json(),
        plRes.json(),
        setRes.json(),
        sampleRes.json(),
        fbRes.json(),
      ]);

      setOverview(ovData.overview || null);
      setDriveStatus(ovData.driveStatus || null);
      setPersistence(ovData.persistence || null);
      setPaymentGateway(ovData.paymentGateway || null);
      setUsers(usrData.users || []);
      setPlans(plData.plans || []);
      setPlatformSettings(setData.settings || null);
      setSampleCandidates(sampleData.candidates || []);
      setFeaturedSampleId(sampleData.featuredSampleGalleryId ?? null);
      setSampleGalleryIds(sampleData.sampleGalleryIds || []);
      setResolvedFeaturedSlug(sampleData.resolvedFeaturedSlug || 'cebu-garden-wedding');
      setFeedbackItems(fbData.feedback || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load platform data.');
    } finally {
      setLoading(false);
    }
  }, [currentUser, isSuperAdmin, getAuthHeaders]);

  useEffect(() => {
    if (authReady && currentUser && isSuperAdmin) {
      void loadAll();
    } else if (authReady) {
      setLoading(false);
    }
  }, [authReady, currentUser, isSuperAdmin, loadAll]);

  const userCountsByPlan = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const u of users) {
      counts[u.profile.planId] = (counts[u.profile.planId] || 0) + 1;
    }
    return counts;
  }, [users]);

  const planBreakdown = useMemo(
    () =>
      plans.map((pl) => ({
        planId: pl.id,
        planName: pl.name,
        userCount: userCountsByPlan[pl.id] || 0,
      })),
    [plans, userCountsByPlan],
  );

  const handleUpdateUser = async (
    uid: string,
    patch: { status?: 'active' | 'suspended'; planId?: string },
  ): Promise<boolean> => {
    setBusyUserId(uid);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/super-admin/users/${encodeURIComponent(uid)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error || 'Unable to update account.', 'error');
        return false;
      }
      pushToast('User account updated.', 'success');
      await loadAll();
      return true;
    } catch {
      pushToast('Network error updating account.', 'error');
      return false;
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDeleteUser = async (uid: string): Promise<boolean> => {
    setBusyUserId(uid);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/super-admin/users/${encodeURIComponent(uid)}`, {
        method: 'DELETE',
        headers,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        pushToast(data.error || 'Unable to delete account.', 'error');
        return false;
      }
      const deletedLabel =
        data.deletedUser?.fullName || data.deletedUser?.email || 'User account';
      if (data.firebaseAuthDeleted) {
        pushToast(`Deleted ${deletedLabel} and removed their Firebase login.`, 'success');
      } else if (data.firebaseAuthWarning) {
        pushToast(
          `Deleted ${deletedLabel}'s Piclaya data. Firebase Auth note: ${data.firebaseAuthWarning}`,
          'info',
        );
      } else {
        pushToast(
          `Deleted ${deletedLabel}'s Piclaya account and galleries. Delete their login in Firebase Console if needed.`,
          'success',
        );
      }
      await Promise.all([loadAll(), refreshPublicSiteInfo()]);
      return true;
    } catch {
      pushToast('Network error deleting account.', 'error');
      return false;
    } finally {
      setBusyUserId(null);
    }
  };

  const handlePlanChange = (
    planId: string,
    updater: (plan: PlanDefinition) => PlanDefinition,
  ) => {
    setPlans((prev) => prev.map((p) => (p.id === planId ? updater(p) : p)));
  };

  const handleSavePlan = async (plan: PlanDefinition) => {
    setSavingPlanId(plan.id);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/super-admin/plans/${encodeURIComponent(plan.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(plan),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error || 'Failed to save plan configuration.', 'error');
        return;
      }
      pushToast(`Saved "${plan.name}" plan configuration.`, 'success');
      await loadAll();
    } catch {
      pushToast('Network error saving plan.', 'error');
    } finally {
      setSavingPlanId(null);
    }
  };

  const handleSavePlatformSettings = async (nextSettings: PlatformSettings): Promise<boolean> => {
    setSavingSettings(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/super-admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(nextSettings),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error || 'Failed to save platform settings.', 'error');
        return false;
      }
      setPlatformSettings(data.settings);
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              earlyAccessEnabled: Boolean(data.settings?.earlyAccessEnabled),
              registrationOpen: Boolean(data.settings?.registrationOpen),
            }
          : prev,
      );
      await Promise.all([refreshPublicSiteInfo(), refreshBootstrap()]);
      pushToast('Platform settings saved.', 'success');
      return true;
    } catch {
      pushToast('Network error saving platform settings.', 'error');
      return false;
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUpdateFeedbackStatus = async (
    feedbackId: string,
    status: FeedbackStatus,
  ): Promise<boolean> => {
    setBusyFeedbackId(feedbackId);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/super-admin/feedback/${encodeURIComponent(feedbackId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.feedback) {
        pushToast(data.error || 'Unable to update feedback status.', 'error');
        return false;
      }
      setFeedbackItems((prev) =>
        prev.map((item) => (item.id === feedbackId ? (data.feedback as FeedbackSubmission) : item)),
      );
      pushToast('Feedback status updated.', 'success');
      return true;
    } catch {
      pushToast('Network error updating feedback status.', 'error');
      return false;
    } finally {
      setBusyFeedbackId(null);
    }
  };

  const handleUpdateSamples = async (
    patch: {
      featuredSampleGalleryId?: string | null;
      sampleGalleryIds?: string[];
    },
    actionType: SampleUpdateActionType,
  ): Promise<boolean> => {
    if (savingSamples) return false;
    setSavingSamples(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/super-admin/sample-galleries', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error || 'Failed to update sample galleries.', 'error');
        return false;
      }
      setSampleCandidates(data.candidates || []);
      setFeaturedSampleId(data.featuredSampleGalleryId ?? null);
      setSampleGalleryIds(data.sampleGalleryIds || []);
      setResolvedFeaturedSlug(data.resolvedFeaturedSlug || 'cebu-garden-wedding');
      if (data.settings) setPlatformSettings(data.settings);
      await refreshPublicSiteInfo();

      const toastMessage =
        actionType === 'add'
          ? 'Gallery added to homepage samples.'
          : actionType === 'feature'
            ? 'Featured gallery updated.'
            : actionType === 'remove'
              ? 'Gallery removed from homepage samples.'
              : 'Restored default homepage sample.';
      pushToast(toastMessage, 'success');
      return true;
    } catch {
      pushToast('Network error updating sample galleries.', 'error');
      return false;
    } finally {
      setSavingSamples(false);
    }
  };

  const handleCopySampleLink = useCallback(
    (slug: string, label?: string) => {
      const url = buildPublicGalleryUrl(
        platformSettings?.publicBaseUrl || '',
        slug,
        typeof window !== 'undefined' ? window.location.origin : '',
      );
      void navigator.clipboard
        .writeText(url)
        .then(() => {
          pushToast(label ? `Copied link for "${label}".` : 'Gallery link copied.', 'success');
        })
        .catch(() => {
          pushToast('Copy failed — copy the link manually.', 'info');
        });
    },
    [platformSettings?.publicBaseUrl, pushToast],
  );

  const handleSignOut = async () => {
    await signOutAccount();
    navigate('/', { replace: true });
  };

  if (!authReady || (currentUser && currentUser.emailVerified && !userProfile)) {
    return (
      <BrandLoadingIndicator
        label="Loading Super Admin console…"
        tone={isDark ? 'dark' : 'light'}
        fullScreen
      />
    );
  }

  if (!currentUser || (!currentUser.emailVerified && !userProfile?.emailVerified)) {
    return null;
  }

  if (!isSuperAdmin) {
    return (
      <div className="min-h-screen bg-white dark:bg-[#111216] text-[#111114] dark:text-[#F4F4F8] flex items-center justify-center px-6">
        <div className="max-w-md w-full rounded-[16px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] p-8 sm:p-10 text-center space-y-5 shadow-[0_12px_36px_rgba(17,17,20,0.06)]">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#FEF2F2] dark:bg-[#3A161A] border border-[#FECACA] dark:border-[#7F1D1D] flex items-center justify-center">
            <ShieldAlert className="w-5 h-5 text-[#DC2626] dark:text-[#F87171]" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="text-[24px] font-bold tracking-[-0.03em]">
              Super Admin access required
            </h1>
            <p className="text-[14.5px] text-[#60606F] dark:text-[#A1A1B2] leading-relaxed">
              This platform console is restricted to authorized Super Administrators.
            </p>
          </div>
          <Link
            to="/dashboard"
            className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-[10px] text-[14px] font-semibold bg-[#7020F8] hover:bg-[#5814D4] text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to workspace</span>
          </Link>
        </div>
      </div>
    );
  }

  const displayName = userProfile?.fullName || currentUser.displayName || 'Super Admin';
  const displayEmail = userProfile?.email || currentUser.email || '';

  return (
    <div className="min-h-screen bg-white dark:bg-[#111216] text-[#111114] dark:text-[#F4F4F8] flex flex-col">
      <SuperAdminNavbar
        activeSection={section}
        onSelectSection={setSection}
        counts={{
          samples: sampleGalleryIds.length,
          feedback: feedbackItems.filter(
            (i) => i.status === 'new' || i.status === 'under_review' || i.status === 'in_progress',
          ).length,
          users: users.length,
          plans: plans.length,
        }}
        loading={loading}
        onRefresh={() => void loadAll()}
        displayName={displayName}
        displayEmail={displayEmail}
        isDark={isDark}
        onToggleTheme={toggleUiTheme}
        onSignOut={() => void handleSignOut()}
      />

      <main className="flex-1 w-full px-4 sm:px-[4.5vw] pt-8 sm:pt-10 pb-16">
        <div className="max-w-[1360px] mx-auto space-y-6">
          {error && (
            <div
              role="alert"
              className="p-4 rounded-[12px] border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#3A161A]/60 text-[13.5px] text-[#B91C1C] dark:text-[#FCA5A5] flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadAll()}
                className="text-[13px] font-semibold underline underline-offset-4 cursor-pointer shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {loading && !overview ? (
            <div className="py-28 flex flex-col items-center justify-center gap-3 text-[#60606F] dark:text-[#A1A1B2]">
              <Loader2 className="w-5 h-5 animate-spin text-[#7020F8]" aria-hidden="true" />
              <p className="text-[14px]">Loading platform console…</p>
            </div>
          ) : (
            <>
              {section === 'overview' && overview && (
                <SuperAdminOverviewSection
                  overview={overview}
                  driveStatus={driveStatus}
                  persistence={persistence}
                  paymentGateway={paymentGateway}
                  planBreakdown={planBreakdown}
                />
              )}

              {section === 'samples' && (
                <SuperAdminSampleGalleriesSection
                  candidates={sampleCandidates}
                  featuredSampleGalleryId={featuredSampleId}
                  sampleGalleryIds={sampleGalleryIds}
                  resolvedFeaturedSlug={resolvedFeaturedSlug}
                  saving={savingSamples}
                  onUpdateSamples={handleUpdateSamples}
                  onCopyLink={handleCopySampleLink}
                />
              )}

              {section === 'feedback' && (
                <SuperAdminFeedbackSection
                  items={feedbackItems}
                  busyFeedbackId={busyFeedbackId}
                  onUpdateStatus={handleUpdateFeedbackStatus}
                />
              )}

              {section === 'users' && (
                <SuperAdminUsersSection
                  users={users}
                  plans={plans}
                  currentUserUid={currentUser.uid}
                  busyUserId={busyUserId}
                  onUpdateUser={handleUpdateUser}
                  onDeleteUser={handleDeleteUser}
                />
              )}

              {section === 'plans' && (
                <SuperAdminPlansSection
                  plans={plans}
                  userCountsByPlan={userCountsByPlan}
                  savingPlanId={savingPlanId}
                  onPlanChange={handlePlanChange}
                  onSavePlan={handleSavePlan}
                />
              )}

              {section === 'settings' && platformSettings && (
                <SuperAdminSettingsSection
                  savedSettings={platformSettings}
                  driveStatus={driveStatus}
                  persistence={persistence}
                  paymentGateway={paymentGateway}
                  saving={savingSettings}
                  onSave={handleSavePlatformSettings}
                />
              )}
            </>
          )}
        </div>
      </main>

      {/* Toast Notifications (matching AdminLayout) */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-5 right-4 sm:right-6 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pc-menu-pop flex items-start justify-between gap-3 px-4 py-3 rounded-[12px] text-[13.5px] border shadow-[0_12px_32px_rgba(17,17,20,0.18)] ${
                toast.tone === 'error'
                  ? 'bg-[#DC2626] text-white border-[#B91C1C]'
                  : 'bg-[#111114] dark:bg-[#22232D] text-white border-white/10'
              }`}
            >
              <span className="leading-relaxed">{toast.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="opacity-75 hover:opacity-100 shrink-0 mt-0.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
