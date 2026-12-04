import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, KeyRound, Loader2, LogOut, MailCheck, ShieldAlert } from 'lucide-react';
import { ClientWorkspaceHeader } from '../components/ClientWorkspaceHeader';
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
    authReady,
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
    document.title = 'Account Settings · PaperGallery';
  }, []);

  useEffect(() => {
    if (authReady && !currentUser) {
      navigate('/login?next=%2Faccount', { replace: true });
    }
  }, [authReady, currentUser, navigate]);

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
      await syncUserSession(cleaned, false);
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

  if (!authReady || !currentUser) {
    return (
      <div className="min-h-screen bg-[#F7F6F2] flex items-center justify-center">
        <Loader2 className="w-5 h-5 animate-spin text-[#6A625A]" />
      </div>
    );
  }

  const isVerified = Boolean(currentUser.emailVerified || userProfile?.emailVerified);

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#171717] flex flex-col">
      <ClientWorkspaceHeader />

      <main className="flex-1 max-w-[780px] w-full mx-auto px-6 sm:px-10 py-12 sm:py-16">
        <div className="pb-8 border-b border-[#E4E0DA]">
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#6A625A] mb-3">
            CLIENT ACCOUNT
          </p>
          <h1 className="font-editorial text-[40px] sm:text-[46px] font-normal leading-tight text-[#171717]">
            Account Settings
          </h1>
          <p className="mt-2 text-[14px] text-[#4E4842]">
            Manage your display name, email verification status, and password recovery.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-6 px-4 py-3 border border-[#C68A96] bg-[#F5EAEF] text-[#6B2D3A] text-[13px] rounded-[4px]"
          >
            {error}
          </div>
        )}

        {/* Profile Form */}
        <section className="mt-8 border border-[#E4E0DA] bg-white p-7 sm:p-8 rounded-[4px]">
          <h2 className="text-[15px] font-medium text-[#171717] mb-5">Personal Details</h2>
          <form onSubmit={handleSaveName} className="space-y-5">
            <div>
              <label htmlFor="acct-fullname" className="block text-[12px] font-medium mb-1.5">
                Full name
              </label>
              <input
                id="acct-fullname"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full max-w-md px-3.5 py-2.5 text-[14px] bg-[#F7F6F2]/50 border border-[#D8D3CB] rounded-[4px] text-[#171717] focus:outline-none focus:border-[#171717]"
              />
            </div>

            <div>
              <span className="block text-[12px] font-medium mb-1.5">Email address</span>
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-[14px] text-[#4E4842]">{currentUser.email}</p>
                {isVerified ? (
                  <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-[#2F5D46]">
                    <MailCheck className="w-3.5 h-3.5" />
                    Verified
                  </span>
                ) : (
                  <Link
                    to="/verify-email?next=%2Faccount"
                    className="inline-flex items-center gap-1.5 text-[12px] text-[#7A3E48] underline underline-offset-4"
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
                className="inline-flex items-center gap-2 px-5 py-2.5 text-[13px] font-medium bg-[#171717] text-[#F7F6F2] rounded-[4px] hover:bg-[#2B2927] disabled:opacity-60 cursor-pointer"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Save Changes
              </button>
            </div>
          </form>
        </section>

        {/* Password & Security */}
        <section className="mt-6 border border-[#E4E0DA] bg-white p-7 sm:p-8 rounded-[4px]">
          <h2 className="text-[15px] font-medium text-[#171717]">Password & Sign-In Security</h2>
          <p className="mt-2 text-[13px] leading-relaxed text-[#4E4842]">
            Need to change or create a password for your email address? We will send a secure reset
            link directly to <span className="font-medium text-[#171717]">{currentUser.email}</span>.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={handleSendPasswordReset}
              disabled={sendingReset}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-[13px] font-medium border border-[#D8D3CB] text-[#171717] rounded-[4px] hover:border-[#171717] disabled:opacity-60 cursor-pointer"
            >
              {sendingReset ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <KeyRound className="w-4 h-4 text-[#6A625A]" />
              )}
              Send Password Reset Email
            </button>

            {resetSent && (
              <span className="inline-flex items-center gap-1.5 text-[12px] text-[#2F5D46]">
                <CheckCircle2 className="w-4 h-4" />
                Reset link sent to your inbox
              </span>
            )}
          </div>
        </section>

        {/* Sign Out */}
        <section className="mt-6 border border-[#E4E0DA] bg-white/60 p-7 sm:p-8 rounded-[4px] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-[15px] font-medium text-[#171717]">Sign out of this device</h2>
            <p className="mt-1 text-[13px] text-[#6A625A]">
              You can sign back in anytime to view your private galleries.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-[13px] font-medium border border-[#C68A96] text-[#7A3E48] rounded-[4px] hover:bg-[#F5EAEF] transition-colors shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </section>
      </main>
    </div>
  );
}
