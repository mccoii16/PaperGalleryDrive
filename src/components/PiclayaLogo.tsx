import React from 'react';

export interface PiclayaLogoProps {
  /** 'full' = symbol + wordmark, 'symbol' = standalone icon mark */
  variant?: 'full' | 'symbol';
  /** 'light' = purple mark + dark wordmark, 'dark' = white mark + white wordmark, 'purple-on-dark' = purple mark + white wordmark */
  tone?: 'light' | 'dark' | 'purple-on-dark';
  /** Height size preset */
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: { icon: 24, text: 'text-[17px]' },
  md: { icon: 30, text: 'text-[21px]' },
  lg: { icon: 36, text: 'text-[25px]' },
} as const;

/**
 * Custom geometric Piclaya brand logo:
 * Two overlapping photographic frames whose bold negative space constructs the letter "P".
 */
export function PiclayaLogo({
  variant = 'full',
  tone = 'light',
  size = 'md',
  className = '',
}: PiclayaLogoProps) {
  const { icon, text } = SIZE_MAP[size];
  const isWhiteMark = tone === 'dark';
  const symbolStroke = isWhiteMark ? '#FFFFFF' : '#7020F8';
  const backFrameStroke = isWhiteMark ? 'rgba(255,255,255,0.55)' : '#7020F8';
  const wordmarkColor = tone === 'light' ? 'text-[#111114]' : 'text-white';

  return (
    <span
      className={`inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0 ${className}`}
    >
      <svg
        width={icon}
        height={icon}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden={variant === 'full' ? true : undefined}
        role={variant === 'symbol' ? 'img' : undefined}
        aria-label={variant === 'symbol' ? 'Piclaya' : undefined}
        className="shrink-0"
      >
        {/* Back photographic frame forming the lower-left P stem extension */}
        <path
          d="M5.75 15.2C5.75 13.4327 7.18269 12 8.95 12H12.5V24.6C12.5 26.3673 13.9327 27.8 15.7 27.8H19.4V28.3C19.4 29.7912 18.1912 31 16.7 31H8.95C7.18269 31 5.75 29.5673 5.75 27.8V15.2Z"
          stroke={backFrameStroke}
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        {/* Stem connector that resolves the geometric P leg cleanly */}
        <path
          d="M5.75 27.8V32.25"
          stroke={symbolStroke}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        {/* Front overlapping photographic frame forming the upper-right P bowl */}
        <rect
          x="12.6"
          y="5.6"
          width="17.8"
          height="16.8"
          rx="4.2"
          stroke={symbolStroke}
          strokeWidth="3.3"
        />
        {/* Inner optical crop corner detail reinforcing photography frame silhouette */}
        <rect
          x="17.4"
          y="10.4"
          width="8.2"
          height="7.2"
          rx="1.6"
          fill={symbolStroke}
          fillOpacity={isWhiteMark ? '0.22' : '0.16'}
        />
      </svg>

      {variant === 'full' && (
        <span
          className={`font-sans font-bold tracking-[-0.04em] leading-none ${text} ${wordmarkColor}`}
        >
          Piclaya
        </span>
      )}
    </span>
  );
}
