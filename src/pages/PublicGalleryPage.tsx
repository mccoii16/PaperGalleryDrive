import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, Lock, ShieldAlert, X } from 'lucide-react';
import { GalleryRenderer } from '../components/GalleryRenderer';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import type { PublicGalleryMediaItem, PublicGalleryResponse } from '../types/gallery';
import { formatEventDate } from '../utils/galleryUtils';

function getOrCreateGuestSessionKey(): string {
  try {
    const existing = localStorage.getItem('pg_guest_session');
    if (existing) return existing;
    const next = `g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem('pg_guest_session', next);
    return next;
  } catch {
    return `g-${Date.now().toString(36)}`;
  }
}

export function PublicGalleryPage() {
  const { gallerySlug = '' } = useParams<{ gallerySlug: string }>();
  const navigate = useNavigate();
  const { authReady, currentUser, getAuthHeaders } = useApp();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<PublicGalleryResponse | null>(null);
  const [sessionToken, setSessionToken] = useState<string>(() => {
    try {
      return sessionStorage.getItem(`pg_unlock_${gallerySlug}`) || '';
    } catch {
      return '';
    }
  });
  const [passwordInput, setPasswordInput] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(`pg_favs_${gallerySlug}`);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3500);
  };

  const fetchGallery = useCallback(
    async (overrideSessionToken?: string, options?: { silentPoll?: boolean }) => {
      const silentPoll = Boolean(options?.silentPoll);
      if (!silentPoll) {
        setLoading(true);
      }
      try {
        const tokenToUse = overrideSessionToken ?? sessionToken;
        const headers: Record<string, string> = {};
        if (currentUser) {
          const authHeaders = await getAuthHeaders();
          Object.assign(headers, authHeaders);
        }
        if (tokenToUse) headers['X-Gallery-Session'] = tokenToUse;

        if (!silentPoll) {
          const visitKey = `pg_visited_${gallerySlug}`;
          let isNewSession = false;
          try {
            if (!sessionStorage.getItem(visitKey)) {
              isNewSession = true;
              sessionStorage.setItem(visitKey, '1');
            }
          } catch {
            // ignore
          }
          if (isNewSession) headers['X-PG-New-Session'] = '1';
        }

        const query = silentPoll ? '?poll=1' : '';
        const res = await fetch(`/api/public/galleries/${encodeURIComponent(gallerySlug)}${query}`, {
          headers,
          cache: 'no-store',
        });
        const body = (await res.json()) as PublicGalleryResponse;

        if (res.status === 401 && body.status === 'auth_required') {
          if (!silentPoll) {
            navigate(`/login?next=${encodeURIComponent(`/g/${gallerySlug}`)}`, { replace: true });
          }
          return;
        }

        setData((prev) => {
          if (
            silentPoll &&
            prev?.status === 'ready' &&
            body.status === 'ready' &&
            prev.media &&
            body.media
          ) {
            const added = body.media.length - prev.media.length;
            if (added > 0) {
              showToast(`${added} new photograph${added === 1 ? '' : 's'} synced`);
            }
          }
          return body;
        });

        if (body.status === 'ready' && body.gallery) {
          document.title = `${body.gallery.eventName} · ${body.gallery.config.businessName || 'PaperGallery'}`;
        }
      } catch {
        if (!silentPoll) {
          setData({ status: 'unavailable', message: 'Unable to load this gallery right now.' });
        }
      } finally {
        if (!silentPoll) {
          setLoading(false);
        }
      }
    },
    [currentUser, gallerySlug, getAuthHeaders, navigate, sessionToken],
  );

  useEffect(() => {
    if (!authReady) return;
    void fetchGallery();
  }, [authReady, fetchGallery]);

  // Quietly check for newly uploaded Google Drive photos while the published gallery is open
  useEffect(() => {
    if (!authReady || data?.status !== 'ready' || !data.gallery?.autoSyncEnabled) {
      return;
    }

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchGallery(undefined, { silentPoll: true });
      }
    }, 35_000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void fetchGallery(undefined, { silentPoll: true });
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [authReady, data?.status, data?.gallery?.autoSyncEnabled, fetchGallery]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockError(null);
    setUnlocking(true);
    try {
      const res = await fetch(`/api/public/galleries/${encodeURIComponent(gallerySlug)}/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const body = await res.json();
      if (!res.ok) {
        setUnlockError(body.error || 'Incorrect password.');
        return;
      }
      const nextToken = body.sessionToken as string;
      setSessionToken(nextToken);
      try {
        sessionStorage.setItem(`pg_unlock_${gallerySlug}`, nextToken);
      } catch {
        // ignore
      }
      setPasswordInput('');
      await fetchGallery(nextToken);
    } catch {
      setUnlockError('Unable to verify password right now.');
    } finally {
      setUnlocking(false);
    }
  };

  const handleToggleFavorite = (mediaId: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(mediaId) ? prev.filter((id) => id !== mediaId) : [...prev, mediaId];
      try {
        localStorage.setItem(`pg_favs_${gallerySlug}`, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleDownloadSingle = async (item: PublicGalleryMediaItem) => {
    try {
      const headers: Record<string, string> = {};
      if (currentUser) {
        Object.assign(headers, await getAuthHeaders());
      }
      if (sessionToken) headers['X-Gallery-Session'] = sessionToken;

      const res = await fetch(item.downloadUrl, { headers });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || 'Download is unavailable for this photograph.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = item.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast(`Downloading ${item.filename}`);
    } catch {
      showToast('Unable to download photograph.');
    }
  };

  const handleDownloadZip = async (items: PublicGalleryMediaItem[], batchLabel?: string) => {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (currentUser) {
        Object.assign(headers, await getAuthHeaders());
      }
      if (sessionToken) headers['X-Gallery-Session'] = sessionToken;

      const res = await fetch(`/api/public/galleries/${encodeURIComponent(gallerySlug)}/download-zip`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          mediaIds: items.map((i) => i.id),
          batchLabel,
          sessionToken: sessionToken || undefined,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || 'Unable to generate ZIP archive.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${gallerySlug}${batchLabel ? `-${batchLabel}` : ''}-photos.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2500);
      showToast(`Prepared ZIP with ${items.length} original photographs.`);
    } catch {
      showToast('Unable to prepare ZIP archive.');
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Gallery link copied to clipboard.');
    } catch {
      showToast('Copy the URL from your browser address bar.');
    }
  };

  const handleShareLink = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: data?.gallery?.eventName || 'Event Gallery',
          url: window.location.href,
        });
        return;
      } catch {
        // User cancelled share
      }
    }
    await handleCopyLink();
  };

  const handleSubmitFavorites = async (payload: {
    guestName: string;
    guestEmail: string;
    note: string;
    isPrintInquiry: boolean;
  }) => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (currentUser) {
      Object.assign(headers, await getAuthHeaders());
    }
    if (sessionToken) headers['X-Gallery-Session'] = sessionToken;

    const res = await fetch(`/api/public/galleries/${encodeURIComponent(gallerySlug)}/favorites`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        sessionKey: getOrCreateGuestSessionKey(),
        mediaIds: favoriteIds,
        ...payload,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      showToast(err.error || 'Could not send favorites shortlist.');
      throw new Error(err.error || 'Submission failed');
    }
    showToast('Your favorite photographs have been shared with the photographer.');
  };

  if (loading || !authReady) {
    return (
      <div className="min-h-screen bg-[#F9F8F5] text-[#191919] flex flex-col items-center justify-center p-8 space-y-4">
        <p className="font-editorial text-2xl">Opening gallery…</p>
        <div className="w-32 h-0.5 bg-[#191919]/15 overflow-hidden">
          <div className="w-1/2 h-full bg-[#B98094] animate-pulse" />
        </div>
      </div>
    );
  }

  if (data?.status === 'forbidden') {
    return (
      <div className="min-h-screen bg-[#F7F6F2] text-[#171717] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E4E0DA] p-8 sm:p-10 text-center space-y-5 rounded-[4px]">
          <ShieldAlert className="w-7 h-7 mx-auto text-[#B5A89B]" />
          <div className="space-y-2">
            <p className="text-[10px] uppercase tracking-[0.22em] text-[#6A625A]">
              Private Gallery
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl font-normal">Owner Access Only</h1>
            <p className="text-sm text-[#4E4842] leading-relaxed">
              {data.message || 'This gallery is set to private and can only be viewed by its owner.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to={currentUser ? '/dashboard' : '/'}
              className="px-5 py-2.5 text-xs font-medium bg-[#171717] text-[#F7F6F2] rounded-[4px] hover:bg-[#2B2927] transition-colors"
            >
              {currentUser ? 'Return to Dashboard' : 'Return Home'}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!data || data.status === 'unavailable' || data.status === 'expired') {
    return (
      <div className="min-h-screen bg-[#F9F8F5] text-[#191919] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#191919]/10 p-8 sm:p-10 text-center space-y-5">
          <Clock className="w-7 h-7 mx-auto text-[#B98094]" />
          <h1 className="font-editorial text-4xl font-medium">
            {data?.status === 'expired' ? 'Gallery archived' : 'Gallery unavailable'}
          </h1>
          <p className="text-sm text-[#6E6A67] leading-relaxed">
            {data?.message ||
              'This gallery link is not published or is no longer active. Please reach out to your photographer if you need access.'}
          </p>
          <div className="pt-2 flex items-center justify-center">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-xs font-medium underline underline-offset-4 hover:text-[#B98094]"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Return to PaperGallery
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (data.status === 'locked' && data.lockedPreview) {
    const lp = data.lockedPreview;
    const dark = lp.theme === 'dark';
    return (
      <div
        className={`min-h-screen grid lg:grid-cols-2 ${
          dark ? 'bg-[#141413] text-[#F9F8F5]' : 'bg-[#F9F8F5] text-[#191919]'
        }`}
      >
        <div className="relative min-h-[38vh] lg:min-h-screen overflow-hidden bg-[#191919]">
          <SafeImage
            src={lp.coverPreviewUrl}
            alt={lp.eventName}
            className="w-full h-full object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
          <div className="absolute bottom-8 left-8 right-8 text-[#F9F8F5] space-y-2">
            <p className="text-xs tracking-[0.2em] uppercase opacity-80">
              {formatEventDate(lp.eventDate)}
            </p>
            <h1 className="font-editorial text-4xl sm:text-5xl font-medium leading-tight">
              {lp.eventName}
            </h1>
            <p className="text-xs tracking-[0.16em] opacity-80">{lp.businessName}</p>
          </div>
        </div>

        <div className="flex items-center justify-center p-8 sm:p-14">
          <form onSubmit={handleUnlock} className="max-w-sm w-full space-y-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs opacity-75">
                <Lock className="w-3.5 h-3.5" style={{ color: lp.accentColor }} />
                <span>Password-Protected Gallery</span>
              </div>
              <h2 className="font-editorial text-3xl font-medium">Enter event password</h2>
              <p className="text-xs opacity-70 leading-relaxed">
                Enter the password provided by {lp.businessName} to view and download photographs. No account is required.
              </p>
            </div>

            {unlockError && (
              <div
                role="alert"
                className="p-3.5 text-xs border border-red-500/40 bg-red-500/10 text-red-500"
              >
                {unlockError}
              </div>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs opacity-75">Gallery password</span>
              <input
                type="password"
                required
                autoFocus
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Enter password"
                className={`w-full px-4 py-3 text-sm bg-transparent border focus:outline-none ${
                  dark ? 'border-white/20 focus:border-white' : 'border-[#191919]/20 focus:border-[#191919]'
                }`}
              />
            </label>

            <button
              type="submit"
              disabled={unlocking}
              className={`w-full py-3 text-xs font-medium tracking-wide transition-opacity disabled:opacity-50 cursor-pointer ${
                dark ? 'bg-[#F9F8F5] text-[#141413]' : 'bg-[#191919] text-[#F9F8F5]'
              }`}
            >
              {unlocking ? 'Verifying…' : 'Open Gallery'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (data.status !== 'ready' || !data.gallery || !data.media) {
    return null;
  }

  const g = data.gallery;

  return (
    <div className="min-h-screen relative">
      <GalleryRenderer
        eventName={g.eventName}
        eventDate={g.eventDate}
        description={g.description}
        config={g.config}
        collections={g.collections}
        media={data.media}
        allowIndividualDownload={g.allowIndividualDownload}
        allowBulkDownload={g.allowBulkDownload}
        maxZipFiles={g.maxZipFiles}
        maxZipMb={g.maxZipMb}
        showPlatformAttribution={g.showPlatformAttribution}
        favoriteIds={favoriteIds}
        onToggleFavorite={handleToggleFavorite}
        onDownloadSingle={handleDownloadSingle}
        onDownloadZip={handleDownloadZip}
        onCopyLink={handleCopyLink}
        onShareLink={handleShareLink}
        onSubmitFavorites={handleSubmitFavorites}
      />

      {toast && (
        <div
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 bg-[#191919] text-[#F9F8F5] text-xs shadow-lg border border-white/10 max-w-xs"
        >
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss">
            <X className="w-3.5 h-3.5 opacity-70" />
          </button>
        </div>
      )}
    </div>
  );
}
