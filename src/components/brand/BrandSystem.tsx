import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Heart,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  QrCode,
  Settings,
  Share2,
  X,
} from 'lucide-react';
import {
  PICLAYA_BRAND_NAME,
  resolveMarkAsset,
  type BrandMarkResolution,
  type BrandTone,
} from '../../lib/brandAssets';

export interface PiclayaMarkProps {
  tone?: BrandTone;
  size?: number;
  resolution?: BrandMarkResolution;
  decorative?: boolean;
  alt?: string;
  className?: string;
}

/**
 * Fallback crisp vector matching the exact official interlocking-frames Piclaya symbol.
 * Rendered only if the PNG mark fails to load.
 */
export function PiclayaMarkFallbackSvg({
  tone = 'light',
  size = 24,
  decorative = false,
  className = '',
}: {
  tone?: BrandTone;
  size?: number;
  decorative?: boolean;
  className?: string;
}) {
  const stroke =
    tone === 'white'
      ? '#FFFFFF'
      : tone === 'black'
        ? '#111114'
        : tone === 'dark' || tone === 'purple-on-dark'
          ? '#B794FF'
          : '#7020F8';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden={decorative ? true : undefined}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : PICLAYA_BRAND_NAME}
      className={`shrink-0 ${className}`}
    >
      <rect x="6" y="6" width="35" height="35" rx="3.5" stroke={stroke} strokeWidth="5.5" />
      <rect x="23" y="23" width="35" height="35" rx="9" stroke={stroke} strokeWidth="5.5" />
    </svg>
  );
}

/**
 * Standalone official Piclaya brand mark using the uploaded transparent PNG assets.
 * Automatically picks the right resolution (128px for UI icons, 512px for hero/cards).
 */
export function PiclayaMark({
  tone = 'light',
  size = 24,
  resolution,
  decorative = false,
  alt = PICLAYA_BRAND_NAME,
  className = '',
}: PiclayaMarkProps) {
  const [errored, setErrored] = useState(false);
  const effectiveResolution: BrandMarkResolution =
    resolution ?? (size > 64 ? 512 : 128);
  const src = resolveMarkAsset(tone, effectiveResolution);

  if (errored) {
    return (
      <PiclayaMarkFallbackSvg
        tone={tone}
        size={size}
        decorative={decorative}
        className={className}
      />
    );
  }

  return (
    <img
      src={src}
      alt={decorative ? '' : alt}
      aria-hidden={decorative ? true : undefined}
      width={size}
      height={size}
      decoding="async"
      onError={() => setErrored(true)}
      style={{ width: size, height: size }}
      className={`object-contain shrink-0 select-none ${className}`}
    />
  );
}

export interface BrandIconProps {
  tone?: BrandTone;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  decorative?: boolean;
  className?: string;
}

const BRAND_ICON_PX = {
  xs: 14,
  sm: 18,
  md: 24,
  lg: 32,
} as const;

export function BrandIcon({
  tone = 'light',
  size = 'md',
  decorative = true,
  className = '',
}: BrandIconProps) {
  return (
    <PiclayaMark
      tone={tone}
      size={BRAND_ICON_PX[size]}
      decorative={decorative}
      className={className}
    />
  );
}

export type GalleryActionName =
  | 'play'
  | 'pause'
  | 'prev'
  | 'next'
  | 'fullscreen'
  | 'exit-fullscreen'
  | 'settings'
  | 'close'
  | 'favorite'
  | 'download'
  | 'share'
  | 'qr';

export interface GalleryActionIconProps {
  name: GalleryActionName;
  size?: number;
  filled?: boolean;
  color?: string;
  strokeWidth?: number;
  className?: string;
}

/**
 * Centralized crisp SVG icon wrapper for gallery and slideshow controls.
 * Avoids emoji icons and enforces uniform stroke weight and accessibility attributes.
 */
export function GalleryActionIcon({
  name,
  size = 18,
  filled = false,
  color,
  strokeWidth = 1.75,
  className = '',
}: GalleryActionIconProps) {
  const commonProps = {
    width: size,
    height: size,
    strokeWidth,
    'aria-hidden': true as const,
    className: `shrink-0 ${className}`,
    ...(color ? { stroke: color } : {}),
  };

  switch (name) {
    case 'play':
      return <Play {...commonProps} fill={filled ? color || 'currentColor' : 'none'} />;
    case 'pause':
      return <Pause {...commonProps} fill={filled ? color || 'currentColor' : 'none'} />;
    case 'prev':
      return <ChevronLeft {...commonProps} />;
    case 'next':
      return <ChevronRight {...commonProps} />;
    case 'fullscreen':
      return <Maximize2 {...commonProps} />;
    case 'exit-fullscreen':
      return <Minimize2 {...commonProps} />;
    case 'settings':
      return <Settings {...commonProps} />;
    case 'close':
      return <X {...commonProps} />;
    case 'favorite':
      return <Heart {...commonProps} fill={filled ? color || 'currentColor' : 'none'} />;
    case 'download':
      return <Download {...commonProps} />;
    case 'share':
      return <Share2 {...commonProps} />;
    case 'qr':
      return <QrCode {...commonProps} />;
  }
}

export interface BrandLoadingIndicatorProps {
  label?: string;
  tone?: 'light' | 'dark';
  fullScreen?: boolean;
  className?: string;
}

/**
 * Branded loading indicator using the official Piclaya mark and understated progress pulse.
 */
export function BrandLoadingIndicator({
  label = 'Loading…',
  tone = 'light',
  fullScreen = false,
  className = '',
}: BrandLoadingIndicatorProps) {
  const isDark = tone === 'dark';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-4 text-center ${
        fullScreen
          ? isDark
            ? 'min-h-screen bg-[#111216] text-[#F4F4F8] p-8'
            : 'min-h-screen bg-white text-[#111114] p-8'
          : 'py-10 px-6'
      } ${className}`}
    >
      <div className="relative flex items-center justify-center">
        <PiclayaMark
          tone={isDark ? 'dark' : 'light'}
          size={36}
          decorative
          className="animate-pulse"
        />
      </div>
      <div className="space-y-2.5">
        <p
          className={`text-[14px] font-medium tracking-[-0.01em] ${
            isDark ? 'text-[#E4E4EE]' : 'text-[#111114]'
          }`}
        >
          {label}
        </p>
        <div
          className={`w-32 h-[2px] mx-auto rounded-full overflow-hidden ${
            isDark ? 'bg-white/12' : 'bg-[#E8E8EE]'
          }`}
        >
          <div
            className={`w-1/2 h-full rounded-full animate-pulse ${
              isDark ? 'bg-[#B794FF]' : 'bg-[#7020F8]'
            }`}
          />
        </div>
      </div>
    </div>
  );
}
