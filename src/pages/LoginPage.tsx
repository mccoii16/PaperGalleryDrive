import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { AuthSplitShell } from '../components/AuthSplitShell';
import { useApp } from '../context/AppContext';
import {
  formatFirebaseAuthError,
  signInWithEmailPassword,
} from '../lib/firebase';
import { isSafeInternalPath } from '../utils/galleryUtils';

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { currentUser, userProfile, authReady, syncUserSession, signInWithGoogle } = useApp();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rawNext = searchParams.get('next');
  const safeNext = isSafeInternalPath(rawNext);

  useEffect(() => {
    document.title = 'Sign In · PaperGallery';
  }, []);

  const redirectAfterAuth = () => {
    if (safeNext && safeNext !== '/login' && safeNext !== '/register') {
      navigate(safeNext, { replace: true });
      return;
    }
    navigate('/dashboard', { replace: true });
  };

  useEffect(() => {
    if (authReady && currentUser && userProfile) {
      redirectAfterAuth();
    }
  }, [authReady, currentUser, userProfile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanedEmail = email.trim();
    if (!cleanedEmail || !password) {
      setError('Please enter your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      await signInWithEmailPassword(cleanedEmail, password);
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

  const registerHref = safeNext
    ? `/register?next=${encodeURIComponent(safeNext)}`
    : '/register';

  return (
    <AuthSplitShell
      eyebrow="STUDIO SIGN IN"
      title="Welcome back"
      subtitle="Sign in to manage your photography galleries, connect Google Drive folders, and share client links."
    >

      {error && (
        <div
          role="alert"
          className="mb-6 px-4 py-3 border border-[#C68A96] bg-[#F5EAEF] text-[#6B2D3A] text-[13px] leading-relaxed rounded-[4px]"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <div>
          <label
            htmlFor="login-email"
            className="block text-[12px] font-medium tracking-[0.02em] text-[#171717] mb-1.5"
          >
            Email address
          </label>
          <input
            id="login-email"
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
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="login-password"
              className="block text-[12px] font-medium tracking-[0.02em] text-[#171717]"
            >
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-[12px] text-[#6A625A] hover:text-[#171717] transition-colors"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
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

        <button
          type="submit"
          disabled={submitting || googleSubmitting}
          className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-[13px] font-medium tracking-[0.03em] bg-[#171717] text-[#F7F6F2] rounded-[4px] hover:bg-[#2B2927] disabled:opacity-60 transition-colors cursor-pointer"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          Sign In
        </button>
      </form>

      <div className="my-6 flex items-center gap-4">
        <span className="h-px flex-1 bg-[#E4E0DA]" />
        <span className="text-[11px] uppercase tracking-[0.18em] text-[#7A726A]">or</span>
        <span className="h-px flex-1 bg-[#E4E0DA]" />
      </div>

      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={submitting || googleSubmitting}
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

      <p className="mt-7 text-[13px] text-[#4E4842] text-center">
        New to PaperGallery?{' '}
        <Link
          to={registerHref}
          className="font-medium text-[#171717] underline underline-offset-4 hover:text-[#7A3E48]"
        >
          Create a free account
        </Link>
      </p>
    </AuthSplitShell>
  );
}
