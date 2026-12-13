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
      color: { dark: '#111114', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrPngUrl(url);
      })
      .catch(() => {});

    QRCode.toString(publicUrl, {
      type: 'svg',
      margin: 2,
      color: { dark: '#111114', light: '#FFFFFF' },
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
  const formattedDate = gallery.eventDate ? formatEventDate(gallery.eventDate) : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111114]/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Share gallery and QR code"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pc-panel-enter w-full max-w-2xl bg-white dark:bg-[#17181E] text-[#111114] dark:text-[#F4F4F8] border border-[#E5E5EC] dark:border-[#2A2B35] rounded-[14px] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E5EC] dark:border-[#262730]">
          <div className="min-w-0 pr-4">
            <h2 className="text-[20px] font-semibold tracking-[-0.02em] truncate">
              {gallery.eventName}
            </h2>
            <p className="text-[13px] text-[#626270] dark:text-[#A1A1B2]">
              Shareable gallery link &amp; printable QR card
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="w-9 h-9 rounded-[10px] flex items-center justify-center text-[#626270] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#E5E5EC] dark:border-[#262730] px-6 gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('share')}
            className={`py-3 text-[13.5px] font-medium border-b-2 transition-colors cursor-pointer ${
              activeTab === 'share'
                ? 'border-[#7020F8] text-[#7020F8] dark:text-[#A78BFA]'
                : 'border-transparent text-[#626270] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white'
            }`}
          >
            Share &amp; direct QR
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('card')}
            className={`py-3 text-[13.5px] font-medium border-b-2 transition-colors cursor-pointer ${
              activeTab === 'card'
                ? 'border-[#7020F8] text-[#7020F8] dark:text-[#A78BFA]'
                : 'border-transparent text-[#626270] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white'
            }`}
          >
            Printable QR card
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {gallery.accessMode === 'private' && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-[10px] border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#3A161A]/60 text-[13px] text-[#B91C1C] dark:text-[#FCA5A5]">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                This gallery is set to <strong>Private (only you)</strong>. Guests scanning this link cannot open it until you switch sharing to <strong>Anyone with the gallery link</strong> or <strong>Password protected</strong> in the editor.
              </span>
            </div>
          )}

          {gallery.accessMode === 'unlisted' && (
            <div className="p-3.5 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-[#FAFAFC] dark:bg-[#1E1F27] text-[13px] text-[#626270] dark:text-[#A1A1B2]">
              Anyone who gets this link or QR code can view the gallery without signing in.
            </div>
          )}

          {gallery.accessMode === 'password' && (
            <div className="flex items-center gap-2 p-3.5 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-[#FAFAFC] dark:bg-[#1E1F27] text-[13px] text-[#111114] dark:text-[#F4F4F8]">
              <Lock className="w-4 h-4 text-[#7020F8] dark:text-[#A78BFA] shrink-0" aria-hidden="true" />
              <span>
                Password protected: guests enter your gallery password before viewing or downloading photos.
              </span>
            </div>
          )}

          {activeTab === 'share' ? (
            <div className="grid md:grid-cols-[210px_1fr] gap-6 items-center">
              <div className="bg-white p-4 rounded-[14px] border border-[#E5E5EC] flex flex-col items-center gap-2">
                {qrPngUrl ? (
                  <img
                    src={qrPngUrl}
                    alt={`QR code for ${gallery.eventName}`}
                    className="w-44 h-44 object-contain"
                  />
                ) : (
                  <div className="w-44 h-44 bg-[#F1F1F5] rounded-lg animate-pulse" />
                )}
                <span className="text-[11px] text-[#626270] font-mono">Scan to open</span>
              </div>

              <div className="space-y-4 min-w-0">
                <div>
                  <label className="block text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2] mb-1.5">
                    Gallery link
                  </label>
                  <div className="flex items-stretch rounded-[10px] overflow-hidden border border-[#E5E5EC] dark:border-[#2A2B35] bg-[#FAFAFC] dark:bg-[#1E1F27]">
                    <input
                      type="text"
                      readOnly
                      value={publicUrl}
                      className="flex-1 min-w-0 px-3 py-2.5 text-[13px] font-mono bg-transparent text-[#111114] dark:text-[#F4F4F8] focus:outline-none truncate"
                    />
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="px-4 py-2 text-[13px] font-semibold bg-[#111114] dark:bg-white text-white dark:text-[#111114] hover:opacity-90 flex items-center gap-1.5 shrink-0 cursor-pointer transition-opacity"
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
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-[10px] text-[13.5px] font-medium border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" /> Download PNG
                  </button>
                  <button
                    type="button"
                    onClick={downloadSvg}
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-[10px] text-[13.5px] font-medium border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" /> Download SVG
                  </button>
                  <a
                    href={`/g/${encodeURIComponent(gallery.slug)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-[10px] text-[13.5px] font-semibold bg-[#7020F8] text-white hover:bg-[#5814D4] transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" aria-hidden="true" /> View gallery
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid sm:grid-cols-2 gap-4 no-print">
                <div>
                  <label className="block text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2] mb-1.5">
                    Card instruction line
                  </label>
                  <input
                    type="text"
                    value={cardInstruction}
                    onChange={(e) => setCardInstruction(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-[10px] text-[14px] bg-white dark:bg-[#1E1F27] border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8]"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-medium text-[#626270] dark:text-[#A1A1B2] mb-1.5">
                    Tabletop print size
                  </label>
                  <select
                    value={cardSize}
                    onChange={(e) => setCardSize(e.target.value as '4x6' | '5x7' | 'a5')}
                    className="w-full h-11 px-3.5 rounded-[10px] text-[14px] bg-white dark:bg-[#1E1F27] border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8]"
                  >
                    <option value="4x6">4 × 6 in (Photobooth Tabletop)</option>
                    <option value="5x7">5 × 7 in (Reception Stand)</option>
                    <option value="a5">A5 Stand Card</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-center">
                <div
                  className={`print-only-card bg-white text-[#111114] border border-[#E5E5EC] rounded-[14px] p-8 text-center flex flex-col items-center justify-between shadow-sm ${
                    cardSize === '4x6'
                      ? 'w-[300px] min-h-[430px]'
                      : cardSize === '5x7'
                        ? 'w-[340px] min-h-[460px]'
                        : 'w-[360px] min-h-[490px]'
                  }`}
                >
                  <div className="space-y-1.5">
                    <p className="text-[11px] tracking-[0.16em] uppercase font-medium text-[#626270]">
                      {brandName}
                    </p>
                    <h3 className="text-[26px] font-semibold tracking-[-0.025em] leading-tight">
                      {gallery.eventName}
                    </h3>
                    {formattedDate && (
                      <p className="text-[12.5px] text-[#626270]">{formattedDate}</p>
                    )}
                  </div>

                  <div className="my-5 bg-white p-3.5 rounded-[12px] border border-[#E5E5EC]">
                    {qrPngUrl && (
                      <img src={qrPngUrl} alt="Event QR Code" className="w-40 h-40 object-contain" />
                    )}
                  </div>

                  <div className="space-y-2">
                    <p className="text-[13px] font-medium text-[#111114]">{cardInstruction}</p>
                    <p className="text-[10.5px] font-mono text-[#626270] break-all">{publicUrl}</p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 no-print">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-[10px] text-[14px] font-semibold bg-[#7020F8] text-white hover:bg-[#5814D4] transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" aria-hidden="true" /> Print / Save PDF card
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
