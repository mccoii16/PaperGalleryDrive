import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, Lock, RotateCw, ShieldAlert, X } from 'lucide-react';
import { GalleryRenderer } from '../components/GalleryRenderer';
import { BrandLoadingIndicator, PiclayaLogo, PiclayaMark } from '../components/PiclayaLogo';
import { useApp } from '../context/AppContext';
import {
  buildBuiltinShowcaseGalleryResponse,
  PUBLIC_DEMO_GALLERY_SLUG,
} from '../data/showcaseDemoGallery';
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

  const [networkError, setNetworkError] = useState(false);
  const toastTimerRef = useRef<number | null>(null);
  const fetchSeqRef = useRef(0);
  const activeSlugRef = useRef(gallerySlug);
  const favoriteIdsRef = useRef<string[]>(favoriteIds);
  favoriteIdsRef.current = favoriteIds;
  const eventNameRef = useRef<string>('Event Gallery');
  eventNameRef.current = data?.gallery?.eventName || 'Event Gallery';
  const galleryIdRef = useRef<string | undefined>(undefined);
  galleryIdRef.current = data?.gallery?.id;

  // Re-sync gallery-scoped unlock token and favorites when navigating between different slugs
  useEffect(() => {
    if (activeSlugRef.current === gallerySlug) return;
    activeSlugRef.current = gallerySlug;
    fetchSeqRef.current += 1;
    setData(null);
    setPasswordInput('');
    setUnlockError(null);
    setNetworkError(false);
    try {
      setSessionToken(sessionStorage.getItem(`pg_unlock_${gallerySlug}`) || '');
    } catch {
      setSessionToken('');
    }
    try {
      const saved = localStorage.getItem(`pg_favs_${gallerySlug}`);
      const parsed = saved ? (JSON.parse(saved) as unknown) : [];
      setFavoriteIds(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []);
    } catch {
      setFavoriteIds([]);
    }
  }, [gallerySlug]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToast(null);
    }, 3500);
  }, []);

  const fetchGallery = useCallback(
    async (overrideSessionToken?: string, options?: { silentPoll?: boolean }) => {
      const silentPoll = Boolean(options?.silentPoll);
      const reqSeq = silentPoll ? fetchSeqRef.current : ++fetchSeqRef.current;
      const targetSlug = gallerySlug;
      if (!silentPoll) {
        setLoading(true);
      }
      try {
        let tokenToUse = overrideSessionToken;
        if (tokenToUse === undefined) {
          try {
            tokenToUse = sessionStorage.getItem(`pg_unlock_${targetSlug}`) || '';
          } catch {
            tokenToUse = activeSlugRef.current === targetSlug ? sessionToken : '';
          }
        }
        const headers: Record<string, string> = {};
        if (currentUser) {
          const authHeaders = await getAuthHeaders();
          Object.assign(headers, authHeaders);
        }
        if (tokenToUse) headers['X-Gallery-Session'] = tokenToUse;

        if (!silentPoll) {
          const visitKey = `pg_visited_${targetSlug}`;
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
        const res = await fetch(`/api/public/galleries/${encodeURIComponent(targetSlug)}${query}`, {
          headers,
          cache: 'no-store',
        });
        if (reqSeq !== fetchSeqRef.current || activeSlugRef.current !== targetSlug) return;
        const body = (await res.json()) as PublicGalleryResponse;
        if (reqSeq !== fetchSeqRef.current || activeSlugRef.current !== targetSlug) return;

        if (res.status === 401 && body.status === 'auth_required') {
          if (!silentPoll) {
            navigate(`/login?next=${encodeURIComponent(`/g/${targetSlug}`)}`, { replace: true });
          }
          return;
        }

        setNetworkError(false);

        const resolvedBody =
          body.status === 'unavailable' && targetSlug === PUBLIC_DEMO_GALLERY_SLUG
            ? buildBuiltinShowcaseGalleryResponse()
            : body;

        setData((prev) => {
          if (
            silentPoll &&
            prev?.status === 'ready' &&
            resolvedBody.status === 'ready' &&
            prev.media &&
            resolvedBody.media &&
            prev.gallery &&
            resolvedBody.gallery
          ) {
            const sameCount = prev.media.length === resolvedBody.media.length;
            const sameOrderAndUrls =
              sameCount &&
              prev.media.every(
                (item, idx) =>
                  item.id === resolvedBody.media![idx]?.id &&
                  item.thumbUrl === resolvedBody.media![idx]?.thumbUrl,
              );
            const sameMeta =
              prev.gallery.eventName === resolvedBody.gallery.eventName &&
              prev.gallery.allowIndividualDownload === resolvedBody.gallery.allowIndividualDownload &&
              prev.gallery.allowBulkDownload === resolvedBody.gallery.allowBulkDownload &&
              prev.gallery.driveLastSyncedAt === resolvedBody.gallery.driveLastSyncedAt &&
              JSON.stringify(prev.gallery.config) === JSON.stringify(resolvedBody.gallery.config);
            if (sameOrderAndUrls && sameMeta) {
              return prev;
            }
            const added = resolvedBody.media.length - prev.media.length;
            if (added > 0) {
              showToast(`${added} new photograph${added === 1 ? '' : 's'} synced`);
            }
          }
          return resolvedBody;
        });

        if (resolvedBody.status === 'ready' && resolvedBody.gallery) {
          document.title = `${resolvedBody.gallery.eventName} · ${resolvedBody.gallery.config.businessName || 'Piclaya'}`;
        }
      } catch {
        if (reqSeq !== fetchSeqRef.current || activeSlugRef.current !== targetSlug) return;
        if (!silentPoll) {
          if (targetSlug === PUBLIC_DEMO_GALLERY_SLUG) {
            const fallbackDemo = buildBuiltinShowcaseGalleryResponse();
            setData(fallbackDemo);
            if (fallbackDemo.gallery) {
              document.title = `${fallbackDemo.gallery.eventName} · ${fallbackDemo.gallery.config.businessName || 'Piclaya'}`;
            }
          } else {
            setNetworkError(true);
            setData({
              status: 'unavailable',
              message: 'Unable to load this gallery right now. Check your connection and try again.',
            });
          }
        }
      } finally {
        if (!silentPoll && reqSeq === fetchSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [currentUser, gallerySlug, getAuthHeaders, navigate, sessionToken, showToast],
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

  const handleToggleFavorite = useCallback(
    (mediaId: string) => {
      setFavoriteIds((prev) => {
        const next = prev.includes(mediaId) ? prev.filter((id) => id !== mediaId) : [...prev, mediaId];
        try {
          localStorage.setItem(`pg_favs_${gallerySlug}`, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [gallerySlug],
  );

  const handleDownloadSingle = useCallback(
    async (item: PublicGalleryMediaItem) => {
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
    },
    [currentUser, getAuthHeaders, sessionToken, showToast],
  );

  const handleDownloadZip = useCallback(
    async (items: PublicGalleryMediaItem[], batchLabel?: string) => {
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
    },
    [currentUser, gallerySlug, getAuthHeaders, sessionToken, showToast],
  );

  const handleCopyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Gallery link copied to clipboard.');
    } catch {
      showToast('Copy the URL from your browser address bar.');
    }
  }, [showToast]);

  const handleShareLink = useCallback(async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: eventNameRef.current,
          url: window.location.href,
        });
        return;
      } catch {
        // User cancelled share
      }
    }
    await handleCopyLink();
  }, [handleCopyLink]);

  const handleSubmitFavorites = useCallback(
    async (payload: {
      guestName: string;
      guestEmail: string;
      note: string;
      isPrintInquiry: boolean;
    }) => {
      if (galleryIdRef.current === 'builtin-demo-cebu-wedding') {
        showToast('Demo preview: favorites are saved on this device.');
        return;
      }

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
          mediaIds: favoriteIdsRef.current,
          ...payload,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || 'Could not send favorites shortlist.');
        throw new Error(err.error || 'Submission failed');
      }
      showToast('Your favorite photographs have been shared with the photographer.');
    },
    [currentUser, gallerySlug, getAuthHeaders, sessionToken, showToast],
  );

  if (loading || !authReady) {
    return <BrandLoadingIndicator label="Opening gallery…" tone="light" fullScreen />;
  }

  if (data?.status === 'forbidden') {
    return (
      <div className="min-h-screen bg-white text-[#111114] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E8E8EE] p-8 sm:p-10 text-center space-y-5 rounded-2xl">
          <div className="w-12 h-12 rounded-full bg-[#F4EFFF] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6 text-[#7020F8]" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <p className="text-[12px] font-semibold text-[#7020F8]">Private gallery</p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#111114]">
              Owner access only
            </h1>
            <p className="text-[14px] text-[#64646E] leading-relaxed">
              {data.message || 'This gallery is private and can only be viewed by its owner.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to={currentUser ? '/dashboard' : '/'}
              className="min-h-[44px] inline-flex items-center justify-center px-6 py-2.5 text-[13px] font-medium bg-[#111114] text-white rounded-lg hover:opacity-90 transition-opacity"
            >
              {currentUser ? 'Return to dashboard' : 'Return home'}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!data || data.status === 'unavailable' || data.status === 'expired') {
    return (
      <div className="min-h-screen bg-white text-[#111114] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E8E8EE] p-8 sm:p-10 text-center space-y-5 rounded-2xl">
          <div className="w-12 h-12 rounded-full bg-[#F4EFFF] flex items-center justify-center mx-auto">
            <Clock className="w-6 h-6 text-[#7020F8]" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#111114]">
            {data?.status === 'expired' ? 'Gallery archived' : 'Gallery unavailable'}
          </h1>
          <p className="text-[14px] text-[#64646E] leading-relaxed">
            {data?.message ||
              'This gallery link is not published or is no longer active. Please reach out to your photographer if you need access.'}
          </p>
          <div className="pt-2 flex flex-col items-center gap-3">
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {networkError && (
                <button
                  type="button"
                  onClick={() => void fetchGallery()}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-[13px] font-semibold bg-[#7020F8] text-white hover:bg-[#5814D4] transition-colors cursor-pointer"
                >
                  <RotateCw className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" /> Try again
                </button>
              )}
              <Link
                to="/"
                className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-[13px] font-medium bg-[#111114] text-white hover:opacity-90 transition-opacity"
              >
                <ArrowLeft className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> Return to Piclaya
              </Link>
            </div>
            <PiclayaLogo variant="full" tone="light" size="xs" className="opacity-75 pt-1" />
          </div>
        </div>
      </div>
    );
  }

  // Password-protected screen: NEVER expose any protected event photograph before access is granted
  if (data.status === 'locked' && data.lockedPreview) {
    const lp = data.lockedPreview;
    const dark = lp.theme === 'dark';
    const hasDate = Boolean(lp.eventDate && !Number.isNaN(Date.parse(lp.eventDate)));

    return (
      <div
        data-testid="gallery-password-gate"
        className={`min-h-screen flex flex-col ${
          dark ? 'pc-surface-dark bg-[#111114] text-[#F7F7FA]' : 'bg-white text-[#111114]'
        }`}
      >
        <header
          className={`h-[68px] px-[3vw] border-b flex items-center justify-between ${
            dark ? 'border-white/10' : 'border-[#E8E8EE]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <PiclayaMark tone={dark ? 'dark' : 'light'} size={22} decorative />
            <span className="text-[15px] font-semibold tracking-[-0.02em] truncate">
              {lp.businessName || 'Piclaya'}
            </span>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 text-[12.5px] ${
              dark ? 'text-[#A1A1AE]' : 'text-[#64646E]'
            }`}
          >
            <Lock className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            Protected gallery
          </span>
        </header>

        <main className="flex-1 flex items-center justify-center p-6 sm:p-10">
          <form
            onSubmit={handleUnlock}
            className={`max-w-md w-full rounded-2xl border p-7 sm:p-9 space-y-6 ${
              dark
                ? 'bg-[#18181D] border-white/12'
                : 'bg-white border-[#E8E8EE]'
            }`}
          >
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-[#7020F8]/12 flex items-center justify-center mb-3">
                <Lock className="w-5 h-5 text-[#7020F8]" strokeWidth={1.75} aria-hidden="true" />
              </div>
              {hasDate && (
                <p className={`text-[12.5px] font-medium ${dark ? 'text-[#A1A1AE]' : 'text-[#64646E]'}`}>
                  {formatEventDate(lp.eventDate)}
                </p>
              )}
              <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] leading-tight">
                {lp.eventName}
              </h1>
              <p className={`text-[14px] leading-relaxed ${dark ? 'text-[#A1A1AE]' : 'text-[#64646E]'}`}>
                Enter the event password from {lp.businessName || 'your photographer'} to view and
                download photographs.
              </p>
            </div>

            {unlockError && (
              <div
                role="alert"
                className={`p-3.5 rounded-xl text-[13px] border ${
                  dark
                    ? 'border-red-400/35 bg-red-500/12 text-red-200'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {unlockError}
              </div>
            )}

            <label className="block space-y-1.5">
              <span className={`text-[12.5px] font-medium ${dark ? 'text-[#A1A1AE]' : 'text-[#53535F]'}`}>
                Gallery password
              </span>
              <input
                type="password"
                required
                autoFocus
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Enter password"
                className={`w-full min-h-[44px] px-4 py-2.5 rounded-lg text-[14px] border transition-colors ${
                  dark
                    ? 'bg-[#111114] border-white/16 text-white placeholder:text-white/40'
                    : 'bg-[#FAF9FF] border-[#DCDCE4] text-[#111114] placeholder:text-[#747480]'
                }`}
              />
            </label>

            <button
              type="submit"
              disabled={unlocking}
              className="w-full min-h-[44px] py-2.5 rounded-lg text-[14px] font-semibold bg-[#7020F8] text-white hover:bg-[#5814D4] transition-colors disabled:opacity-50 cursor-pointer"
            >
              {unlocking ? 'Verifying…' : 'Open gallery'}
            </button>
          </form>
        </main>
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
        accessMode={g.accessMode}
        isSampleDemo={g.isSampleDemo}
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
          style={{
            bottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))',
            right: 'calc(1.25rem + env(safe-area-inset-right, 0px))',
          }}
          className="pc-surface-dark fixed z-50 flex items-center gap-3 px-4 py-3 rounded-xl bg-[#111114] text-white text-[13px] shadow-lg border border-white/14 max-w-[min(20rem,calc(100vw-2rem))]"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss"
            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white/15 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
