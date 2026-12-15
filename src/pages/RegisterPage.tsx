import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Loader2 } from 'lucide-react';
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
  registerWithEmailPassword,
} from '../lib/firebase';
import { isSafeInternalPath } from '../utils/galleryUtils';
import {
  AUTH_PASSWORD_MIN_LENGTH,
  formatPublicSignupSubtitle,
  hasValidationErrors,
  validateConfirmPassword,
  validateEmail,
  validateName,
  validateNewPassword,
  validateRegistrationForm,
  type RegistrationFieldErrors,
} from '../utils/authValidation';
import { resolveShowPublicPricing } from '../config/publicSiteFlags';

type TouchedFields = {
  fullName: boolean;
  email: boolean;
  password: boolean;
  confirmPassword: boolean;
};

export function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { currentUser, userProfile, authReady, publicSiteInfo, syncUserSession, signInWithGoogle } =
    useApp();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [touched, setTouched] = useState<TouchedFields>({
    fullName: false,
    email: false,
    password: false,
    confirmPassword: false,
  });
  const [fieldErrors, setFieldErrors] = useState<RegistrationFieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rawNext = searchParams.get('next');
  const safeNext = isSafeInternalPath(rawNext);

  useEffect(() => {
    document.title = 'Create Account · Piclaya';
  }, []);

  useEffect(() => {
    if (!authReady || !currentUser) return;
    if (!currentUser.emailVerified) {
      const params = new URLSearchParams();
      if (safeNext) params.set('next', safeNext);
      const query = params.toString() ? `?${params.toString()}` : '';
      navigate(`/verify-email${query}`, { replace: true });
      return;
    }
    if (userProfile) {
      navigate(safeNext || '/dashboard', { replace: true });
    }
  }, [authReady, currentUser, userProfile, navigate, safeNext]);

  const handleFieldChange = (field: keyof TouchedFields, value: string) => {
    if (error) setError(null);

    const nextValues = {
      fullName: field === 'fullName' ? value : fullName,
      email: field === 'email' ? value : email,
      password: field === 'password' ? value : password,
      confirmPassword: field === 'confirmPassword' ? value : confirmPassword,
    };

    if (field === 'fullName') setFullName(value);
    if (field === 'email') setEmail(value);
    if (field === 'password') setPassword(value);
    if (field === 'confirmPassword') setConfirmPassword(value);

    setFieldErrors((prev) => {
      const next = { ...prev };
      if (field === 'fullName' && touched.fullName) {
        next.fullName = validateName(nextValues.fullName) || undefined;
      }
      if (field === 'email' && touched.email) {
        next.email = validateEmail(nextValues.email) || undefined;
      }
      if (field === 'password') {
        if (touched.password) {
          next.password = validateNewPassword(nextValues.password) || undefined;
        }
        if (touched.confirmPassword) {
          next.confirmPassword =
            validateConfirmPassword(nextValues.password, nextValues.confirmPassword) || undefined;
        }
      }
      if (field === 'confirmPassword' && touched.confirmPassword) {
        next.confirmPassword =
          validateConfirmPassword(nextValues.password, nextValues.confirmPassword) || undefined;
      }
      return next;
    });
  };

  const handleFieldBlur = (field: keyof TouchedFields) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      if (field === 'fullName') next.fullName = validateName(fullName) || undefined;
      if (field === 'email') next.email = validateEmail(email) || undefined;
      if (field === 'password') next.password = validateNewPassword(password) || undefined;
      if (field === 'confirmPassword') {
        next.confirmPassword = validateConfirmPassword(password, confirmPassword) || undefined;
      }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || googleSubmitting) return;
    setError(null);

    if (!publicSiteInfo.registrationOpen) {
      setError('New account registration is currently paused. Please check back soon.');
      return;
    }

    const errors = validateRegistrationForm({ fullName, email, password, confirmPassword });
    setTouched({
      fullName: true,
      email: true,
      password: true,
      confirmPassword: true,
    });
    setFieldErrors(errors);

    if (hasValidationErrors(errors)) {
      return;
    }

    const cleanedName = fullName.trim();
    const cleanedEmail = email.trim();

    setSubmitting(true);
    try {
      const createdUser = await registerWithEmailPassword(cleanedName, cleanedEmail, password);
      if (!createdUser.emailVerified) {
        const params = new URLSearchParams({ sent: '1' });
        if (safeNext) params.set('next', safeNext);
        navigate(`/verify-email?${params.toString()}`, { replace: true });
        return;
      }
      const profile = await syncUserSession(cleanedName);
      if (!profile) {
        setError('Unable to initialize your workspace. Please try signing in.');
        return;
      }
      navigate(safeNext || '/dashboard', { replace: true });
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignUp = async () => {
    if (submitting || googleSubmitting) return;
    setError(null);

    if (!publicSiteInfo.registrationOpen) {
      setError('New account registration is currently paused.');
      return;
    }

    setGoogleSubmitting(true);
    try {
      const profile = await signInWithGoogle();
      if (!profile) {
        setError('Google sign-up did not complete. Please try again.');
        return;
      }
      navigate(safeNext || '/dashboard', { replace: true });
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const loginHref = safeNext ? `/login?next=${encodeURIComponent(safeNext)}` : '/login';
  const isBusy = submitting || googleSubmitting;
  const registrationClosed = !publicSiteInfo.registrationOpen;
  const showPublicPricing = resolveShowPublicPricing(publicSiteInfo.earlyAccessEnabled);

  return (
    <AuthLayout title="Create your account" description={formatPublicSignupSubtitle(showPublicPricing)}>
      {registrationClosed && (
        <AuthAlert tone="error" className="mb-5">
          New account registration is currently paused by the platform administrator.
        </AuthAlert>
      )}

      {error && (
        <AuthAlert tone="error" className="mb-5">
          {error}
        </AuthAlert>
      )}

      <GoogleAuthButton
        onClick={handleGoogleSignUp}
        loading={googleSubmitting}
        disabled={submitting || registrationClosed}
      />

      <AuthDivider label="or use email" />

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <AuthFormField
          id="reg-name"
          label="Name or studio name"
          type="text"
          value={fullName}
          onChange={(val) => handleFieldChange('fullName', val)}
          onBlur={() => handleFieldBlur('fullName')}
          placeholder="Your name or studio"
          autoComplete="name"
          required
          disabled={isBusy || registrationClosed}
          error={fieldErrors.fullName}
        />

        <AuthFormField
          id="reg-email"
          label="Email address"
          type="email"
          value={email}
          onChange={(val) => handleFieldChange('email', val)}
          onBlur={() => handleFieldBlur('email')}
          placeholder="you@example.com"
          autoComplete="email"
          required
          disabled={isBusy || registrationClosed}
          error={fieldErrors.email}
        />

        <PasswordInput
          id="reg-password"
          label="Password"
          value={password}
          onChange={(val) => handleFieldChange('password', val)}
          onBlur={() => handleFieldBlur('password')}
          placeholder={`At least ${AUTH_PASSWORD_MIN_LENGTH} characters`}
          autoComplete="new-password"
          required
          minLength={AUTH_PASSWORD_MIN_LENGTH}
          disabled={isBusy || registrationClosed}
          error={fieldErrors.password}
        />

        <PasswordInput
          id="reg-confirm"
          label="Confirm password"
          value={confirmPassword}
          onChange={(val) => handleFieldChange('confirmPassword', val)}
          onBlur={() => handleFieldBlur('confirmPassword')}
          placeholder="Re-enter your password"
          autoComplete="new-password"
          required
          disabled={isBusy || registrationClosed}
          error={fieldErrors.confirmPassword}
        />

        <div className="pt-1.5">
          <button
            type="submit"
            disabled={isBusy || registrationClosed}
            className="w-full h-[52px] px-5 rounded-[12px] bg-[#7020F8] hover:bg-[#5814D4] active:scale-[0.99] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-200 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            {submitting ? (
              <>
                <Loader2 className="w-[18px] h-[18px] animate-spin shrink-0" aria-hidden="true" />
                <span>Creating your account…</span>
              </>
            ) : (
              <>
                <span>Create free account</span>
                <ArrowRight className="w-[18px] h-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </form>

      <p className="mt-6 text-[14px] text-[#53535F] text-center">
        Already have an account?{' '}
        <Link
          to={loginHref}
          className="font-semibold text-[#7020F8] hover:text-[#5814D4] transition-colors duration-200"
        >
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
