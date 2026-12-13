import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { AuthSplitShell } from '../components/AuthSplitShell';
import { useApp } from '../context/AppContext';
import {
  formatFirebaseAuthError,
  registerWithEmailPassword,
} from '../lib/firebase';
import { isSafeInternalPath } from '../utils/galleryUtils';

export function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { currentUser, userProfile, authReady, publicSiteInfo, syncUserSession, signInWithGoogle } =
    useApp();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rawNext = searchParams.get('next');
  const safeNext = isSafeInternalPath(rawNext);

  useEffect(() => {
    document.title = 'Create Account · Piclaya';
  }, []);

  useEffect(() => {
    if (authReady && currentUser && userProfile) {
      navigate(safeNext || '/dashboard', { replace: true });
    }
  }, [authReady, currentUser, userProfile, navigate, safeNext]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!publicSiteInfo.registrationOpen) {
      setError('New account registration is currently paused. Please check back soon.');
      return;
    }

    const cleanedName = fullName.trim();
    const cleanedEmail = email.trim();

    if (cleanedName.length < 2) {
      setError('Please enter your name or studio name (at least 2 characters).');
      return;
    }
    if (!cleanedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Please choose a password of at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('The password confirmation does not match.');
      return;
    }

    setSubmitting(true);
    try {
      await registerWithEmailPassword(cleanedName, cleanedEmail, password);
      const profile = await syncUserSession(cleanedName);
      if (!profile) {
        setError('Unable to initialize your workspace. Please try signing in.');
        return;
      }
      // Give newly registered users immediate access to their own gallery dashboard
      navigate(safeNext || '/dashboard', { replace: true });
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignUp = async () => {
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

  return (
    <AuthSplitShell
      eyebrow="FREE ACCOUNT · NO CARD REQUIRED"
      title="Create your workspace"
      subtitle="Start on Free with 3 active galleries—no card or checkout needed. Connect Google Drive, design client galleries, and share links in minutes."
    >
      {!publicSiteInfo.registrationOpen && (
        <div
          role="alert"
          className="mb-6 px-4 py-3 border border-[#C68A96] bg-[#F5EAEF] text-[#6B2D3A] text-[13px] rounded-[4px]"
        >
          New account registration is currently paused by the platform administrator.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-6 px-4 py-3 border border-[#C68A96] bg-[#F5EAEF] text-[#6B2D3A] text-[13px] leading-relaxed rounded-[4px]"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="reg-name"
            className="block text-[12px] font-medium tracking-[0.02em] text-[#171717] mb-1.5"
          >
            Your name or studio name
          </label>
          <input
            id="reg-name"
            type="text"
            autoComplete="name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g., Clara Reyes Photography"
            className="w-full px-3.5 py-2.5 text-[14px] bg-white border border-[#D8D3CB] rounded-[4px] text-[#171717] placeholder:text-[#9A938C] focus:outline-none focus:border-[#171717] transition-colors"
          />
        </div>

        <div>
          <label
            htmlFor="reg-email"
            className="block text-[12px] font-medium tracking-[0.02em] text-[#171717] mb-1.5"
          >
            Email address
          </label>
          <input
            id="reg-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@studio.com"
            className="w-full px-3.5 py-2.5 text-[14px] bg-white border border-[#D8D3CB] rounded-[4px] text-[#171717] placeholder:text-[#9A938C] focus:outline-none focus:border-[#171717] transition-colors"
          />
        </div>

        <div>
          <label
            htmlFor="reg-password"
            className="block text-[12px] font-medium tracking-[0.02em] text-[#171717] mb-1.5"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="w-full px-3.5 py-2.5 pr-10 text-[14px] bg-white border border-[#D8D3CB] rounded-[4px] text-[#171717] placeholder:text-[#9A938C] focus:outline-none focus:border-[#171717] transition-colors"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6A625A] hover:text-[#171717] cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="reg-confirm"
            className="block text-[12px] font-medium tracking-[0.02em] text-[#171717] mb-1.5"
          >
            Confirm password
          </label>
          <input
            id="reg-confirm"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter your password"
            className="w-full px-3.5 py-2.5 text-[14px] bg-white border border-[#D8D3CB] rounded-[4px] text-[#171717] placeholder:text-[#9A938C] focus:outline-none focus:border-[#171717] transition-colors"
          />
        </div>

        <button
          type="submit"
          disabled={submitting || googleSubmitting || !publicSiteInfo.registrationOpen}
          className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-[13px] font-medium tracking-[0.03em] bg-[#171717] text-[#F7F6F2] rounded-[4px] hover:bg-[#2B2927] disabled:opacity-60 transition-colors cursor-pointer"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          Start Creating for Free
        </button>
      </form>

      <div className="my-5 flex items-center gap-4">
        <span className="h-px flex-1 bg-[#E4E0DA]" />
        <span className="text-[11px] uppercase tracking-[0.18em] text-[#7A726A]">or</span>
        <span className="h-px flex-1 bg-[#E4E0DA]" />
      </div>

      <button
        type="button"
        onClick={handleGoogleSignUp}
        disabled={submitting || googleSubmitting || !publicSiteInfo.registrationOpen}
        className="w-full inline-flex items-center justify-center gap-3 py-2.5 px-4 text-[13px] font-medium bg-white border border-[#D8D3CB] text-[#171717] rounded-[4px] hover:border-[#171717] disabled:opacity-60 transition-colors cursor-pointer"
      >
        {googleSubmitting ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
          </svg>
        )}
        Continue with Google
      </button>

      <p className="mt-6 text-[13px] text-[#4E4842] text-center">
        Already have an account?{' '}
        <Link
          to={loginHref}
          className="font-medium text-[#171717] underline underline-offset-4 hover:text-[#7A3E48]"
        >
          Sign in
        </Link>
      </p>
    </AuthSplitShell>
  );
}
