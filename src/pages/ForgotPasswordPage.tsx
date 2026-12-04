import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { AuthSplitShell } from '../components/AuthSplitShell';
import { formatFirebaseAuthError, sendPasswordReset } from '../lib/firebase';
import { isSafeInternalPath } from '../utils/galleryUtils';

export function ForgotPasswordPage() {
  const [searchParams] = useSearchParams();
  const safeNext = isSafeInternalPath(searchParams.get('next'));
  const nextQuery = safeNext ? `?next=${encodeURIComponent(safeNext)}` : '';

  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      await sendPasswordReset(email);
      setSent(true);
    } catch (err) {
      // Avoid enumerating whether an email address is registered
      const msg = formatFirebaseAuthError(err);
      if (msg.toLowerCase().includes('invalid email')) {
        setError(msg);
      } else {
        setSent(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthSplitShell
      eyebrow="ACCOUNT RECOVERY"
      title="Reset your password."
      subtitle="Enter the email address associated with your PaperGallery account and we will send you a password reset link."
      footer={
        <div className="flex items-center justify-between text-[13px] text-[#6A625A]">
          <span>Remembered your password?</span>
          <Link
            to={`/login${nextQuery}`}
            className="font-medium text-[#171717] underline underline-offset-4"
          >
            Back to Sign In
          </Link>
        </div>
      }
    >
      {sent ? (
        <div className="border border-[#D8D3CB] bg-white p-6 rounded-[4px] space-y-3">
          <CheckCircle2 className="w-6 h-6 text-[#171717]" strokeWidth={1.6} />
          <h2 className="text-[16px] font-medium text-[#171717]">Check your inbox</h2>
          <p className="text-[13px] leading-relaxed text-[#4E4842]">
            If an account exists for <span className="font-medium text-[#171717]">{email}</span>,
            we have sent password recovery instructions. Please also check your spam or promotions
            folder.
          </p>
          <div className="pt-2">
            <Link
              to={`/login${nextQuery}`}
              className="inline-block px-5 py-2.5 text-[13px] font-medium bg-[#171717] text-[#F7F6F2] rounded-[4px]"
            >
              Return to Sign In
            </Link>
          </div>
        </div>
      ) : (
        <>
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
              <label htmlFor="reset-email" className="block text-[12px] font-medium text-[#171717] mb-1.5">
                Email address
              </label>
              <input
                id="reset-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 text-[14px] bg-white border border-[#D8D3CB] rounded-[4px] text-[#171717] placeholder:text-[#9A9188] focus:outline-none focus:border-[#171717]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-5 bg-[#171717] text-[#F7F6F2] text-[13px] font-medium rounded-[4px] hover:bg-[#2B2927] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Send Reset Link
            </button>
          </form>
        </>
      )}
    </AuthSplitShell>
  );
}
