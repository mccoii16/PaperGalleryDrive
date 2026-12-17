import React, { useEffect, useState } from 'react';
import type {
  BrandAlignment,
  GalleryBrandingConfig,
  GalleryDesignConfig,
} from '../../types/gallery';
import {
  resolveEffectiveBrandDisplay,
  resolveLogoDimensionsPx,
  type ResolvedPhotographerCredit,
} from '../../utils/brandingEngine';
import { resolveGalleryFontFamily } from '../../utils/galleryDesignStudio';
import { getFontSpec } from '../../utils/galleryFonts';
import type { ResolvedGalleryTheme } from '../../utils/galleryGridUtils';

interface GalleryBrandMarkProps {
  branding: GalleryBrandingConfig;
  config: GalleryDesignConfig;
  theme: ResolvedGalleryTheme;
  surfaceIsDark: boolean;
  location: 'nav' | 'cover' | 'footer';
  alignment?: BrandAlignment;
  containerWidth: number;
  showTagline?: boolean;
  textShadow?: string;
}

/**
 * Reusable, accessible Photographer Brand Identity component rendered across
 * client-facing gallery surfaces (Navigation, Cover, Footer).
 *
 * Guarantees:
 * - Automatically selects Light/Dark logo variant based on surface polarity (or manual override).
 * - Preserves original aspect ratio & transparency without cropping or distortion.
 * - Falls back cleanly to business name if logo is missing or fails to load (never broken images).
 * - Wraps logo/name in a validated external link with rel="noopener noreferrer" when enabled.
 */
export function GalleryBrandMark({
  branding,
  config,
  theme,
  surfaceIsDark,
  location,
  alignment = 'left',
  containerWidth,
  showTagline = false,
  textShadow,
}: GalleryBrandMarkProps) {
  const [logoFailed, setLogoFailed] = useState(false);

  const resolvedPreview = resolveEffectiveBrandDisplay(branding, surfaceIsDark, false);
  const logoUrlKey = resolvedPreview.logo?.url || '';

  useEffect(() => {
    setLogoFailed(false);
  }, [logoUrlKey]);

  const display = resolveEffectiveBrandDisplay(branding, surfaceIsDark, logoFailed);
  if (!display.showLogo && !display.showName) {
    return null;
  }

  const dims = resolveLogoDimensionsPx(branding, containerWidth, location);
  const headingFont = resolveGalleryFontFamily(config.headingFont);
  const bodyFont = resolveGalleryFontFamily(config.bodyFont);
  const isSerif = getFontSpec(config.headingFont).category !== 'sans';

  const inkColor =
    location === 'cover'
      ? surfaceIsDark
        ? '#FFFFFF'
        : theme.textPrimary
      : theme.textPrimary;
  const mutedColor =
    location === 'cover'
      ? surfaceIsDark
        ? 'rgba(255, 255, 255, 0.78)'
        : theme.textMuted
      : theme.textMuted;

  const isNav = location === 'nav';
  const isStacked = !isNav && display.showLogo && display.showName;

  const alignItemsClass =
    alignment === 'center'
      ? 'items-center text-center'
      : alignment === 'right'
        ? 'items-end text-right'
        : 'items-start text-left';

  const justifyClass =
    alignment === 'center'
      ? 'justify-center'
      : alignment === 'right'
        ? 'justify-end'
        : 'justify-start';

  const nameSizeClass = isNav
    ? isSerif
      ? 'text-[17px] sm:text-[19px] font-medium tracking-[-0.01em]'
      : 'text-[14px] sm:text-[15.5px] font-semibold tracking-[-0.02em]'
    : location === 'cover'
      ? isSerif
        ? 'text-[17px] sm:text-[19px] font-medium tracking-[0.04em]'
        : 'text-[13px] sm:text-[14px] font-semibold tracking-[0.14em] uppercase'
      : isSerif
        ? 'text-[19px] sm:text-[21px] font-medium tracking-[-0.01em]'
        : 'text-[15px] sm:text-[16px] font-semibold tracking-[-0.015em]';

  const innerContent = (
    <span
      className={
        isStacked
          ? `inline-flex flex-col gap-1.5 max-w-full ${alignItemsClass}`
          : `inline-flex items-center gap-2.5 min-w-0 max-w-full ${justifyClass}`
      }
    >
      {display.showLogo && display.logo && (
        <img
          src={display.logo.url}
          alt={display.businessName || 'Photographer studio logo'}
          data-testid={`gallery-brand-logo-${location}`}
          data-logo-surface={surfaceIsDark ? 'dark' : 'light'}
          onError={() => setLogoFailed(true)}
          style={{
            maxWidth: `${dims.maxWidthPx}px`,
            maxHeight: `${dims.maxHeightPx}px`,
            width: 'auto',
            height: 'auto',
          }}
          className="object-contain shrink-0 block select-none"
        />
      )}

      {display.showName && (
        <span
          data-testid={`gallery-brand-name-${location}`}
          style={{
            color: inkColor,
            fontFamily: headingFont,
            textShadow,
          }}
          className={`${nameSizeClass} leading-tight ${
            isNav ? 'truncate max-w-full' : 'break-words max-w-full'
          }`}
        >
          {display.businessName}
        </span>
      )}
    </span>
  );

  const linkedOrStatic = display.href ? (
    <a
      href={display.href}
      target={display.openInNewTab ? '_blank' : undefined}
      rel={display.openInNewTab ? 'noopener noreferrer' : undefined}
      aria-label={
        display.businessName
          ? `Visit ${display.businessName} website`
          : 'Visit photographer website'
      }
      data-testid={`gallery-brand-link-${location}`}
      className="inline-flex min-w-0 max-w-full hover:opacity-85 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 rounded-xs"
    >
      {innerContent}
    </a>
  ) : (
    innerContent
  );

  if (showTagline && display.tagline && !isNav) {
    return (
      <div
        data-testid={`gallery-brand-${location}`}
        className={`flex flex-col gap-1.5 max-w-full ${alignItemsClass}`}
      >
        {linkedOrStatic}
        <p
          data-testid={`gallery-brand-tagline-${location}`}
          style={{
            color: mutedColor,
            fontFamily: bodyFont,
            textShadow,
          }}
          className="text-[12.5px] sm:text-[13px] leading-relaxed tracking-[0.02em] max-w-[460px] break-words"
        >
          {display.tagline}
        </p>
      </div>
    );
  }

  return (
    <div
      data-testid={`gallery-brand-${location}`}
      className={`inline-flex min-w-0 max-w-full ${justifyClass}`}
    >
      {linkedOrStatic}
    </div>
  );
}

