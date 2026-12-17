import type {
  AccountBrandKit,
  AccountFooterDefaults,
  BrandAlignment,
  FooterActionButtonConfig,
  FooterActionType,
  FooterAppearanceConfig,
  FooterBackToTopConfig,
  FooterBackToTopPlacement,
  FooterBackToTopStyle,
  FooterBackgroundMode,
  FooterButtonColorMode,
  FooterButtonCorner,
  FooterButtonSize,
  FooterButtonStyle,
  FooterClosingMessageConfig,
  FooterClosingMessagePreset,
  FooterContentWidth,
  FooterCopyrightConfig,
  FooterDividerStyle,
  FooterLayoutStyle,
  FooterSocialConfig,
  FooterSocialIconSize,
  FooterSocialIconStyle,
  FooterSocialLinkItem,
  FooterSocialPlatform,
  FooterSpacingPreset,
  GalleryBrandingConfig,
  GalleryDesignConfig,
  GalleryFooterConfig,
  GalleryStorytellingConfig,
} from '../types/gallery';
import {
  getContrastRatio,
  isDarkColor,
  normalizeHexColor,
  parseHexColor,
} from './galleryDesignStudio';
import type { ResolvedGalleryTheme } from './galleryGridUtils';

export const MAX_FOOTER_ACTION_BUTTONS = 2;
export const MAX_FOOTER_SOCIAL_LINKS = 12;

export const FOOTER_LAYOUT_OPTIONS: Array<{
  id: FooterLayoutStyle;
  label: string;
  description: string;
}> = [
  {
    id: 'minimal',
    label: 'Minimal',
    description: 'Compact, quiet ending with logo, icons, and copyright.',
  },
  {
    id: 'signature',
    label: 'Signature',
    description: 'Centered branding, closing note, actions, and socials.',
  },
  {
    id: 'split',
    label: 'Split',
    description: 'Two-column desktop layout with identity left and actions right.',
  },
];

export const FOOTER_CLOSING_MESSAGE_PRESETS: Array<{
  id: FooterClosingMessagePreset;
  label: string;
  heading: string;
  body: string;
}> = [
  {
    id: 'thank-you',
    label: 'Thank You',
    heading: 'Thank you for viewing',
    body: 'It was an honor capturing these memories for you. Download your favorites anytime and reach out whenever you need prints or future sessions.',
  },
  {
    id: 'wedding',
    label: 'Wedding',
    heading: 'Here’s to forever',
    body: 'Thank you for trusting us with your wedding day. Every quiet glance and joyful toast was a privilege to document.',
  },
  {
    id: 'event',
    label: 'Event',
    heading: 'Thanks for celebrating with us',
    body: 'We hope you enjoy reliving the energy and moments from this celebration. Feel free to share and save your favorite frames.',
  },
  {
    id: 'professional',
    label: 'Professional',
    heading: 'Inquiries & future bookings',
    body: 'Thank you for exploring this gallery. For licensing, commercial commissions, or upcoming event coverage, connect with our studio below.',
  },
  {
    id: 'custom',
    label: 'Custom',
    heading: '',
    body: '',
  },
];

