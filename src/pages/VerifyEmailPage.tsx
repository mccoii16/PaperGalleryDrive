import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Loader2, MailCheck, RefreshCw } from 'lucide-react';
import { AuthSplitShell } from '../components/AuthSplitShell';
import { useApp } from '../context/AppContext';
import {
  formatFirebaseAuthError,
  reloadCurrentUser,
  resendVerificationEmail,
} from '../lib/firebase';
import { isSafeInternalPath } from '../utils/galleryUtils';

export function VerifyEmailPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { currentUser, userProfile, authReady, syncUserSession, signOutAccount } = useApp();

  const safeNext = isSafeInternalPath(searchParams.get('next'));
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Verify Email · PaperGallery';
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    if (authReady && !currentUser) {
      navigate('/login', { replace: true });
    }
  }, [authReady, currentUser, navigate]);

  const handleCheckVerification = async () => {
    setChecking(true);
    setError(null);
    setStatusMessage(null);
    try {
      const updatedUser = await reloadCurrentUser();
      if (updatedUser?.emailVerified) {
        const profile = await syncUserSession();
        if (
          safeNext &&
          (!safeNext.startsWith('/super-admin') || profile?.role === 'super_admin')
        ) {
          navigate(safeNext, { replace: true });
        } else {
          navigate('/dashboard', { replace: true });
        }
        return;
      }
      setStatusMessage(
        'Your email is not verified yet. Please click the verification link in your inbox, then check again.',
      );
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setChecking(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    setResending(true);
    setError(null);
    setStatusMessage(null);
    try {
      await resendVerificationEmail();
      setCooldown(45);
      setStatusMessage('A fresh verification email has been sent to your inbox.');
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setResending(false);
    }
  };

  const isAlreadyVerified = Boolean(currentUser?.emailVerified || userProfile?.emailVerified);

  return (
    <AuthSplitShell
      eyebrow="EMAIL VERIFICATION"
      title={isAlreadyVerified ? 'Your email is verified.' : 'Verify your email address.'}
      subtitle={
        isAlreadyVerified
          ? 'Your creator account is verified and ready for instant Google Drive folder matching.'
          : `We sent a verification link to ${currentUser?.email || 'your email'}. Verifying your email strengthens account security and enables automatic Google Drive folder ownership verification.`
      }
      footer={
        <div className="flex items-center justify-between text-[13px] text-[#6A625A]">
          <Link to="/dashboard" className="underline underline-offset-4 hover:text-[#171717]">
            Continue to Dashboard
          </Link>
          <button
            type="button"
            onClick={async () => {
              await signOutAccount();
              navigate('/login');
            }}
            className="text-[#7A3E48] hover:underline cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-5 px-4 py-3 border border-[#C68A96] bg-[#F5EAEF] text-[#6B2D3A] text-[13px] rounded-[4px]"
        >
          {error}
        </div>
      )}

      {statusMessage && (
        <div className="mb-5 px-4 py-3 border border-[#D8D3CB] bg-white text-[#4E4842] text-[13px] rounded-[4px]">
          {statusMessage}
        </div>
      )}

      {isAlreadyVerified ? (
        <div className="border border-[#D8D3CB] bg-white p-6 rounded-[4px] space-y-4">
          <CheckCircle2 className="w-6 h-6 text-[#171717]" strokeWidth={1.6} />
          <p className="text-[14px] text-[#4E4842]">
            Everything is confirmed. Continue to your PaperGallery studio workspace.
          </p>
          <button
            type="button"
            onClick={() => navigate(safeNext || '/dashboard', { replace: true })}
            className="w-full py-3 px-5 bg-[#171717] text-[#F7F6F2] text-[13px] font-medium rounded-[4px] cursor-pointer"
          >
            Open Dashboard
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="border border-[#E4E0DA] bg-white p-5 rounded-[4px] flex items-start gap-3.5">
            <MailCheck className="w-5 h-5 text-[#6A625A] shrink-0 mt-0.5" strokeWidth={1.5} />
            <p className="text-[13px] leading-relaxed text-[#4E4842]">
              You can already enter your dashboard and explore PaperGallery. Confirming your email
              automatically verifies Google Drive folders owned by this address.
            </p>
          </div>

          <button
            type="button"
            onClick={handleCheckVerification}
            disabled={checking}
            className="w-full py-3 px-5 bg-[#171717] text-[#F7F6F2] text-[13px] font-medium rounded-[4px] hover:bg-[#2B2927] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {checking ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            I&apos;ve Verified My Email
          </button>

          <button
            type="button"
            onClick={handleResend}
            disabled={resending || cooldown > 0}
            className="w-full py-3 px-5 bg-white border border-[#D8D3CB] text-[#171717] text-[13px] font-medium rounded-[4px] hover:border-[#171717] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {resending
              ? 'Sending...'
              : cooldown > 0
                ? `Resend available in ${cooldown}s`
                : 'Resend Verification Email'}
          </button>
        </div>
      )}
    </AuthSplitShell>
  );
}
