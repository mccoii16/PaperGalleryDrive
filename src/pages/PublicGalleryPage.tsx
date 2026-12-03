import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { GalleryRenderer } from '../components/GalleryRenderer';
import { SafeImage } from '../components/SafeImage';
import type { PublicGalleryMediaItem, PublicGalleryResponse } from '../types/gallery';
import { formatEventDate } from '../utils/galleryUtils';

export function PublicGalleryPage() {
  const { gallerySlug } = useParams<{ gallerySlug: string }>();

  const [loading, setLoading] = useState(true);
  const [response, setResponse] = useState<PublicGalleryResponse | null>(null);
  // Short-lived gallery access token strictly held in React memory (never localStorage)
  const [accessToken, setAccessToken] = useState<string | null>(null);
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

  const showNotice = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 3500);
  }, []);

  const fetchGallery = useCallback(
    async (tokenOverride?: string | null) => {
      if (!gallerySlug) return;
      setLoading(true);
      try {
        const activeToken = tokenOverride !== undefined ? tokenOverride : accessToken;
        const headers: Record<string, string> = {};
        if (activeToken) {
          headers.Authorization = `Bearer ${activeToken}`;
        }
        const res = await fetch(`/api/public/galleries/${encodeURIComponent(gallerySlug)}`, {
          headers,
          cache: 'no-store',
        });
        const data = (await res.json()) as PublicGalleryResponse;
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
    [gallerySlug, accessToken],
  );

  useEffect(() => {
    void fetchGallery();
  }, [fetchGallery]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gallerySlug) return;
    setUnlockError(null);
    setUnlocking(true);
    try {
      const res = await fetch(`/api/public/galleries/${encodeURIComponent(gallerySlug)}/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUnlockError(data.error || 'Incorrect gallery password.');
        return;
      }
      setAccessToken(data.accessToken);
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
      const headers: Record<string, string> = {};
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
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
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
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
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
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

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F9F8F5] text-[#191919] px-6">
        <p className="font-editorial text-2xl animate-pulse">Opening gallery…</p>
      </div>
    );
  }

  // Password-Protected Lock Screen (zero private media leaked before unlock)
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
                className="w-full py-3 text-xs font-semibold tracking-wide uppercase hover:opacity-90 disabled:opacity-50 transition-opacity"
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
      <div className="min-h-screen flex items-center justify-center bg-[#F9F8F5] text-[#191919] px-6 text-center">
        <div className="max-w-md space-y-4">
          <p className="text-xs tracking-[0.2em] uppercase text-[#96918E]">Paper Dreams Cebu</p>
          <h1 className="font-editorial text-4xl">
            {response?.state === 'expired' ? 'This gallery has expired' : 'Gallery unavailable'}
          </h1>
          <p className="text-sm text-[#6E6A67] leading-relaxed">
            {response?.message ||
              'This link may have been archived, expired, or mistyped. Please contact your event organizer or Paper Dreams Cebu.'}
          </p>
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