export const FOOTER_SOCIAL_PLATFORMS: Array<{
  id: FooterSocialPlatform;
  label: string;
  placeholder: string;
}> = [
  { id: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/yourstudio' },
  { id: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/yourstudio' },
  { id: 'tiktok', label: 'TikTok', placeholder: 'https://tiktok.com/@yourstudio' },
  { id: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@yourstudio' },
  { id: 'pinterest', label: 'Pinterest', placeholder: 'https://pinterest.com/yourstudio' },
  { id: 'linkedin', label: 'LinkedIn', placeholder: 'https://linkedin.com/company/yourstudio' },
  { id: 'threads', label: 'Threads', placeholder: 'https://threads.net/@yourstudio' },
  { id: 'website', label: 'Website', placeholder: 'https://yourstudio.com' },
];

export const FOOTER_ACTION_LABEL_PRESETS: string[] = [
  'Book a Session',
  'Book Your Event',
  'Inquire Now',
  'Contact Us',
  'View Portfolio',
  'Message Us',
  'Learn More',
];

export const FOOTER_ACTION_TYPES: Array<{
  id: FooterActionType;
  label: string;
  placeholder: string;
  helper: string;
}> = [
  {
    id: 'booking',
    label: 'Book Now',
    placeholder: 'https://calendly.com/yourstudio or https://yourstudio.com/book',
    helper: 'Direct link to your booking or inquiry page.',
  },
  {
    id: 'website',
    label: 'Visit Website',
    placeholder: 'https://yourstudio.com',
    helper: 'Opens your studio website in a new tab.',
  },
  {
    id: 'portfolio',
    label: 'View Portfolio',
    placeholder: 'https://yourstudio.com/portfolio',
    helper: 'Opens your photography portfolio in a new tab.',
  },
  {
    id: 'email',
    label: 'Send Email',
    placeholder: 'bookings@yourstudio.com',
    helper: 'Opens the visitor’s email app with your public studio address.',
  },
  {
    id: 'phone',
    label: 'Call Studio',
    placeholder: '+63 917 555 0148',
    helper: 'Include country code for international tap-to-call.',
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    placeholder: '+63 917 555 0148',
    helper: 'Enter your international WhatsApp number (with country code).',
  },
  {
    id: 'messenger',
    label: 'Facebook Messenger',
    placeholder: 'yourstudiopage or https://m.me/yourstudiopage',
    helper: 'Enter your Facebook Page username or m.me link.',
  },
  {
    id: 'custom',
    label: 'Custom Web Link',
    placeholder: 'https://yourstudio.com/packages',
    helper: 'Any valid https:// or http:// destination.',
  },
];

const VALID_LAYOUTS = new Set<string>(['minimal', 'signature', 'split']);
const VALID_CLOSING_PRESETS = new Set<string>([
  'thank-you',
  'wedding',
  'event',
  'professional',
  'custom',
]);
const VALID_ALIGNMENTS = new Set<string>(['left', 'center', 'right']);
const VALID_TEXT_SIZES = new Set<string>(['sm', 'md', 'lg']);
const VALID_WIDTHS = new Set<string>(['narrow', 'standard', 'wide']);
const VALID_SOCIAL_PLATFORMS = new Set<string>([
  'facebook',
  'instagram',
  'tiktok',
  'youtube',
  'pinterest',
  'linkedin',
  'threads',
  'website',
]);
const VALID_SOCIAL_STYLES = new Set<string>(['minimal-outline', 'solid', 'circular-outline']);
const VALID_ACTION_TYPES = new Set<string>([
  'website',
  'portfolio',
  'booking',
  'email',
  'phone',
  'whatsapp',
  'messenger',
  'custom',
]);
const VALID_BTN_STYLES = new Set<string>(['filled', 'outline', 'minimal-text']);
const VALID_BTN_CORNERS = new Set<string>(['square', 'soft', 'pill']);
const VALID_BTN_COLORS = new Set<string>(['theme', 'brand-accent', 'custom']);
const VALID_BG_MODES = new Set<string>(['theme', 'transparent', 'custom']);
const VALID_DIVIDERS = new Set<string>(['none', 'thin', 'short-centered']);
const VALID_SPACINGS = new Set<string>(['compact', 'standard', 'spacious', 'custom']);
const VALID_TOP_STYLES = new Set<string>(['text-arrow', 'minimal-arrow', 'circular-button']);
const VALID_TOP_PLACEMENTS = new Set<string>(['footer', 'floating']);

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

/**
 * Sanitizes single-line plain text for headings, labels, copyright lines.
 * Strips HTML-like script tags, control characters, and collapses newlines.
 */
export function sanitizeFooterInlineText(raw: unknown, maxLength = 120): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/<\/?[^>]+(>|$)/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/**
 * Sanitizes multi-line plain text (closing messages) while preserving natural line breaks.
 * Strips HTML tags and control characters other than \n.
 */
export function sanitizeFooterMultilineText(raw: unknown, maxLength = 600): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<\/?[^>]+(>|$)/g, '')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim()
    .slice(0, maxLength);
}

export interface FooterUrlValidationResult {
  valid: boolean;
  href: string;
  normalized: string;
  openInNewTab: boolean;
  error?: string;
}

const UNSAFE_SCHEME_RE = /^(javascript|data|vbscript|file|blob|ftp|about):/i;

/**
 * Strict web URL validator: allows only http:// and https:// with a valid hostname.
 * Blocks javascript:, data:, vbscript:, file:, etc.
 */
export function validateSafeFooterWebUrl(raw: unknown): FooterUrlValidationResult {
  if (typeof raw !== 'string') {
    return { valid: true, href: '', normalized: '', openInNewTab: true };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: true, href: '', normalized: '', openInNewTab: true };
  }
  if (trimmed.length > 500) {
    return {
      valid: false,
      href: '',
      normalized: '',
      openInNewTab: true,
      error: 'URL is too long (max 500 characters).',
    };
  }
  if (UNSAFE_SCHEME_RE.test(trimmed)) {
    return {
      valid: false,
      href: '',
      normalized: '',
      openInNewTab: true,
      error: 'Only https:// or http:// web links are allowed.',
    };
  }
  if (/[<>"'\s]/.test(trimmed)) {
    return {
      valid: false,
      href: '',
      normalized: '',
      openInNewTab: true,
      error: 'URL cannot contain spaces or invalid characters.',
    };
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        valid: false,
        href: '',
        normalized: '',
        openInNewTab: true,
        error: 'Only https:// or http:// links are supported.',
      };
    }
    if (
      !parsed.hostname ||
      !parsed.hostname.includes('.') ||
      parsed.hostname.startsWith('.') ||
      parsed.hostname.endsWith('.')
    ) {
      return {
        valid: false,
        href: '',
        normalized: '',
        openInNewTab: true,
        error: 'Enter a valid web domain (e.g. https://yourstudio.com).',
      };
    }
    return {
      valid: true,
      href: parsed.toString(),
      normalized: parsed.toString(),
      openInNewTab: true,
    };
  } catch {
    return {
      valid: false,
      href: '',
      normalized: '',
      openInNewTab: true,
      error: 'Enter a valid web address (e.g. https://yourstudio.com).',
    };
  }
}

const SIMPLE_EMAIL_RE = /^[^\s@<>,"'()[\]\\]+@[^\s@<>,"'()[\]\\]+\.[^\s@<>,"'()[\]\\]{2,}$/;

export function validateFooterEmail(
  rawEmail: unknown,
  subject?: string,
): FooterUrlValidationResult {
  if (typeof rawEmail !== 'string') {
    return { valid: true, href: '', normalized: '', openInNewTab: false };
  }
  const trimmed = rawEmail.trim().replace(/^mailto:/i, '');
  if (!trimmed) {
    return { valid: true, href: '', normalized: '', openInNewTab: false };
  }
  if (trimmed.length > 254 || !SIMPLE_EMAIL_RE.test(trimmed)) {
    return {
      valid: false,
      href: '',
      normalized: '',
      openInNewTab: false,
      error: 'Enter a valid email address (e.g. hello@yourstudio.com).',
    };
  }
  const cleanSubject = sanitizeFooterInlineText(subject, 140);
  const href = cleanSubject
    ? `mailto:${trimmed}?subject=${encodeURIComponent(cleanSubject)}`
    : `mailto:${trimmed}`;
  return {
    valid: true,
    href,
    normalized: trimmed,
    openInNewTab: false,
  };
}

export function validateFooterPhone(rawPhone: unknown): FooterUrlValidationResult {
  if (typeof rawPhone !== 'string') {
    return { valid: true, href: '', normalized: '', openInNewTab: false };
  }
  const trimmed = rawPhone.trim().replace(/^tel:/i, '');
  if (!trimmed) {
    return { valid: true, href: '', normalized: '', openInNewTab: false };
  }
  if (/[^0-9+\s().-]/.test(trimmed)) {
    return {
      valid: false,
      href: '',
      normalized: '',
      openInNewTab: false,
      error: 'Use digits and an optional leading + country code.',
    };
  }
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) {
    return {
      valid: false,
      href: '',
      normalized: '',
      openInNewTab: false,
      error: 'Phone number should contain 7 to 15 digits.',
    };
  }
  const dialTarget = `${hasPlus ? '+' : ''}${digits}`;
  return {
    valid: true,
    href: `tel:${dialTarget}`,
    normalized: trimmed.slice(0, 32),
    openInNewTab: false,
  };
}

