import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogOut,
  MailCheck,
  MessageSquarePlus,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatFirebaseAuthError,
  sendPasswordReset,
  updateCurrentUserDisplayName,
} from '../lib/firebase';
import { PUBLIC_BETA_DASHBOARD_MESSAGE } from '../config/publicSiteFlags';

export function AccountSettingsPage() {
  const navigate = useNavigate();
  const {
    currentUser,
    userProfile,
    plan,
    isSuperAdmin,
    isPublicBetaMode,
    openFeedbackModal,
    getAuthHeaders,
    syncUserSession,
    signOutAccount,
    pushToast,
  } = useApp();

  const [fullName, setFullName] = useState('');
  const [saving, setSaving] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Account · Piclaya';
  }, []);

  useEffect(() => {
    setFullName(userProfile?.fullName || currentUser?.displayName || '');
  }, [userProfile, currentUser]);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleaned = fullName.trim();
    if (cleaned.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }

    setSaving(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/account/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ fullName: cleaned }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to update your profile name.');
        return;
      }
      await updateCurrentUserDisplayName(cleaned).catch(() => {});
      await syncUserSession(cleaned);
      pushToast('Profile name updated.', 'success');
    } catch {
      setError('Unable to save changes right now.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendPasswordReset = async () => {
    if (!currentUser?.email) return;
    setSendingReset(true);
    setError(null);
    try {
      await sendPasswordReset(currentUser.email);
      setResetSent(true);
      pushToast('Password reset email sent.', 'success');
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setSendingReset(false);
    }
  };

  const handleSignOut = async () => {
    await signOutAccount();
    navigate('/');
  };

  if (!currentUser) {
    return null;
  }

  const isVerified = Boolean(currentUser.emailVerified || userProfile?.emailVerified);

  return (
    <div className="w-full px-4 sm:px-[4.5vw] pt-8 sm:pt-10 pb-12">
      <div className="max-w-[760px] mx-auto space-y-6">
        <div className="space-y-3">
          <Link
            to="/settings"
            className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#626270] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Settings
          </Link>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[12.5px] font-semibold text-[#7020F8] dark:text-[#A78BFA]">
                {isSuperAdmin ? 'Super Admin' : 'Photographer account'}
              </p>
              <h1 className="text-[36px] sm:text-[42px] font-semibold tracking-[-0.035em] leading-[1.08]">
                Account settings
              </h1>
            </div>
            <Link
              to="/settings"
              className="h-10 px-4 rounded-[10px] text-[13.5px] font-semibold border border-[#E5E5EC] dark:border-[#2A2B35] inline-flex items-center hover:border-[#7020F8] transition-colors"
            >
              Studio settings
            </Link>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-[10px] border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#3A161A]/60 text-[13.5px] text-[#B91C1C] dark:text-[#FCA5A5]"
          >
            {error}
          </div>
        )}

        <section className="rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] p-6">
          <h2 className="text-[20px] font-semibold tracking-[-0.02em] mb-4">Personal details</h2>
          <form onSubmit={handleSaveName} className="space-y-4">
            <div>
              <label
                htmlFor="acct-fullname"
                className="block text-[14px] font-semibold mb-1.5"
              >
                Full name
              </label>
              <input
                id="acct-fullname"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full max-w-md h-12 px-4 rounded-[10px] text-[15px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35]"
              />
            </div>

            <div>
              <span className="block text-[14px] font-semibold mb-1">Email address</span>
              <div className="flex flex-wrap items-center gap-3 text-[15px]">
                <span>{currentUser.email}</span>
                {isVerified ? (
                  <span className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#16A34A]">
                    <MailCheck className="w-4 h-4" />
                    Verified
                  </span>
                ) : (
                  <Link
                    to="/verify-email?next=%2Faccount"
                    className="inline-flex items-center gap-1 text-[13px] font-medium text-[#7020F8] hover:underline"
                  >
                    <ShieldAlert className="w-4 h-4" />
                    Verify email
                  </Link>
                )}
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-[10px] text-[14px] font-semibold bg-[#7020F8] hover:bg-[#5814D4] text-white disabled:opacity-60 cursor-pointer"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Save changes</span>
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {isPublicBetaMode && !isSuperAdmin ? (
            <>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <h2 className="text-[20px] font-semibold tracking-[-0.02em]">Public Beta access</h2>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF] text-[11px] font-semibold">
                    Public Beta
                  </span>
                </div>
                <p className="text-[14px] text-[#626270] dark:text-[#A1A1B2] max-w-md">
                  {PUBLIC_BETA_DASHBOARD_MESSAGE}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openFeedbackModal('feedback')}
                className="h-10 px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 hover:border-[#7020F8] hover:text-[#7020F8] shrink-0 cursor-pointer"
              >
                <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
                <span>Give Feedback</span>
              </button>
            </>
          ) : (
            <>
              <div className="space-y-1">
                <h2 className="text-[20px] font-semibold tracking-[-0.02em]">
                  {plan?.name || 'Free'} plan
                </h2>
                <p className="text-[14px] text-[#626270] dark:text-[#A1A1B2] max-w-md">
                  {plan?.description || 'Manage your gallery limits and package options in Billing.'}
                </p>
              </div>
              <Link
                to="/billing"
                className="h-10 px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] text-[13.5px] font-semibold inline-flex items-center justify-center hover:border-[#7020F8] shrink-0"
              >
                Billing &amp; plan
              </Link>
            </>
          )}
        </section>

        <section className="rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-[20px] font-semibold tracking-[-0.02em]">
              Password &amp; sign-in security
            </h2>
            <p className="text-[14px] text-[#626270] dark:text-[#A1A1B2]">
              Send a secure password reset link directly to <strong className="text-[#111114] dark:text-white">{currentUser.email}</strong>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleSendPasswordReset}
              disabled={sendingReset}
              className="inline-flex items-center gap-2 h-11 px-4 rounded-[10px] text-[14px] font-semibold border border-[#E5E5EC] dark:border-[#2A2B35] hover:border-[#7020F8] disabled:opacity-60 cursor-pointer"
            >
              {sendingReset ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <KeyRound className="w-4 h-4 text-[#626270]" />
              )}
              <span>Send password reset email</span>
            </button>
            {resetSent && (
              <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#16A34A]">
                <CheckCircle2 className="w-4 h-4" />
                Reset link sent
              </span>
            )}
          </div>
        </section>

        <section className="rounded-[14px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-[#FAFAFC] dark:bg-[#17181E] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-[15px] font-semibold">Sign out of this device</h2>
            <p className="mt-0.5 text-[13.5px] text-[#626270] dark:text-[#A1A1B2]">
              You can sign back in anytime to manage your galleries and Google Drive connections.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-[10px] text-[14px] font-semibold border border-[#FECACA] dark:border-[#7F1D1D] text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#3A161A]/60 transition-colors shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign out</span>
          </button>
        </section>
      </div>
    </div>
  );
}