interface PhotographerCreditLineProps {
  credit: ResolvedPhotographerCredit;
  config: GalleryDesignConfig;
  theme: ResolvedGalleryTheme;
  surfaceIsDark: boolean;
  alignment?: BrandAlignment;
  textShadow?: string;
  className?: string;
}

export function PhotographerCreditLine({
  credit,
  config,
  theme,
  surfaceIsDark,
  alignment = 'center',
  textShadow,
  className = '',
}: PhotographerCreditLineProps) {
  if (!credit.visible || !credit.fullText) return null;

  const bodyFont = resolveGalleryFontFamily(config.bodyFont);
  const textColor = surfaceIsDark ? 'rgba(255, 255, 255, 0.8)' : theme.textMuted;
  const nameColor =
    credit.href && !surfaceIsDark
      ? theme.linkAccent || theme.textPrimary
      : surfaceIsDark
        ? '#FFFFFF'
        : theme.textPrimary;

  const alignClass =
    alignment === 'left'
      ? 'text-left justify-start'
      : alignment === 'right'
        ? 'text-right justify-end'
        : 'text-center justify-center';

  return (
    <p
      data-testid={`photographer-credit-${credit.placement}`}
      style={{
        color: textColor,
        fontFamily: bodyFont,
        textShadow,
      }}
      className={`text-[12.5px] sm:text-[13px] leading-relaxed tracking-[0.02em] flex flex-wrap items-center gap-x-1 ${alignClass} ${className}`}
    >
      {credit.prefix && <span>{credit.prefix} </span>}
      {credit.href ? (
        <a
          href={credit.href}
          target={credit.openInNewTab ? '_blank' : undefined}
          rel={credit.openInNewTab ? 'noopener noreferrer' : undefined}
          style={{ color: nameColor }}
          className="font-medium underline-offset-4 hover:underline transition-colors"
        >
          {credit.name}
        </a>
      ) : (
        <span style={{ color: nameColor }} className="font-medium">
          {credit.name}
        </span>
      )}
    </p>
  );
}