export function validateFooterWhatsApp(
  rawNumberOrUrl: unknown,
  prefilledMessage?: string,
): FooterUrlValidationResult {
  if (typeof rawNumberOrUrl !== 'string') {
    return { valid: true, href: '', normalized: '', openInNewTab: true };
  }
  const trimmed = rawNumberOrUrl.trim();
  if (!trimmed) {
    return { valid: true, href: '', normalized: '', openInNewTab: true };
  }
  if (UNSAFE_SCHEME_RE.test(trimmed)) {
    return {
      valid: false,
      href: '',
      normalized: '',
      openInNewTab: true,
      error: 'Enter an international WhatsApp number (e.g. +63 917 555 0148).',
    };
  }

  let digits = '';
  if (/^https?:\/\/(www\.)?(wa\.me|api\.whatsapp\.com)\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.hostname.toLowerCase().endsWith('wa.me')) {
        digits = parsed.pathname.replace(/\D/g, '');
      } else {
        digits = (parsed.searchParams.get('phone') || '').replace(/\D/g, '');
      }
    } catch {
      digits = '';
    }
  } else {
    if (/[^0-9+\s().-]/.test(trimmed)) {
      return {
        valid: false,
        href: '',
        normalized: '',
        openInNewTab: true,
        error: 'Enter an international WhatsApp phone number (digits and optional +).',
      };
    }
    digits = trimmed.replace(/\D/g, '');
  }

  if (digits.length < 7 || digits.length > 15) {
    return {
      valid: false,
      href: '',
      normalized: '',
      openInNewTab: true,
      error: 'WhatsApp number should include country code (7–15 digits).',
    };
  }

  const cleanMessage = sanitizeFooterInlineText(prefilledMessage, 240);
  const href = cleanMessage
    ? `https://wa.me/${digits}?text=${encodeURIComponent(cleanMessage)}`
    : `https://wa.me/${digits}`;

  return {
    valid: true,
    href,
    normalized: trimmed.slice(0, 80),
    openInNewTab: true,
  };
}

const MESSENGER_USERNAME_RE = /^[a-zA-Z0-9._-]{2,80}$/;

export function validateFooterMessenger(rawTarget: unknown): FooterUrlValidationResult {
  if (typeof rawTarget !== 'string') {
    return { valid: true, href: '', normalized: '', openInNewTab: true };
  }
  const trimmed = rawTarget.trim();
  if (!trimmed) {
    return { valid: true, href: '', normalized: '', openInNewTab: true };
  }
  if (UNSAFE_SCHEME_RE.test(trimmed)) {
    return {
      valid: false,
      href: '',
      normalized: '',
      openInNewTab: true,
      error: 'Enter a Facebook Page username or valid m.me link.',
    };
  }

  const bareHandle = trimmed.replace(/^@/, '');
  if (
    !trimmed.includes('/') &&
    !trimmed.includes(':') &&
    MESSENGER_USERNAME_RE.test(bareHandle)
  ) {
    return {
      valid: true,
      href: `https://m.me/${encodeURIComponent(bareHandle)}`,
      normalized: bareHandle,
      openInNewTab: true,
    };
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();
    const isAllowedHost =
      host === 'm.me' ||
      host === 'www.m.me' ||
      host === 'messenger.com' ||
      host === 'www.messenger.com' ||
      host === 'facebook.com' ||
      host === 'www.facebook.com' ||
      host === 'fb.com' ||
      host === 'www.fb.com';
    if (!isAllowedHost || (parsed.protocol !== 'https:' && parsed.protocol !== 'http:')) {
      return {
        valid: false,
        href: '',
        normalized: '',
        openInNewTab: true,
        error: 'Use a Facebook Page username or an m.me / messenger.com link.',
      };
    }
    if (!parsed.pathname || parsed.pathname === '/') {
      return {
        valid: false,
        href: '',
        normalized: '',
        openInNewTab: true,
        error: 'Include your Facebook Page username after m.me/.',
      };
    }
    return {
      valid: true,
      href: parsed.toString(),
      normalized: parsed.toString(),
      openInNewTab: true,
    };
  } catch {
    return {
      valid: false,
      href: '',
      normalized: '',
      openInNewTab: true,
      error: 'Enter a valid Facebook Page username or m.me link.',
    };
  }
}

/**
 * Validates and resolves the executable href for any FooterActionButtonConfig.
 */
export function resolveFooterActionDestination(
  button: Pick<
    FooterActionButtonConfig,
    'actionType' | 'destination' | 'emailSubject' | 'whatsappMessage'
  >,
): FooterUrlValidationResult {
  switch (button.actionType) {
    case 'email':
      return validateFooterEmail(button.destination, button.emailSubject);
    case 'phone':
      return validateFooterPhone(button.destination);
    case 'whatsapp':
      return validateFooterWhatsApp(button.destination, button.whatsappMessage);
    case 'messenger':
      return validateFooterMessenger(button.destination);
    case 'website':
    case 'portfolio':
    case 'booking':
    case 'custom':
    default:
      return validateSafeFooterWebUrl(button.destination);
  }
}

/**
 * Returns true only when a gallery explicitly opted into Phase 5B footer customization.
 * Untouched legacy galleries have config.footer === undefined and preserve their exact legacy footer.
 */
export function hasCustomFooterConfig(config?: Partial<GalleryDesignConfig> | null): boolean {
  return Boolean(config && config.footer && typeof config.footer === 'object');
}

export function createDefaultFooterActionButtons(
  config?: Partial<GalleryDesignConfig>,
): FooterActionButtonConfig[] {
  const legacyMessenger = config?.messengerUrl?.trim() || '';
  const legacyBookingEnabled = Boolean(config?.bookingCtaEnabled && legacyMessenger);
  const legacyBookingLabel = sanitizeFooterInlineText(config?.bookingCtaLabel, 48) || 'Book a Session';

  return [
    {
      id: 'footer-action-1',
      enabled: legacyBookingEnabled,
      label: legacyBookingLabel,
      actionType: legacyMessenger && /m\.me|messenger\.com/i.test(legacyMessenger) ? 'messenger' : 'booking',
      destination: legacyMessenger,
      emailSubject: '',
      whatsappMessage: '',
      style: 'filled',
      size: 'md',
      corner: 'soft',
      showIcon: true,
      colorMode: 'theme',
      customColor: undefined,
    },
    {
      id: 'footer-action-2',
      enabled: false,
      label: 'View Portfolio',
      actionType: 'portfolio',
      destination: '',
      emailSubject: '',
      whatsappMessage: '',
      style: 'outline',
      size: 'md',
      corner: 'soft',
      showIcon: false,
      colorMode: 'theme',
      customColor: undefined,
    },
  ];
}

