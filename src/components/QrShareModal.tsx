import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, ExternalLink, Lock, Printer, ShieldAlert, X } from 'lucide-react';
import type { AppSettings, GalleryRecord } from '../types/gallery';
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
      color: { dark: '#191919', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrPngUrl(url);
      })
      .catch(() => {});

    QRCode.toString(publicUrl, {
      type: 'svg',
      margin: 2,
      color: { dark: '#191919', light: '#FFFFFF' },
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

  const brandName = gallery.draftConfig.businessName || settings.businessName || 'PaperGallery';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Share gallery and QR code"
    >
      <div className="w-full max-w-2xl bg-[#F9F8F5] dark:bg-[#191918] text-[#191919] dark:text-[#F5F3EF] border border-[#191919]/12 dark:border-white/12 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#191919]/10 dark:border-white/10">
          <div>
            <h2 className="font-editorial text-2xl font-medium">{gallery.eventName}</h2>
            <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0]">
              Shareable gallery link &amp; printable photobooth QR card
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

        {/* Tabs */}
        <div className="flex border-b border-[#191919]/10 dark:border-white/10 px-6 gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('share')}
            className={`py-3 text-xs font-medium tracking-wide border-b-2 transition-colors ${
              activeTab === 'share'
                ? 'border-[#191919] dark:border-[#F5F3EF] text-[#191919] dark:text-[#F5F3EF]'
                : 'border-transparent text-[#6E6A67] dark:text-[#A9A4A0]'
            }`}
          >
            Share &amp; Direct QR
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('card')}
            className={`py-3 text-xs font-medium tracking-wide border-b-2 transition-colors ${
              activeTab === 'card'
                ? 'border-[#191919] dark:border-[#F5F3EF] text-[#191919] dark:text-[#F5F3EF]'
                : 'border-transparent text-[#6E6A67] dark:text-[#A9A4A0]'
            }`}
          >
            Printable Photobooth QR Card
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {gallery.accessMode === 'private' && (
            <div className="flex items-start gap-2.5 p-3.5 border border-[#C68A96]/60 bg-[#F5EAEF] dark:bg-[#2B1D22] text-xs text-[#6B2D3A] dark:text-[#F3D5DE]">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                This gallery is currently set to <strong>Private (Owner Only)</strong>. Guests scanning
                this link will not be able to open it until you switch its Access Mode to{' '}
                <strong>Unlisted Link</strong> or <strong>Password-Protected</strong> in the editor.
              </span>
            </div>
          )}

          {gallery.accessMode === 'unlisted' && (
            <div className="p-3 border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#141413] text-xs text-[#6E6A67] dark:text-[#A9A4A0]">
              Unlisted link mode: anyone with this URL or QR code can view the gallery without signing in.
              Add a password in the gallery editor if you want to restrict forwarding.
            </div>
          )}

          {gallery.accessMode === 'password' && (
            <div className="flex items-center gap-2 p-3 border border-[#B98094]/35 bg-[#F3D5DE]/20 dark:bg-[#B98094]/10 text-xs">
              <Lock className="w-3.5 h-3.5 text-[#B98094] shrink-0" />
              <span>
                Password-protected: guests can open this link without creating an account by entering
                your gallery password.
              </span>
            </div>
          )}

          {activeTab === 'share' ? (
            <div className="grid md:grid-cols-[220px_1fr] gap-6 items-center">
              <div className="bg-white p-4 border border-[#191919]/10 flex flex-col items-center gap-2">
                {qrPngUrl ? (
                  <img
                    src={qrPngUrl}
                    alt={`QR code for ${gallery.eventName}`}
                    className="w-44 h-44 object-contain"
                  />
                ) : (
                  <div className="w-44 h-44 bg-[#EFECE6] animate-pulse" />
                )}
                <span className="text-[11px] text-[#6E6A67] font-mono">Scan to open</span>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0] mb-1.5">
                    Shareable Gallery URL
                  </label>
                  <div className="flex items-stretch border border-[#191919]/15 dark:border-white/15 bg-white dark:bg-[#141413]">
                    <input
                      type="text"
                      readOnly
                      value={publicUrl}
                      className="flex-1 px-3 py-2 text-xs font-mono bg-transparent focus:outline-none truncate"
                    />
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="px-3.5 py-2 text-xs font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] flex items-center gap-1.5 hover:opacity-90 shrink-0"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={downloadPng}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[#191919]/20 dark:border-white/20 hover:bg-[#191919]/5 dark:hover:bg-white/5 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" /> Download PNG
                  </button>
                  <button
                    type="button"
                    onClick={downloadSvg}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[#191919]/20 dark:border-white/20 hover:bg-[#191919]/5 dark:hover:bg-white/5 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" /> Download SVG
                  </button>
                  <a
                    href={`/g/${encodeURIComponent(gallery.slug)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[#191919]/20 dark:border-white/20 hover:bg-[#191919]/5 dark:hover:bg-white/5 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Open Gallery
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid sm:grid-cols-2 gap-4 no-print">
                <div>
                  <label className="block text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0] mb-1">
                    Card instruction line
                  </label>
                  <input
                    type="text"
                    value={cardInstruction}
                    onChange={(e) => setCardInstruction(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-[#141413] border border-[#191919]/15 dark:border-white/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#6E6A67] dark:text-[#A9A4A0] mb-1">
                    Tabletop print size
                  </label>
                  <select
                    value={cardSize}
                    onChange={(e) => setCardSize(e.target.value as '4x6' | '5x7' | 'a5')}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-[#141413] border border-[#191919]/15 dark:border-white/15"
                  >
                    <option value="4x6">4 × 6 in (Photobooth Tabletop)</option>
                    <option value="5x7">5 × 7 in (Reception Stand)</option>
                    <option value="a5">A5 Editorial Card</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-center">
                <div
                  className={`print-card bg-[#F9F8F5] text-[#191919] border border-[#191919]/15 p-8 text-center flex flex-col items-center justify-between shadow-sm ${
                    cardSize === '4x6'
                      ? 'w-[300px] min-h-[430px]'
                      : cardSize === '5x7'
                        ? 'w-[340px] min-h-[460px]'
                        : 'w-[360px] min-h-[490px]'
                  }`}
                >
                  <div className="space-y-1.5">
                    <p className="text-[10px] tracking-[0.24em] uppercase text-[#6E6A67]">
                      {brandName}
                    </p>
                    <h3 className="font-editorial text-2xl font-medium leading-tight">
                      {gallery.eventName}
                    </h3>
                    <p className="text-xs text-[#6E6A67]">{formatEventDate(gallery.eventDate)}</p>
                  </div>

                  <div className="my-5 bg-white p-3.5 border border-[#191919]/10">
                    {qrPngUrl && (
                      <img src={qrPngUrl} alt="Event QR Code" className="w-40 h-40 object-contain" />
                    )}
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-medium text-[#191919]">{cardInstruction}</p>
                    <p className="text-[10px] font-mono text-[#6E6A67] break-all">{publicUrl}</p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 no-print">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] hover:opacity-90"
                >
                  <Printer className="w-3.5 h-3.5" /> Print / Save PDF Card
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
