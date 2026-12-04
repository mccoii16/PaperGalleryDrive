import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { AuthSplitShell } from '../components/AuthSplitShell';
import { useApp } from '../context/AppContext';
import {
  formatFirebaseAuthError,
  registerWithEmailPassword,
  signInWithGoogleAccount,
} from '../lib/firebase';
import { isSafeInternalPath } from '../utils/galleryUtils';

export function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { currentUser, userProfile, authReady, syncUserSession } = useApp();

  const safeNext = isSafeInternalPath(searchParams.get('next'));
  const nextQuery = safeNext ? `?next=${encodeURIComponent(safeNext)}` : '';

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authReady && currentUser && userProfile && userProfile.status === 'active') {
      if (safeNext && !safeNext.startsWith('/admin')) {
        navigate(safeNext, { replace: true });
      } else {
        navigate(userProfile.role === 'admin' ? '/admin' : '/my-galleries', { replace: true });
      }
    }
  }, [authReady, currentUser, userProfile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setError('Password must be at least 8 characters and include both a letter and a number.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await registerWithEmailPassword(trimmedName, email, password);
      await syncUserSession(trimmedName, true);
      navigate(`/verify-email${nextQuery}`, { replace: true });
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setError(null);
    setGoogleSubmitting(true);
    try {
      await signInWithGoogleAccount();
      const profile = await syncUserSession(undefined, true);
      if (safeNext && (!safeNext.startsWith('/admin') || profile?.role === 'admin')) {
        navigate(safeNext, { replace: true });
      } else {
        navigate(profile?.role === 'admin' ? '/admin' : '/my-galleries', { replace: true });
      }
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setGoogleSubmitting(false);
    }
  };

  return (
    <AuthSplitShell
      eyebrow="CLIENT ACCOUNT"
      title="Create your private account."
      subtitle={
        safeNext?.startsWith('/invite/')
          ? 'Create a free PaperGallery account to claim your gallery invitation.'
          : 'A single private account to revisit, favorite, and download all of your Paper Dreams Cebu galleries.'
      }
      footer={
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px] text-[#6A625A]">
          <span>Already have an account?</span>
          <Link
            to={`/login${nextQuery}`}
            className="font-medium text-[#171717] underline underline-offset-4 hover:text-[#6A625A]"
          >
            Sign in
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

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="reg-name" className="block text-[12px] font-medium text-[#171717] mb-1.5">
            Full name
          </label>
          <input
            id="reg-name"
            type="text"
            autoComplete="name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Isabella Reyes"
            className="w-full px-3.5 py-2.5 text-[14px] bg-white border border-[#D8D3CB] rounded-[4px] text-[#171717] placeholder:text-[#9A9188] focus:outline-none focus:border-[#171717]"
          />
        </div>

        <div>
          <label htmlFor="reg-email" className="block text-[12px] font-medium text-[#171717] mb-1.5">
            Email address
          </label>
          <input
            id="reg-email"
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
          <label htmlFor="reg-password" className="block text-[12px] font-medium text-[#171717] mb-1.5">
            Password
          </label>
          <div className="relative">
            <input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters with letters & numbers"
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

        <div>
          <label htmlFor="reg-confirm" className="block text-[12px] font-medium text-[#171717] mb-1.5">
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
            className="w-full px-3.5 py-2.5 text-[14px] bg-white border border-[#D8D3CB] rounded-[4px] text-[#171717] placeholder:text-[#9A9188] focus:outline-none focus:border-[#171717]"
          />
        </div>

        <button
          type="submit"
          disabled={submitting || googleSubmitting}
          className="w-full py-3 px-5 bg-[#171717] text-[#F7F6F2] text-[13px] font-medium tracking-[0.02em] rounded-[4px] hover:bg-[#2B2927] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          Create Account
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
        onClick={handleGoogleSignUp}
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