export function createDefaultFooterConfig(
  config?: Partial<GalleryDesignConfig>,
): GalleryFooterConfig {
  const legacyLinks: FooterSocialLinkItem[] = [];
  const fbCheck = validateSafeFooterWebUrl(config?.facebookUrl || '');
  if (fbCheck.valid && fbCheck.normalized) {
    legacyLinks.push({
      id: 'social-facebook',
      platform: 'facebook',
      url: fbCheck.normalized,
      visible: true,
    });
  }
  const webCheck = validateSafeFooterWebUrl(config?.websiteUrl || '');
  if (webCheck.valid && webCheck.normalized) {
    legacyLinks.push({
      id: 'social-website',
      platform: 'website',
      url: webCheck.normalized,
      visible: true,
    });
  }

  const legacyMessage = sanitizeFooterMultilineText(config?.footerMessage || '', 600);

  return {
    layout: 'signature',
    closingMessage: {
      enabled: Boolean(legacyMessage),
      preset: 'custom',
      heading: '',
      body: legacyMessage,
      alignment: 'center',
      textSize: 'md',
      maxWidth: 'standard',
    },
    social: {
      enabled: legacyLinks.length > 0,
      links: legacyLinks,
      iconStyle: 'minimal-outline',
      iconSize: 'md',
      colorMode: 'theme',
      customColor: undefined,
    },
    actionButtons: createDefaultFooterActionButtons(config),
    copyright: {
      enabled: true,
      businessName: '',
      yearMode: 'auto',
      customYear: '',
      customText: '',
      rightsStatement: 'All rights reserved.',
    },
    appearance: {
      backgroundMode: 'theme',
      customBackgroundColor: undefined,
      textColorMode: 'theme',
      customTextColor: undefined,
      dividerStyle: 'thin',
      spacingPreset: 'standard',
      customSpacingPx: 64,
      contentWidth: 'standard',
      alignment: 'center',
    },
    backToTop: {
      enabled: true,
      style: 'text-arrow',
      placement: 'footer',
      label: 'Back to top',
    },
  };
}

function sanitizeSocialLinkItem(
  raw: Partial<FooterSocialLinkItem> | null | undefined,
  index: number,
): FooterSocialLinkItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const platform: FooterSocialPlatform =
    typeof raw.platform === 'string' && VALID_SOCIAL_PLATFORMS.has(raw.platform)
      ? (raw.platform as FooterSocialPlatform)
      : 'website';
  const rawUrl = typeof raw.url === 'string' ? raw.url.trim() : '';
  // Preserve empty URL during in-progress editing, but strip clearly malicious schemes
  let safeUrl = '';
  if (rawUrl) {
    const check = validateSafeFooterWebUrl(rawUrl);
    safeUrl = check.valid ? check.normalized : UNSAFE_SCHEME_RE.test(rawUrl) ? '' : rawUrl.slice(0, 500);
  }
  const id =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim().slice(0, 64)
      : `social-${platform}-${index + 1}`;
  return {
    id,
    platform,
    url: safeUrl,
    visible: raw.visible !== false,
  };
}

function sanitizeActionButtonItem(
  raw: Partial<FooterActionButtonConfig> | null | undefined,
  fallback: FooterActionButtonConfig,
): FooterActionButtonConfig {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const actionType: FooterActionType =
    typeof raw.actionType === 'string' && VALID_ACTION_TYPES.has(raw.actionType)
      ? (raw.actionType as FooterActionType)
      : fallback.actionType;
  const rawDest = typeof raw.destination === 'string' ? raw.destination.trim().slice(0, 500) : '';
  const safeDest = UNSAFE_SCHEME_RE.test(rawDest) ? '' : rawDest;
  const style: FooterButtonStyle =
    typeof raw.style === 'string' && VALID_BTN_STYLES.has(raw.style)
      ? (raw.style as FooterButtonStyle)
      : fallback.style;
  const size: FooterButtonSize =
    typeof raw.size === 'string' && VALID_TEXT_SIZES.has(raw.size)
      ? (raw.size as FooterButtonSize)
      : fallback.size;
  const corner: FooterButtonCorner =
    typeof raw.corner === 'string' && VALID_BTN_CORNERS.has(raw.corner)
      ? (raw.corner as FooterButtonCorner)
      : fallback.corner;
  const colorMode: FooterButtonColorMode =
    typeof raw.colorMode === 'string' && VALID_BTN_COLORS.has(raw.colorMode)
      ? (raw.colorMode as FooterButtonColorMode)
      : fallback.colorMode;
  const customColor =
    typeof raw.customColor === 'string' && parseHexColor(raw.customColor)
      ? normalizeHexColor(raw.customColor, '#18181B')
      : undefined;

  return {
    id:
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id.trim().slice(0, 64)
        : fallback.id,
    enabled: raw.enabled === true,
    label: sanitizeFooterInlineText(raw.label, 48) || fallback.label,
    actionType,
    destination: safeDest,
    emailSubject: sanitizeFooterInlineText(raw.emailSubject, 140) || undefined,
    whatsappMessage: sanitizeFooterInlineText(raw.whatsappMessage, 240) || undefined,
    style,
    size,
    corner,
    showIcon: raw.showIcon === true,
    colorMode,
    customColor,
  };
}

/**
 * Normalizes a gallery's footer configuration with full validation and safe defaults.
 * Safe to run both client-side and server-side.
 */
