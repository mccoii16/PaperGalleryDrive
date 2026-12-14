import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Loader2, MailCheck, RefreshCw } from 'lucide-react';
import { AuthAlert, AuthLayout } from '../components/auth';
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
  const [statusTone, setStatusTone] = useState<'info' | 'success'>('info');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Verify Email · Piclaya';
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
    if (checking) return;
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
      setStatusTone('info');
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
    if (resending || cooldown > 0) return;
    setResending(true);
    setError(null);
    setStatusMessage(null);
    try {
      await resendVerificationEmail();
      setCooldown(45);
      setStatusTone('success');
      setStatusMessage('A fresh verification email has been sent to your inbox.');
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setResending(false);
    }
  };

  const isAlreadyVerified = Boolean(currentUser?.emailVerified || userProfile?.emailVerified);

  return (
    <AuthLayout
      title={isAlreadyVerified ? 'Your email is verified' : 'Verify your email'}
      description={
        isAlreadyVerified
          ? 'Your Piclaya account is verified and ready.'
          : `We sent a verification link to ${currentUser?.email || 'your email'}.`
      }
    >
      {error && (
        <AuthAlert tone="error" className="mb-5">
          {error}
        </AuthAlert>
      )}

      {statusMessage && (
        <AuthAlert tone={statusTone} className="mb-5">
          {statusMessage}
        </AuthAlert>
      )}

      {isAlreadyVerified ? (
        <div className="space-y-5">
          <div className="rounded-[16px] border border-[#BBF7D0] bg-[#F0FDF4] p-5 flex items-start gap-3">
            <CheckCircle2
              className="w-5 h-5 text-[#16A34A] shrink-0 mt-0.5"
              strokeWidth={2}
              aria-hidden="true"
            />
            <p className="text-[14px] leading-relaxed text-[#15803D]">
              Everything is confirmed. Continue to your Piclaya workspace.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate(safeNext || '/dashboard', { replace: true })}
            className="w-full h-[52px] px-5 rounded-[12px] bg-[#7020F8] hover:bg-[#5814D4] active:scale-[0.99] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-200 cursor-pointer whitespace-nowrap"
          >
            <span>Open dashboard</span>
            <ArrowRight className="w-[18px] h-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-[16px] border border-[#E7E5EF] bg-[#FAFAFC] p-5 flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-[10px] bg-[#F4EFFF] text-[#7020F8] flex items-center justify-center shrink-0">
              <MailCheck className="w-5 h-5" strokeWidth={1.85} aria-hidden="true" />
            </div>
            <p className="text-[14px] leading-relaxed text-[#53535F]">
              Click the link we sent to your inbox to confirm your email address. You can also go
              straight to your dashboard anytime.
            </p>
          </div>

          <div className="space-y-3 pt-1">
            <button
              type="button"
              onClick={handleCheckVerification}
              disabled={checking}
              className="w-full h-[52px] px-5 rounded-[12px] bg-[#7020F8] hover:bg-[#5814D4] active:scale-[0.99] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-200 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              {checking ? (
                <>
                  <Loader2 className="w-[18px] h-[18px] animate-spin shrink-0" aria-hidden="true" />
                  <span>Checking verification…</span>
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span>I&apos;ve verified my email</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleResend}
              disabled={resending || cooldown > 0}
              className="w-full h-[50px] px-5 rounded-[12px] bg-white border border-[#E5E5EC] hover:bg-[#FAFAFC] hover:border-[#CFCFD9] text-[#111114] text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-200 disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              {resending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#7020F8]" aria-hidden="true" />
                  <span>Sending…</span>
                </>
              ) : cooldown > 0 ? (
                <span className="tabular-nums">Resend available in {cooldown}s</span>
              ) : (
                <span>Resend verification email</span>
              )}
            </button>
          </div>
        </div>
      )}

      <div className="mt-6 pt-5 border-t border-[#E7E5EF] flex items-center justify-between gap-4 text-[14px]">
        <Link
          to="/dashboard"
          className="font-semibold text-[#7020F8] hover:text-[#5814D4] transition-colors"
        >
          Continue to dashboard
        </Link>
        <button
          type="button"
          onClick={async () => {
            await signOutAccount();
            navigate('/login');
          }}
          className="font-medium text-[#53535F] hover:text-[#111114] transition-colors cursor-pointer"
        >
          Sign out
        </button>
      </div>
    </AuthLayout>
  );
}
