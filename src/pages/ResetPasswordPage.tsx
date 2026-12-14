import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import { AuthAlert, AuthLayout, PasswordInput } from '../components/auth';
import {
  confirmNewPassword,
  formatFirebaseAuthError,
  verifyResetCode,
} from '../lib/firebase';
import {
  AUTH_PASSWORD_MIN_LENGTH,
  hasValidationErrors,
  validateConfirmPassword,
  validateNewPassword,
  validateResetPasswordForm,
  type ResetPasswordFieldErrors,
} from '../utils/authValidation';

type ResetViewState = 'verifying' | 'ready' | 'invalid' | 'success';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const oobCode = (searchParams.get('oobCode') || '').trim();

  const [viewState, setViewState] = useState<ResetViewState>(oobCode ? 'verifying' : 'invalid');
  const [accountEmail, setAccountEmail] = useState<string>('');
  const [codeError, setCodeError] = useState<string>(
    'This password reset link is missing or has expired. Please request a new reset link.',
  );

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [touched, setTouched] = useState({ password: false, confirmPassword: false });
  const [fieldErrors, setFieldErrors] = useState<ResetPasswordFieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Reset Password · Piclaya';
  }, []);

  useEffect(() => {
    if (!oobCode) {
      setViewState('invalid');
      return;
    }

    let cancelled = false;
    setViewState('verifying');

    verifyResetCode(oobCode)
      .then((email) => {
        if (cancelled) return;
        setAccountEmail(email);
        setViewState('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        setCodeError(formatFirebaseAuthError(err));
        setViewState('invalid');
      });

    return () => {
      cancelled = true;
    };
  }, [oobCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !oobCode) return;
    setSubmitError(null);

    const errors = validateResetPasswordForm({ password, confirmPassword });
    setTouched({ password: true, confirmPassword: true });
    setFieldErrors(errors);

    if (hasValidationErrors(errors)) {
      return;
    }

    setSubmitting(true);
    try {
      await confirmNewPassword(oobCode, password);
      setViewState('success');
    } catch (err) {
      setSubmitError(formatFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (viewState === 'verifying') {
    return (
      <AuthLayout
        title="Reset your password"
        description="Checking your password reset link…"
      >
        <div className="rounded-[16px] border border-[#E7E5EF] bg-[#FAFAFC] p-6 flex items-center gap-3 text-[14.5px] text-[#53535F]">
          <Loader2 className="w-5 h-5 text-[#7020F8] animate-spin shrink-0" aria-hidden="true" />
          <span>Verifying your reset link…</span>
        </div>
      </AuthLayout>
    );
  }

  if (viewState === 'invalid') {
    return (
      <AuthLayout
        title="Reset link unavailable"
        description="We couldn't verify this password reset link."
      >
        <div className="space-y-5">
          <AuthAlert tone="error">{codeError}</AuthAlert>

          <Link
            to="/forgot-password"
            className="w-full h-[52px] px-5 rounded-[12px] bg-[#7020F8] hover:bg-[#5814D4] active:scale-[0.99] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-200 whitespace-nowrap"
          >
            <span>Request a new reset link</span>
            <ArrowRight className="w-[18px] h-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />
          </Link>

          <div className="text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#7020F8] hover:text-[#5814D4] transition-colors duration-200"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>Back to sign in</span>
            </Link>
          </div>
        </div>
      </AuthLayout>
    );
  }

  if (viewState === 'success') {
    return (
      <AuthLayout
        title="Password updated"
        description="Your password has been reset. You can now sign in with your new password."
      >
        <div className="space-y-5">
          <div className="rounded-[16px] border border-[#BBF7D0] bg-[#F0FDF4] p-5 flex items-start gap-3">
            <CheckCircle2
              className="w-5 h-5 text-[#16A34A] shrink-0 mt-0.5"
              strokeWidth={2}
              aria-hidden="true"
            />
            <p className="text-[14px] leading-relaxed text-[#15803D]">
              All set. Use your new password to access your Piclaya galleries.
            </p>
          </div>

          <Link
            to="/login"
            className="w-full h-[52px] px-5 rounded-[12px] bg-[#7020F8] hover:bg-[#5814D4] active:scale-[0.99] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-200 whitespace-nowrap"
          >
            <span>Sign in</span>
            <ArrowRight className="w-[18px] h-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Set a new password"
      description={
        accountEmail
          ? `Create a new password for ${accountEmail}.`
          : 'Choose a new password for your Piclaya account.'
      }
    >
      {submitError && (
        <AuthAlert tone="error" className="mb-5">
          {submitError}
        </AuthAlert>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <PasswordInput
          id="new-password"
          label="New password"
          value={password}
          onChange={(val) => {
            if (submitError) setSubmitError(null);
            setPassword(val);
            setFieldErrors((prev) => ({
              ...prev,
              password: touched.password ? validateNewPassword(val) || undefined : prev.password,
              confirmPassword: touched.confirmPassword
                ? validateConfirmPassword(val, confirmPassword) || undefined
                : prev.confirmPassword,
            }));
          }}
          onBlur={() => {
            setTouched((prev) => ({ ...prev, password: true }));
            setFieldErrors((prev) => ({
              ...prev,
              password: validateNewPassword(password) || undefined,
            }));
          }}
          placeholder={`At least ${AUTH_PASSWORD_MIN_LENGTH} characters`}
          autoComplete="new-password"
          required
          minLength={AUTH_PASSWORD_MIN_LENGTH}
          disabled={submitting}
          error={fieldErrors.password}
        />

        <PasswordInput
          id="confirm-new-password"
          label="Confirm new password"
          value={confirmPassword}
          onChange={(val) => {
            if (submitError) setSubmitError(null);
            setConfirmPassword(val);
            if (touched.confirmPassword) {
              setFieldErrors((prev) => ({
                ...prev,
                confirmPassword: validateConfirmPassword(password, val) || undefined,
              }));
            }
          }}
          onBlur={() => {
            setTouched((prev) => ({ ...prev, confirmPassword: true }));
            setFieldErrors((prev) => ({
              ...prev,
              confirmPassword: validateConfirmPassword(password, confirmPassword) || undefined,
            }));
          }}
          placeholder="Re-enter your password"
          autoComplete="new-password"
          required
          disabled={submitting}
          error={fieldErrors.confirmPassword}
        />

        <div className="pt-1.5">
          <button
            type="submit"
            disabled={submitting}
            className="w-full h-[52px] px-5 rounded-[12px] bg-[#7020F8] hover:bg-[#5814D4] active:scale-[0.99] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-200 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            {submitting ? (
              <>
                <Loader2 className="w-[18px] h-[18px] animate-spin shrink-0" aria-hidden="true" />
                <span>Updating password…</span>
              </>
            ) : (
              <span>Reset password</span>
            )}
          </button>
        </div>
      </form>

      <div className="mt-6 text-center">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#7020F8] hover:text-[#5814D4] transition-colors duration-200"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>Back to sign in</span>
        </Link>
      </div>
    </AuthLayout>
  );
}