export function normalizeFooterConfig(
  config?: Partial<GalleryDesignConfig> | null,
): GalleryFooterConfig {
  const defaults = createDefaultFooterConfig(config || undefined);
  const raw = config?.footer;
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }

  const layout: FooterLayoutStyle =
    typeof raw.layout === 'string' && VALID_LAYOUTS.has(raw.layout)
      ? (raw.layout as FooterLayoutStyle)
      : defaults.layout;

  const rawMsg = (raw.closingMessage || {}) as Partial<FooterClosingMessageConfig>;
  const closingMessage: FooterClosingMessageConfig = {
    enabled: rawMsg.enabled === true,
    preset:
      typeof rawMsg.preset === 'string' && VALID_CLOSING_PRESETS.has(rawMsg.preset)
        ? (rawMsg.preset as FooterClosingMessagePreset)
        : 'custom',
    heading: sanitizeFooterInlineText(rawMsg.heading, 100) || undefined,
    body: sanitizeFooterMultilineText(rawMsg.body, 600),
    alignment:
      typeof rawMsg.alignment === 'string' && VALID_ALIGNMENTS.has(rawMsg.alignment)
        ? (rawMsg.alignment as BrandAlignment)
        : 'center',
    textSize:
      typeof rawMsg.textSize === 'string' && VALID_TEXT_SIZES.has(rawMsg.textSize)
        ? (rawMsg.textSize as 'sm' | 'md' | 'lg')
        : 'md',
    maxWidth:
      typeof rawMsg.maxWidth === 'string' && VALID_WIDTHS.has(rawMsg.maxWidth)
        ? (rawMsg.maxWidth as 'narrow' | 'standard' | 'wide')
        : 'standard',
  };

  const rawSocial = (raw.social || {}) as Partial<FooterSocialConfig>;
  const rawLinks = Array.isArray(rawSocial.links) ? rawSocial.links : [];
  const socialLinks: FooterSocialLinkItem[] = [];
  const seenIds = new Set<string>();
  for (let i = 0; i < rawLinks.length && socialLinks.length < MAX_FOOTER_SOCIAL_LINKS; i++) {
    const clean = sanitizeSocialLinkItem(rawLinks[i], i);
    if (!clean) continue;
    let uniqueId = clean.id;
    while (seenIds.has(uniqueId)) {
      uniqueId = `${clean.id}-${socialLinks.length + 1}`;
    }
    seenIds.add(uniqueId);
    socialLinks.push({ ...clean, id: uniqueId });
  }
  const socialCustomColor =
    typeof rawSocial.customColor === 'string' && parseHexColor(rawSocial.customColor)
      ? normalizeHexColor(rawSocial.customColor, '#6E6E7D')
      : undefined;
  const social: FooterSocialConfig = {
    enabled: rawSocial.enabled !== false,
    links: socialLinks,
    iconStyle:
      typeof rawSocial.iconStyle === 'string' && VALID_SOCIAL_STYLES.has(rawSocial.iconStyle)
        ? (rawSocial.iconStyle as FooterSocialIconStyle)
        : 'minimal-outline',
    iconSize:
      typeof rawSocial.iconSize === 'string' && VALID_TEXT_SIZES.has(rawSocial.iconSize)
        ? (rawSocial.iconSize as FooterSocialIconSize)
        : 'md',
    colorMode: rawSocial.colorMode === 'custom' && socialCustomColor ? 'custom' : 'theme',
    customColor: socialCustomColor,
  };

  const defaultButtons = createDefaultFooterActionButtons(config || undefined);
  const rawButtons = Array.isArray(raw.actionButtons) ? raw.actionButtons : [];
  const actionButtons: FooterActionButtonConfig[] = [
    sanitizeActionButtonItem(rawButtons[0], defaultButtons[0]),
    sanitizeActionButtonItem(rawButtons[1], defaultButtons[1]),
  ];

  const rawCopy = (raw.copyright || {}) as Partial<FooterCopyrightConfig>;
  const customYear =
    typeof rawCopy.customYear === 'string'
      ? rawCopy.customYear.replace(/[^0-9–—-\s]/g, '').trim().slice(0, 16)
      : '';
  const copyright: FooterCopyrightConfig = {
    enabled: rawCopy.enabled !== false,
    businessName: sanitizeFooterInlineText(rawCopy.businessName, 100) || undefined,
    yearMode: rawCopy.yearMode === 'custom' ? 'custom' : 'auto',
    customYear: customYear || undefined,
    customText: sanitizeFooterInlineText(rawCopy.customText, 160) || undefined,
    rightsStatement:
      rawCopy.rightsStatement !== undefined
        ? sanitizeFooterInlineText(rawCopy.rightsStatement, 80)
        : 'All rights reserved.',
  };

  const rawApp = (raw.appearance || {}) as Partial<FooterAppearanceConfig>;
  const customBg =
    typeof rawApp.customBackgroundColor === 'string' && parseHexColor(rawApp.customBackgroundColor)
      ? normalizeHexColor(rawApp.customBackgroundColor, '#FAF9F7')
      : undefined;
  const customText =
    typeof rawApp.customTextColor === 'string' && parseHexColor(rawApp.customTextColor)
      ? normalizeHexColor(rawApp.customTextColor, '#1C1B1A')
      : undefined;
  const appearance: FooterAppearanceConfig = {
    backgroundMode:
      typeof rawApp.backgroundMode === 'string' && VALID_BG_MODES.has(rawApp.backgroundMode)
        ? (rawApp.backgroundMode as FooterBackgroundMode)
        : 'theme',
    customBackgroundColor: customBg,
    textColorMode: rawApp.textColorMode === 'custom' && customText ? 'custom' : 'theme',
    customTextColor: customText,
    dividerStyle:
      typeof rawApp.dividerStyle === 'string' && VALID_DIVIDERS.has(rawApp.dividerStyle)
        ? (rawApp.dividerStyle as FooterDividerStyle)
        : 'thin',
    spacingPreset:
      typeof rawApp.spacingPreset === 'string' && VALID_SPACINGS.has(rawApp.spacingPreset)
        ? (rawApp.spacingPreset as FooterSpacingPreset)
        : 'standard',
    customSpacingPx: clampInt(rawApp.customSpacingPx, 24, 140, 64),
    contentWidth:
      typeof rawApp.contentWidth === 'string' && VALID_WIDTHS.has(rawApp.contentWidth)
        ? (rawApp.contentWidth as FooterContentWidth)
        : 'standard',
    alignment:
      typeof rawApp.alignment === 'string' && VALID_ALIGNMENTS.has(rawApp.alignment)
        ? (rawApp.alignment as BrandAlignment)
        : 'center',
  };

  const rawTop = (raw.backToTop || {}) as Partial<FooterBackToTopConfig>;
  const backToTop: FooterBackToTopConfig = {
    enabled: rawTop.enabled !== false,
    style:
      typeof rawTop.style === 'string' && VALID_TOP_STYLES.has(rawTop.style)
        ? (rawTop.style as FooterBackToTopStyle)
        : 'text-arrow',
    placement:
      typeof rawTop.placement === 'string' && VALID_TOP_PLACEMENTS.has(rawTop.placement)
        ? (rawTop.placement as FooterBackToTopPlacement)
        : 'footer',
    label: sanitizeFooterInlineText(rawTop.label, 32) || 'Back to top',
  };

  return {
    layout,
    closingMessage,
    social,
    actionButtons,
    copyright,
    appearance,
    backToTop,
  };
}

