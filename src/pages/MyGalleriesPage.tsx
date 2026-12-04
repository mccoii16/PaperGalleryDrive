import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Images,
  KeyRound,
  Loader2,
  Lock,
  MailWarning,
  X,
} from 'lucide-react';
import { ClientWorkspaceHeader } from '../components/ClientWorkspaceHeader';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import type { ClientGallerySummary } from '../types/gallery';
import { formatEventDate } from '../utils/galleryUtils';

export function MyGalleriesPage() {
  const navigate = useNavigate();
  const { currentUser, userProfile, authReady, getAuthHeaders, publicSiteInfo, pushToast } = useApp();

  const [galleries, setGalleries] = useState<ClientGallerySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [redeemOpen, setRedeemOpen] = useState(false);
  const [redeemInput, setRedeemInput] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [redeemError, setRedeemError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'My Galleries · PaperGallery by Paper Dreams Cebu';
  }, []);

  useEffect(() => {
    if (authReady && !currentUser) {
      navigate('/login?next=%2Fmy-galleries', { replace: true });
    }
  }, [authReady, currentUser, navigate]);

  const loadGalleries = useCallback(async () => {
    if (!currentUser) return;
    setLoading(true);
    setError(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/client/galleries', {
        headers,
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to load your galleries right now.');
        setGalleries([]);
        return;
      }
      setGalleries(Array.isArray(data.galleries) ? data.galleries : []);
    } catch {
      setError('Unable to reach PaperGallery right now. Please refresh.');
    } finally {
      setLoading(false);
    }
  }, [currentUser, getAuthHeaders]);

  useEffect(() => {
    if (authReady && currentUser) {
      void loadGalleries();
    }
  }, [authReady, currentUser, loadGalleries]);

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setRedeemError(null);
    const cleaned = redeemInput.trim();
    if (!cleaned) {
      setRedeemError('Please paste an invitation link or enter your access code.');
      return;
    }

    setRedeeming(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/invitations/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ tokenOrCode: cleaned }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setRedeemError(data.message || data.error || 'Unable to redeem this invitation.');
        return;
      }
      setRedeemInput('');
      setRedeemOpen(false);
      pushToast(`Added "${data.eventName}" to your galleries.`, 'success');
      await loadGalleries();
      if (data.gallerySlug) {
        navigate(`/g/${encodeURIComponent(data.gallerySlug)}`);
      }
    } catch {
      setRedeemError('Unable to verify your invitation right now. Please try again.');
    } finally {
      setRedeeming(false);
    }
  };

  if (!authReady || (!currentUser && loading)) {
    return (
      <div className="min-h-screen bg-[#F7F6F2] flex items-center justify-center text-[#171717]">
        <Loader2 className="w-5 h-5 animate-spin text-[#6A625A]" />
      </div>
    );
  }

  const firstName =
    (userProfile?.fullName || currentUser?.displayName || '').trim().split(/\s+/)[0] || 'Guest';
  const isEmailVerified = Boolean(currentUser?.emailVerified || userProfile?.emailVerified);
  const contactEmail = publicSiteInfo.contactEmail || 'hello@paperdreamscebu.com';

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#171717] flex flex-col">
      <ClientWorkspaceHeader onOpenRedeemModal={() => setRedeemOpen(true)} />

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-6 sm:px-10 py-12 sm:py-16">
        {/* Top Greeting & Action */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10 border-b border-[#E4E0DA]">
          <div>
            <p className="text-[11px] uppercase tracking-[0.24em] text-[#6A625A] mb-3">
              PRIVATE CLIENT WORKSPACE
            </p>
            <h1 className="font-editorial text-[40px] sm:text-[50px] font-normal leading-[1.04] tracking-[-0.02em] text-[#171717]">
              Welcome back, {firstName}.
            </h1>
            <p className="mt-2.5 text-[14px] text-[#4E4842]">
              Your private galleries from {publicSiteInfo.businessName || 'Paper Dreams Cebu'} are
              collected here for viewing and original-quality download.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setRedeemError(null);
              setRedeemOpen(true);
            }}
            className="inline-flex items-center gap-2 px-5 py-3 text-[13px] font-medium bg-[#171717] text-[#F7F6F2] rounded-[4px] hover:bg-[#2B2927] transition-colors shrink-0 self-start md:self-auto cursor-pointer"
          >
            <KeyRound className="w-4 h-4" />
            Redeem Invitation
          </button>
        </div>

        {/* Email Verification Notice (when email/password account is not yet verified) */}
        {!isEmailVerified && (
          <div className="mt-8 border border-[#D9B7C0] bg-[#FAF4F6] px-5 py-4 rounded-[4px] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <MailWarning className="w-4 h-4 text-[#7A3E48] shrink-0 mt-0.5" />
              <p className="text-[13px] text-[#4E4842]">
                Verify <span className="font-medium text-[#171717]">{currentUser?.email}</span> to
                automatically unlock any private galleries pre-assigned to your email address.
              </p>
            </div>
            <Link
              to="/verify-email?next=%2Fmy-galleries"
              className="text-[12px] font-medium text-[#171717] underline underline-offset-4 shrink-0"
            >
              Verify Email
            </Link>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-8 border border-[#C68A96] bg-[#F5EAEF] text-[#6B2D3A] px-5 py-4 text-[13px] rounded-[4px]"
          >
            {error}
          </div>
        )}

        {/* Loading Skeleton */}
        {loading ? (
          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[0, 1, 2].map((i) => (
              <div key={i} className="border border-[#E4E0DA] bg-white/50 rounded-[4px] overflow-hidden">
                <div className="aspect-[4/3] bg-[#E4E0DA]/70 animate-pulse" />
                <div className="p-6 space-y-3">
                  <div className="h-6 w-2/3 bg-[#E4E0DA]/80 animate-pulse" />
                  <div className="h-4 w-1/2 bg-[#E4E0DA]/60 animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : galleries.length === 0 ? (
          /* Refined Editorial Empty State */
          <div className="mt-14 border border-[#E4E0DA] bg-white/60 px-8 py-16 sm:py-24 text-center rounded-[4px]">
            <p className="text-[11px] uppercase tracking-[0.24em] text-[#6A625A] mb-4">
              NO GALLERIES YET
            </p>
            <h2 className="font-editorial text-[36px] sm:text-[44px] font-normal leading-tight text-[#171717]">
              Your memories will appear here.
            </h2>
            <p className="mt-4 text-[14px] leading-relaxed text-[#4E4842] max-w-md mx-auto">
              Once you redeem a gallery invitation or Paper Dreams Cebu assigns an event collection
              to your verified email address, it will appear right here.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => setRedeemOpen(true)}
                className="inline-flex items-center gap-2 px-6 py-3 text-[13px] font-medium bg-[#171717] text-[#F7F6F2] rounded-[4px] hover:bg-[#2B2927] transition-colors cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                Redeem Gallery Invitation
              </button>
              <a
                href={`mailto:${contactEmail}`}
                className="inline-flex items-center gap-2 px-6 py-3 text-[13px] font-medium border border-[#D8D3CB] text-[#171717] rounded-[4px] hover:border-[#171717] transition-colors"
              >
                Contact Support
              </a>
            </div>
          </div>
        ) : (
          /* Authorized Galleries Grid */
          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {galleries.map((gallery) => {
              const isAvailable = gallery.availabilityStatus === 'available';
              return (
                <article
                  key={gallery.id}
                  className="group border border-[#E4E0DA] bg-white rounded-[4px] overflow-hidden flex flex-col transition-colors hover:border-[#B5A89B]"
                >
                  <div className="relative aspect-[4/3] bg-[#EFECE6] overflow-hidden">
                    <SafeImage
                      src={gallery.coverUrl}
                      alt={gallery.eventName}
                      className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]"
                    />
                    {gallery.accessMode === 'password' && (
                      <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 bg-[#171717]/80 text-[#F7F6F2] px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] rounded-[2px]">
                        <Lock className="w-3 h-3" />
                        Password
                      </span>
                    )}
                    {!isAvailable && (
                      <span className="absolute top-3 right-3 bg-[#171717]/85 text-[#F7F6F2] px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] rounded-[2px]">
                        {gallery.availabilityStatus === 'expired' ? 'Expired' : 'Unavailable'}
                      </span>
                    )}
                  </div>

                  <div className="p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.2em] text-[#6A625A]">
                        {gallery.category}
                      </p>
                      <h2 className="mt-1.5 font-editorial text-[27px] leading-[1.15] text-[#171717]">
                        {gallery.eventName}
                      </h2>

                      <div className="mt-4 pt-4 border-t border-[#E4E0DA]/80 space-y-1.5 text-[12px] text-[#6A625A]">
                        <p className="flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5 text-[#9A8E82]" />
                          <span>{formatEventDate(gallery.eventDate)}</span>
                        </p>
                        <p className="flex items-center gap-2">
                          <Images className="w-3.5 h-3.5 text-[#9A8E82]" />
                          <span className="tabular-nums">
                            {gallery.photoCount} photograph{gallery.photoCount === 1 ? '' : 's'}
                          </span>
                        </p>
                        <p className="text-[11px] text-[#8E867E] pt-1">
                          {isAvailable
                            ? `Available until ${formatEventDate(gallery.expiresAt)}`
                            : gallery.availabilityStatus === 'expired'
                              ? `Expired on ${formatEventDate(gallery.expiresAt)}`
                              : 'Currently unavailable'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-6">
                      {isAvailable ? (
                        <Link
                          to={`/g/${encodeURIComponent(gallery.slug)}`}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-[13px] font-medium bg-[#171717] text-[#F7F6F2] rounded-[4px] hover:bg-[#2B2927] transition-colors"
                        >
                          Open Gallery
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      ) : (
                        <a
                          href={`mailto:${contactEmail}?subject=${encodeURIComponent(`Gallery Extension Request — ${gallery.eventName}`)}`}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-[13px] font-medium border border-[#D8D3CB] text-[#4E4842] rounded-[4px] hover:border-[#171717] transition-colors"
                        >
                          Request Extension
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Redeem Invitation Modal */}
      {redeemOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="redeem-modal-title"
        >
          <div className="bg-[#F7F6F2] text-[#171717] border border-[#E4E0DA] rounded-[4px] max-w-md w-full p-7 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.22em] text-[#6A625A]">
                  GALLERY INVITATION
                </p>
                <h2 id="redeem-modal-title" className="font-editorial text-[30px] leading-tight mt-1">
                  Redeem your invitation
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setRedeemOpen(false)}
                className="p-1.5 text-[#6A625A] hover:text-[#171717] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="mt-3 text-[13px] leading-relaxed text-[#4E4842]">
              Paste the private invitation link you received or enter your 12-character access code
              (for example, <span className="font-mono text-[12px]">XXXX-XXXX-XXXX</span>).
            </p>

            {redeemError && (
              <div
                role="alert"
                className="mt-4 px-4 py-3 border border-[#C68A96] bg-[#F5EAEF] text-[#6B2D3A] text-[13px] rounded-[4px]"
              >
                {redeemError}
              </div>
            )}

            <form onSubmit={handleRedeem} className="mt-5 space-y-4">
              <div>
                <label htmlFor="modal-redeem-input" className="block text-[12px] font-medium mb-1.5">
                  Invitation link or access code
                </label>
                <input
                  id="modal-redeem-input"
                  type="text"
                  autoFocus
                  value={redeemInput}
                  onChange={(e) => setRedeemInput(e.target.value)}
                  placeholder="XXXX-XXXX-XXXX or https://.../invite/..."
                  className="w-full px-3.5 py-2.5 text-[14px] bg-white border border-[#D8D3CB] rounded-[4px] text-[#171717] placeholder:text-[#9A9188] focus:outline-none focus:border-[#171717]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setRedeemOpen(false)}
                  className="px-4 py-2.5 text-[13px] text-[#6A625A] hover:text-[#171717] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={redeeming}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-[13px] font-medium bg-[#171717] text-[#F7F6F2] rounded-[4px] hover:bg-[#2B2927] disabled:opacity-60 cursor-pointer"
                >
                  {redeeming && <Loader2 className="w-4 h-4 animate-spin" />}
                  Unlock Gallery
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
