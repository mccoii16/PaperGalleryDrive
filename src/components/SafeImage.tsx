import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Camera } from 'lucide-react';

interface SafeImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  fallbackSrc?: string;
  alt: string;
  fallbackLabel?: string;
  containerClassName?: string;
}

export function SafeImage({
  src,
  fallbackSrc,
  alt,
  fallbackLabel,
  className = '',
  containerClassName = '',
  style,
  decoding = 'async',
  onLoad,
  onError,
  ...rest
}: SafeImageProps) {
  const [activeSrc, setActiveSrc] = useState(src);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setActiveSrc(src);
    setFailed(false);
    setLoaded(false);
  }, [src]);

  useLayoutEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [activeSrc]);

  if (!activeSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F2F2F6] dark:bg-[#1D1D24] text-[#64646E] p-4 text-center ${containerClassName} ${className}`}
        role="img"
        aria-label={alt}
      >
        <Camera className="w-5 h-5 mb-2 opacity-60" strokeWidth={1.5} aria-hidden="true" />
        <span className="text-xs font-medium text-[#64646E] dark:text-[#A1A1AE] line-clamp-2 max-w-[180px]">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      ref={imgRef}
      src={activeSrc}
      alt={alt}
      decoding={decoding}
      referrerPolicy="no-referrer"
      onLoad={(e) => {
        setLoaded(true);
        onLoad?.(e);
      }}
      onError={(e) => {
        if (fallbackSrc && activeSrc !== fallbackSrc) {
          setActiveSrc(fallbackSrc);
          setLoaded(false);
          return;
        }
        setFailed(true);
        onError?.(e);
      }}
      className={`transition-opacity duration-150 ${loaded ? 'opacity-100' : 'opacity-0'} ${className}`}
      style={style}
      {...rest}
    />
  );
}

interface PhotostripFrameProps {
  frames: string[];
  caption?: string;
  alt: string;
  brandName?: string;
  compact?: boolean;
  className?: string;
}

/**
 * Renders an authentic vertical 2x6 photobooth strip (1:3 aspect ratio) with zero cropping.
 */
export function PhotostripFrame({
  frames,
  caption,
  alt,
  brandName = 'Paper Dreams Cebu',
  compact = false,
  className = '',
}: PhotostripFrameProps) {
  const displayFrames = frames.slice(0, 3);
  return (
    <div
      className={`w-full aspect-[1/3] bg-[#FCF8F2] text-[#201D1A] border border-[#201D1A]/14 shadow-sm flex flex-col justify-between select-none ${
        compact ? 'p-2 gap-1.5' : 'p-3 gap-2'
      } ${className}`}
      aria-label={alt}
    >
      <div className={`flex-1 flex flex-col ${compact ? 'gap-1.5' : 'gap-2'} min-h-0`}>
        {displayFrames.map((frameUrl, idx) => (
          <div key={`${frameUrl}-${idx}`} className="flex-1 overflow-hidden bg-[#E6DDD0] relative min-h-0">
            <SafeImage
              src={frameUrl}
              alt={`${alt} — frame ${idx + 1}`}
              loading="lazy"
              className="w-full h-full object-cover object-center"
            />
          </div>
        ))}
      </div>
      <div className={`text-center ${compact ? 'pt-1 pb-0.5' : 'pt-2 pb-1'} border-t border-[#201D1A]/10`}>
        <p
          className={`font-editorial tracking-wide text-[#201D1A] truncate ${
            compact ? 'text-[11px]' : 'text-sm'
          }`}
        >
          {caption || 'Keepsake Strip'}
        </p>
        <p className="text-[9px] tracking-[0.14em] text-[#554F47] truncate mt-0.5">{brandName}</p>
      </div>
    </div>
  );
}