/**
 * Strictly sanitizes a GalleryFooterConfig for persistence on the server:
 * strips any invalid/malicious destinations on social links and action buttons.
 */
export function sanitizeFooterConfigForPersistence(
  config: GalleryDesignConfig,
): GalleryFooterConfig | undefined {
  if (!hasCustomFooterConfig(config)) return undefined;
  const normalized = normalizeFooterConfig(config);

  const sanitizedLinks = normalized.social.links.map((link) => {
    const check = validateSafeFooterWebUrl(link.url);
    return {
      ...link,
      url: check.valid ? check.normalized : '',
    };
  });

  const sanitizedButtons = normalized.actionButtons
    .slice(0, MAX_FOOTER_ACTION_BUTTONS)
    .map((btn) => {
      const check = resolveFooterActionDestination(btn);
      return {
        ...btn,
        destination: check.valid ? check.normalized : '',
      };
    });

  return {
    ...normalized,
    social: {
      ...normalized.social,
      links: sanitizedLinks,
    },
    actionButtons: sanitizedButtons,
  };
}

export interface ResolvedFooterActionButton {
  config: FooterActionButtonConfig;
  href: string;
  openInNewTab: boolean;
}

/**
 * Returns up to MAX_FOOTER_ACTION_BUTTONS (2) enabled action buttons with valid destinations.
 */
export function resolveVisibleFooterActions(
  footer: GalleryFooterConfig,
): ResolvedFooterActionButton[] {
  const result: ResolvedFooterActionButton[] = [];
  for (const btn of footer.actionButtons) {
    if (result.length >= MAX_FOOTER_ACTION_BUTTONS) break;
    if (!btn.enabled) continue;
    const resolved = resolveFooterActionDestination(btn);
    if (!resolved.valid || !resolved.href) continue;
    result.push({
      config: btn,
      href: resolved.href,
      openInNewTab: resolved.openInNewTab,
    });
  }
  return result;
}

export interface ResolvedFooterSocialLink {
  item: FooterSocialLinkItem;
  href: string;
  label: string;
}

export function resolveVisibleFooterSocialLinks(
  footer: GalleryFooterConfig,
): ResolvedFooterSocialLink[] {
  if (!footer.social.enabled) return [];
  const result: ResolvedFooterSocialLink[] = [];
  for (const item of footer.social.links) {
    if (!item.visible) continue;
    const check = validateSafeFooterWebUrl(item.url);
    if (!check.valid || !check.href) continue;
    const meta = FOOTER_SOCIAL_PLATFORMS.find((p) => p.id === item.platform);
    result.push({
      item,
      href: check.href,
      label: meta?.label || 'Website',
    });
  }
  return result;
}

export interface ResolvedFooterSurfaceColors {
  backgroundColor: string;
  surfaceIsDark: boolean;
  textPrimary: string;
  textMuted: string;
  dividerColor: string;
  socialColor: string;
  socialBorderColor: string;
  socialSolidBg: string;
  socialSolidFg: string;
}

/**
 * Resolves footer surface colors, polarity (for auto Light/Dark logo switching),
 * and readable text/divider/social colors across both light and dark themes.
 */
export function resolveFooterSurfaceColors(
  footer: GalleryFooterConfig,
  theme: ResolvedGalleryTheme,
): ResolvedFooterSurfaceColors {
  let backgroundColor = theme.pageBg;
  let effectiveBgForContrast = theme.pageBg;

  if (footer.appearance.backgroundMode === 'transparent') {
    backgroundColor = 'transparent';
    effectiveBgForContrast = theme.pageBg;
  } else if (
    footer.appearance.backgroundMode === 'custom' &&
    footer.appearance.customBackgroundColor &&
    parseHexColor(footer.appearance.customBackgroundColor)
  ) {
    backgroundColor = normalizeHexColor(footer.appearance.customBackgroundColor, theme.pageBg);
    effectiveBgForContrast = backgroundColor;
  }

  const surfaceIsDark =
    footer.appearance.backgroundMode === 'custom'
      ? isDarkColor(effectiveBgForContrast)
      : theme.isDark;

  const fallbackPrimary = surfaceIsDark ? '#F5F4F2' : '#18181B';
  const fallbackMuted = surfaceIsDark ? 'rgba(245, 244, 242, 0.72)' : 'rgba(24, 24, 27, 0.66)';

  let textPrimary =
    footer.appearance.backgroundMode === 'custom' ? fallbackPrimary : theme.textPrimary;
  let textMuted =
    footer.appearance.backgroundMode === 'custom' ? fallbackMuted : theme.textMuted;

  if (
    footer.appearance.textColorMode === 'custom' &&
    footer.appearance.customTextColor &&
    parseHexColor(footer.appearance.customTextColor)
  ) {
    const customInk = normalizeHexColor(footer.appearance.customTextColor, fallbackPrimary);
    const ratio = getContrastRatio(customInk, effectiveBgForContrast);
    // Keep custom ink when legible (>= 2.8), otherwise gently fall back for accessibility
    textPrimary = ratio >= 2.8 ? customInk : fallbackPrimary;
    textMuted = textPrimary;
  }

  const dividerColor = surfaceIsDark
    ? 'rgba(255, 255, 255, 0.14)'
    : footer.appearance.backgroundMode === 'custom'
      ? 'rgba(24, 24, 27, 0.12)'
      : theme.borderSubtle;

  const customSocialHex =
    footer.social.colorMode === 'custom' &&
    footer.social.customColor &&
    parseHexColor(footer.social.customColor)
      ? normalizeHexColor(footer.social.customColor, textPrimary)
      : null;

  const socialColor = customSocialHex || textPrimary;
  const socialBorderColor = customSocialHex
    ? `${customSocialHex}40`
    : surfaceIsDark
      ? 'rgba(255, 255, 255, 0.24)'
      : 'rgba(24, 24, 27, 0.2)';
  const socialSolidBg = customSocialHex || (surfaceIsDark ? '#F5F4F2' : '#18181B');
  const socialSolidFg = isDarkColor(socialSolidBg) ? '#FFFFFF' : '#111114';

  return {
    backgroundColor,
    surfaceIsDark,
    textPrimary,
    textMuted,
    dividerColor,
    socialColor,
    socialBorderColor,
    socialSolidBg,
    socialSolidFg,
  };
}

