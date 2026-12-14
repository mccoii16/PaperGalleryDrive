import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Pencil,
  QrCode,
  Shield,
} from 'lucide-react';
import type { GalleryRecord } from '../../types/gallery';

interface PublishSuccessScreenProps {
  gallery: GalleryRecord;
  publicUrl: string;
  copiedUrl: boolean;
  onCopyLink: () => Promise<void> | void;
  onOpenQrModal: () => void;
  reducedMotion?: boolean;
}

export function PublishSuccessScreen({
  gallery,
  publicUrl,
  copiedUrl,
  onCopyLink,
  onOpenQrModal,
  reducedMotion = false,
}: PublishSuccessScreenProps) {
  const isPrivate = gallery.accessMode === 'private';

  return (
    <div
      data-testid="publish-success-screen"
      className="max-w-[760px] mx-auto pc-panel-enter space-y-6"
    >
      <Link
        to="/galleries"
        className="inline-flex items-center gap-1.5 min-h-[44px] text-[15px] font-medium text-[#60606F] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white transition-colors"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Back to galleries</span>
      </Link>

      <div className="p-6 sm:p-10 rounded-[16px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] space-y-7">
        {/* Celebratory Checkmark & Heading */}
        <div className="space-y-3">
          <div
            className={`w-14 h-14 rounded-full bg-[#DCFCE7] dark:bg-[#0F2E22] text-[#16A34A] dark:text-[#4ADE80] flex items-center justify-center ${
              reducedMotion ? '' : 'pg-preview-swap'
            }`}
          >
            <Check className="w-7 h-7" strokeWidth={2.5} aria-hidden="true" />
          </div>

          <h1 className="text-[32px] sm:text-[40px] font-bold tracking-[-0.04em] leading-[1.1] text-[#111114] dark:text-[#F4F4F8]">
            Your gallery is ready!
          </h1>

          <p className="text-[16px] sm:text-[17px] text-[#60606F] dark:text-[#A1A1B2] leading-[1.6]">
            {isPrivate
              ? `"${gallery.eventName}" is saved as Private (only you). Change privacy in the editor whenever you're ready to share it with guests.`
              : gallery.accessMode === 'password'
                ? 'Share your gallery with your clients and guests along with the password you set.'
                : 'Share your gallery with your clients and guests.'}
          </p>
        </div>

        {!isPrivate ? (
          <div className="space-y-5">
            {/* Actual Published Piclaya Gallery Link */}
            <div className="space-y-2">
              <label
                htmlFor="published-gallery-link"
                className="block text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8]"
              >
                Your Piclaya gallery link
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  id="published-gallery-link"
                  type="text"
                  readOnly
                  value={publicUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 min-w-0 min-h-[52px] px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-[#FAFAFC] dark:bg-[#111216] text-[15px] font-mono text-[#111114] dark:text-[#F4F4F8] focus:outline-none focus:border-[#7020F8]"
                />
                <button
                  type="button"
                  onClick={() => void onCopyLink()}
                  className="min-h-[52px] px-6 rounded-[10px] bg-[#7020F8] hover:bg-[#5814D4] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer transition-colors whitespace-nowrap"
                >
                  {copiedUrl ? (
                    <Check className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" />
                  ) : (
                    <Copy className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{copiedUrl ? 'Link copied!' : 'Copy gallery link'}</span>
                </button>
              </div>
            </div>

            {/* Secondary Share & Navigation Actions */}
            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onOpenQrModal}
                className="min-h-[48px] px-5 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <QrCode className="w-4 h-4" aria-hidden="true" />
                <span>Download QR code</span>
              </button>

              <a
                href={`/g/${encodeURIComponent(gallery.slug)}`}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="publish-view-gallery-link"
                className="min-h-[48px] px-5 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
                <span>View gallery</span>
              </a>

              <Link
                to={`/editor/${gallery.id}`}
                className="min-h-[48px] px-5 rounded-[10px] bg-[#111114] dark:bg-white text-white dark:text-[#111114] text-[15px] font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <Pencil className="w-4 h-4" aria-hidden="true" />
                <span>Edit gallery</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-start gap-3 p-4 rounded-[12px] bg-[#FAFAFC] dark:bg-[#1E1F27] border border-[#E5E5EC] dark:border-[#2A2B35] text-[15px] text-[#60606F] dark:text-[#A1A1B2] leading-relaxed">
              <Shield className="w-5 h-5 text-[#7020F8] dark:text-[#A78BFA] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Only you can open this gallery while signed in to Piclaya. Switch to{' '}
                <strong className="text-[#111114] dark:text-white">
                  Anyone with the gallery link
                </strong>{' '}
                or <strong className="text-[#111114] dark:text-white">Password protected</strong> in
                the editor when you want to invite guests.
              </span>
            </div>

            <div className="flex flex-wrap gap-3">
              <a
                href={`/g/${encodeURIComponent(gallery.slug)}`}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="publish-view-gallery-link"
                className="min-h-[48px] px-5 rounded-[10px] bg-[#7020F8] hover:bg-[#5814D4] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Globe className="w-4 h-4" aria-hidden="true" />
                <span>View gallery</span>
              </a>

              <Link
                to={`/editor/${gallery.id}`}
                className="min-h-[48px] px-5 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Pencil className="w-4 h-4" aria-hidden="true" />
                <span>Edit gallery</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
