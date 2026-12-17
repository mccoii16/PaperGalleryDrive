import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  MoreHorizontal,
  Play,
  QrCode,
  Share2,
} from 'lucide-react';
import type { GalleryDesignConfig } from '../../types/gallery';
import type { ResolvedGalleryTheme } from '../../utils/galleryGridUtils';
import {
  isStudioDesignActive,
  resolveContentWidth,
  resolveGalleryFontFamily,
} from '../../utils/galleryDesignStudio';
import { getFontSpec } from '../../utils/galleryFonts';
import { normalizeBrandingConfig } from '../../utils/brandingEngine';
import { PiclayaMark } from '../PiclayaLogo';
import { GalleryBrandMark } from './GalleryBrandMark';

interface GalleryHeaderProps {
  eventName: string;
  config: GalleryDesignConfig;
  theme: ResolvedGalleryTheme;
  containerWidth?: number;
  isPreview: boolean;
  isSampleDemo: boolean;
  hasPhotos: boolean;
  allowBulkDownload: boolean;
  downloadingZip: boolean;
  selectedCount: number;
  onStartSlideshow: () => void;
  onOpenQr: () => void;
  onCopyLink?: () => void;
  onShareLink?: () => void;
  onDownloadAll?: () => void;
}

export function GalleryHeader({
  eventName,
  config,
  theme,
  containerWidth,
  isPreview,
  isSampleDemo,
  hasPhotos,
  allowBulkDownload,
  downloadingZip,
  selectedCount,
  onStartSlideshow,
  onOpenQr,
  onCopyLink,
  onShareLink,
  onDownloadAll,
}: GalleryHeaderProps) {
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [copiedRecently, setCopiedRecently] = useState(false);
  const [customLogoError, setCustomLogoError] = useState(false);

  const shareMenuRef = useRef<HTMLDivElement | null>(null);
  const mobileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setCustomLogoError(false);
  }, [config.logoUrl]);

  useEffect(() => {
    if (!shareMenuOpen && !mobileMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (shareMenuOpen && shareMenuRef.current && !shareMenuRef.current.contains(target)) {
        setShareMenuOpen(false);
      }
      if (mobileMenuOpen && mobileMenuRef.current && !mobileMenuRef.current.contains(target)) {
        setMobileMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShareMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [shareMenuOpen, mobileMenuOpen]);

  const isStudio = isStudioDesignActive(config);
  const effectiveWidth = containerWidth ?? 1280;
  const isCompactContainer = containerWidth !== undefined ? containerWidth < 640 : false;
  const contentWidth = resolveContentWidth(config);
  const canShare = Boolean(onCopyLink || onShareLink || !isPreview);
  const canDownloadAll = Boolean(allowBulkDownload && onDownloadAll && hasPhotos);

  const hasCustomBrandingConfig = Boolean(config.branding);
  const branding = hasCustomBrandingConfig ? normalizeBrandingConfig(config) : null;
  const showCustomNavBrand = Boolean(branding && branding.enabled && branding.showInNav);
  const navAlignment =
    showCustomNavBrand && !isCompactContainer ? branding!.navAlignment : 'left';

  const studioLabel = config.showBranding
    ? (isStudio ? (config.logoText || config.businessName || '').trim() : (config.businessName || '').trim()) ||
      'Piclaya'
    : eventName;

  const handleCopyClick = () => {
    if (!onCopyLink) return;
    onCopyLink();
    setCopiedRecently(true);
    window.setTimeout(() => setCopiedRecently(false), 1800);
    setShareMenuOpen(false);
    setMobileMenuOpen(false);
  };

  const downloadLabel = downloadingZip
    ? 'Preparing…'
    : selectedCount > 0
      ? `Download (${selectedCount})`
      : 'Download all';

  const renderBrandBlock = () => {
    if (hasCustomBrandingConfig && branding) {
      if (showCustomNavBrand) {
        return (
          <div className="flex items-center gap-2.5 min-w-0 max-w-full">
            <GalleryBrandMark
              branding={branding}
              config={config}
              theme={theme}
              surfaceIsDark={theme.isDark}
              location="nav"
              alignment={navAlignment}
              containerWidth={effectiveWidth}
            />
            {isSampleDemo && !isCompactContainer && navAlignment === 'left' && (
              <span
                data-testid="gallery-sample-indicator"
                style={{ color: theme.textMuted }}
                className="hidden md:inline text-[12px] font-normal whitespace-nowrap shrink-0"
              >
                Sample gallery
              </span>
            )}
          </div>
        );
      }

      // Branding is disabled or hidden from nav — show clean event title without forced studio branding
      return (
        <div className="flex items-baseline gap-2.5 min-w-0 max-w-full">
          <span
            style={{
              color: theme.textPrimary,
              fontFamily: isStudio ? resolveGalleryFontFamily(config.headingFont) : undefined,
            }}
            className={`${
              isStudio && getFontSpec(config.headingFont).category !== 'sans'
                ? 'text-[18px] font-medium tracking-[-0.01em]'
                : 'text-[15px] sm:text-[16px] font-semibold tracking-[-0.02em]'
            } leading-none truncate`}
          >
            {eventName}
          </span>
        </div>
      );
    }

    // Legacy gallery without config.branding — preserve exact original behavior
    return (
      <div className="flex items-center gap-2.5 min-w-0">
        {config.showBranding &&
          (config.logoUrl && !customLogoError ? (
            <img
              src={config.logoUrl}
              alt={studioLabel}
              referrerPolicy="no-referrer"
              onError={() => setCustomLogoError(true)}
              className="h-7 w-auto max-w-[132px] object-contain shrink-0"
            />
          ) : (
            <PiclayaMark
              size={24}
              tone={theme.isDark ? 'dark' : 'light'}
              decorative
            />
          ))}

        <div className="flex items-baseline gap-2.5 min-w-0">
          <span
            style={{
              color: theme.textPrimary,
              fontFamily: isStudio ? resolveGalleryFontFamily(config.headingFont) : undefined,
            }}
            className={`${
              isStudio && getFontSpec(config.headingFont).category !== 'sans'
                ? 'text-[19px] font-medium tracking-[-0.01em]'
                : 'text-[15px] sm:text-[16px] font-semibold tracking-[-0.02em]'
            } leading-none truncate`}
          >
            {studioLabel}
          </span>
          {isSampleDemo && !isCompactContainer && (
            <span
              data-testid="gallery-sample-indicator"
              style={{ color: theme.textMuted }}
              className="hidden md:inline text-[12px] font-normal whitespace-nowrap shrink-0"
            >
              Sample gallery
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <header
      data-testid="gallery-header"
      data-brand-nav-align={navAlignment}
      style={{
        backgroundColor: theme.headerBg,
        borderColor: theme.borderSubtle,
        color: theme.textPrimary,
        fontFamily: isStudio ? resolveGalleryFontFamily(config.bodyFont) : undefined,
      }}
      className="w-full h-[68px] border-b relative z-30"
    >
      <div
        className={`h-full ${
          navAlignment === 'center'
            ? 'grid grid-cols-[1fr_auto_1fr] items-center gap-3'
            : 'flex items-center justify-between gap-3 sm:gap-4'
        } ${isStudio ? contentWidth.className : 'w-full px-[3vw]'}`}
      >
        {navAlignment === 'center' ? (
          <>
            <div className="min-w-0" aria-hidden="true" />
            <div className="min-w-0 max-w-[42vw] flex items-center justify-center">
              {renderBrandBlock()}
            </div>
          </>
        ) : (
          <div
            className={`min-w-0 flex-1 flex items-center ${
              navAlignment === 'right' ? 'justify-end pr-2' : 'justify-start'
            }`}
          >
            {renderBrandBlock()}
          </div>
        )}

        {/* Right (Desktop): Slideshow, Share menu, Download all CTA */}
        <div
          className={`${
            isCompactContainer ? 'hidden' : 'hidden sm:flex'
          } items-center justify-end gap-1.5 md:gap-2 shrink-0`}
        >
          {hasPhotos && (
            <button
              type="button"
              onClick={onStartSlideshow}
              aria-label="Start slideshow"
              style={{ color: theme.textPrimary }}
              className="h-[38px] px-3 rounded-lg inline-flex items-center gap-2 text-[13px] font-medium hover:bg-current/6 transition-colors duration-150 whitespace-nowrap cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Slideshow</span>
            </button>
          )}

        {canShare && (
          <div ref={shareMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setShareMenuOpen((open) => !open)}
              aria-label="Share gallery"
              aria-haspopup="menu"
              aria-expanded={shareMenuOpen}
              style={{ color: theme.textPrimary }}
              className="h-[38px] px-3 rounded-lg inline-flex items-center gap-2 text-[13px] font-medium hover:bg-current/6 transition-colors duration-150 whitespace-nowrap cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Share</span>
            </button>

            {shareMenuOpen && (
              <div
                role="menu"
                aria-label="Share options"
                style={{
                  backgroundColor: theme.dropdownBg || (theme.isDark ? '#1B1B21' : '#FFFFFF'),
                  borderColor: theme.borderSubtle,
                  color: theme.textPrimary,
                }}
                className="absolute right-0 mt-2 w-52 rounded-xl border py-1.5 shadow-[0_10px_28px_rgba(17,17,20,0.12)] z-40"
              >
                {onCopyLink && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleCopyClick}
                    className="w-full px-3.5 py-2.5 text-left text-[13px] font-medium flex items-center gap-2.5 hover:bg-current/6 transition-colors cursor-pointer"
                  >
                    {copiedRecently ? (
                      <Check className="w-4 h-4 shrink-0" style={{ color: theme.accent }} strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <Copy className="w-4 h-4 shrink-0 opacity-75" strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <span>{copiedRecently ? 'Link copied' : 'Copy gallery link'}</span>
                  </button>
                )}

                {!isPreview && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShareMenuOpen(false);
                      onOpenQr();
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-[13px] font-medium flex items-center gap-2.5 hover:bg-current/6 transition-colors cursor-pointer"
                  >
                    <QrCode className="w-4 h-4 shrink-0 opacity-75" strokeWidth={1.75} aria-hidden="true" />
                    <span>Show QR code</span>
                  </button>
                )}

                {onShareLink && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShareMenuOpen(false);
                      onShareLink();
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-[13px] font-medium flex items-center gap-2.5 hover:bg-current/6 transition-colors cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 shrink-0 opacity-75" strokeWidth={1.75} aria-hidden="true" />
                    <span>Share link…</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {canDownloadAll && (
          <button
            type="button"
            disabled={downloadingZip}
            onClick={onDownloadAll}
            style={{
              backgroundColor: theme.primaryBtnBg,
              color: theme.primaryBtnText,
            }}
            className="h-[38px] px-4 rounded-lg inline-flex items-center gap-2 text-[13px] font-medium hover:opacity-90 disabled:opacity-50 transition-opacity duration-150 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>{downloadLabel}</span>
          </button>
        )}
      </div>

        {/* Right (Mobile < 640px): Primary action + accessible overflow menu with 44px targets */}
        <div
          className={`${
            isCompactContainer ? 'flex' : 'flex sm:hidden'
          } items-center gap-1.5 shrink-0`}
        >
          {canDownloadAll && (
            <button
              type="button"
              disabled={downloadingZip}
              onClick={onDownloadAll}
              aria-label={downloadLabel}
              style={{
                backgroundColor: theme.primaryBtnBg,
                color: theme.primaryBtnText,
              }}
              className="min-h-[44px] px-2.5 sm:px-3 rounded-lg inline-flex items-center gap-1.5 text-[12px] font-medium hover:opacity-90 disabled:opacity-50 transition-opacity whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{selectedCount > 0 ? `(${selectedCount})` : 'Download'}</span>
            </button>
          )}

          {(hasPhotos || canShare) && (
            <div ref={mobileMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((open) => !open)}
                aria-label="Gallery actions menu"
                aria-haspopup="menu"
                aria-expanded={mobileMenuOpen}
                style={{ color: theme.textPrimary, borderColor: theme.borderSubtle }}
                className="w-11 h-11 rounded-lg border inline-flex items-center justify-center hover:bg-current/6 transition-colors cursor-pointer"
              >
                <MoreHorizontal className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
              </button>

              {mobileMenuOpen && (
                <div
                  role="menu"
                  aria-label="Gallery actions"
                  style={{
                    backgroundColor: theme.dropdownBg || (theme.isDark ? '#1B1B21' : '#FFFFFF'),
                    borderColor: theme.borderSubtle,
                    color: theme.textPrimary,
                  }}
                  className="absolute right-0 mt-2 w-52 rounded-xl border py-1.5 shadow-[0_10px_28px_rgba(17,17,20,0.14)] z-40"
                >
                  {hasPhotos && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onStartSlideshow();
                      }}
                      className="w-full min-h-[44px] px-4 py-2.5 text-left text-[13px] font-medium flex items-center gap-2.5 hover:bg-current/6 cursor-pointer"
                    >
                      <Play className="w-4 h-4 shrink-0 opacity-75" strokeWidth={1.75} aria-hidden="true" />
                      <span>Slideshow</span>
                    </button>
                  )}

                  {onCopyLink && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleCopyClick}
                      className="w-full min-h-[44px] px-4 py-2.5 text-left text-[13px] font-medium flex items-center gap-2.5 hover:bg-current/6 cursor-pointer"
                    >
                      <Copy className="w-4 h-4 shrink-0 opacity-75" strokeWidth={1.75} aria-hidden="true" />
                      <span>Copy gallery link</span>
                    </button>
                  )}

                  {!isPreview && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onOpenQr();
                      }}
                      className="w-full min-h-[44px] px-4 py-2.5 text-left text-[13px] font-medium flex items-center gap-2.5 hover:bg-current/6 cursor-pointer"
                    >
                      <QrCode className="w-4 h-4 shrink-0 opacity-75" strokeWidth={1.75} aria-hidden="true" />
                      <span>Show QR code</span>
                    </button>
                  )}

                  {onShareLink && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onShareLink();
                      }}
                      className="w-full min-h-[44px] px-4 py-2.5 text-left text-[13px] font-medium flex items-center gap-2.5 hover:bg-current/6 cursor-pointer"
                    >
                      <Share2 className="w-4 h-4 shrink-0 opacity-75" strokeWidth={1.75} aria-hidden="true" />
                      <span>Share link…</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