export interface ResolvedFooterButtonColors {
  backgroundColor: string;
  color: string;
  borderColor: string;
}

/**
 * Computes WCAG-friendly colors for a footer action button based on its style and color mode.
 */
export function resolveFooterButtonColors(
  button: FooterActionButtonConfig,
  footerSurface: ResolvedFooterSurfaceColors,
  theme: ResolvedGalleryTheme,
  branding: GalleryBrandingConfig,
): ResolvedFooterButtonColors {
  const brandAccent =
    branding.useBrandAccentColor && branding.brandAccentColor && parseHexColor(branding.brandAccentColor)
      ? normalizeHexColor(branding.brandAccentColor, theme.primaryBtnBg)
      : theme.linkAccent || theme.primaryBtnBg;

  const baseColor =
    button.colorMode === 'custom' && button.customColor && parseHexColor(button.customColor)
      ? normalizeHexColor(button.customColor, theme.primaryBtnBg)
      : button.colorMode === 'brand-accent'
        ? brandAccent
        : footerSurface.surfaceIsDark
          ? '#F5F4F2'
          : theme.primaryBtnBg;

  if (button.style === 'filled') {
    const contrastWhite = getContrastRatio('#FFFFFF', baseColor);
    const contrastDark = getContrastRatio('#111114', baseColor);
    const fg = contrastWhite >= contrastDark ? '#FFFFFF' : '#111114';
    return {
      backgroundColor: baseColor,
      color: fg,
      borderColor: baseColor,
    };
  }

  // Outline or Minimal Text: ensure ink is readable against footer background
  const surfaceHex = parseHexColor(footerSurface.backgroundColor)
    ? footerSurface.backgroundColor
    : footerSurface.surfaceIsDark
      ? '#141414'
      : '#FFFFFF';
  const contrastAgainstSurface = getContrastRatio(baseColor, surfaceHex);
  const readableInk =
    contrastAgainstSurface >= 3.2
      ? baseColor
      : footerSurface.surfaceIsDark
        ? '#F5F4F2'
        : '#18181B';

  if (button.style === 'outline') {
    return {
      backgroundColor: 'transparent',
      color: readableInk,
      borderColor: readableInk,
    };
  }

  return {
    backgroundColor: 'transparent',
    color: readableInk,
    borderColor: 'transparent',
  };
}

/**
 * Formats the copyright line cleanly, reusing branding businessName when no override is entered.
 */
export function resolveFooterCopyrightText(
  copyright: FooterCopyrightConfig,
  fallbackBusinessName: string,
  currentYear: number = new Date().getFullYear(),
): string {
  if (!copyright.enabled) return '';
  if (copyright.customText && copyright.customText.trim()) {
    return copyright.customText.trim();
  }
  const year =
    copyright.yearMode === 'custom' && copyright.customYear?.trim()
      ? copyright.customYear.trim()
      : String(currentYear);
  const name = (copyright.businessName || fallbackBusinessName || '').trim();
  const rights = (copyright.rightsStatement ?? 'All rights reserved.').trim();

  if (name && rights) {
    return `© ${year} ${name}. ${rights}`;
  }
  if (name) {
    return `© ${year} ${name}`;
  }
  if (rights) {
    return `© ${year} ${rights}`;
  }
  return `© ${year}`;
}

/**
 * Detects whether Storytelling currently has an enabled, visible closing message at the end of the gallery.
 * Used exclusively for a non-intrusive advisory notice inside Gallery Studio — never modifies storytelling blocks.
 */
export function hasStorytellingClosingMessage(
  storytelling?: GalleryStorytellingConfig | null,
): boolean {
  if (!storytelling?.enabled || !Array.isArray(storytelling.blocks)) return false;
  return storytelling.blocks.some((block) => {
    if (!block || block.visible === false || block.placement !== 'end') return false;
    if (block.type === 'personal-message') {
      return Boolean(block.heading?.trim() || block.body?.trim());
    }
    if (block.type === 'quote') {
      return Boolean(block.quote?.trim());
    }
    return false;
  });
}

/**
 * Resets ONLY footer settings to a clean default state without touching branding, storytelling,
 * themes, cover, layout, or motion configuration.
 */
export function buildResetFooterPatch(
  currentConfig: GalleryDesignConfig,
): Partial<GalleryDesignConfig> {
  const cleanFooter = createDefaultFooterConfig({
    businessName: currentConfig.businessName,
  });
  cleanFooter.closingMessage.enabled = false;
  cleanFooter.closingMessage.heading = undefined;
  cleanFooter.closingMessage.body = '';
  cleanFooter.social.enabled = false;
  cleanFooter.social.links = [];
  cleanFooter.actionButtons = cleanFooter.actionButtons.map((btn) => ({
    ...btn,
    enabled: false,
    destination: '',
    emailSubject: undefined,
    whatsappMessage: undefined,
  }));

  return {
    showFooter: true,
    footer: cleanFooter,
  };
}

export function createEmptyAccountFooterDefaults(): AccountFooterDefaults {
  return {
    socialLinks: [],
    bookingUrl: '',
    portfolioUrl: '',
    publicContactEmail: '',
    publicPhone: '',
    whatsappNumber: '',
    messengerTarget: '',
    primaryActionLabel: 'Book a Session',
    primaryActionType: 'booking',
    secondaryActionLabel: 'View Portfolio',
    secondaryActionType: 'portfolio',
    closingHeading: '',
    closingMessage: '',
  };
}

