import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, KeyRound, Loader2, Lock, MailWarning } from 'lucide-react';
import { AuthSplitShell } from '../components/AuthSplitShell';
import { useApp } from '../context/AppContext';

type PreviewState =
  | { loading: true }
  | {
      loading: false;
      valid: boolean;
      status: 'active' | 'expired' | 'revoked' | 'exhausted' | 'not_found';
      requiresEmailMatch: boolean;
    };

export function InviteRedeemPage() {
  const { token: urlToken } = useParams<{ token?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { currentUser, authReady, getAuthHeaders, pushToast } = useApp();

  const prefilledCode = searchParams.get('code') || '';
  const [manualInput, setManualInput] = useState(prefilledCode);
  const [preview, setPreview] = useState<PreviewState>(() =>
    urlToken
      ? { loading: true }
      : { loading: false, valid: true, status: 'active', requiresEmailMatch: false },
  );
  const [redeeming, setRedeeming] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    gallerySlug: string;
    eventName: string;
    alreadyMember: boolean;
  } | null>(null);

  const autoRedeemedRef = useRef(false);

  useEffect(() => {
    document.title = 'Gallery Invitation · PaperGallery by Paper Dreams Cebu';
  }, []);

  // Non-leaky validity preview when arriving via /invite/:token
  useEffect(() => {
    if (!urlToken) {
      setPreview({ loading: false, valid: true, status: 'active', requiresEmailMatch: false });
      return;
    }
    let active = true;
    setPreview({ loading: true });
    fetch(`/api/invitations/preview/${encodeURIComponent(urlToken)}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setPreview({
          loading: false,
          valid: Boolean(data?.valid),
          status: data?.status || 'not_found',
          requiresEmailMatch: Boolean(data?.requiresEmailMatch),
        });
      })
      .catch(() => {
        if (active) {
          setPreview({
            loading: false,
            valid: false,
            status: 'not_found',
            requiresEmailMatch: false,
          });
        }
      });
    return () => {
      active = false;
    };
  }, [urlToken]);

  const executeRedemption = useCallback(
    async (tokenOrCode: string) => {
      setRedeeming(true);
      setErrorCode(null);
      setErrorMsg(null);
      try {
        const headers = await getAuthHeaders();
        const res = await fetch('/api/invitations/redeem', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({ tokenOrCode }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          setErrorCode(data.code || 'error');
          setErrorMsg(data.message || data.error || 'Unable to redeem this invitation.');
          return;
        }
        setSuccessInfo({
          gallerySlug: data.gallerySlug,
          eventName: data.eventName,
          alreadyMember: Boolean(data.alreadyMember),
        });
        pushToast(`Access granted to "${data.eventName}".`, 'success');
      } catch {
        setErrorCode('network');
        setErrorMsg('Unable to redeem this invitation right now. Please try again.');
      } finally {
        setRedeeming(false);
      }
    },
    [getAuthHeaders, pushToast],
  );

  // Automatically redeem /invite/:token as soon as user finishes signing in
  useEffect(() => {
    if (
      urlToken &&
      authReady &&
      currentUser &&
      !preview.loading &&
      preview.valid &&
      !autoRedeemedRef.current
    ) {
      autoRedeemedRef.current = true;
      void executeRedemption(urlToken);
    }
  }, [urlToken, authReady, currentUser, preview, executeRedemption]);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualInput.trim();
    if (!cleaned) {
      setErrorMsg('Please enter your gallery access code or paste your invitation link.');
      return;
    }

    const urlMatch = cleaned.match(/\/invite\/([A-Za-z0-9_-]+)/i);
    const extracted = urlMatch?.[1] || cleaned;

    if (!currentUser) {
      const targetNext = urlMatch?.[1]
        ? `/invite/${encodeURIComponent(urlMatch[1])}`
        : `/invite?code=${encodeURIComponent(extracted)}`;
      navigate(`/login?next=${encodeURIComponent(targetNext)}`);
      return;
    }

    await executeRedemption(extracted);
  };

  const currentInviteNext = urlToken
    ? `/invite/${encodeURIComponent(urlToken)}`
    : manualInput.trim()
      ? `/invite?code=${encodeURIComponent(manualInput.trim())}`
      : '/invite';

  // Invalid/Expired/Revoked preview for direct link
  if (urlToken && !preview.loading && !preview.valid) {
    const statusText: Record<string, { title: string; body: string }> = {
      expired: {
        title: 'This invitation has expired.',
        body: 'The invitation link is past its expiration window. Please contact Paper Dreams Cebu or your event host for a fresh invitation.',
      },
      revoked: {
        title: 'This invitation is no longer active.',
        body: 'This invitation link has been revoked by the studio. If you already unlocked this gallery earlier, sign in to check My Galleries.',
      },
      exhausted: {
        title: 'Invitation limit reached.',
        body: 'This invitation has reached its maximum number of redemptions. Please contact Paper Dreams Cebu if you still need access.',
      },
      not_found: {
        title: 'Invitation not recognized.',
        body: 'We could not find an active gallery invitation matching this link. Check that you copied the complete URL or enter an access code below.',
      },
    };
    const copy = statusText[preview.status] || statusText.not_found;

    return (
      <AuthSplitShell
        eyebrow="GALLERY INVITATION"
        title={copy.title}
        subtitle={copy.body}
        footer={
          <div className="flex items-center justify-between text-[13px] text-[#6A625A]">
            <Link to="/invite" className="underline underline-offset-4 hover:text-[#171717]">
              Enter a different code
            </Link>
            <Link
              to={currentUser ? '/my-galleries' : '/login'}
              className="font-medium text-[#171717] underline underline-offset-4"
            >
              {currentUser ? 'Go to My Galleries' : 'Sign In'}
            </Link>
          </div>
        }
      >
        <div className="border border-[#E4E0DA] bg-white p-6 rounded-[4px] flex items-start gap-3.5">
          <Lock className="w-5 h-5 text-[#6A625A] shrink-0 mt-0.5" strokeWidth={1.5} />
          <p className="text-[13px] leading-relaxed text-[#4E4842]">
            For client privacy, PaperGallery never reveals private gallery details for inactive or
            invalid invitations.
          </p>
        </div>
      </AuthSplitShell>
    );
  }

  // Successful Redemption State
  if (successInfo) {
    return (
      <AuthSplitShell
        eyebrow="ACCESS GRANTED"
        title="Your private gallery is ready."
        subtitle={
          successInfo.alreadyMember
            ? `You already have active access to ${successInfo.eventName}.`
            : `${successInfo.eventName} has been added to your private PaperGallery workspace.`
        }
      >
        <div className="border border-[#D8D3CB] bg-white p-7 rounded-[4px] space-y-5">
          <CheckCircle2 className="w-7 h-7 text-[#171717]" strokeWidth={1.5} />
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#6A625A]">UNLOCKED GALLERY</p>
            <p className="font-editorial text-[28px] leading-tight text-[#171717] mt-1">
              {successInfo.eventName}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <Link
              to={`/g/${encodeURIComponent(successInfo.gallerySlug)}`}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-[13px] font-medium bg-[#171717] text-[#F7F6F2] rounded-[4px] hover:bg-[#2B2927] transition-colors"
            >
              Open Gallery
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/my-galleries"
              className="inline-flex items-center justify-center px-5 py-3 text-[13px] font-medium border border-[#D8D3CB] text-[#171717] rounded-[4px] hover:border-[#171717] transition-colors"
            >
              My Galleries
            </Link>
          </div>
        </div>
      </AuthSplitShell>
    );
  }

  // Direct /invite/:token while checking or auto-redeeming
  if (urlToken && (preview.loading || !authReady || redeeming)) {
    return (
      <AuthSplitShell
        eyebrow="GALLERY INVITATION"
        title="Preparing your invitation…"
        subtitle="Verifying your invitation securely. You will be redirected momentarily."
      >
        <div className="border border-[#E4E0DA] bg-white p-8 rounded-[4px] flex items-center gap-3 text-[14px] text-[#4E4842]">
          <Loader2 className="w-5 h-5 animate-spin text-[#171717]" />
          <span>{redeeming ? 'Unlocking your private gallery…' : 'Validating invitation link…'}</span>
        </div>
      </AuthSplitShell>
    );
  }

  // Direct /invite/:token for unauthenticated visitor — prompt Sign In or Create Account
  if (urlToken && !currentUser) {
    return (
      <AuthSplitShell
        eyebrow="PRIVATE GALLERY INVITATION"
        title="You've been invited to a private gallery."
        subtitle="Sign in or create a free PaperGallery account to accept this invitation and add the event photographs to your personal workspace."
      >
        <div className="space-y-4">
          {!preview.loading && preview.requiresEmailMatch && (
            <div className="border border-[#E4E0DA] bg-white px-4 py-3.5 rounded-[4px] text-[13px] text-[#4E4842]">
              This invitation is reserved for a specific email address. Please sign in with the
              email that received this invitation.
            </div>
          )}

          <Link
            to={`/login?next=${encodeURIComponent(currentInviteNext)}`}
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 bg-[#171717] text-[#F7F6F2] text-[13px] font-medium rounded-[4px] hover:bg-[#2B2927] transition-colors"
          >
            Sign In to Accept Invitation
            <ArrowRight className="w-4 h-4" />
          </Link>

          <Link
            to={`/register?next=${encodeURIComponent(currentInviteNext)}`}
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 bg-white border border-[#D8D3CB] text-[#171717] text-[13px] font-medium rounded-[4px] hover:border-[#171717] transition-colors"
          >
            Create an Account
          </Link>
        </div>
      </AuthSplitShell>
    );
  }

  // Error on direct /invite/:token after sign-in OR manual code entry (/invite)
  return (
    <AuthSplitShell
      eyebrow="GALLERY INVITATION"
      title={urlToken ? 'Unable to accept invitation.' : 'Redeem a gallery invitation.'}
      subtitle={
        urlToken
          ? 'Review the notice below or try entering another invitation code.'
          : 'Enter the access code from your event card or paste the private invitation link shared by Paper Dreams Cebu.'
      }
      footer={
        <div className="flex items-center justify-between text-[13px] text-[#6A625A]">
          <Link to={currentUser ? '/my-galleries' : '/login'} className="underline underline-offset-4 hover:text-[#171717]">
            {currentUser ? 'Back to My Galleries' : 'Sign In'}
          </Link>
          {!currentUser && (
            <Link to="/register" className="font-medium text-[#171717] underline underline-offset-4">
              Create Account
            </Link>
          )}
        </div>
      }
    >
      {errorMsg && (
        <div
          role="alert"
          className="mb-5 px-4 py-3.5 border border-[#C68A96] bg-[#F5EAEF] text-[#6B2D3A] text-[13px] rounded-[4px] space-y-3"
        >
          <p>{errorMsg}</p>
          {errorCode === 'email_verification_required' && (
            <Link
              to={`/verify-email?next=${encodeURIComponent(currentInviteNext)}`}
              className="inline-flex items-center gap-2 px-4 py-2 text-[12px] font-medium bg-[#171717] text-[#F7F6F2] rounded-[4px]"
            >
              <MailWarning className="w-3.5 h-3.5" />
              Verify Email Now
            </Link>
          )}
        </div>
      )}

      <form onSubmit={handleManualSubmit} className="space-y-4">
        <div>
          <label htmlFor="invite-code-field" className="block text-[12px] font-medium text-[#171717] mb-1.5">
            Access code or invitation link
          </label>
          <input
            id="invite-code-field"
            type="text"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder="XXXX-XXXX-XXXX or https://.../invite/..."
            className="w-full px-3.5 py-2.5 text-[14px] bg-white border border-[#D8D3CB] rounded-[4px] text-[#171717] placeholder:text-[#9A9188] focus:outline-none focus:border-[#171717]"
          />
        </div>

        <button
          type="submit"
          disabled={redeeming}
          className="w-full py-3 px-5 bg-[#171717] text-[#F7F6F2] text-[13px] font-medium rounded-[4px] hover:bg-[#2B2927] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {redeeming ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
          {currentUser ? 'Redeem Invitation' : 'Continue to Sign In'}
        </button>
      </form>
    </AuthSplitShell>
  );
}
