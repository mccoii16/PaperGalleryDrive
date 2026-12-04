import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogOut,
  MailCheck,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatFirebaseAuthError,
  sendPasswordReset,
  updateCurrentUserDisplayName,
} from '../lib/firebase';

export function AccountSettingsPage() {
  const navigate = useNavigate();
  const {
    currentUser,
    userProfile,
    plan,
    isSuperAdmin,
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
    document.title = 'Account · PaperGallery';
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
    <div className="max-w-[840px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <div className="pb-6 border-b border-[#191919]/10 dark:border-white/10">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs text-[#6E6A67] dark:text-[#A9A4A0] hover:text-[#191919] dark:hover:text-white mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#6E6A67] dark:text-[#A9A4A0] mb-1">
              {isSuperAdmin ? 'SUPER ADMINISTRATOR ACCOUNT' : 'CREATOR ACCOUNT'}
            </p>
            <h1 className="font-editorial text-4xl font-medium">Account Settings</h1>
          </div>
          <Link
            to="/settings"
            className="px-4 py-2 text-xs font-medium border border-[#191919]/15 dark:border-white/15 hover:bg-[#191919]/5 dark:hover:bg-white/5"
          >
            Workspace Branding &amp; Defaults
          </Link>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="px-4 py-3 border border-[#C68A96] bg-[#F5EAEF] text-[#6B2D3A] text-xs"
        >
          {error}
        </div>
      )}

      {/* Personal Details */}
      <section className="border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] p-6 sm:p-8">
        <h2 className="font-editorial text-2xl font-medium mb-5">Personal Details</h2>
        <form onSubmit={handleSaveName} className="space-y-5">
          <div>
            <label htmlFor="acct-fullname" className="block text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0] mb-1.5">
              Full name
            </label>
            <input
              id="acct-fullname"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full max-w-md px-3.5 py-2.5 text-sm bg-transparent border border-[#191919]/15 dark:border-white/15 focus:outline-none focus:border-[#191919] dark:focus:border-white"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0] mb-1.5">
              Email address
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm">{currentUser.email}</p>
              {isVerified ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-[#2F5D46] dark:text-emerald-400">
                  <MailCheck className="w-3.5 h-3.5" />
                  Verified
                </span>
              ) : (
                <Link
                  to="/verify-email?next=%2Faccount"
                  className="inline-flex items-center gap-1.5 text-xs text-[#9E5E73] underline underline-offset-4"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Not verified — Verify now
                </Link>
              )}
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save Changes
            </button>
          </div>
        </form>
      </section>

      {/* Plan & Access */}
      <section className="border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#B98094]" />
            <h2 className="font-editorial text-2xl font-medium">
              {plan?.name || 'Early Access'} Plan
            </h2>
          </div>
          <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] leading-relaxed max-w-md">
            {plan?.description ||
              'Full access to all PaperGallery studio features at no cost during early access.'}
          </p>
        </div>
        <span className="text-xs uppercase tracking-[0.16em] px-3 py-1.5 border border-[#B98094]/40 text-[#9E5E73] dark:text-[#F3D5DE] shrink-0">
          Active · Free
        </span>
      </section>

      {/* Password & Sign-In Security */}
      <section className="border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] p-6 sm:p-8">
        <h2 className="font-editorial text-2xl font-medium">Password &amp; Sign-In Security</h2>
        <p className="mt-2 text-xs leading-relaxed text-[#6E6A67] dark:text-[#A9A4A0]">
          Need to change or create a password for your email address? We will send a secure reset
          link directly to <span className="font-medium text-[#191919] dark:text-white">{currentUser.email}</span>.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={handleSendPasswordReset}
            disabled={sendingReset}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border border-[#191919]/15 dark:border-white/15 hover:border-[#191919] dark:hover:border-white disabled:opacity-60 cursor-pointer"
          >
            {sendingReset ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <KeyRound className="w-3.5 h-3.5 text-[#6E6A67]" />
            )}
            Send Password Reset Email
          </button>

          {resetSent && (
            <span className="inline-flex items-center gap-1.5 text-xs text-[#2F5D46] dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              Reset link sent to your inbox
            </span>
          )}
        </div>
      </section>

      {/* Sign Out */}
      <section className="border border-[#191919]/10 dark:border-white/10 bg-white/60 dark:bg-[#1A1918]/60 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold">Sign out of this device</h2>
          <p className="mt-1 text-xs text-[#6E6A67] dark:text-[#A9A4A0]">
            You can sign back in anytime to manage your galleries and Google Drive connections.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium border border-[#C68A96] text-[#7A3E48] dark:text-[#F3D5DE] hover:bg-[#F5EAEF] dark:hover:bg-[#7A3E48]/20 transition-colors shrink-0 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </section>
    </div>
  );
}
