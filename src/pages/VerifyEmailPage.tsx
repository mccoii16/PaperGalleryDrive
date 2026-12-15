import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Loader2, MailCheck, RefreshCw } from 'lucide-react';
import { AuthAlert, AuthLayout } from '../components/auth';
import { useApp } from '../context/AppContext';
import {
  applyEmailVerificationCode,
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
  const sentOnRegister = searchParams.get('sent') === '1';
  const actionMode = searchParams.get('mode');
  const oobCode = searchParams.get('oobCode');
  const hasVerifyCode = Boolean(oobCode && (!actionMode || actionMode === 'verifyEmail'));

  const [applyingCode, setApplyingCode] = useState(hasVerifyCode);
  const [codeVerified, setCodeVerified] = useState(false);
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    sentOnRegister
      ? 'Verification link sent. Open the email in your inbox to activate your Piclaya account.'
      : null,
  );
  const [statusTone, setStatusTone] = useState<'info' | 'success'>(
    sentOnRegister ? 'success' : 'info',
  );
  const [error, setError] = useState<string | null>(null);
  const appliedCodeRef = useRef<string | null>(null);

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
    if (!hasVerifyCode || !oobCode || appliedCodeRef.current === oobCode) return;
    appliedCodeRef.current = oobCode;
    let active = true;

    const runVerification = async () => {
      setApplyingCode(true);
      setError(null);
      setStatusMessage(null);
      try {
        await applyEmailVerificationCode(oobCode);
        if (!active) return;
        setCodeVerified(true);
        const updatedUser = await reloadCurrentUser();
        if (!active) return;
        if (updatedUser?.emailVerified) {
          const profile = await syncUserSession(updatedUser.displayName || undefined);
          if (!active) return;
          if (profile) {
            setStatusTone('success');
            setStatusMessage('Your email has been verified and your Piclaya account is ready.');
          }
        }
      } catch (err) {
        if (!active) return;
        setError(formatFirebaseAuthError(err));
      } finally {
        if (active) setApplyingCode(false);
      }
    };

    void runVerification();
    return () => {
      active = false;
    };
  }, [hasVerifyCode, oobCode, syncUserSession]);

  useEffect(() => {
    if (authReady && !currentUser && !hasVerifyCode && !codeVerified) {
      const loginTarget = safeNext ? `/login?next=${encodeURIComponent(safeNext)}` : '/login';
      navigate(loginTarget, { replace: true });
    }
  }, [authReady, currentUser, hasVerifyCode, codeVerified, navigate, safeNext]);

  const navigateToWorkspace = (role?: string) => {
    if (
      safeNext &&
      safeNext !== '/login' &&
      safeNext !== '/register' &&
      safeNext !== '/verify-email' &&
      (!safeNext.startsWith('/super-admin') || role === 'super_admin')
    ) {
      navigate(safeNext, { replace: true });
    } else {
      navigate('/dashboard', { replace: true });
    }
  };

  const handleCheckVerification = async () => {
    if (checking) return;
    setChecking(true);
    setError(null);
    setStatusMessage(null);
    try {
      const updatedUser = await reloadCurrentUser();
      if (updatedUser?.emailVerified) {
        const profile = await syncUserSession(updatedUser.displayName || undefined);
        if (!profile) {
          setError('Your email is verified, but we could not activate your workspace yet. Please try again.');
          return;
        }
        navigateToWorkspace(profile.role);
        return;
      }
      setStatusTone('info');
      setStatusMessage(
        'Your email is not verified yet. Please click the verification link in your inbox (or spam folder), then check again.',
      );
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setChecking(false);
    }
  };

  const handleOpenDashboard = async () => {
    if (checking) return;
    if (userProfile) {
      navigateToWorkspace(userProfile.role);
      return;
    }
    setChecking(true);
    setError(null);
    try {
      const updatedUser = await reloadCurrentUser();
      const profile = await syncUserSession(updatedUser?.displayName || undefined);
      if (!profile) {
        setError('Unable to open your workspace yet. Please sign in again.');
        return;
      }
      navigateToWorkspace(profile.role);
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

  const isAlreadyVerified = Boolean(
    codeVerified || currentUser?.emailVerified || userProfile?.emailVerified,
  );
  const loginHref = safeNext ? `/login?next=${encodeURIComponent(safeNext)}` : '/login';

  return (
    <AuthLayout
      title={
        applyingCode
          ? 'Verifying your email…'
          : isAlreadyVerified
            ? 'Your email is verified'
            : 'Verify your email'
      }
      description={
        applyingCode
          ? 'Confirming your verification link now.'
          : isAlreadyVerified
            ? 'Your Piclaya account is verified and ready.'
            : !currentUser
              ? "We couldn't confirm this verification link."
              : `We sent a verification link to ${currentUser.email || 'your email'}.`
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

      {applyingCode ? (
        <div className="rounded-[16px] border border-[#E7E5EF] bg-[#FAFAFC] p-6 flex items-center gap-3.5">
          <Loader2 className="w-5 h-5 animate-spin text-[#7020F8] shrink-0" aria-hidden="true" />
          <p className="text-[14px] leading-relaxed text-[#53535F]">
            Checking your verification link…
          </p>
        </div>
      ) : isAlreadyVerified ? (
        <div className="space-y-5">
          <div className="rounded-[16px] border border-[#BBF7D0] bg-[#F0FDF4] p-5 flex items-start gap-3">
            <CheckCircle2
              className="w-5 h-5 text-[#16A34A] shrink-0 mt-0.5"
              strokeWidth={2}
              aria-hidden="true"
            />
            <p className="text-[14px] leading-relaxed text-[#15803D]">
              {currentUser
                ? 'Everything is confirmed. Continue to your Piclaya workspace.'
                : 'Your email address is verified. Sign in to open your Piclaya workspace.'}
            </p>
          </div>

          {currentUser ? (
            <button
              type="button"
              onClick={handleOpenDashboard}
              disabled={checking}
              className="w-full h-[52px] px-5 rounded-[12px] bg-[#7020F8] hover:bg-[#5814D4] active:scale-[0.99] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-200 disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {checking ? (
                <>
                  <Loader2 className="w-[18px] h-[18px] animate-spin shrink-0" aria-hidden="true" />
                  <span>Opening dashboard…</span>
                </>
              ) : (
                <>
                  <span>Open dashboard</span>
                  <ArrowRight className="w-[18px] h-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />
                </>
              )}
            </button>
          ) : (
            <Link
              to={loginHref}
              className="w-full h-[52px] px-5 rounded-[12px] bg-[#7020F8] hover:bg-[#5814D4] active:scale-[0.99] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-200 whitespace-nowrap"
            >
              <span>Sign in to Piclaya</span>
              <ArrowRight className="w-[18px] h-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />
            </Link>
          )}
        </div>
      ) : !currentUser ? (
        <div className="space-y-4">
          <p className="text-[14px] leading-relaxed text-[#53535F]">
            Sign in with your email and password to request a new verification link.
          </p>
          <Link
            to={loginHref}
            className="w-full h-[52px] px-5 rounded-[12px] bg-[#7020F8] hover:bg-[#5814D4] active:scale-[0.99] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-200 whitespace-nowrap"
          >
            <span>Back to sign in</span>
            <ArrowRight className="w-[18px] h-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-[16px] border border-[#E7E5EF] bg-[#FAFAFC] p-5 flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-[10px] bg-[#F4EFFF] text-[#7020F8] flex items-center justify-center shrink-0">
              <MailCheck className="w-5 h-5" strokeWidth={1.85} aria-hidden="true" />
            </div>
            <div className="space-y-1.5 text-[14px] leading-relaxed text-[#53535F]">
              <p className="font-medium text-[#111114]">
                Email verification is required before using Piclaya.
              </p>
              <p>
                Open the verification link in your inbox (check spam or junk if you don&apos;t see
                it), then click the button below to activate your account.
              </p>
            </div>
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

      {currentUser && (
        <div className="mt-6 pt-5 border-t border-[#E7E5EF] flex items-center justify-between gap-4 text-[14px]">
          <span className="text-[#53535F]">Need to use a different email?</span>
          <button
            type="button"
            onClick={async () => {
              await signOutAccount();
              navigate(loginHref, { replace: true });
            }}
            className="font-semibold text-[#7020F8] hover:text-[#5814D4] transition-colors cursor-pointer"
          >
            Sign out
          </button>
        </div>
      )}
    </AuthLayout>
  );
}
