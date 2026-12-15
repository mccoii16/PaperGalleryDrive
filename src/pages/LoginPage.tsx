import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import {
  AuthAlert,
  AuthDivider,
  AuthFormField,
  AuthLayout,
  GoogleAuthButton,
  PasswordInput,
} from '../components/auth';
import { useApp } from '../context/AppContext';
import {
  formatFirebaseAuthError,
  signInWithEmailPassword,
} from '../lib/firebase';
import { isSafeInternalPath } from '../utils/galleryUtils';
import {
  hasValidationErrors,
  validateEmail,
  validateLoginForm,
  validateLoginPassword,
  type LoginFieldErrors,
} from '../utils/authValidation';

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { currentUser, userProfile, authReady, syncUserSession, signInWithGoogle } = useApp();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState({ email: false, password: false });
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rawNext = searchParams.get('next');
  const safeNext = isSafeInternalPath(rawNext);
  const nextQuery = safeNext ? `?next=${encodeURIComponent(safeNext)}` : '';

  useEffect(() => {
    document.title = 'Sign In · Piclaya';
  }, []);

  const redirectAfterAuth = () => {
    if (safeNext && safeNext !== '/login' && safeNext !== '/register') {
      navigate(safeNext, { replace: true });
      return;
    }
    navigate('/dashboard', { replace: true });
  };

  useEffect(() => {
    if (!authReady || !currentUser) return;
    if (!currentUser.emailVerified) {
      navigate(`/verify-email${nextQuery}`, { replace: true });
      return;
    }
    if (userProfile) {
      redirectAfterAuth();
    }
  }, [authReady, currentUser, userProfile, navigate, nextQuery]);

  const handleEmailChange = (value: string) => {
    if (error) setError(null);
    setEmail(value);
    if (touched.email) {
      setFieldErrors((prev) => ({ ...prev, email: validateEmail(value) || undefined }));
    }
  };

  const handlePasswordChange = (value: string) => {
    if (error) setError(null);
    setPassword(value);
    if (touched.password) {
      setFieldErrors((prev) => ({
        ...prev,
        password: validateLoginPassword(value) || undefined,
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || googleSubmitting) return;
    setError(null);

    const errors = validateLoginForm({ email, password });
    setTouched({ email: true, password: true });
    setFieldErrors(errors);

    if (hasValidationErrors(errors)) {
      return;
    }

    setSubmitting(true);
    try {
      const signedInUser = await signInWithEmailPassword(email.trim(), password);
      if (!signedInUser.emailVerified) {
        navigate(`/verify-email${nextQuery}`, { replace: true });
        return;
      }
      const profile = await syncUserSession();
      if (!profile) {
        setError('Unable to verify your account session. Please try again.');
        return;
      }
      redirectAfterAuth();
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (submitting || googleSubmitting) return;
    setError(null);
    setGoogleSubmitting(true);
    try {
      const profile = await signInWithGoogle();
      if (!profile) {
        setError('Google sign-in did not complete. Please try again.');
        return;
      }
      redirectAfterAuth();
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const registerHref = `/register${nextQuery}`;
  const forgotHref = `/forgot-password${nextQuery}`;
  const isBusy = submitting || googleSubmitting;

  return (
    <AuthLayout title="Welcome back" description="Sign in to manage your galleries.">
      {error && (
        <AuthAlert tone="error" className="mb-5">
          {error}
        </AuthAlert>
      )}

      <GoogleAuthButton
        onClick={handleGoogleSignIn}
        loading={googleSubmitting}
        disabled={submitting}
      />

      <AuthDivider label="or use email" />

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <AuthFormField
          id="login-email"
          label="Email address"
          type="email"
          value={email}
          onChange={handleEmailChange}
          onBlur={() => {
            setTouched((prev) => ({ ...prev, email: true }));
            setFieldErrors((prev) => ({ ...prev, email: validateEmail(email) || undefined }));
          }}
          placeholder="you@example.com"
          autoComplete="email"
          required
          disabled={isBusy}
          error={fieldErrors.email}
        />

        <PasswordInput
          id="login-password"
          label="Password"
          value={password}
          onChange={handlePasswordChange}
          onBlur={() => {
            setTouched((prev) => ({ ...prev, password: true }));
            setFieldErrors((prev) => ({
              ...prev,
              password: validateLoginPassword(password) || undefined,
            }));
          }}
          placeholder="Enter your password"
          autoComplete="current-password"
          required
          disabled={isBusy}
          error={fieldErrors.password}
          labelAction={
            <Link
              to={forgotHref}
              className="text-[13px] font-medium text-[#7020F8] hover:text-[#5814D4] transition-colors duration-200 whitespace-nowrap"
            >
              Forgot password?
            </Link>
          }
        />

        <div className="pt-1.5">
          <button
            type="submit"
            disabled={isBusy}
            className="w-full h-[52px] px-5 rounded-[12px] bg-[#7020F8] hover:bg-[#5814D4] active:scale-[0.99] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-200 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            {submitting ? (
              <>
                <Loader2 className="w-[18px] h-[18px] animate-spin shrink-0" aria-hidden="true" />
                <span>Signing in…</span>
              </>
            ) : (
              <span>Sign in</span>
            )}
          </button>
        </div>
      </form>

      <p className="mt-6 text-[14px] text-[#53535F] text-center">
        Don&apos;t have an account?{' '}
        <Link
          to={registerHref}
          className="font-semibold text-[#7020F8] hover:text-[#5814D4] transition-colors duration-200"
        >
          Create one free
        </Link>
      </p>
    </AuthLayout>
  );
}
