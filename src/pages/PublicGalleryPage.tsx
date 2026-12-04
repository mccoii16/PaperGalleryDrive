import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { KeyRound, Lock } from 'lucide-react';
import { GalleryRenderer } from '../components/GalleryRenderer';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import type { PublicGalleryMediaItem, PublicGalleryResponse } from '../types/gallery';
import { formatEventDate } from '../utils/galleryUtils';

export function PublicGalleryPage() {
  const { gallerySlug } = useParams<{ gallerySlug: string }>();
  const navigate = useNavigate();
  const { currentUser, authReady, getAuthHeaders, publicSiteInfo } = useApp();

  const [loading, setLoading] = useState(true);
  const [response, setResponse] = useState<PublicGalleryResponse | null>(null);
  // Short-lived gallery password session token held strictly in React memory (never localStorage)
  const [passwordSessionToken, setPasswordSessionToken] = useState<string | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const storageFavKey = `papergallery_favs_${gallerySlug || ''}`;
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try {
      const raw = sessionStorage.getItem(storageFavKey);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [sessionKey] = useState<string>(() => {
    try {
      const existing = sessionStorage.getItem('papergallery_guest_session');
      if (existing) return existing;
      const fresh = `guest-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      sessionStorage.setItem('papergallery_guest_session', fresh);
      return fresh;
    } catch {
      return `guest-${Date.now()}`;
    }
  });

  // Prevent search engine indexing of private client galleries
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => {
      document.head.removeChild(meta);
    };
  }, []);

  const showNotice = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 3500);
  }, []);

  // Redirect unauthenticated visitors immediately to login with safe ?next= return path
  useEffect(() => {
    if (authReady && !currentUser && gallerySlug) {
      const nextTarget = `/g/${encodeURIComponent(gallerySlug)}`;
      navigate(`/login?next=${encodeURIComponent(nextTarget)}`, { replace: true });
    }
  }, [authReady, currentUser, gallerySlug, navigate]);

  const fetchGallery = useCallback(
    async (pwdTokenOverride?: string | null) => {
      if (!gallerySlug || !currentUser) return;
      setLoading(true);
      try {
        const authHeaders = await getAuthHeaders();
        const activePwdToken =
          pwdTokenOverride !== undefined ? pwdTokenOverride : passwordSessionToken;
        const headers: Record<string, string> = { ...authHeaders };
        if (activePwdToken) {
          headers['X-Gallery-Session'] = activePwdToken;
        }
        const res = await fetch(`/api/public/galleries/${encodeURIComponent(gallerySlug)}`, {
          headers,
          cache: 'no-store',
        });
        const data = (await res.json()) as PublicGalleryResponse;
        if (res.status === 401 || data.state === 'auth_required') {
          const nextTarget = `/g/${encodeURIComponent(gallerySlug)}`;
          navigate(`/login?next=${encodeURIComponent(nextTarget)}`, { replace: true });
          return;
        }
        setResponse(data);
        if (data.gallery?.eventName) {
          document.title = `${data.gallery.eventName} · ${data.gallery.config.businessName}`;
        }
      } catch {
        setResponse({
          state: 'unavailable',
          message: 'Unable to load this gallery right now. Please refresh shortly.',
        });
      } finally {
        setLoading(false);
      }
    },
    [gallerySlug, currentUser, getAuthHeaders, passwordSessionToken, navigate],
  );

  useEffect(() => {
    if (authReady && currentUser) {
      void fetchGallery();
    }
  }, [authReady, currentUser, fetchGallery]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gallerySlug) return;
    setUnlockError(null);
    setUnlocking(true);
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`/api/public/galleries/${encodeURIComponent(gallerySlug)}/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUnlockError(data.error || 'Incorrect gallery password.');
        return;
      }
      setPasswordSessionToken(data.accessToken);
      setPasswordInput('');
      await fetchGallery(data.accessToken);
    } catch {
      setUnlockError('Unable to verify password. Please try again.');
    } finally {
      setUnlocking(false);
    }
  };

  const handleToggleFavorite = (mediaId: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(mediaId) ? prev.filter((id) => id !== mediaId) : [...prev, mediaId];
      try {
        sessionStorage.setItem(storageFavKey, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleDownloadSingle = async (item: PublicGalleryMediaItem) => {
    try {
      const authHeaders = await getAuthHeaders();
      const headers: Record<string, string> = { ...authHeaders };
      if (passwordSessionToken) headers['X-Gallery-Session'] = passwordSessionToken;
      const res = await fetch(item.downloadUrl, { headers });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        showNotice(errData.error || 'Unable to download photograph.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = item.filename;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      showNotice(`Downloading ${item.filename}`);
    } catch {
      showNotice('Download interrupted. Please try again.');
    }
  };

  const handleDownloadZip = async (items: PublicGalleryMediaItem[], batchLabel?: string) => {
    if (!gallerySlug || items.length === 0) return;
    try {
      const authHeaders = await getAuthHeaders();
      const headers: Record<string, string> = { 'Content-Type': 'application/json', ...authHeaders };
      if (passwordSessionToken) headers['X-Gallery-Session'] = passwordSessionToken;
      const res = await fetch(
        `/api/public/galleries/${encodeURIComponent(gallerySlug)}/download-zip`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({ mediaIds: items.map((i) => i.id) }),
        },
      );
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        showNotice(errData.error || 'Unable to build ZIP download.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${gallerySlug}${batchLabel ? `-${batchLabel}` : ''}-photos.zip`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      showNotice(`ZIP ready (${items.length} photographs).`);
    } catch {
      showNotice('Bulk download interrupted. Please retry.');
    }
  };

  const handleSubmitFavorites = async (payload: {
    guestName: string;
    guestEmail: string;
    note: string;
    isPrintInquiry: boolean;
  }) => {
    if (!gallerySlug || favoriteIds.length === 0) return;
    const authHeaders = await getAuthHeaders();
    const headers: Record<string, string> = { 'Content-Type': 'application/json', ...authHeaders };
    if (passwordSessionToken) headers['X-Gallery-Session'] = passwordSessionToken;
    const res = await fetch(`/api/public/galleries/${encodeURIComponent(gallerySlug)}/favorites`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        sessionKey,
        guestName: payload.guestName,
        guestEmail: payload.guestEmail,
        note: payload.note,
        mediaIds: favoriteIds,
        isPrintInquiry: payload.isPrintInquiry,
      }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Unable to submit favorites.');
    }
    showNotice('Your favorites shortlist has been submitted.');
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showNotice('Gallery link copied.');
    } catch {
      showNotice('Copy the link from your browser address bar.');
    }
  };

  const handleShareLink = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: response?.gallery?.eventName || 'Event Gallery',
          url: window.location.href,
        });
      } catch {
        // cancelled
      }
    } else {
      void handleCopyLink();
    }
  };

  if (!authReady || loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F7F6F2] text-[#171717] px-6">
        <p className="font-editorial text-2xl animate-pulse">Opening private gallery…</p>
      </div>
    );
  }

  // Generic Non-Leaky Access Restricted State (Zero private gallery details exposed)
  if (response?.state === 'forbidden') {
    const contactEmail = publicSiteInfo.contactEmail || 'hello@paperdreamscebu.com';
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F6F2] text-[#171717] px-6">
        <div className="max-w-md w-full border border-[#E4E0DA] bg-white p-8 sm:p-10 rounded-[4px] text-center space-y-5">
          <div className="w-11 h-11 mx-auto border border-[#E4E0DA] rounded-full flex items-center justify-center text-[#6A625A]">
            <Lock className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.22em] text-[#6A625A]">
              PRIVATE ACCESS RESTRICTED
            </p>
            <h1 className="font-editorial text-[34px] leading-tight mt-2">
              You don&apos;t have access to this gallery.
            </h1>
          </div>
          <p className="text-[13px] leading-relaxed text-[#4E4842]">
            {response.message ||
              'This private gallery is restricted to invited accounts. If you have an invitation code or link, redeem it below or verify that you are signed in with the right email address.'}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Link
              to="/my-galleries"
              className="w-full sm:w-auto px-5 py-2.5 text-[13px] font-medium bg-[#171717] text-[#F7F6F2] rounded-[4px]"
            >
              My Galleries
            </Link>
            <Link
              to="/invite"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-[13px] font-medium border border-[#D8D3CB] text-[#171717] rounded-[4px]"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Redeem Invitation
            </Link>
          </div>
          <p className="text-[12px] text-[#6A625A] pt-2">
            Need help?{' '}
            <a href={`mailto:${contactEmail}`} className="underline underline-offset-4 text-[#171717]">
              Contact {publicSiteInfo.businessName || 'Paper Dreams Cebu'}
            </a>
          </p>
        </div>
      </div>
    );
  }

  // Password-Protected Lock Screen (for authorized members when gallery also requires password)
  if (response?.state === 'locked' && response.lockedPreview) {
    const lp = response.lockedPreview;
    return (
      <div
        style={{ backgroundColor: lp.backgroundColor }}
        className="min-h-screen grid lg:grid-cols-2"
      >
        <div className="relative min-h-[38vh] lg:min-h-screen overflow-hidden bg-[#191919]">
          <SafeImage src={lp.coverUrl} alt={lp.eventName} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-black/35" />
        </div>

        <div
          className={`flex flex-col justify-center px-6 sm:px-14 py-14 ${
            lp.theme === 'dark' ? 'text-[#F9F8F5]' : 'text-[#191919]'
          }`}
        >
          <div className="max-w-sm w-full mx-auto space-y-6">
            <div className="space-y-2">
              <p className="text-xs tracking-[0.2em] uppercase opacity-70">{lp.businessName}</p>
              <h1 className="font-editorial text-4xl leading-tight">{lp.eventName}</h1>
              <p className="text-xs opacity-70">{formatEventDate(lp.eventDate)}</p>
            </div>

            <form onSubmit={handleUnlock} className="space-y-4 pt-2">
              <label className="block space-y-1.5">
                <span className="text-xs opacity-80 inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" /> Enter gallery password
                </span>
                <input
                  type="password"
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Gallery password"
                  aria-label="Gallery password"
                  className="w-full px-4 py-3 text-sm bg-transparent border border-current/25 focus:outline-none focus:border-[#B98094]"
                />
              </label>

              {unlockError && (
                <p role="alert" className="text-xs text-[#E58A9B]">
                  {unlockError}
                </p>
              )}

              <button
                type="submit"
                disabled={unlocking}
                style={{ backgroundColor: lp.accentColor, color: lp.theme === 'dark' ? '#191919' : '#FFFFFF' }}
                className="w-full py-3 text-xs font-semibold tracking-wide uppercase hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
              >
                {unlocking ? 'Verifying…' : 'Open Gallery'}
              </button>
            </form>

            <p className="text-xs opacity-60 pt-6 font-editorial italic">{lp.footerMessage}</p>
          </div>
        </div>
      </div>
    );
  }

  // Expired or Unavailable Gallery State
  if (!response || response.state !== 'ready' || !response.gallery) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F6F2] text-[#171717] px-6 text-center">
        <div className="max-w-md space-y-4">
          <p className="text-xs tracking-[0.2em] uppercase text-[#6A625A]">Paper Dreams Cebu</p>
          <h1 className="font-editorial text-4xl">
            {response?.state === 'expired' ? 'This gallery has expired' : 'Gallery unavailable'}
          </h1>
          <p className="text-sm text-[#4E4842] leading-relaxed">
            {response?.message ||
              'This link may have been archived, expired, or mistyped. Please contact your event organizer or Paper Dreams Cebu.'}
          </p>
          <div className="pt-2">
            <Link
              to="/my-galleries"
              className="inline-block px-5 py-2.5 text-xs font-medium bg-[#171717] text-[#F7F6F2] rounded-[4px]"
            >
              Return to My Galleries
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const g = response.gallery;

  return (
    <div className="min-h-screen relative">
      <GalleryRenderer
        eventName={g.eventName}
        eventDate={g.eventDate}
        description={g.description}
        config={g.config}
        collections={g.collections}
        media={g.media}
        allowIndividualDownload={g.allowIndividualDownload}
        allowBulkDownload={g.allowBulkDownload}
        maxZipFiles={g.maxZipFiles}
        maxZipMb={g.maxZipMb}
        favoriteIds={favoriteIds}
        onToggleFavorite={handleToggleFavorite}
        onDownloadSingle={handleDownloadSingle}
        onDownloadZip={handleDownloadZip}
        onCopyLink={handleCopyLink}
        onShareLink={handleShareLink}
        onSubmitFavorites={handleSubmitFavorites}
      />

      {toastMsg && (
        <div
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 px-4 py-3 text-xs bg-[#191919] text-[#F9F8F5] shadow-md"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
