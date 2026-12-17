import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Download, Share2, X } from 'lucide-react';
import type { ResolvedGalleryTheme } from '../../utils/galleryGridUtils';
import { useAccessibleDialog } from '../../hooks/useAccessibleDialog';

interface GalleryQrModalProps {
  open: boolean;
  eventName: string;
  theme: ResolvedGalleryTheme;
  onClose: () => void;
  onCopyLink?: () => void;
  onShareLink?: () => void;
}

export function GalleryQrModal({
  open,
  eventName,
  theme,
  onClose,
  onCopyLink,
  onShareLink,
}: GalleryQrModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useAccessibleDialog(open, onClose, closeRef);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    let active = true;
    QRCode.toDataURL(window.location.href, {
      width: 480,
      margin: 2,
      color: { dark: '#111114', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share gallery QR code"
      data-testid="gallery-qr-modal"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          backgroundColor: theme.dropdownBg || (theme.isDark ? '#18181D' : '#FFFFFF'),
          color: theme.textPrimary,
          borderColor: theme.borderSubtle,
        }}
        className="max-w-sm w-full border rounded-2xl p-6 space-y-5 shadow-[0_16px_48px_rgba(0,0,0,0.22)] text-center"
      >
        <div className="flex items-start justify-between gap-4 text-left">
          <div className="min-w-0">
            <p
              style={{ color: theme.accent }}
              className="text-[12px] font-semibold"
            >
              Share gallery
            </p>
            <h2 className="text-lg font-bold tracking-[-0.02em] mt-0.5 leading-snug truncate">
              {eventName}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close QR dialog"
            style={{ color: theme.textMuted }}
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-current/8 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="bg-white p-4 rounded-xl border border-[#E8E8EE] inline-flex flex-col items-center gap-2 mx-auto">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR code for ${eventName}`}
              className="w-44 h-44 object-contain"
            />
          ) : (
            <div className="w-44 h-44 bg-[#F2F2F6] rounded-lg" />
          )}
          <span className="text-[11px] text-[#64646E]">Scan with any phone camera</span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {onCopyLink && (
            <button
              type="button"
              onClick={onCopyLink}
              style={{
                backgroundColor: theme.primaryBtnBg,
                color: theme.primaryBtnText,
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-[12.5px] font-medium hover:opacity-90 transition-opacity cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              Copy link
            </button>
          )}
          {onShareLink && (
            <button
              type="button"
              onClick={onShareLink}
              style={{
                backgroundColor: theme.accent,
                color: theme.accentText || theme.primaryBtnText,
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-[12.5px] font-medium hover:opacity-90 transition-opacity cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              Share
            </button>
          )}
          {qrDataUrl && (
            <a
              href={qrDataUrl}
              download={`${eventName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-qr.png`}
              style={{ borderColor: theme.borderSubtle, color: theme.textPrimary }}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-[12.5px] font-medium border hover:bg-current/6 transition-colors"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              Save QR PNG
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

interface GalleryFavoritesModalProps {
  open: boolean;
  favoriteCount: number;
  businessName: string;
  theme: ResolvedGalleryTheme;
  onClose: () => void;
  onSubmit: (payload: {
    guestName: string;
    guestEmail: string;
    note: string;
    isPrintInquiry: boolean;
  }) => Promise<void>;
}

export function GalleryFavoritesModal({
  open,
  favoriteCount,
  businessName,
  theme,
  onClose,
  onSubmit,
}: GalleryFavoritesModalProps) {
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestNote, setGuestNote] = useState('');
  const [isPrintInquiry, setIsPrintInquiry] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const closeRef = useRef<HTMLButtonElement | null>(null);
  useAccessibleDialog(open, onClose, closeRef);

  useEffect(() => {
    if (open) {
      setSubmittedSuccess(false);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (favoriteCount === 0) return;
    setSubmitting(true);
    try {
      await onSubmit({
        guestName: guestName.trim(),
        guestEmail: guestEmail.trim(),
        note: guestNote.trim(),
        isPrintInquiry,
      });
      setSubmittedSuccess(true);
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    backgroundColor: theme.inputBg || (theme.isDark ? '#111114' : '#FAF9FF'),
    borderColor: theme.borderSubtle,
    color: theme.textPrimary,
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Submit favorites collection"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          backgroundColor: theme.dropdownBg || (theme.isDark ? '#18181D' : '#FFFFFF'),
          color: theme.textPrimary,
          borderColor: theme.borderSubtle,
        }}
        className="max-w-md w-full border rounded-2xl p-6 space-y-5 shadow-[0_16px_48px_rgba(0,0,0,0.22)]"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-[-0.02em]">
              Send favorites ({favoriteCount})
            </h2>
            <p style={{ color: theme.textMuted }} className="text-[13px] mt-1">
              Share your shortlist with {businessName || 'the studio'} for album selection or prints.
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close favorites modal"
            style={{ color: theme.textMuted }}
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-current/8 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {submittedSuccess ? (
          <div className="py-4 space-y-4 text-center">
            <p className="text-lg font-semibold">Shortlist sent</p>
            <p style={{ color: theme.textMuted }} className="text-[13px]">
              Your {favoriteCount} favorite photographs have been shared with{' '}
              {businessName || 'the photographer'}.
            </p>
            <button
              type="button"
              onClick={onClose}
              style={{
                backgroundColor: theme.primaryBtnBg,
                color: theme.primaryBtnText,
              }}
              className="px-5 py-2.5 rounded-lg text-[13px] font-medium hover:opacity-90 transition-opacity cursor-pointer"
            >
              Return to gallery
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block space-y-1.5">
              <span style={{ color: theme.textMuted }} className="text-[12px] font-medium">
                Your name {isPrintInquiry ? '(recommended for prints)' : '(optional)'}
              </span>
              <input
                type="text"
                required={isPrintInquiry}
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="e.g., Album picks"
                style={inputStyle}
                className="w-full px-3.5 py-2.5 rounded-lg text-[14px] border"
              />
            </label>

            <label className="block space-y-1.5">
              <span style={{ color: theme.textMuted }} className="text-[12px] font-medium">
                Email (optional)
              </span>
              <input
                type="email"
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                placeholder="you@example.com"
                style={inputStyle}
                className="w-full px-3.5 py-2.5 rounded-lg text-[14px] border"
              />
            </label>

            <label className="block space-y-1.5">
              <span style={{ color: theme.textMuted }} className="text-[12px] font-medium">
                Notes or print sizes (optional)
              </span>
              <textarea
                rows={3}
                value={guestNote}
                onChange={(e) => setGuestNote(e.target.value)}
                placeholder="Optional note for your photographer"
                style={inputStyle}
                className="w-full px-3.5 py-2.5 rounded-lg text-[14px] border"
              />
            </label>

            <label className="inline-flex items-center gap-2 text-[13px] cursor-pointer">
              <input
                type="checkbox"
                checked={isPrintInquiry}
                onChange={(e) => setIsPrintInquiry(e.target.checked)}
                style={{ accentColor: theme.accent }}
              />
              <span>Request print or album quote from {businessName || 'the studio'}</span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                style={{ borderColor: theme.borderSubtle, color: theme.textPrimary }}
                className="px-4 py-2 rounded-lg text-[13px] font-medium border hover:bg-current/6 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                style={{
                  backgroundColor: theme.accent,
                  color: theme.accentText || theme.primaryBtnText,
                }}
                className="px-5 py-2 rounded-lg text-[13px] font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
              >
                {submitting ? 'Sending…' : 'Send favorites'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
