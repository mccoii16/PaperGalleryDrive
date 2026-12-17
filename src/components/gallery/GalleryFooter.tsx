import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUp, MessageCircle } from 'lucide-react';
import type {
  BrandAlignment,
  FooterActionButtonConfig,
  FooterBackToTopConfig,
  GalleryDesignConfig,
} from '../../types/gallery';
import type { ResolvedGalleryTheme } from '../../utils/galleryGridUtils';
import { getFontSpec } from '../../utils/galleryFonts';
import {
  isRedundantPlatformAttributionText,
  normalizeBrandingConfig,
  resolveEffectiveBrandDisplay,
  resolvePhotographerCredit,
  validateSafeBrandWebsiteUrl,
} from '../../utils/brandingEngine';
import {
  hasCustomFooterConfig,
  normalizeFooterConfig,
  resolveFooterButtonColors,
  resolveFooterCopyrightText,
  resolveFooterSurfaceColors,
  resolveVisibleFooterActions,
  resolveVisibleFooterSocialLinks,
  type ResolvedFooterSurfaceColors,
} from '../../utils/footerEngine';
import { GalleryBrandMark, PhotographerCreditLine } from './GalleryBrandMark';
import { PiclayaMark } from '../PiclayaLogo';
import { FooterActionTypeIcon, FooterSocialLinksRow } from './FooterSocialIcons';

interface GalleryFooterProps {
  config: GalleryDesignConfig;
  theme: ResolvedGalleryTheme;
  isStudio: boolean;
  contentWidthClass: string;
  headingFontFamily?: string;
  bodyFontFamily?: string;
  studioBodyFontSize?: string;
  containerWidth: number;
  safeWebsiteUrl: string | null;
  safeFacebookUrl: string | null;
  safeMessengerUrl: string | null;
  showPlatformAttribution: boolean;
  isPreview: boolean;
  reducedMotion: boolean;
  scrollRoot: HTMLElement | null;
  rootRef: React.RefObject<HTMLDivElement | null>;
  isViewerOverlayOpen: boolean;
  hasFloatingSelectionBar: boolean;
  onEditorPreviewLinkClick?: (label: string, href: string) => void;
}

function getAlignmentClasses(alignment: BrandAlignment) {
  if (alignment === 'left') {
    return {
      text: 'text-left',
      items: 'items-start',
      justify: 'justify-start',
    };
  }
  if (alignment === 'right') {
    return {
      text: 'text-right',
      items: 'items-end',
      justify: 'justify-end',
    };
  }
  return {
    text: 'text-center',
    items: 'items-center',
    justify: 'justify-center',
  };
}

function getFooterWidthClass(width: 'narrow' | 'standard' | 'wide'): string {
  if (width === 'narrow') return 'max-w-[680px] mx-auto px-5 sm:px-8';
  if (width === 'wide') return 'max-w-[1360px] mx-auto px-5 sm:px-8';
  return 'max-w-[1040px] mx-auto px-5 sm:px-8';
}

function getClosingMaxWidthClass(width: 'narrow' | 'standard' | 'wide'): string {
  if (width === 'narrow') return 'max-w-[440px]';
  if (width === 'wide') return 'max-w-[760px]';
  return 'max-w-[580px]';
}

function getVerticalPaddingPx(
  preset: 'compact' | 'standard' | 'spacious' | 'custom',
  customPx: number | undefined,
  layout: 'minimal' | 'signature' | 'split',
): number {
  if (preset === 'custom' && typeof customPx === 'number' && Number.isFinite(customPx)) {
    return Math.max(24, Math.min(140, Math.round(customPx)));
  }
  if (preset === 'compact') return layout === 'minimal' ? 32 : 40;
  if (preset === 'spacious') return layout === 'minimal' ? 68 : 88;
  return layout === 'minimal' ? 44 : 64;
}

function getButtonCornerClass(corner: FooterActionButtonConfig['corner']): string {
  if (corner === 'square') return 'rounded-[3px]';
  if (corner === 'pill') return 'rounded-full';
  return 'rounded-[9px]';
}

