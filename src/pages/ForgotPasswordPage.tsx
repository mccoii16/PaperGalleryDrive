import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Loader2, Mail } from 'lucide-react';
import { AuthAlert, AuthFormField, AuthLayout } from '../components/auth';
import { formatFirebaseAuthError, sendPasswordReset } from '../lib/firebase';
import { isSafeInternalPath } from '../utils/galleryUtils';
import { validateEmail } from '../utils/authValidation';

export function ForgotPasswordPage() {
  const [searchParams] = useSearchParams();
  const safeNext = isSafeInternalPath(searchParams.get('next'));
  const nextQuery = safeNext ? `?next=${encodeURIComponent(safeNext)}` : '';

  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [sent, setSent] = useState(false);
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Forgot Password · Piclaya';
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const submitResetRequest = async (isResend: boolean) => {
    setError(null);
    setResendNotice(null);

    const cleanedEmail = email.trim();
    const validationErr = validateEmail(cleanedEmail);
    setTouched(true);
    setEmailError(validationErr);
    if (validationErr) return;

    if (isResend) {
      setResending(true);
    } else {
      setSubmitting(true);
    }

    try {
      await sendPasswordReset(cleanedEmail);
      setSent(true);
      setCooldown(45);
      if (isResend) {
        setResendNotice('A fresh password reset link has been sent if an account matches.');
      }
    } catch (err) {
      // Avoid enumerating whether an email address is registered
      const msg = formatFirebaseAuthError(err);
      if (msg.toLowerCase().includes('valid email') || msg.toLowerCase().includes('invalid email')) {
        setError(msg);
      } else {
        setSent(true);
        setCooldown(45);
        if (isResend) {
          setResendNotice('A fresh password reset link has been sent if an account matches.');
        }
      }
    } finally {
      setSubmitting(false);
      setResending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    await submitResetRequest(false);
  };

  const handleResend = async () => {
    if (resending || cooldown > 0) return;
    await submitResetRequest(true);
  };

  const loginHref = `/login${nextQuery}`;

  if (sent) {
    return (
      <AuthLayout
        title="Check your email"
        description="If an account exists for this email, you'll receive a password reset link."
      >
        <div className="space-y-5">
          <div className="rounded-[16px] border border-[#E7E5EF] bg-[#FAFAFC] p-5 flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-[10px] bg-[#F4EFFF] text-[#7020F8] flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5" strokeWidth={1.85} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-[#111114] break-all">{email.trim()}</p>
              <p className="mt-1 text-[13.5px] leading-relaxed text-[#53535F]">
                Open the link in your inbox to choose a new password. If it doesn&apos;t arrive
                within a minute, check your spam or promotions folder.
              </p>
            </div>
          </div>

          {resendNotice && (
            <AuthAlert tone="success">
              <span>{resendNotice}</span>
            </AuthAlert>
          )}

          {error && <AuthAlert tone="error">{error}</AuthAlert>}

          <div className="space-y-3 pt-1">
            <Link
              to={loginHref}
              className="w-full h-[52px] px-5 rounded-[12px] bg-[#7020F8] hover:bg-[#5814D4] active:scale-[0.99] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-200 whitespace-nowrap"
            >
              <span>Back to sign in</span>
            </Link>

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
                <span className="tabular-nums">Resend link in {cooldown}s</span>
              ) : (
                <span>Resend reset link</span>
              )}
            </button>
          </div>

          <p className="text-center text-[13.5px] text-[#53535F]">
            Entered the wrong email?{' '}
            <button
              type="button"
              onClick={() => {
                setSent(false);
                setResendNotice(null);
                setError(null);
              }}
              className="font-semibold text-[#7020F8] hover:text-[#5814D4] transition-colors cursor-pointer"
            >
              Try another address
            </button>
          </p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Forgot your password?"
      description="Enter your email address and we'll send you a link to reset your password."
    >
      {error && (
        <AuthAlert tone="error" className="mb-5">
          {error}
        </AuthAlert>
      )}

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <AuthFormField
          id="reset-email"
          label="Email address"
          type="email"
          value={email}
          onChange={(val) => {
            if (error) setError(null);
            setEmail(val);
            if (touched) setEmailError(validateEmail(val));
          }}
          onBlur={() => {
            setTouched(true);
            setEmailError(validateEmail(email));
          }}
          placeholder="you@example.com"
          autoComplete="email"
          required
          disabled={submitting}
          error={emailError}
        />

        <button
          type="submit"
          disabled={submitting}
          className="w-full h-[52px] px-5 rounded-[12px] bg-[#7020F8] hover:bg-[#5814D4] active:scale-[0.99] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-200 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
        >
          {submitting ? (
            <>
              <Loader2 className="w-[18px] h-[18px] animate-spin shrink-0" aria-hidden="true" />
              <span>Sending reset link…</span>
            </>
          ) : (
            <span>Send reset link</span>
          )}
        </button>
      </form>

      <div className="mt-6 text-center">
        <Link
          to={loginHref}
          className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#7020F8] hover:text-[#5814D4] transition-colors duration-200"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>Back to sign in</span>
        </Link>
      </div>
    </AuthLayout>
  );
}
