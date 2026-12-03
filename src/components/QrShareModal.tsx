import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Printer,
  Share2,
  X,
} from 'lucide-react';
import type { AppSettings, GalleryRecord } from '../types/gallery';
import { buildPublicGalleryUrl, formatEventDate } from '../utils/galleryUtils';

interface QrShareModalProps {
  gallery: GalleryRecord;
  settings: AppSettings;
  onClose: () => void;
  onCopySuccess?: (msg: string) => void;
}

export function QrShareModal({ gallery, settings, onClose, onCopySuccess }: QrShareModalProps) {
  const [pngDataUrl, setPngDataUrl] = useState<string>('');
  const [svgMarkup, setSvgMarkup] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState<'share' | 'print-card'>('share');

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const publishedUrl = buildPublicGalleryUrl(settings.publicBaseUrl, gallery.slug, origin);
  const usingProductionBase = Boolean(settings.publicBaseUrl.trim());

  useEffect(() => {
    let active = true;
    async function generateQr() {
      try {
        const [png, svg] = await Promise.all([
          QRCode.toDataURL(publishedUrl, {
            width: 560,
            margin: 2,
            color: { dark: '#191919', light: '#F9F8F5' },
          }),
          QRCode.toString(publishedUrl, {
            type: 'svg',
            margin: 2,
            color: { dark: '#191919', light: '#F9F8F5' },
          }),
        ]);
        if (active) {
          setPngDataUrl(png);
          setSvgMarkup(svg);
        }
      } catch (err) {
        console.error('QR generation error:', err);
      }
    }
    void generateQr();
    return () => {
      active = false;
    };
  }, [publishedUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(publishedUrl);
      setCopied(true);
      onCopySuccess?.('Gallery link copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onCopySuccess?.('Select and copy the gallery link above.');
    }
  };

  const handleDownloadPng = () => {
    if (!pngDataUrl) return;
    const link = document.createElement('a');
    link.href = pngDataUrl;
    link.download = `${gallery.slug}-qr.png`;
    link.click();
  };

  const handleDownloadSvg = () => {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${gallery.slug}-qr.svg`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: gallery.eventName,
          text: `View photos from ${gallery.eventName} by ${settings.businessName}`,
          url: publishedUrl,
        });
      } catch {
        // User dismissed native share sheet
      }
    } else {
      void handleCopy();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Share ${gallery.eventName}`}
    >
      <div className="bg-[#F9F8F5] dark:bg-[#1A1918] border border-[#191919]/12 dark:border-white/12 w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        <div className="no-print flex items-center justify-between px-6 py-4 border-b border-[#191919]/10 dark:border-white/10">
          <div>
            <h2 className="font-editorial text-2xl text-[#191919] dark:text-[#F5F3EF]">
              Share &amp; QR Delivery
            </h2>
            <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] mt-0.5">
              {gallery.eventName} · {formatEventDate(gallery.eventDate)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="w-9 h-9 flex items-center justify-center text-[#6E6A67] hover:text-[#191919] dark:hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="no-print px-6 pt-4 flex items-center gap-1 border-b border-[#191919]/8 dark:border-white/8">
          <button
            type="button"
            onClick={() => setTab('share')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              tab === 'share'
                ? 'border-[#191919] dark:border-[#F5F3EF] text-[#191919] dark:text-[#F5F3EF]'
                : 'border-transparent text-[#6E6A67] dark:text-[#A9A4A0] hover:text-[#191919] dark:hover:text-white'
            }`}
          >
            Link &amp; QR Code
          </button>
          <button
            type="button"
            onClick={() => setTab('print-card')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              tab === 'print-card'
                ? 'border-[#191919] dark:border-[#F5F3EF] text-[#191919] dark:text-[#F5F3EF]'
                : 'border-transparent text-[#6E6A67] dark:text-[#A9A4A0] hover:text-[#191919] dark:hover:text-white'
            }`}
          >
            Printable Photobooth QR Card
          </button>
        </div>

        {tab === 'share' ? (
          <div className="p-6 grid md:grid-cols-[220px_1fr] gap-6 items-start">
            <div className="flex flex-col items-center">
              <div className="w-52 h-52 bg-[#F9F8F5] border border-[#191919]/12 p-3 flex items-center justify-center">
                {pngDataUrl ? (
                  <img
                    src={pngDataUrl}
                    alt={`QR code for ${gallery.eventName}`}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-xs text-[#96918E]">Generating QR…</span>
                )}
              </div>
              <div className="mt-3 flex items-center gap-2 w-full">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#191919]/15 dark:border-white/15 hover:bg-[#191919]/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" /> PNG
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#191919]/15 dark:border-white/15 hover:bg-[#191919]/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" /> SVG
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0] mb-1.5">
                  Published Client URL
                </label>
                <div className="flex items-stretch border border-[#191919]/15 dark:border-white/15 bg-white dark:bg-[#141413]">
                  <input
                    type="text"
                    readOnly
                    value={publishedUrl}
                    aria-label="Published gallery URL"
                    className="flex-1 px-3 py-2.5 text-xs font-mono bg-transparent text-[#191919] dark:text-[#F5F3EF] focus:outline-none truncate"
                  />
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="px-3.5 py-2.5 text-xs font-medium border-l border-[#191919]/12 dark:border-white/12 flex items-center gap-1.5 hover:bg-[#191919]/5 dark:hover:bg-white/5 whitespace-nowrap"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[#B98094]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
                {!usingProductionBase && (
                  <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] mt-2">
                    Set your production domain in <strong>Settings → Public Base URL</strong> so printed QR codes point to your live custom domain instead of the current preview origin.
                  </p>
                )}
              </div>

              {gallery.accessMode === 'password' && (
                <div className="p-3.5 border border-[#B98094]/35 bg-[#F3D5DE]/20 dark:bg-[#B98094]/10 text-xs text-[#191919] dark:text-[#F5F3EF]">
                  <strong>Password-protected gallery:</strong> Guests will be asked for the gallery password before viewing or downloading photos.
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <a
                  href={`/g/${encodeURIComponent(gallery.slug)}`}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open Published Gallery
                </a>
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border border-[#191919]/15 dark:border-white/15 hover:bg-[#191919]/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5" /> Share Link
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-6 flex flex-col items-center">
            {/* Printable 5x7 Event Display QR Card */}
            <div className="print-only-card w-full max-w-[360px] bg-[#F9F8F5] text-[#191919] border border-[#191919]/15 p-8 text-center shadow-sm">
              <p className="text-[10px] tracking-[0.22em] text-[#96918E] uppercase mb-2">
                {settings.businessName}
              </p>
              <h3 className="font-editorial text-3xl text-[#191919] leading-tight mb-1">
                {gallery.eventName}
              </h3>
              <p className="text-xs text-[#6E6A67] mb-6">{formatEventDate(gallery.eventDate)}</p>

              <div className="w-48 h-48 mx-auto bg-white border border-[#191919]/10 p-3 mb-5">
                {pngDataUrl && (
                  <img
                    src={pngDataUrl}
                    alt={`Printable QR code for ${gallery.eventName}`}
                    className="w-full h-full object-contain"
                  />
                )}
              </div>

              <p className="text-xs font-medium text-[#191919] mb-1">
                Scan to view &amp; save your event photos
              </p>
              <p className="text-[11px] font-mono text-[#6E6A67] break-all mb-6">{publishedUrl}</p>

              <div className="pt-4 border-t border-[#191919]/10">
                <p className="font-editorial italic text-sm text-[#6E6A67]">
                  {settings.footerMessage}
                </p>
              </div>
            </div>

            <div className="no-print mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" /> Print 5×7 Table Card
              </button>
              <button
                type="button"
                onClick={handleDownloadPng}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border border-[#191919]/15 dark:border-white/15 hover:bg-[#191919]/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" /> Save QR PNG
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