function getButtonSizeClass(size: FooterActionButtonConfig['size']): string {
  if (size === 'sm') return 'min-h-[40px] sm:min-h-[38px] px-4 py-2 text-[12.5px]';
  if (size === 'lg') return 'min-h-[48px] px-7 py-3 text-[14.5px]';
  return 'min-h-[44px] sm:min-h-[42px] px-5.5 py-2.5 text-[13.5px]';
}

function BackToTopButton({
  config,
  surfaceColors,
  onClick,
  floating = false,
}: {
  config: FooterBackToTopConfig;
  surfaceColors: ResolvedFooterSurfaceColors;
  onClick: () => void;
  floating?: boolean;
}) {
  const label = config.label || 'Back to top';
  const isCircular = config.style === 'circular-button' || floating;
  const isMinimalArrow = config.style === 'minimal-arrow' && !floating;

  if (isCircular) {
    const bg = floating
      ? surfaceColors.surfaceIsDark
        ? 'rgba(22, 22, 26, 0.88)'
        : 'rgba(255, 255, 255, 0.92)'
      : 'transparent';
    const fg = floating
      ? surfaceColors.surfaceIsDark
        ? '#F5F4F2'
        : '#18181B'
      : surfaceColors.textPrimary;
    const border = floating
      ? surfaceColors.surfaceIsDark
        ? 'rgba(255, 255, 255, 0.16)'
        : 'rgba(24, 24, 27, 0.14)'
      : surfaceColors.socialBorderColor;

    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        title={label}
        data-testid={floating ? 'floating-back-to-top' : 'footer-back-to-top'}
        style={{ backgroundColor: bg, color: fg, borderColor: border }}
        className={`w-11 h-11 rounded-full border inline-flex items-center justify-center transition-all duration-200 hover:-translate-y-0.5 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 cursor-pointer ${
          floating ? 'shadow-md backdrop-blur-md' : ''
        }`}
      >
        <ArrowUp className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
      </button>
    );
  }

  if (isMinimalArrow) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        title={label}
        data-testid="footer-back-to-top"
        style={{ color: surfaceColors.textMuted }}
        className="w-10 h-10 rounded-full inline-flex items-center justify-center transition-all duration-200 hover:opacity-70 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 cursor-pointer"
      >
        <ArrowUp className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      data-testid="footer-back-to-top"
      style={{ color: surfaceColors.textMuted }}
      className="min-h-[36px] px-2.5 inline-flex items-center gap-1.5 text-[12px] tracking-[0.04em] uppercase font-medium transition-opacity duration-200 hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 rounded cursor-pointer"
    >
      <span>{label}</span>
      <ArrowUp className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
    </button>
  );
}

