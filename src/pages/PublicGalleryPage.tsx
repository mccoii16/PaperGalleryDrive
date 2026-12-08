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
      <div className="min-h-screen bg-[#F3ECDF] text-[#142D2B] flex flex-col items-center justify-center p-8 space-y-5">
        <p className="font-editorial italic text-3xl text-[#142D2B]">Opening gallery…</p>
        <div className="w-36 h-1 rounded-full bg-[#195451]/15 overflow-hidden">
          <div className="w-1/2 h-full rounded-full bg-[#195451] animate-pulse" />
        </div>
      </div>
    );
  }

  if (data?.status === 'forbidden') {
    return (
      <div className="min-h-screen bg-[#F3ECDF] text-[#142D2B] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#FAF6EE] border border-[#142D2B]/14 p-8 sm:p-10 text-center space-y-5 rounded-2xl shadow-sm">
          <div className="w-12 h-12 rounded-full bg-[#195451]/10 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6 text-[#195451]" />
          </div>
          <div className="space-y-2">
            <p className="text-[12px] font-medium text-[#195451]">Private Gallery</p>
            <h1 className="font-editorial italic text-3xl sm:text-4xl font-normal text-[#142D2B]">
              Owner Access Only
            </h1>
            <p className="text-sm text-[#3B5754] leading-relaxed">
              {data.message || 'This gallery is set to private and can only be viewed by its owner.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to={currentUser ? '/dashboard' : '/'}
              className="px-6 py-2.5 text-xs font-medium bg-[#B84634] text-[#FFFAF6] rounded-full hover:bg-[#9E3929] transition-colors duration-200"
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
      <div className="min-h-screen bg-[#F3ECDF] text-[#142D2B] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#FAF6EE] border border-[#142D2B]/14 p-8 sm:p-10 text-center space-y-5 rounded-2xl shadow-sm">
          <div className="w-12 h-12 rounded-full bg-[#195451]/10 flex items-center justify-center mx-auto">
            <Clock className="w-6 h-6 text-[#195451]" />
          </div>
          <h1 className="font-editorial italic text-4xl font-normal text-[#142D2B]">
            {data?.status === 'expired' ? 'Gallery archived' : 'Gallery unavailable'}
          </h1>
          <p className="text-sm text-[#3B5754] leading-relaxed">
            {data?.message ||
              'This gallery link is not published or is no longer active. Please reach out to your photographer if you need access.'}
          </p>
          <div className="pt-2 flex items-center justify-center">
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-medium bg-[#195451] text-[#FFFAF6] hover:bg-[#13413E] transition-colors duration-200"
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
          dark ? 'bg-[#101F1E] text-[#FFFAF6]' : 'bg-[#F3ECDF] text-[#142D2B]'
        }`}
      >
        <div className="relative min-h-[38vh] lg:min-h-screen overflow-hidden bg-[#142D2B]">
          <SafeImage
            src={lp.coverPreviewUrl}
            alt={lp.eventName}
            className="w-full h-full object-cover opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#10201F]/85 via-[#10201F]/30 to-transparent" />
          <div className="absolute bottom-8 left-8 right-8 text-[#FFFAF6] space-y-2">
            <p className="text-xs text-[#E3DDD3]">
              {formatEventDate(lp.eventDate)} · {lp.businessName}
            </p>
            <h1 className="font-editorial italic text-4xl sm:text-5xl font-normal leading-tight">
              {lp.eventName}
            </h1>
          </div>
        </div>

        <div className="flex items-center justify-center p-8 sm:p-14">
          <form onSubmit={handleUnlock} className="max-w-sm w-full space-y-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#195451] dark:text-[#E3DDD3]">
                <Lock className="w-3.5 h-3.5 text-[#B84634]" />
                <span>Password-Protected Gallery</span>
              </div>
              <h2 className="font-editorial italic text-3xl sm:text-4xl font-normal">
                Enter event password
              </h2>
              <p className={`text-sm leading-relaxed ${dark ? 'text-[#D5CFC5]' : 'text-[#3B5754]'}`}>
                Enter the password provided by {lp.businessName} to view and download photographs. No account is required.
              </p>
            </div>

            {unlockError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl text-xs border border-[#B84634]/45 bg-[#B84634]/10 text-[#9E3929] dark:text-[#FFFAF6]"
              >
                {unlockError}
              </div>
            )}

            <label className="block space-y-1.5">
              <span className={`text-xs font-medium ${dark ? 'text-[#E3DDD3]' : 'text-[#3B5754]'}`}>
                Gallery password
              </span>
              <input
                type="password"
                required
                autoFocus
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Enter password"
                className={`w-full px-4 py-3 rounded-xl text-sm border transition-colors duration-150 ${
                  dark
                    ? 'bg-[#195451]/20 border-[#FFFAF6]/20 text-[#FFFAF6] placeholder:text-[#E3DDD3]/60'
                    : 'bg-[#FFFAF6] border-[#142D2B]/20 text-[#142D2B] placeholder:text-[#3B5754]/60'
                }`}
              />
            </label>

            <button
              type="submit"
              disabled={unlocking}
              className="w-full py-3 rounded-full text-sm font-medium bg-[#B84634] text-[#FFFAF6] hover:bg-[#9E3929] transition-colors duration-200 disabled:opacity-50 cursor-pointer"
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
          className="fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-full bg-[#195451] text-[#FFFAF6] text-xs shadow-lg border border-[#FFFAF6]/16 max-w-xs"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss"
            className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-[#FFFAF6]/15 transition-colors duration-150 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
