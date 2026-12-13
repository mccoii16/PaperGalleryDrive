import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, ExternalLink, Lock, Printer, ShieldAlert, X } from 'lucide-react';
import type { AppSettings, GalleryRecord } from '../types/gallery';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import { buildPublicGalleryUrl, formatEventDate } from '../utils/galleryUtils';

interface QrShareModalProps {
  gallery: GalleryRecord;
  settings: AppSettings;
  onClose: () => void;
  onCopySuccess?: (msg: string) => void;
}

export function QrShareModal({ gallery, settings, onClose, onCopySuccess }: QrShareModalProps) {
  const [qrPngUrl, setQrPngUrl] = useState<string>('');
  const [qrSvgString, setQrSvgString] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'share' | 'card'>('share');
  const [cardInstruction, setCardInstruction] = useState('Scan to view & download your event photos');
  const [cardSize, setCardSize] = useState<'4x6' | '5x7' | 'a5'>('4x6');
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useAccessibleDialog(true, onClose, closeBtnRef);

  const publicUrl = buildPublicGalleryUrl(
    settings.publicBaseUrl,
    gallery.slug,
    typeof window !== 'undefined' ? window.location.origin : '',
  );

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(publicUrl, {
      width: 640,
      margin: 2,
      color: { dark: '#172820', light: '#FFFBF5' },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrPngUrl(url);
      })
      .catch(() => {});

    QRCode.toString(publicUrl, {
      type: 'svg',
      margin: 2,
      color: { dark: '#172820', light: '#FFFBF5' },
      errorCorrectionLevel: 'M',
    })
      .then((svg) => {
        if (active) setQrSvgString(svg);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [publicUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      onCopySuccess?.('Gallery URL copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onCopySuccess?.('Unable to copy automatically — select the URL manually.');
    }
  };

  const downloadPng = () => {
    if (!qrPngUrl) return;
    const a = document.createElement('a');
    a.href = qrPngUrl;
    a.download = `${gallery.slug}-qr.png`;
    a.click();
  };

  const downloadSvg = () => {
    if (!qrSvgString) return;
    const blob = new Blob([qrSvgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${gallery.slug}-qr.svg`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const brandName = gallery.draftConfig.businessName || settings.businessName || 'Piclaya';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#101D17]/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Share gallery and QR code"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-[#F7F1E7] text-[#201D1A] border border-[#201D1A]/16 rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#201D1A]/12 bg-[#FCF8F2]">
          <div>
            <h2 className="font-editorial text-3xl leading-tight text-[#201D1A]">
              {gallery.eventName}
            </h2>
            <p className="text-xs text-[#554F47]">
              Shareable gallery link &amp; printable photobooth QR card
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#554F47] hover:text-[#201D1A] hover:bg-[#201D1A]/8 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#201D1A]/12 px-6 gap-6 bg-[#FCF8F2]">
          <button
            type="button"
            onClick={() => setActiveTab('share')}
            className={`py-3 text-xs font-medium tracking-wide border-b-2 transition-colors cursor-pointer ${
              activeTab === 'share'
                ? 'border-[#A33F30] text-[#201D1A]'
                : 'border-transparent text-[#554F47] hover:text-[#201D1A]'
            }`}
          >
            Share &amp; Direct QR
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('card')}
            className={`py-3 text-xs font-medium tracking-wide border-b-2 transition-colors cursor-pointer ${
              activeTab === 'card'
                ? 'border-[#A33F30] text-[#201D1A]'
                : 'border-transparent text-[#554F47] hover:text-[#201D1A]'
            }`}
          >
            Printable Photobooth QR Card
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {gallery.accessMode === 'private' && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl border border-[#A33F30]/40 bg-[#A33F30]/10 text-xs text-[#8A3326]">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                This gallery is currently set to <strong>Private (Owner Only)</strong>. Guests
                scanning this link will not be able to open it until you switch its Access Mode to{' '}
                <strong>Unlisted Link</strong> or <strong>Password-Protected</strong> in the editor.
              </span>
            </div>
          )}

          {gallery.accessMode === 'unlisted' && (
            <div className="p-3.5 rounded-xl border border-[#201D1A]/12 bg-[#FCF8F2] text-xs text-[#554F47]">
              Unlisted link mode: anyone with this URL or QR code can view the gallery without
              signing in. Add a password in the gallery editor if you want to restrict forwarding.
            </div>
          )}

          {gallery.accessMode === 'password' && (
            <div className="flex items-center gap-2 p-3.5 rounded-xl border border-[#172820]/25 bg-[#FCF8F2] text-xs text-[#201D1A]">
              <Lock className="w-3.5 h-3.5 text-[#A33F30] shrink-0" aria-hidden="true" />
              <span>
                Password-protected: guests can open this link without creating an account by
                entering your gallery password.
              </span>
            </div>
          )}

          {activeTab === 'share' ? (
            <div className="grid md:grid-cols-[220px_1fr] gap-6 items-center">
              <div className="bg-[#FFFBF5] p-4 rounded-xl border border-[#201D1A]/12 flex flex-col items-center gap-2">
                {qrPngUrl ? (
                  <img
                    src={qrPngUrl}
                    alt={`QR code for ${gallery.eventName}`}
                    className="w-44 h-44 object-contain"
                  />
                ) : (
                  <div className="w-44 h-44 bg-[#E6DDD0] rounded-lg animate-pulse" />
                )}
                <span className="text-[11px] text-[#554F47] font-mono">Scan to open</span>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#554F47] mb-1.5">
                    Shareable Gallery URL
                  </label>
                  <div className="flex items-stretch rounded-xl overflow-hidden border border-[#201D1A]/18 bg-[#FFFBF5]">
                    <input
                      type="text"
                      readOnly
                      value={publicUrl}
                      className="flex-1 px-3 py-2.5 text-xs font-mono bg-transparent text-[#201D1A] focus:outline-none truncate"
                    />
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="px-4 py-2 text-xs font-medium bg-[#172820] text-[#FFFBF5] hover:bg-[#101D17] flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                    >
                      {copied ? (
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={downloadPng}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium border border-[#201D1A]/20 text-[#201D1A] hover:bg-[#201D1A]/6 transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" /> Download PNG
                  </button>
                  <button
                    type="button"
                    onClick={downloadSvg}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium border border-[#201D1A]/20 text-[#201D1A] hover:bg-[#201D1A]/6 transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" /> Download SVG
                  </button>
                  <a
                    href={`/g/${encodeURIComponent(gallery.slug)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium bg-[#A33F30] text-[#FFFBF5] hover:bg-[#8A3326] transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" /> Open Gallery
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid sm:grid-cols-2 gap-4 no-print">
                <div>
                  <label className="block text-xs font-medium text-[#554F47] mb-1">
                    Card instruction line
                  </label>
                  <input
                    type="text"
                    value={cardInstruction}
                    onChange={(e) => setCardInstruction(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg text-xs bg-[#FFFBF5] border border-[#201D1A]/18 text-[#201D1A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#554F47] mb-1">
                    Tabletop print size
                  </label>
                  <select
                    value={cardSize}
                    onChange={(e) => setCardSize(e.target.value as '4x6' | '5x7' | 'a5')}
                    className="w-full px-3 py-2 rounded-lg text-xs bg-[#FFFBF5] border border-[#201D1A]/18 text-[#201D1A]"
                  >
                    <option value="4x6">4 × 6 in (Photobooth Tabletop)</option>
                    <option value="5x7">5 × 7 in (Reception Stand)</option>
                    <option value="a5">A5 Editorial Card</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-center">
                <div
                  className={`print-card bg-[#F7F1E7] text-[#201D1A] border border-[#201D1A]/18 p-8 text-center flex flex-col items-center justify-between shadow-sm ${
                    cardSize === '4x6'
                      ? 'w-[300px] min-h-[430px]'
                      : cardSize === '5x7'
                        ? 'w-[340px] min-h-[460px]'
                        : 'w-[360px] min-h-[490px]'
                  }`}
                >
                  <div className="space-y-1.5">
                    <p className="text-[10px] tracking-[0.22em] uppercase text-[#554F47]">
                      {brandName}
                    </p>
                    <h3 className="font-editorial italic text-3xl leading-tight">
                      {gallery.eventName}
                    </h3>
                    <p className="text-xs text-[#554F47]">{formatEventDate(gallery.eventDate)}</p>
                  </div>

                  <div className="my-5 bg-[#FFFBF5] p-3.5 border border-[#201D1A]/12">
                    {qrPngUrl && (
                      <img src={qrPngUrl} alt="Event QR Code" className="w-40 h-40 object-contain" />
                    )}
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-medium text-[#201D1A]">{cardInstruction}</p>
                    <p className="text-[10px] font-mono text-[#554F47] break-all">{publicUrl}</p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 no-print">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-medium bg-[#172820] text-[#FFFBF5] hover:bg-[#101D17] transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" /> Print / Save PDF Card
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