export function GalleryFooter({
  config,
  theme,
  isStudio,
  contentWidthClass,
  headingFontFamily,
  bodyFontFamily,
  studioBodyFontSize,
  containerWidth,
  safeWebsiteUrl,
  safeFacebookUrl,
  safeMessengerUrl,
  showPlatformAttribution,
  isPreview,
  reducedMotion,
  scrollRoot,
  rootRef,
  isViewerOverlayOpen,
  hasFloatingSelectionBar,
  onEditorPreviewLinkClick,
}: GalleryFooterProps) {
  const customFooterActive = hasCustomFooterConfig(config);
  const footer = useMemo(
    () => (customFooterActive ? normalizeFooterConfig(config) : null),
    [customFooterActive, config],
  );

  const [showFloatingBackToTop, setShowFloatingBackToTop] = useState(false);

  const floatingEnabled = Boolean(
    config.showFooter &&
      footer &&
      footer.backToTop.enabled &&
      footer.backToTop.placement === 'floating',
  );

  useEffect(() => {
    if (!floatingEnabled) {
      setShowFloatingBackToTop(false);
      return;
    }

    const thresholdPx = 360;
    const readScrollTop = () => {
      if (scrollRoot) return scrollRoot.scrollTop;
      return window.scrollY || document.documentElement.scrollTop || 0;
    };

    const handleScroll = () => {
      setShowFloatingBackToTop(readScrollTop() > thresholdPx);
    };

    handleScroll();
    const target: HTMLElement | Window = scrollRoot || window;
    target.addEventListener('scroll', handleScroll, { passive: true });
    return () => target.removeEventListener('scroll', handleScroll);
  }, [floatingEnabled, scrollRoot]);

  const handleScrollToTop = useCallback(() => {
    const behavior: ScrollBehavior = reducedMotion ? 'auto' : 'smooth';
    if (scrollRoot) {
      scrollRoot.scrollTo({ top: 0, behavior });
      return;
    }
    if (rootRef.current) {
      const top = rootRef.current.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: Math.max(0, top), behavior });
      return;
    }
    window.scrollTo({ top: 0, behavior });
  }, [reducedMotion, scrollRoot, rootRef]);

  // Editor-safe link handling: clicking any footer link inside Studio editor preview does NOT navigate away
  const handleFooterClickCapture = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (!isPreview) return;
      const anchor = (e.target as HTMLElement | null)?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      e.preventDefault();
      const label =
        anchor.getAttribute('aria-label') || anchor.textContent?.trim() || 'External link';
      const href = anchor.getAttribute('href') || '';
      onEditorPreviewLinkClick?.(label, href);
    },
    [isPreview, onEditorPreviewLinkClick],
  );

  if (!config.showFooter) return null;

  // =========================================================================
  // LEGACY FOOTER BRANCH — preserves untouched pre-5B galleries identically
  // =========================================================================
  if (!footer) {
    const footerBranding = config.branding ? normalizeBrandingConfig(config) : null;
    const showFooterBrand = Boolean(
      footerBranding && footerBranding.enabled && footerBranding.showInFooter,
    );
    const footerAlign: BrandAlignment = showFooterBrand
      ? footerBranding!.footerAlignment
      : isStudio && config.textAlignment === 'left'
        ? 'left'
        : 'center';
    const align = getAlignmentClasses(footerAlign);

    const footerBrandDisplay =
      showFooterBrand && footerBranding
        ? resolveEffectiveBrandDisplay(footerBranding, theme.isDark)
        : null;
    const footerCredit = footerBranding
      ? resolvePhotographerCredit(footerBranding, {
          surface: 'footer',
          surfaceShowsIdenticalName: Boolean(footerBrandDisplay?.showName),
        })
      : null;

    const rawFooterMessage = (config.footerMessage || '').trim();
    const isDuplicatePlatformLine = isRedundantPlatformAttributionText(rawFooterMessage);
    const customFooterMessage = isDuplicatePlatformLine ? '' : rawFooterMessage;

    const brandWebsiteCheck =
      footerBranding?.enabled && footerBranding.websiteLinkEnabled && footerBranding.websiteUrl
        ? validateSafeBrandWebsiteUrl(footerBranding.websiteUrl)
        : null;
    const resolvedFooterWebsiteUrl =
      brandWebsiteCheck?.valid && brandWebsiteCheck.normalized
        ? brandWebsiteCheck.normalized
        : safeWebsiteUrl;
    const footerLinkColor =
      footerBranding?.enabled &&
      footerBranding.useBrandAccentColor &&
      footerBranding.brandAccentTargets.links
        ? theme.linkAccent || theme.accent
        : undefined;

    const showLegacyBusinessLine =
      !showFooterBrand &&
      !customFooterMessage &&
      !isDuplicatePlatformLine &&
      !footerCredit?.visible &&
      Boolean((config.businessName || '').trim()) &&
      (config.businessName || '').trim().toLowerCase() !== 'piclaya';

    return (
      <footer
        data-testid="gallery-footer"
        data-footer-mode="legacy"
        data-footer-align={footerAlign}
        onClickCapture={handleFooterClickCapture}
        style={{
          borderColor: theme.borderSubtle,
          backgroundColor: theme.pageBg,
          color: theme.textMuted,
          fontFamily: bodyFontFamily,
          fontSize: studioBodyFontSize,
        }}
        className={`w-full border-t py-10 ${align.text}`}
      >
        <div
          className={`${
            isStudio ? contentWidthClass : 'w-full px-[3vw]'
          } flex flex-col ${align.items} space-y-4`}
        >
          {showFooterBrand && footerBranding && (
            <GalleryBrandMark
              branding={footerBranding}
              config={config}
              theme={theme}
              surfaceIsDark={theme.isDark}
              location="footer"
              alignment={footerAlign}
              containerWidth={containerWidth}
              showTagline
            />
          )}

          {config.bookingCtaEnabled && safeMessengerUrl && (
            <div className="pb-1">
              <a
                href={safeMessengerUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  backgroundColor: theme.primaryBtnBg,
                  color: theme.primaryBtnText,
                }}
                className="min-h-[40px] inline-flex items-center gap-2 px-5 py-2 rounded-lg text-[13px] font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                {config.bookingCtaLabel || 'Inquire now'}
              </a>
            </div>
          )}

          {(customFooterMessage || showLegacyBusinessLine) && (
            <p
              data-testid="gallery-footer-message"
              style={{
                color: theme.textPrimary,
                fontFamily: headingFontFamily,
              }}
              className={`${
                isStudio && getFontSpec(config.headingFont).category !== 'sans'
                  ? 'text-[18px] font-medium'
                  : 'text-[14px] font-medium'
              } max-w-[640px] break-words`}
            >
              {customFooterMessage || `Photographs by ${config.businessName}`}
            </p>
          )}

          {footerCredit?.visible && (
            <PhotographerCreditLine
              credit={footerCredit}
              config={config}
              theme={theme}
              surfaceIsDark={theme.isDark}
              alignment={footerAlign}
            />
          )}

          {(resolvedFooterWebsiteUrl || safeFacebookUrl || safeMessengerUrl) && (
            <div className={`flex flex-wrap items-center gap-5 text-[13px] ${align.justify}`}>
              {resolvedFooterWebsiteUrl && (
                <a
                  href={resolvedFooterWebsiteUrl}
                  target={
                    footerBranding
                      ? footerBranding.websiteOpenInNewTab
                        ? '_blank'
                        : undefined
                      : '_blank'
                  }
                  rel="noopener noreferrer"
                  style={footerLinkColor ? { color: footerLinkColor } : undefined}
                  className="hover:underline underline-offset-4 transition-colors"
                >
                  Website
                </a>
              )}
              {safeFacebookUrl && (
                <a
                  href={safeFacebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={footerLinkColor ? { color: footerLinkColor } : undefined}
                  className="hover:underline underline-offset-4 transition-colors"
                >
                  Facebook
                </a>
              )}
              {safeMessengerUrl && (
                <a
                  href={safeMessengerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={footerLinkColor ? { color: footerLinkColor } : undefined}
                  className="hover:underline underline-offset-4 transition-colors"
                >
                  Messenger
                </a>
              )}
            </div>
          )}

          {showPlatformAttribution && (
            <div
              data-testid="gallery-platform-attribution"
              className={`pt-2 flex items-center gap-1.5 text-[12px] ${align.justify}`}
            >
              <span>Delivered with</span>
              <a
                href="/"
                style={{ color: theme.textPrimary }}
                className="inline-flex items-center gap-1 font-semibold hover:underline underline-offset-4"
              >
                <PiclayaMark size={14} tone={theme.isDark ? 'dark' : 'light'} decorative />
                <span>Piclaya</span>
              </a>
            </div>
          )}
        </div>
      </footer>
    );
  }

  // =========================================================================
  // PHASE 5B CUSTOM FOOTER RENDERER (Minimal / Signature / Split)
  // =========================================================================
  const branding = normalizeBrandingConfig(config);
  const surfaceColors = resolveFooterSurfaceColors(footer, theme);
  const adaptedFooterTheme: ResolvedGalleryTheme = {
    ...theme,
    isDark: surfaceColors.surfaceIsDark,
    textPrimary: surfaceColors.textPrimary,
    textMuted: surfaceColors.textMuted,
    borderSubtle: surfaceColors.dividerColor,
  };

  const hasCustomLogo = Boolean(branding.lightLogo?.url || branding.darkLogo?.url);
  const isPlaceholderPlatformName =
    !config.branding &&
    !hasCustomLogo &&
    (branding.businessName || '').trim().toLowerCase() === 'piclaya';
  const showFooterBrand = Boolean(
    branding.enabled && branding.showInFooter && !isPlaceholderPlatformName,
  );
  const footerBrandDisplay = showFooterBrand
    ? resolveEffectiveBrandDisplay(branding, surfaceColors.surfaceIsDark)
    : null;
  const footerCredit = resolvePhotographerCredit(branding, {
    surface: 'footer',
    surfaceShowsIdenticalName: Boolean(footerBrandDisplay?.showName),
  });

  const isSplitDesktop = footer.layout === 'split' && containerWidth >= 760;
  const effectiveAlign: BrandAlignment =
    footer.layout === 'split' ? 'left' : footer.appearance.alignment;
  const align = getAlignmentClasses(effectiveAlign);
  const closingAlign = getAlignmentClasses(
    footer.layout === 'split' ? 'left' : footer.closingMessage.alignment,
  );

  const visibleActions = resolveVisibleFooterActions(footer);
  const visibleSocials = resolveVisibleFooterSocialLinks(footer);
  const fallbackStudioName =
    (branding.businessName || config.businessName || '').trim().toLowerCase() === 'piclaya'
      ? ''
      : (branding.businessName || config.businessName || '').trim();
  const copyrightText = resolveFooterCopyrightText(footer.copyright, fallbackStudioName);

  const hasClosingContent =
    footer.closingMessage.enabled &&
    Boolean(footer.closingMessage.heading?.trim() || footer.closingMessage.body.trim()) &&
    !isRedundantPlatformAttributionText(footer.closingMessage.body);

  const verticalPadPx = getVerticalPaddingPx(
    footer.appearance.spacingPreset,
    footer.appearance.customSpacingPx,
    footer.layout,
  );
  const containerClass = getFooterWidthClass(footer.appearance.contentWidth);

  const isSerifHeading = getFontSpec(config.headingFont).category !== 'sans';
  const closingHeadingClass =
    footer.closingMessage.textSize === 'lg'
      ? isSerifHeading
        ? 'text-[26px] sm:text-[30px] leading-[1.2] font-normal'
        : 'text-[20px] sm:text-[22px] leading-[1.25] font-semibold tracking-[-0.02em]'
      : footer.closingMessage.textSize === 'sm'
        ? isSerifHeading
          ? 'text-[19px] sm:text-[21px] leading-[1.25] font-normal'
          : 'text-[15px] sm:text-[16px] leading-[1.3] font-semibold tracking-[-0.015em]'
        : isSerifHeading
          ? 'text-[22px] sm:text-[26px] leading-[1.22] font-normal'
          : 'text-[17px] sm:text-[19px] leading-[1.28] font-semibold tracking-[-0.015em]';

  const closingBodyClass =
    footer.closingMessage.textSize === 'lg'
      ? 'text-[15px] sm:text-[16px] leading-[1.75]'
      : footer.closingMessage.textSize === 'sm'
        ? 'text-[13px] leading-[1.65]'
        : 'text-[14px] sm:text-[14.5px] leading-[1.7]';

  const showInlineBackToTop =
    footer.backToTop.enabled && footer.backToTop.placement === 'footer';

  const renderActionButtons = (justifyClass: string, stackOnNarrow = false) => {
    if (visibleActions.length === 0) return null;
    const isNarrow = containerWidth < 460;

    return (
      <div
        data-testid="gallery-footer-actions"
        className={`flex flex-wrap items-center gap-3 ${justifyClass} ${
          isNarrow && stackOnNarrow ? 'w-full flex-col' : ''
        }`}
      >
        {visibleActions.map(({ config: btn, href, openInNewTab }) => {
          const colors = resolveFooterButtonColors(btn, surfaceColors, theme, branding);
          const cornerClass = getButtonCornerClass(btn.corner);
          const sizeClass = getButtonSizeClass(btn.size);
          const isMinimalText = btn.style === 'minimal-text';
          const isOutline = btn.style === 'outline';

          return (
            <a
              key={btn.id}
              href={href}
              target={openInNewTab ? '_blank' : undefined}
              rel={openInNewTab ? 'noopener noreferrer' : undefined}
              data-testid={`footer-action-btn-${btn.actionType}`}
              style={{
                backgroundColor: colors.backgroundColor,
                color: colors.color,
                borderColor: colors.borderColor,
              }}
              className={`inline-flex items-center justify-center gap-2 font-medium transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 max-w-full ${
                isMinimalText
                  ? 'min-h-[38px] px-1.5 py-1.5 text-[13.5px] underline-offset-4 hover:underline'
                  : `${sizeClass} ${cornerClass} ${
                      isOutline ? 'border hover:opacity-80' : 'hover:opacity-90'
                    } ${isNarrow && stackOnNarrow ? 'w-full' : ''}`
              }`}
            >
              {btn.showIcon && <FooterActionTypeIcon actionType={btn.actionType} sizePx={15} />}
              <span className="truncate">{btn.label}</span>
            </a>
          );
        })}
      </div>
    );
  };

  const renderAttribution = (justifyClass: string) => {
    if (!showPlatformAttribution) return null;
    return (
      <div
        data-testid="gallery-platform-attribution"
        style={{ color: surfaceColors.textMuted }}
        className={`flex items-center gap-1.5 text-[11.5px] opacity-85 ${justifyClass}`}
      >
        <span>Delivered with</span>
        <a
          href="/"
          style={{ color: surfaceColors.textPrimary }}
          className="inline-flex items-center gap-1 font-semibold hover:underline underline-offset-4"
        >
          <PiclayaMark
            size={13}
            tone={surfaceColors.surfaceIsDark ? 'dark' : 'light'}
            decorative
          />
          <span>Piclaya</span>
        </a>
      </div>
    );
  };

  const renderClosingBlock = (alignmentOverride?: BrandAlignment) => {
    if (!hasClosingContent) return null;
    const blockAlign = alignmentOverride ? getAlignmentClasses(alignmentOverride) : closingAlign;
    return (
      <div
        data-testid="gallery-footer-closing-message"
        className={`w-full ${getClosingMaxWidthClass(footer.closingMessage.maxWidth)} flex flex-col gap-2.5 ${blockAlign.items} ${blockAlign.text}`}
      >
        {footer.closingMessage.heading && (
          <h3
            data-testid="gallery-footer-closing-heading"
            style={{
              color: surfaceColors.textPrimary,
              fontFamily: headingFontFamily,
            }}
            className={`${closingHeadingClass} break-words max-w-full`}
          >
            {footer.closingMessage.heading}
          </h3>
        )}
        {footer.closingMessage.body && (
          <p
            data-testid="gallery-footer-closing-body"
            style={{
              color: surfaceColors.textMuted,
              fontFamily: bodyFontFamily,
            }}
            className={`${closingBodyClass} whitespace-pre-line break-words max-w-full`}
          >
            {footer.closingMessage.body}
          </p>
        )}
      </div>
    );
  };

  return (
    <>
      <footer
        data-testid="gallery-footer"
        data-footer-mode="studio"
        data-footer-layout={footer.layout}
        data-footer-surface={surfaceColors.surfaceIsDark ? 'dark' : 'light'}
        onClickCapture={handleFooterClickCapture}
        style={{
          backgroundColor: surfaceColors.backgroundColor,
          color: surfaceColors.textMuted,
          fontFamily: bodyFontFamily,
          fontSize: studioBodyFontSize,
          borderColor:
            footer.appearance.dividerStyle === 'thin' ? surfaceColors.dividerColor : 'transparent',
          paddingTop: `${verticalPadPx}px`,
          paddingBottom: `calc(${verticalPadPx}px + env(safe-area-inset-bottom, 0px))`,
        }}
        className={`w-full transition-colors duration-200 ${
          footer.appearance.dividerStyle === 'thin' ? 'border-t' : ''
        }`}
      >
        <div className={containerClass}>
          {/* Optional Short Centered Divider */}
          {footer.appearance.dividerStyle === 'short-centered' && (
            <div className="flex justify-center mb-8" aria-hidden="true">
              <span
                className="block h-px w-16"
                style={{ backgroundColor: surfaceColors.dividerColor }}
              />
            </div>
          )}

          {/* LAYOUT 1: MINIMAL */}
          {footer.layout === 'minimal' && (
            <div className={`flex flex-col ${align.items} ${align.text} gap-4`}>
              {showFooterBrand && (
                <GalleryBrandMark
                  branding={branding}
                  config={config}
                  theme={adaptedFooterTheme}
                  surfaceIsDark={surfaceColors.surfaceIsDark}
                  location="footer"
                  alignment={effectiveAlign}
                  containerWidth={containerWidth}
                  showTagline={false}
                />
              )}

              {hasClosingContent && renderClosingBlock(effectiveAlign)}

              {visibleActions.length > 0 && (
                <div className="pt-0.5 w-full">{renderActionButtons(align.justify, true)}</div>
              )}

              {visibleSocials.length > 0 && (
                <FooterSocialLinksRow
                  links={visibleSocials}
                  iconStyle={footer.social.iconStyle}
                  iconSize={footer.social.iconSize}
                  surfaceColors={surfaceColors}
                  justifyClass={align.justify}
                />
              )}

              {footerCredit.visible && (
                <PhotographerCreditLine
                  credit={footerCredit}
                  config={config}
                  theme={adaptedFooterTheme}
                  surfaceIsDark={surfaceColors.surfaceIsDark}
                  alignment={effectiveAlign}
                />
              )}

              {(copyrightText || showInlineBackToTop || showPlatformAttribution) && (
                <div className={`pt-2 flex flex-col ${align.items} gap-2.5 w-full`}>
                  {copyrightText && (
                    <p
                      data-testid="gallery-footer-copyright"
                      style={{ color: surfaceColors.textMuted }}
                      className="text-[12px] leading-relaxed break-words max-w-full"
                    >
                      {copyrightText}
                    </p>
                  )}
                  {showInlineBackToTop && (
                    <BackToTopButton
                      config={footer.backToTop}
                      surfaceColors={surfaceColors}
                      onClick={handleScrollToTop}
                    />
                  )}
                  {renderAttribution(align.justify)}
                </div>
              )}
            </div>
          )}

          {/* LAYOUT 2: SIGNATURE */}
          {footer.layout === 'signature' && (
            <div className={`flex flex-col ${align.items} ${align.text} gap-6`}>
              {(showFooterBrand || footerCredit.visible) && (
                <div className={`flex flex-col ${align.items} gap-2 max-w-full`}>
                  {showFooterBrand && (
                    <GalleryBrandMark
                      branding={branding}
                      config={config}
                      theme={adaptedFooterTheme}
                      surfaceIsDark={surfaceColors.surfaceIsDark}
                      location="footer"
                      alignment={effectiveAlign}
                      containerWidth={containerWidth}
                      showTagline
                    />
                  )}
                  {footerCredit.visible && (
                    <PhotographerCreditLine
                      credit={footerCredit}
                      config={config}
                      theme={adaptedFooterTheme}
                      surfaceIsDark={surfaceColors.surfaceIsDark}
                      alignment={effectiveAlign}
                    />
                  )}
                </div>
              )}

              {hasClosingContent && renderClosingBlock()}

              {visibleActions.length > 0 && (
                <div className="pt-1 w-full">{renderActionButtons(align.justify, true)}</div>
              )}

              {visibleSocials.length > 0 && (
                <div className="pt-1 w-full">
                  <FooterSocialLinksRow
                    links={visibleSocials}
                    iconStyle={footer.social.iconStyle}
                    iconSize={footer.social.iconSize}
                    surfaceColors={surfaceColors}
                    justifyClass={align.justify}
                  />
                </div>
              )}

              {(copyrightText || showInlineBackToTop || showPlatformAttribution) && (
                <div
                  style={{ borderColor: surfaceColors.dividerColor }}
                  className={`w-full pt-6 mt-1 border-t flex flex-col ${align.items} gap-3`}
                >
                  {showInlineBackToTop && (
                    <BackToTopButton
                      config={footer.backToTop}
                      surfaceColors={surfaceColors}
                      onClick={handleScrollToTop}
                    />
                  )}
                  {copyrightText && (
                    <p
                      data-testid="gallery-footer-copyright"
                      style={{ color: surfaceColors.textMuted }}
                      className="text-[12px] leading-relaxed break-words max-w-full"
                    >
                      {copyrightText}
                    </p>
                  )}
                  {renderAttribution(align.justify)}
                </div>
              )}
            </div>
          )}

          {/* LAYOUT 3: SPLIT (Two-column desktop, stacked mobile/tablet) */}
          {footer.layout === 'split' && (
            <div className="flex flex-col gap-8">
              <div
                className={
                  isSplitDesktop
                    ? 'grid grid-cols-12 gap-10 items-start'
                    : 'flex flex-col items-start gap-6'
                }
              >
                {/* Left Column: Studio Identity + Closing Message */}
                <div
                  className={
                    isSplitDesktop
                      ? 'col-span-7 flex flex-col items-start text-left gap-4 min-w-0'
                      : 'w-full flex flex-col items-start text-left gap-4 min-w-0'
                  }
                >
                  {showFooterBrand && (
                    <GalleryBrandMark
                      branding={branding}
                      config={config}
                      theme={adaptedFooterTheme}
                      surfaceIsDark={surfaceColors.surfaceIsDark}
                      location="footer"
                      alignment="left"
                      containerWidth={containerWidth}
                      showTagline
                    />
                  )}
                  {footerCredit.visible && (
                    <PhotographerCreditLine
                      credit={footerCredit}
                      config={config}
                      theme={adaptedFooterTheme}
                      surfaceIsDark={surfaceColors.surfaceIsDark}
                      alignment="left"
                    />
                  )}
                  {hasClosingContent && renderClosingBlock('left')}
                </div>

                {/* Right Column: Action Buttons + Social Icons */}
                <div
                  className={
                    isSplitDesktop
                      ? 'col-span-5 flex flex-col items-end text-right gap-4 min-w-0'
                      : 'w-full flex flex-col items-start text-left gap-4 min-w-0'
                  }
                >
                  {visibleActions.length > 0 &&
                    renderActionButtons(
                      isSplitDesktop ? 'justify-end' : 'justify-start',
                      !isSplitDesktop,
                    )}
                  {visibleSocials.length > 0 && (
                    <FooterSocialLinksRow
                      links={visibleSocials}
                      iconStyle={footer.social.iconStyle}
                      iconSize={footer.social.iconSize}
                      surfaceColors={surfaceColors}
                      justifyClass={isSplitDesktop ? 'justify-end' : 'justify-start'}
                    />
                  )}
                </div>
              </div>

              {/* Bottom Bar: Copyright, Inline Back to Top, Single Piclaya Attribution */}
              {(copyrightText || showInlineBackToTop || showPlatformAttribution) && (
                <div
                  style={{ borderColor: surfaceColors.dividerColor }}
                  className={`pt-6 border-t flex ${
                    isSplitDesktop
                      ? 'flex-row items-center justify-between gap-4'
                      : 'flex-col items-start gap-3'
                  }`}
                >
                  <div className="flex flex-col gap-1.5 min-w-0">
                    {copyrightText && (
                      <p
                        data-testid="gallery-footer-copyright"
                        style={{ color: surfaceColors.textMuted }}
                        className="text-[12px] leading-relaxed break-words"
                      >
                        {copyrightText}
                      </p>
                    )}
                    {renderAttribution('justify-start')}
                  </div>
                  {showInlineBackToTop && (
                    <div className="shrink-0">
                      <BackToTopButton
                        config={footer.backToTop}
                        surfaceColors={surfaceColors}
                        onClick={handleScrollToTop}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </footer>

      {/* Floating Bottom-Right Back to Top (only after meaningful scroll; hidden in Lightbox/Slideshow) */}
      {floatingEnabled && showFloatingBackToTop && !isViewerOverlayOpen && (
        <div
          className={
            isPreview
              ? 'sticky bottom-5 z-30 flex justify-end px-4 pointer-events-none h-0 overflow-visible'
              : 'fixed z-30 pointer-events-none transition-all duration-200'
          }
          style={
            !isPreview
              ? {
                  bottom: `calc(${hasFloatingSelectionBar ? '92px' : '24px'} + env(safe-area-inset-bottom, 0px))`,
                  right: 'calc(1.25rem + env(safe-area-inset-right, 0px))',
                }
              : undefined
          }
        >
          <div className={isPreview ? 'pointer-events-auto -translate-y-12' : 'pointer-events-auto'}>
            <BackToTopButton
              config={footer.backToTop}
              surfaceColors={surfaceColors}
              onClick={handleScrollToTop}
              floating
            />
          </div>
        </div>
      )}
    </>
  );
}
