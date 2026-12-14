import React, { useState } from 'react';
import {
  PICLAYA_BRAND_NAME,
  resolveLogoAsset,
  type BrandTone,
} from '../lib/brandAssets';
import { PiclayaMark, PiclayaMarkFallbackSvg } from './brand/BrandSystem';

export interface PiclayaLogoProps {
  /** 'full' = horizontal official logo (mark + wordmark), 'symbol' = standalone mark */
  variant?: 'full' | 'symbol';
  /**
   * 'light' = purple mark + dark wordmark (for light backgrounds)
   * 'dark' | 'purple-on-dark' = lavender mark + white wordmark (for dark backgrounds)
   * 'white' = all-white mark + white wordmark (for photography overlays / dark surfaces)
   * 'black' = all-black monochrome mark + wordmark (for print / light monochrome)
   */
  tone?: BrandTone;
  /** Height size preset preserving the exact natural aspect ratio of uploaded assets */
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const HEIGHT_PX = {
  xs: { full: 20, symbol: 18 },
  sm: { full: 24, symbol: 24 },
  md: { full: 28, symbol: 28 },
  lg: { full: 34, symbol: 34 },
  xl: { full: 42, symbol: 42 },
} as const;

const FALLBACK_TEXT = {
  xs: 'text-[15px]',
  sm: 'text-[17px]',
  md: 'text-[20px]',
  lg: 'text-[24px]',
  xl: 'text-[28px]',
} as const;

/**
 * Centralized official Piclaya brand logo component backed by the uploaded transparent PNG assets.
 * Preserves natural aspect ratios without stretching, recoloring, or distortion.
 */
export function PiclayaLogo({
  variant = 'full',
  tone = 'light',
  size = 'md',
  className = '',
}: PiclayaLogoProps) {
  const [logoError, setLogoError] = useState(false);
  const heights = HEIGHT_PX[size];

  if (variant === 'symbol') {
    return (
      <PiclayaMark
        tone={tone}
        size={heights.symbol}
        className={className}
      />
    );
  }

  const src = resolveLogoAsset(tone);
  const wordmarkColor =
    tone === 'light' || tone === 'black' ? 'text-[#111114]' : 'text-white';

  if (logoError) {
    return (
      <span
        className={`inline-flex items-center gap-2 select-none whitespace-nowrap shrink-0 ${className}`}
      >
        <PiclayaMarkFallbackSvg tone={tone} size={heights.symbol} decorative />
        <span
          className={`font-sans font-bold tracking-[-0.04em] leading-none ${FALLBACK_TEXT[size]} ${wordmarkColor}`}
        >
          {PICLAYA_BRAND_NAME}
        </span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center select-none whitespace-nowrap shrink-0 ${className}`}
    >
      <img
        src={src}
        alt={PICLAYA_BRAND_NAME}
        decoding="async"
        onError={() => setLogoError(true)}
        style={{ height: heights.full, width: 'auto' }}
        className="block w-auto object-contain select-none"
      />
    </span>
  );
}

export { PiclayaMark, BrandIcon, GalleryActionIcon, BrandLoadingIndicator } from './brand/BrandSystem';