export function normalizeAccountFooterDefaults(
  raw?: Partial<AccountFooterDefaults> | null,
): AccountFooterDefaults {
  const empty = createEmptyAccountFooterDefaults();
  if (!raw || typeof raw !== 'object') return empty;

  const socialLinks: FooterSocialLinkItem[] = [];
  const rawLinks = Array.isArray(raw.socialLinks) ? raw.socialLinks : [];
  for (let i = 0; i < rawLinks.length && socialLinks.length < MAX_FOOTER_SOCIAL_LINKS; i++) {
    const clean = sanitizeSocialLinkItem(rawLinks[i], i);
    if (clean) socialLinks.push(clean);
  }

  const bookingCheck = validateSafeFooterWebUrl(raw.bookingUrl || '');
  const portfolioCheck = validateSafeFooterWebUrl(raw.portfolioUrl || '');
  const emailCheck = validateFooterEmail(raw.publicContactEmail || '');
  const phoneCheck = validateFooterPhone(raw.publicPhone || '');
  const whatsappCheck = validateFooterWhatsApp(raw.whatsappNumber || '');
  const messengerCheck = validateFooterMessenger(raw.messengerTarget || '');

  const primaryActionType: FooterActionType =
    typeof raw.primaryActionType === 'string' && VALID_ACTION_TYPES.has(raw.primaryActionType)
      ? (raw.primaryActionType as FooterActionType)
      : 'booking';
  const secondaryActionType: FooterActionType =
    typeof raw.secondaryActionType === 'string' && VALID_ACTION_TYPES.has(raw.secondaryActionType)
      ? (raw.secondaryActionType as FooterActionType)
      : 'portfolio';

  return {
    socialLinks,
    bookingUrl: bookingCheck.valid ? bookingCheck.normalized : '',
    portfolioUrl: portfolioCheck.valid ? portfolioCheck.normalized : '',
    publicContactEmail: emailCheck.valid ? emailCheck.normalized : '',
    publicPhone: phoneCheck.valid ? phoneCheck.normalized : '',
    whatsappNumber: whatsappCheck.valid ? whatsappCheck.normalized : '',
    messengerTarget: messengerCheck.valid ? messengerCheck.normalized : '',
    primaryActionLabel: sanitizeFooterInlineText(raw.primaryActionLabel, 48) || 'Book a Session',
    primaryActionType,
    secondaryActionLabel: sanitizeFooterInlineText(raw.secondaryActionLabel, 48) || 'View Portfolio',
    secondaryActionType,
    closingHeading: sanitizeFooterInlineText(raw.closingHeading, 100),
    closingMessage: sanitizeFooterMultilineText(raw.closingMessage, 600),
  };
}

export function isAccountFooterDefaultsConfigured(
  defaults?: AccountFooterDefaults | null,
): boolean {
  if (!defaults) return false;
  return Boolean(
    defaults.socialLinks.some((l) => l.visible && l.url.trim()) ||
      defaults.bookingUrl.trim() ||
      defaults.portfolioUrl.trim() ||
      defaults.publicContactEmail.trim() ||
      defaults.publicPhone.trim() ||
      defaults.whatsappNumber.trim() ||
      defaults.messengerTarget.trim() ||
      defaults.closingHeading.trim() ||
      defaults.closingMessage.trim(),
  );
}

function resolveDefaultDestinationForActionType(
  type: FooterActionType,
  defaults: AccountFooterDefaults,
  brandWebsiteUrl: string,
): string {
  switch (type) {
    case 'booking':
      return defaults.bookingUrl;
    case 'portfolio':
      return defaults.portfolioUrl;
    case 'website':
      return brandWebsiteUrl;
    case 'email':
      return defaults.publicContactEmail;
    case 'phone':
      return defaults.publicPhone;
    case 'whatsapp':
      return defaults.whatsappNumber;
    case 'messenger':
      return defaults.messengerTarget;
    case 'custom':
    default:
      return defaults.bookingUrl || defaults.portfolioUrl || brandWebsiteUrl;
  }
}

/**
 * Builds a copy-on-apply gallery footer patch from the Account Brand Kit's reusable footer defaults.
 * Strictly avoids private account contactEmail — only uses values explicitly configured in footerDefaults.
 */
export function buildGalleryFooterPatchFromBrandKit(
  brandKit: AccountBrandKit,
  currentConfig: GalleryDesignConfig,
): Partial<GalleryDesignConfig> {
  const defaults = normalizeAccountFooterDefaults(brandKit.footerDefaults);
  const currentFooter = normalizeFooterConfig(currentConfig);

  const nextSocialLinks = defaults.socialLinks
    .filter((l) => l.url.trim())
    .map((l, idx) => ({
      ...l,
      id: `social-kit-${l.platform}-${idx + 1}`,
    }));

  const primaryDest = resolveDefaultDestinationForActionType(
    defaults.primaryActionType,
    defaults,
    brandKit.websiteUrl || '',
  );
  const secondaryDest = resolveDefaultDestinationForActionType(
    defaults.secondaryActionType,
    defaults,
    brandKit.websiteUrl || '',
  );

  const nextButtons: FooterActionButtonConfig[] = [
    {
      ...currentFooter.actionButtons[0],
      enabled: Boolean(primaryDest),
      label: defaults.primaryActionLabel || 'Book a Session',
      actionType: defaults.primaryActionType,
      destination: primaryDest,
    },
    {
      ...currentFooter.actionButtons[1],
      enabled: Boolean(secondaryDest && secondaryDest !== primaryDest),
      label: defaults.secondaryActionLabel || 'View Portfolio',
      actionType: defaults.secondaryActionType,
      destination: secondaryDest && secondaryDest !== primaryDest ? secondaryDest : '',
    },
  ];

  const hasClosing = Boolean(defaults.closingHeading.trim() || defaults.closingMessage.trim());

  const nextFooter: GalleryFooterConfig = {
    ...currentFooter,
    closingMessage: hasClosing
      ? {
          ...currentFooter.closingMessage,
          enabled: true,
          preset: 'custom',
          heading: defaults.closingHeading || undefined,
          body: defaults.closingMessage,
        }
      : currentFooter.closingMessage,
    social:
      nextSocialLinks.length > 0
        ? {
            ...currentFooter.social,
            enabled: true,
            links: nextSocialLinks,
          }
        : currentFooter.social,
    actionButtons: nextButtons,
    copyright: {
      ...currentFooter.copyright,
      enabled: true,
      businessName: currentFooter.copyright.businessName || brandKit.businessName || '',
    },
  };

  return {
    showFooter: true,
    footer: nextFooter,
  };
}
