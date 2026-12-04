import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { AuthSplitShell } from '../components/AuthSplitShell';
import { useApp } from '../context/AppContext';
import {
  formatFirebaseAuthError,
  signInWithEmailPassword,
  signInWithGoogleAccount,
} from '../lib/firebase';
import { isSafeInternalPath } from '../utils/galleryUtils';

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { currentUser, userProfile, authReady, syncUserSession, refreshAll } = useApp();

  const safeNext = isSafeInternalPath(searchParams.get('next'));
  const nextQuery = safeNext ? `?next=${encodeURIComponent(safeNext)}` : '';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resolveDestination = (role: 'admin' | 'client' | undefined) => {
    if (safeNext) {
      if (safeNext.startsWith('/admin') && role !== 'admin') {
        return '/my-galleries';
      }
      return safeNext;
    }
    return role === 'admin' ? '/admin' : '/my-galleries';
  };

  useEffect(() => {
    if (authReady && currentUser && userProfile) {
      if (userProfile.status === 'disabled') {
        setError('This account is currently disabled. Please contact Paper Dreams Cebu.');
        return;
      }
      navigate(resolveDestination(userProfile.role), { replace: true });
    }
  }, [authReady, currentUser, userProfile]);

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      await signInWithEmailPassword(email, password);
      const profile = await syncUserSession(undefined, true);
      if (profile?.status === 'disabled') {
        setError('This account is currently disabled. Please contact Paper Dreams Cebu.');
        return;
      }
      if (profile?.role === 'admin') {
        await refreshAll();
      }
      navigate(resolveDestination(profile?.role), { replace: true });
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
      await signInWithGoogleAccount();
      const profile = await syncUserSession(undefined, true);
      if (profile?.status === 'disabled') {
        setError('This account is currently disabled. Please contact Paper Dreams Cebu.');
        return;
      }
      if (profile?.role === 'admin') {
        await refreshAll();
      }
      navigate(resolveDestination(profile?.role), { replace: true });
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setGoogleSubmitting(false);
    }
  };

  return (
    <AuthSplitShell
      eyebrow="WELCOME BACK"
      title="Sign in to your galleries."
      subtitle={
        safeNext?.startsWith('/invite/')
          ? 'Sign in with your account to accept your private gallery invitation.'
          : 'Enter your details below to view and download your private collections.'
      }
      footer={
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px] text-[#6A625A]">
          <span>New to PaperGallery?</span>
          <Link
            to={`/register${nextQuery}`}
            className="font-medium text-[#171717] underline underline-offset-4 hover:text-[#6A625A]"
          >
            Create an account
          </Link>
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

      <form onSubmit={handleEmailSignIn} className="space-y-4" noValidate>
        <div>
          <label htmlFor="login-email" className="block text-[12px] font-medium text-[#171717] mb-1.5">
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full px-3.5 py-2.5 text-[14px] bg-white border border-[#D8D3CB] rounded-[4px] text-[#171717] placeholder:text-[#9A9188] focus:outline-none focus:border-[#171717]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="login-password" className="block text-[12px] font-medium text-[#171717]">
              Password
            </label>
            <Link
              to={`/forgot-password${nextQuery}`}
              className="text-[12px] text-[#6A625A] hover:text-[#171717] underline underline-offset-4"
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
              className="w-full px-3.5 py-2.5 pr-11 text-[14px] bg-white border border-[#D8D3CB] rounded-[4px] text-[#171717] placeholder:text-[#9A9188] focus:outline-none focus:border-[#171717]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#6A625A] hover:text-[#171717] cursor-pointer"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting || googleSubmitting}
          className="w-full py-3 px-5 bg-[#171717] text-[#F7F6F2] text-[13px] font-medium tracking-[0.02em] rounded-[4px] hover:bg-[#2B2927] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          Sign In
        </button>
      </form>

      <div className="relative my-6">
        <div className="absolute inset-0 flex items-center" aria-hidden="true">
          <div className="w-full border-t border-[#E4E0DA]" />
        </div>
        <div className="relative flex justify-center text-[11px] uppercase tracking-[0.18em]">
          <span className="bg-[#F7F6F2] px-3 text-[#6A625A]">Or</span>
        </div>
      </div>

      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={submitting || googleSubmitting}
        className="w-full py-3 px-5 bg-white border border-[#D8D3CB] text-[#171717] text-[13px] font-medium rounded-[4px] hover:border-[#171717] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-3 cursor-pointer"
      >
        {googleSubmitting ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
        )}
        Continue with Google
      </button>
    </AuthSplitShell>
  );
}
