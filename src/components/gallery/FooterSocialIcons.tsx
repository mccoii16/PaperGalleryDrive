import React from 'react';
import {
  ArrowUpRight,
  Calendar,
  ExternalLink,
  Globe,
  Images,
  Mail,
  MessageCircle,
  Phone,
} from 'lucide-react';
import type {
  FooterActionType,
  FooterSocialIconSize,
  FooterSocialIconStyle,
  FooterSocialPlatform,
} from '../../types/gallery';
import type {
  ResolvedFooterSocialLink,
  ResolvedFooterSurfaceColors,
} from '../../utils/footerEngine';

/**
 * Clean, lightweight inline SVG icons for supported social platforms.
 * Zero external icon CDNs or third-party scripts.
 */
export function FooterSocialPlatformIcon({
  platform,
  sizePx = 18,
}: {
  platform: FooterSocialPlatform;
  sizePx?: number;
}) {
  const common = {
    width: sizePx,
    height: sizePx,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  };

  switch (platform) {
    case 'instagram':
      return (
        <svg {...common}>
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.25" cy="6.75" r="0.85" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'facebook':
      return (
        <svg {...common}>
          <path d="M14.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.6 1.6-1.6h1.6V3.8c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3V10H8.3v3H11v8h3.5Z" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg {...common}>
          <path d="M14 4v10.2a3.8 3.8 0 1 1-3-3.7" />
          <path d="M14 4c.8 2.4 2.7 4 5 4.2" />
        </svg>
      );
    case 'youtube':
      return (
        <svg {...common}>
          <rect x="2.5" y="5.5" width="19" height="13" rx="3.5" />
          <path d="M10 9.5 15.2 12 10 14.5v-5Z" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'pinterest':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M10.2 18.8 11.7 13" />
          <path d="M9.6 13.4c-.5-.7-.7-1.6-.5-2.6.4-2 2.2-3.3 4.3-3.1 2.2.2 3.5 1.8 3.2 4-.3 2.1-1.8 3.5-3.4 3.5-.9 0-1.5-.5-1.5-1.3" />
        </svg>
      );
    case 'linkedin':
      return (
        <svg {...common}>
          <rect x="3" y="3" width="18" height="18" rx="3.5" />
          <path d="M8 10.5V16.5" />
          <circle cx="8" cy="7.6" r="0.85" fill="currentColor" stroke="none" />
          <path d="M12 16.5v-6" />
          <path d="M12 12.6c0-1.3 1-2.2 2.3-2.2s2.2.9 2.2 2.3v3.8" />
        </svg>
      );
    case 'threads':
      return (
        <svg {...common}>
          <path d="M18.6 11.2c-.3-4.2-3.2-6.7-6.9-6.7-4.1 0-7.2 3.1-7.2 7.5 0 4.5 3.1 7.5 7.4 7.5 2.7 0 5-1.1 6.3-2.9" />
          <path d="M14.7 12.2c0 2-1.2 3.2-2.9 3.2-1.5 0-2.5-.9-2.5-2.1 0-1.4 1.2-2.2 3.1-2.2.9 0 1.7.2 2.3.4 0-1.9-.9-2.9-2.6-2.9-1.1 0-2 .4-2.6 1.2" />
          <path d="M14.7 11.5c1.7.5 2.8 1.6 2.8 3.1 0 1.4-.9 2.5-2.3 2.8" />
        </svg>
      );
    case 'website':
    default:
      return <Globe style={{ width: sizePx, height: sizePx }} strokeWidth={1.7} aria-hidden="true" />;
  }
}

export function FooterActionTypeIcon({
  actionType,
  sizePx = 15,
}: {
  actionType: FooterActionType;
  sizePx?: number;
}) {
  const style = { width: sizePx, height: sizePx };
  switch (actionType) {
    case 'booking':
      return <Calendar style={style} strokeWidth={1.75} aria-hidden="true" />;
    case 'portfolio':
      return <Images style={style} strokeWidth={1.75} aria-hidden="true" />;
    case 'email':
      return <Mail style={style} strokeWidth={1.75} aria-hidden="true" />;
    case 'phone':
      return <Phone style={style} strokeWidth={1.75} aria-hidden="true" />;
    case 'whatsapp':
      return (
        <svg
          width={sizePx}
          height={sizePx}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M20.5 11.8a8.5 8.5 0 0 1-12.5 7.5L3.5 20.5l1.3-4.3a8.5 8.5 0 1 1 15.7-4.4Z" />
          <path d="M9.4 8.9c.2-.4.4-.4.7-.4h.5c.2 0 .4.1.5.4l.7 1.6c.1.2.1.5-.1.7l-.5.6c.5 1 1.4 1.8 2.4 2.3l.6-.5c.2-.2.5-.2.7-.1l1.6.7c.3.1.4.3.4.5v.5c0 .3 0 .5-.4.7-.5.3-1.4.5-2.6.1-1.7-.6-3.7-2.2-4.6-4.2-.5-1.1-.4-2.1-.1-2.9Z" />
        </svg>
      );
    case 'messenger':
      return <MessageCircle style={style} strokeWidth={1.75} aria-hidden="true" />;
    case 'website':
      return <Globe style={style} strokeWidth={1.75} aria-hidden="true" />;
    case 'custom':
    default:
      return <ArrowUpRight style={style} strokeWidth={1.75} aria-hidden="true" />;
  }
}

export function FooterExternalHintIcon({ sizePx = 12 }: { sizePx?: number }) {
  return <ExternalLink style={{ width: sizePx, height: sizePx }} strokeWidth={1.8} aria-hidden="true" />;
}

interface FooterSocialLinksRowProps {
  links: ResolvedFooterSocialLink[];
  iconStyle: FooterSocialIconStyle;
  iconSize: FooterSocialIconSize;
  surfaceColors: ResolvedFooterSurfaceColors;
  justifyClass: string;
}

export function FooterSocialLinksRow({
  links,
  iconStyle,
  iconSize,
  surfaceColors,
  justifyClass,
}: FooterSocialLinksRowProps) {
  if (links.length === 0) return null;

  const iconPx = iconSize === 'sm' ? 16 : iconSize === 'lg' ? 21 : 18;
  const hitSizeClass =
    iconSize === 'sm' ? 'w-10 h-10' : iconSize === 'lg' ? 'w-11 h-11' : 'w-10 h-10';

  return (
    <nav
      aria-label="Studio social links"
      data-testid="gallery-footer-social-links"
      className={`flex flex-wrap items-center gap-2 ${justifyClass}`}
    >
      {links.map(({ item, href, label }) => {
        const isSolid = iconStyle === 'solid';
        const isCircular = iconStyle === 'circular-outline';
        const itemStyle: React.CSSProperties = isSolid
          ? {
              backgroundColor: surfaceColors.socialSolidBg,
              color: surfaceColors.socialSolidFg,
            }
          : isCircular
            ? {
                color: surfaceColors.socialColor,
                borderColor: surfaceColors.socialBorderColor,
              }
            : {
                color: surfaceColors.socialColor,
              };

        return (
          <a
            key={item.id}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={label}
            title={label}
            data-testid={`footer-social-link-${item.platform}`}
            style={itemStyle}
            className={`${hitSizeClass} inline-flex items-center justify-center transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 ${
              isSolid
                ? 'rounded-full hover:opacity-85 hover:-translate-y-0.5'
                : isCircular
                  ? 'rounded-full border hover:opacity-80 hover:-translate-y-0.5'
                  : 'rounded-full hover:opacity-65'
            }`}
          >
            <FooterSocialPlatformIcon platform={item.platform} sizePx={iconPx} />
          </a>
        );
      })}
    </nav>
  );
}
