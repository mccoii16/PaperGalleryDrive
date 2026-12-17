import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Camera, RotateCw } from 'lucide-react';

interface SafeImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  fallbackSrc?: string;
  alt: string;
  fallbackLabel?: string;
  containerClassName?: string;
  /** Allow guests to retry an individual failed image without reloading the gallery (default: true). */
  allowRetry?: boolean;
}

const MAX_MANUAL_RETRIES = 3;

function appendRetryParam(url: string, attempt: number): string {
  if (attempt <= 0) return url;
  // Only append cache-busting query param to same-origin API routes; never mutate signed/external URLs
  if (!url.startsWith('/api/')) return url;
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}_r=${attempt}`;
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
  allowRetry = true,
  onLoad,
  onError,
  ...rest
}: SafeImageProps) {
  const [activeSrc, setActiveSrc] = useState(src);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const autoRetriedOnlineRef = useRef(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setActiveSrc(src);
    setFailed(false);
    setLoaded(false);
    setRetryCount(0);
    autoRetriedOnlineRef.current = false;
  }, [src]);

  useLayoutEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [activeSrc, retryCount]);

  const handleManualRetry = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      if (!src || retryCount >= MAX_MANUAL_RETRIES) return;
      const nextAttempt = retryCount + 1;
      setRetryCount(nextAttempt);
      setFailed(false);
      setLoaded(false);
      setActiveSrc(appendRetryParam(src, nextAttempt));
    },
    [src, retryCount],
  );

  // Automatically recover failed images ONCE when a mobile browser regains connectivity
  useEffect(() => {
    if (!failed || !src || autoRetriedOnlineRef.current) return;
    const handleOnline = () => {
      if (autoRetriedOnlineRef.current) return;
      autoRetriedOnlineRef.current = true;
      setFailed(false);
      setLoaded(false);
      setRetryCount((prev) => {
        const next = prev + 1;
        setActiveSrc(appendRetryParam(src, next));
        return next;
      });
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [failed, src]);

  if (!activeSrc || failed) {
    const canRetry = allowRetry && Boolean(src) && retryCount < MAX_MANUAL_RETRIES;
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F2F2F6] dark:bg-[#1D1D24] text-[#64646E] p-3 text-center ${containerClassName} ${className}`}
        role="img"
        aria-label={alt}
      >
        <Camera className="w-5 h-5 mb-1.5 opacity-60 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        <span className="text-[11px] font-medium text-[#64646E] dark:text-[#A1A1AE] line-clamp-2 max-w-[160px]">
          {fallbackLabel || 'Image unavailable'}
        </span>
        {canRetry && (
          <button
            type="button"
            onClick={handleManualRetry}
            data-testid="safe-image-retry"
            className="mt-2 min-h-[32px] px-2.5 py-1 rounded-md border border-current/20 bg-white/80 dark:bg-white/10 text-[11px] font-medium text-[#18181B] dark:text-[#F4F4F8] inline-flex items-center gap-1 hover:opacity-85 transition-opacity cursor-pointer"
          >
            <RotateCw className="w-3 h-3" strokeWidth={1.8} aria-hidden="true" />
            <span>Retry</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <img
      key={`${activeSrc}-${retryCount}`}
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
        if (fallbackSrc && activeSrc !== fallbackSrc && !activeSrc.startsWith(fallbackSrc)) {
          setActiveSrc(appendRetryParam(fallbackSrc, retryCount));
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
  brandName = 'Piclaya',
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
