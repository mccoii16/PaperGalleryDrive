import type {
  AccountBrandKit,
  AppSettings,
  BrandAccentTargets,
  BrandAlignment,
  BrandCoverPlacement,
  BrandCreditPlacement,
  BrandCreditPrefixPreset,
  BrandDisplayMode,
  BrandLogoAssetRef,
  BrandLogoSizePreset,
  BrandLogoVariantMode,
  GalleryBrandingConfig,
  GalleryDesignConfig,
} from '../types/gallery';
import {
  getContrastRatio,
  isDarkColor,
  normalizeHexColor,
  parseHexColor,
} from './galleryDesignStudio';
import type { ResolvedGalleryTheme } from './galleryGridUtils';
import { normalizeAccountFooterDefaults } from './footerEngine';

export const MAX_BRAND_LOGO_BYTES = 2 * 1024 * 1024; // 2MB

export const ALLOWED_BRAND_LOGO_MIME_TYPES: ReadonlyArray<
  'image/png' | 'image/webp' | 'image/jpeg'
> = ['image/png', 'image/webp', 'image/jpeg'] as const;

export const BRAND_DISPLAY_MODE_OPTIONS: ReadonlyArray<{
  value: BrandDisplayMode;
  label: string;
}> = [
  { value: 'logo-only', label: 'Logo only' },
  { value: 'name-only', label: 'Name only' },
  { value: 'logo-and-name', label: 'Logo + Name' },
] as const;

export const BRAND_LOGO_VARIANT_OPTIONS: ReadonlyArray<{
  value: BrandLogoVariantMode;
  label: string;
}> = [
  { value: 'auto', label: 'Auto' },
  { value: 'light', label: 'Light logo' },
  { value: 'dark', label: 'Dark logo' },
] as const;

export const BRAND_LOGO_SIZE_PRESETS: ReadonlyArray<{
  value: BrandLogoSizePreset;
  label: string;
  widthPx: number;
}> = [
  { value: 'sm', label: 'Small', widthPx: 72 },
  { value: 'md', label: 'Medium', widthPx: 120 },
  { value: 'lg', label: 'Large', widthPx: 176 },
  { value: 'custom', label: 'Custom', widthPx: 120 },
] as const;

export const BRAND_ALIGNMENT_OPTIONS: ReadonlyArray<{
  value: BrandAlignment;
  label: string;
}> = [
  { value: 'left', label: 'Left' },
  { value: 'center', label: 'Center' },
  { value: 'right', label: 'Right' },
] as const;

export const BRAND_COVER_PLACEMENT_OPTIONS: ReadonlyArray<{
  value: BrandCoverPlacement;
  label: string;
}> = [
  { value: 'above-title', label: 'Above title' },
  { value: 'below-description', label: 'Below copy' },
  { value: 'hidden', label: 'Hidden' },
] as const;

export const BRAND_CREDIT_PREFIX_OPTIONS: ReadonlyArray<{
  value: BrandCreditPrefixPreset;
  label: string;
}> = [
  { value: 'Photography by', label: 'Photography by' },
  { value: 'Captured by', label: 'Captured by' },
  { value: 'A gallery by', label: 'A gallery by' },
  { value: 'Presented by', label: 'Presented by' },
  { value: 'custom', label: 'Custom' },
] as const;

export const BRAND_CREDIT_PLACEMENT_OPTIONS: ReadonlyArray<{
  value: BrandCreditPlacement;
  label: string;
}> = [
  { value: 'below-cover-description', label: 'Cover' },
  { value: 'above-gallery', label: 'Above photos' },
  { value: 'footer', label: 'Footer' },
] as const;

export const DEFAULT_BRAND_ACCENT_TARGETS: BrandAccentTargets = {
  activeCollection: true,
  buttons: true,
  links: true,
  selectedStates: true,
  decorativeAccents: true,
};

const VALID_DISPLAY_MODES: ReadonlySet<string> = new Set([
  'logo-only',
  'name-only',
  'logo-and-name',
]);
const VALID_VARIANT_MODES: ReadonlySet<string> = new Set(['auto', 'light', 'dark']);
const VALID_SIZE_PRESETS: ReadonlySet<string> = new Set(['sm', 'md', 'lg', 'custom']);
const VALID_ALIGNMENTS: ReadonlySet<string> = new Set(['left', 'center', 'right']);
const VALID_COVER_PLACEMENTS: ReadonlySet<string> = new Set([
  'above-title',
  'below-description',
  'hidden',
]);
const VALID_CREDIT_PREFIXES: ReadonlySet<string> = new Set([
  'Photography by',
  'Captured by',
  'A gallery by',
  'Presented by',
  'custom',
]);
const VALID_CREDIT_PLACEMENTS: ReadonlySet<string> = new Set([
  'below-cover-description',
  'above-gallery',
  'footer',
]);

function clampInt(raw: unknown, min: number, max: number, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, Math.round(raw)));
}

export function sanitizeBrandPlainText(raw: unknown, maxLength: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/\r\n?/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

/**
 * Detects legacy default footer strings that duplicate the dedicated
 * "Delivered with Piclaya" platform attribution badge in the gallery footer.
 */
export function isRedundantPlatformAttributionText(text?: string | null): boolean {
  if (typeof text !== 'string') return false;
  const normalized = text
    .trim()
    .toLowerCase()
    .replace(/[.,!·•—-]+$/g, '')
    .replace(/\s+/g, ' ');
  if (!normalized) return false;
  return (
    normalized === 'delivered with piclaya' ||
    normalized === 'photographs delivered with piclaya' ||
    normalized === 'photos delivered with piclaya' ||
    normalized === 'powered by piclaya' ||
    normalized === 'gallery delivered with piclaya'
  );
}

export interface BrandWebsiteValidationResult {
  valid: boolean;
  normalized: string;
  error?: string;
}

/**
 * Validates and normalizes photographer website links.
 * Accepts ONLY http:// and https:// URLs with a valid hostname.
 * Strictly blocks javascript:, data:, vbscript:, file:, and malformed links.
 */
export function validateSafeBrandWebsiteUrl(raw: unknown): BrandWebsiteValidationResult {
  if (typeof raw !== 'string') {
    return { valid: true, normalized: '' };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: true, normalized: '' };
  }

  // Reject explicit non-HTTP(S) schemes immediately (including javascript:, data:, vbscript:)
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return {
      valid: false,
      normalized: '',
      error: 'Website URL must start with https:// or http://',
    };
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        valid: false,
        normalized: '',
        error: 'Website URL must use https:// or http://',
      };
    }
    const host = parsed.hostname.toLowerCase();
    if (!host || !host.includes('.') || host.startsWith('.') || host.endsWith('.')) {
      return {
        valid: false,
        normalized: '',
        error: 'Enter a valid website domain (e.g. https://yourstudio.com)',
      };
    }
    if (/[\s<>"'`]/.test(candidate)) {
      return {
        valid: false,
        normalized: '',
        error: 'Website URL contains invalid characters',
      };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return {
      valid: false,
      normalized: '',
      error: 'Enter a valid website URL (e.g. https://yourstudio.com)',
    };
  }
}

export interface LogoFileValidationResult {
  valid: boolean;
  error?: string;
}

export function validateLogoFileMetadata(file: {
  name?: string;
  type?: string;
  size: number;
}): LogoFileValidationResult {
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { valid: false, error: 'Logo file is empty.' };
  }
  if (file.size > MAX_BRAND_LOGO_BYTES) {
    return { valid: false, error: 'Logo must be 2 MB or smaller.' };
  }
  const mime = (file.type || '').toLowerCase();
  if (
    !ALLOWED_BRAND_LOGO_MIME_TYPES.includes(mime as 'image/png' | 'image/webp' | 'image/jpeg')
  ) {
    return { valid: false, error: 'Use a PNG, WebP, or JPEG logo image.' };
  }
  return { valid: true };
}

/**
 * Sanitizes a stored logo reference.
 * Strictly blocks base64/data: URLs so raw image data is never saved in gallery documents.
 * Permits relative authorized asset paths (/api/brand-assets/...) or validated http(s) URLs.
 */
export function sanitizeBrandLogoRef(raw: unknown): BrandLogoAssetRef | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, unknown>;
  const rawUrl = typeof src.url === 'string' ? src.url.trim() : '';
  if (!rawUrl) return null;

  // Strictly block base64 / data: / javascript: / blob: URLs in persisted config
  if (/^(data:|javascript:|vbscript:|blob:)/i.test(rawUrl)) {
    return null;
  }

  const isAuthorizedAssetPath = /^\/api\/brand-assets\/[a-zA-Z0-9_-]{6,120}$/.test(rawUrl);
  let safeUrl = '';
  if (isAuthorizedAssetPath) {
    safeUrl = rawUrl;
  } else {
    const check = validateSafeBrandWebsiteUrl(rawUrl);
    if (!check.valid || !check.normalized) return null;
    safeUrl = check.normalized;
  }

  const assetId =
    typeof src.assetId === 'string' && /^[a-zA-Z0-9_-]{6,120}$/.test(src.assetId.trim())
      ? src.assetId.trim()
      : isAuthorizedAssetPath
        ? rawUrl.split('/').pop()
        : undefined;

  const filename = sanitizeBrandPlainText(src.filename, 140) || undefined;
  const mimeType =
    typeof src.mimeType === 'string' &&
    ALLOWED_BRAND_LOGO_MIME_TYPES.includes(
      src.mimeType as 'image/png' | 'image/webp' | 'image/jpeg',
    )
      ? src.mimeType
      : undefined;
  const width =
    typeof src.width === 'number' && Number.isFinite(src.width) && src.width > 0
      ? Math.round(src.width)
      : undefined;
  const height =
    typeof src.height === 'number' && Number.isFinite(src.height) && src.height > 0
      ? Math.round(src.height)
      : undefined;
  const sizeBytes =
    typeof src.sizeBytes === 'number' &&
    Number.isFinite(src.sizeBytes) &&
    src.sizeBytes > 0 &&
    src.sizeBytes <= MAX_BRAND_LOGO_BYTES
      ? Math.round(src.sizeBytes)
      : undefined;

  return {
    assetId,
    url: safeUrl,
    filename,
    mimeType,
    width,
    height,
    sizeBytes,
  };
}

export function extractBrandAssetIdsFromBranding(
  branding?: GalleryBrandingConfig | AccountBrandKit | null,
): string[] {
  if (!branding) return [];
  const ids = new Set<string>();
  const candidates = [branding.lightLogo, branding.darkLogo];
  for (const logo of candidates) {
    if (!logo) continue;
    if (logo.assetId && /^[a-zA-Z0-9_-]{6,120}$/.test(logo.assetId)) {
      ids.add(logo.assetId);
    } else if (typeof logo.url === 'string') {
      const match = logo.url.match(/^\/api\/brand-assets\/([a-zA-Z0-9_-]{6,120})$/);
      if (match) ids.add(match[1]);
    }
  }
  return Array.from(ids);
}

export function createDefaultBrandingConfig(
  fromConfig?: Partial<GalleryDesignConfig>,
): GalleryBrandingConfig {
  const businessName = sanitizeBrandPlainText(
    fromConfig?.businessName || fromConfig?.logoText || '',
    100,
  );
  const legacyLogo = fromConfig?.logoUrl
    ? sanitizeBrandLogoRef({ url: fromConfig.logoUrl })
    : null;
  const legacyWebsite = validateSafeBrandWebsiteUrl(fromConfig?.websiteUrl || '');
  const hasLegacyBranding = Boolean(
    fromConfig?.showBranding !== false && (businessName || legacyLogo),
  );

  return {
    enabled: hasLegacyBranding,
    businessName,
    tagline: '',
    displayMode: legacyLogo && businessName ? 'logo-and-name' : legacyLogo ? 'logo-only' : 'name-only',
    lightLogo: legacyLogo,
    darkLogo: null,
    logoVariantMode: 'auto',
    logoSizePreset: 'md',
    logoWidthPx: 120,
    mobileLogoWidthPx: undefined,
    showInNav: fromConfig?.showBranding !== false,
    navAlignment: 'left',
    showInCover: false,
    coverPlacement: 'above-title',
    coverAlignment: 'center',
    showInFooter: fromConfig?.showBranding !== false,
    footerAlignment: 'center',
    creditEnabled: false,
    creditPrefixPreset: 'Photography by',
    creditCustomPrefix: '',
    creditName: businessName,
    creditWebsiteUrl: legacyWebsite.valid ? legacyWebsite.normalized : '',
    creditPlacement: 'footer',
    useBrandAccentColor: false,
    brandAccentColor: undefined,
    brandAccentTargets: { ...DEFAULT_BRAND_ACCENT_TARGETS },
    websiteLinkEnabled: Boolean(legacyWebsite.valid && legacyWebsite.normalized),
    websiteUrl: legacyWebsite.valid ? legacyWebsite.normalized : '',
    websiteOpenInNewTab: true,
    sourceMode: 'custom',
  };
}

/**
 * Normalizes a gallery's branding configuration safely, preserving backward compatibility
 * for existing galleries that do not yet have a `branding` object.
 */
export function normalizeBrandingConfig(config: GalleryDesignConfig): GalleryBrandingConfig {
  const defaults = createDefaultBrandingConfig(config);
  const raw = config.branding;
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }

  const businessName = sanitizeBrandPlainText(
    raw.businessName !== undefined ? raw.businessName : defaults.businessName,
    100,
  );
  const tagline = sanitizeBrandPlainText(raw.tagline, 140);
  const displayMode: BrandDisplayMode =
    typeof raw.displayMode === 'string' && VALID_DISPLAY_MODES.has(raw.displayMode)
      ? (raw.displayMode as BrandDisplayMode)
      : defaults.displayMode;

  const lightLogo = sanitizeBrandLogoRef(raw.lightLogo);
  const darkLogo = sanitizeBrandLogoRef(raw.darkLogo);
  const logoVariantMode: BrandLogoVariantMode =
    typeof raw.logoVariantMode === 'string' && VALID_VARIANT_MODES.has(raw.logoVariantMode)
      ? (raw.logoVariantMode as BrandLogoVariantMode)
      : 'auto';
  const logoSizePreset: BrandLogoSizePreset =
    typeof raw.logoSizePreset === 'string' && VALID_SIZE_PRESETS.has(raw.logoSizePreset)
      ? (raw.logoSizePreset as BrandLogoSizePreset)
      : 'md';
  const presetMeta = BRAND_LOGO_SIZE_PRESETS.find((p) => p.value === logoSizePreset);
  const logoWidthPx =
    logoSizePreset === 'custom'
      ? clampInt(raw.logoWidthPx, 40, 240, 120)
      : presetMeta?.widthPx || 120;
  const mobileLogoWidthPx =
    typeof raw.mobileLogoWidthPx === 'number' && Number.isFinite(raw.mobileLogoWidthPx)
      ? clampInt(raw.mobileLogoWidthPx, 32, 180, Math.min(logoWidthPx, 120))
      : undefined;

  const navAlignment: BrandAlignment =
    typeof raw.navAlignment === 'string' && VALID_ALIGNMENTS.has(raw.navAlignment)
      ? (raw.navAlignment as BrandAlignment)
      : 'left';
  const coverPlacement: BrandCoverPlacement =
    typeof raw.coverPlacement === 'string' && VALID_COVER_PLACEMENTS.has(raw.coverPlacement)
      ? (raw.coverPlacement as BrandCoverPlacement)
      : 'above-title';
  const coverAlignment: BrandAlignment =
    typeof raw.coverAlignment === 'string' && VALID_ALIGNMENTS.has(raw.coverAlignment)
      ? (raw.coverAlignment as BrandAlignment)
      : 'center';
  const footerAlignment: BrandAlignment =
    typeof raw.footerAlignment === 'string' && VALID_ALIGNMENTS.has(raw.footerAlignment)
      ? (raw.footerAlignment as BrandAlignment)
      : 'center';

  const creditPrefixPreset: BrandCreditPrefixPreset =
    typeof raw.creditPrefixPreset === 'string' &&
    VALID_CREDIT_PREFIXES.has(raw.creditPrefixPreset)
      ? (raw.creditPrefixPreset as BrandCreditPrefixPreset)
      : 'Photography by';
  const creditPlacement: BrandCreditPlacement =
    typeof raw.creditPlacement === 'string' && VALID_CREDIT_PLACEMENTS.has(raw.creditPlacement)
      ? (raw.creditPlacement as BrandCreditPlacement)
      : 'footer';

  const rawTargets = (raw.brandAccentTargets || {}) as Partial<BrandAccentTargets>;
  const brandAccentTargets: BrandAccentTargets = {
    activeCollection: rawTargets.activeCollection !== false,
    buttons: rawTargets.buttons !== false,
    links: rawTargets.links !== false,
    selectedStates: rawTargets.selectedStates !== false,
    decorativeAccents: rawTargets.decorativeAccents !== false,
  };

  const validBrandAccent =
    typeof raw.brandAccentColor === 'string' && parseHexColor(raw.brandAccentColor)
      ? normalizeHexColor(raw.brandAccentColor, '#7020F8')
      : undefined;

  const websiteCheck = validateSafeBrandWebsiteUrl(raw.websiteUrl || '');
  const creditWebsiteCheck = validateSafeBrandWebsiteUrl(raw.creditWebsiteUrl || '');

  return {
    enabled: raw.enabled === true,
    businessName,
    tagline: tagline || undefined,
    displayMode,
    lightLogo,
    darkLogo,
    logoVariantMode,
    logoSizePreset,
    logoWidthPx,
    mobileLogoWidthPx,
    showInNav: raw.showInNav !== false,
    navAlignment,
    showInCover: raw.showInCover === true,
    coverPlacement,
    coverAlignment,
    showInFooter: raw.showInFooter !== false,
    footerAlignment,
    creditEnabled: raw.creditEnabled === true,
    creditPrefixPreset,
    creditCustomPrefix: sanitizeBrandPlainText(raw.creditCustomPrefix, 48) || undefined,
    creditName: sanitizeBrandPlainText(raw.creditName, 100) || undefined,
    creditWebsiteUrl: creditWebsiteCheck.valid && creditWebsiteCheck.normalized
      ? creditWebsiteCheck.normalized
      : undefined,
    creditPlacement,
    useBrandAccentColor: raw.useBrandAccentColor === true && Boolean(validBrandAccent),
    brandAccentColor: validBrandAccent,
    brandAccentTargets,
    websiteLinkEnabled: raw.websiteLinkEnabled === true,
    websiteUrl: websiteCheck.valid && websiteCheck.normalized ? websiteCheck.normalized : undefined,
    websiteOpenInNewTab: raw.websiteOpenInNewTab !== false,
    sourceMode: raw.sourceMode === 'brand-kit' ? 'brand-kit' : 'custom',
    appliedBrandKitAt:
      typeof raw.appliedBrandKitAt === 'string' && raw.appliedBrandKitAt.trim()
        ? raw.appliedBrandKitAt.trim().slice(0, 64)
        : undefined,
  };
}

export function createDefaultAccountBrandKit(
  settings?: Partial<AppSettings>,
): AccountBrandKit {
  const businessName = sanitizeBrandPlainText(settings?.businessName || '', 100);
  const websiteCheck = validateSafeBrandWebsiteUrl(settings?.websiteUrl || '');
  const legacyLogo = settings?.logoUrl ? sanitizeBrandLogoRef({ url: settings.logoUrl }) : null;
  const accent = parseHexColor(settings?.defaultAccentColor)
    ? normalizeHexColor(settings?.defaultAccentColor, '#7020F8')
    : '#7020F8';

  return {
    businessName,
    tagline: '',
    lightLogo: legacyLogo,
    darkLogo: null,
    websiteUrl: websiteCheck.valid ? websiteCheck.normalized : '',
    brandAccentColor: accent,
    useBrandAccentColor: false,
    creditEnabled: false,
    creditPrefixPreset: 'Photography by',
    creditCustomPrefix: '',
    creditName: businessName,
    creditWebsiteUrl: websiteCheck.valid ? websiteCheck.normalized : '',
    creditPlacement: 'footer',
    applyToNewGalleries: false,
  };
}

export function normalizeAccountBrandKit(
  raw?: Partial<AccountBrandKit> | null,
  fallbackSettings?: Partial<AppSettings>,
): AccountBrandKit {
  const defaults = createDefaultAccountBrandKit(fallbackSettings);
  if (!raw || typeof raw !== 'object') return defaults;

  const businessName = sanitizeBrandPlainText(
    raw.businessName !== undefined ? raw.businessName : defaults.businessName,
    100,
  );
  const tagline = sanitizeBrandPlainText(raw.tagline, 140);
  const websiteCheck = validateSafeBrandWebsiteUrl(raw.websiteUrl ?? defaults.websiteUrl);
  const creditWebsiteCheck = validateSafeBrandWebsiteUrl(raw.creditWebsiteUrl ?? '');
  const accent = parseHexColor(raw.brandAccentColor)
    ? normalizeHexColor(raw.brandAccentColor, defaults.brandAccentColor)
    : defaults.brandAccentColor;

  const creditPrefixPreset: BrandCreditPrefixPreset =
    typeof raw.creditPrefixPreset === 'string' &&
    VALID_CREDIT_PREFIXES.has(raw.creditPrefixPreset)
      ? (raw.creditPrefixPreset as BrandCreditPrefixPreset)
      : 'Photography by';
  const creditPlacement: BrandCreditPlacement =
    typeof raw.creditPlacement === 'string' && VALID_CREDIT_PLACEMENTS.has(raw.creditPlacement)
      ? (raw.creditPlacement as BrandCreditPlacement)
      : 'footer';

  return {
    businessName,
    tagline,
    lightLogo: sanitizeBrandLogoRef(raw.lightLogo),
    darkLogo: sanitizeBrandLogoRef(raw.darkLogo),
    websiteUrl: websiteCheck.valid ? websiteCheck.normalized : '',
    brandAccentColor: accent,
    useBrandAccentColor: raw.useBrandAccentColor === true,
    creditEnabled: raw.creditEnabled === true,
    creditPrefixPreset,
    creditCustomPrefix: sanitizeBrandPlainText(raw.creditCustomPrefix, 48),
    creditName: sanitizeBrandPlainText(raw.creditName, 100),
    creditWebsiteUrl: creditWebsiteCheck.valid ? creditWebsiteCheck.normalized : '',
    creditPlacement,
    applyToNewGalleries: raw.applyToNewGalleries === true,
    footerDefaults: raw.footerDefaults
      ? normalizeAccountFooterDefaults(raw.footerDefaults)
      : undefined,
    updatedAt:
      typeof raw.updatedAt === 'string' && raw.updatedAt.trim()
        ? raw.updatedAt.trim().slice(0, 64)
        : undefined,
  };
}

export function isAccountBrandKitConfigured(kit?: AccountBrandKit | null): boolean {
  if (!kit) return false;
  return Boolean(
    kit.businessName.trim() ||
      kit.lightLogo?.url ||
      kit.darkLogo?.url ||
      kit.tagline.trim() ||
      kit.websiteUrl.trim(),
  );
}

/**
 * Copies the user's Account Brand Kit into a gallery's design configuration patch
 * (copy-on-apply so future Brand Kit edits never silently alter already-published galleries).
 */
export function buildGalleryBrandingPatchFromBrandKit(
  brandKit: AccountBrandKit,
  currentConfig: GalleryDesignConfig,
  nowIso: string = new Date().toISOString(),
): Partial<GalleryDesignConfig> {
  const normalizedKit = normalizeAccountBrandKit(brandKit);
  const currentBranding = normalizeBrandingConfig(currentConfig);
  const hasAnyLogo = Boolean(normalizedKit.lightLogo?.url || normalizedKit.darkLogo?.url);
  const hasName = Boolean(normalizedKit.businessName.trim());

  const nextDisplayMode: BrandDisplayMode = hasAnyLogo
    ? hasName
      ? 'logo-and-name'
      : 'logo-only'
    : 'name-only';

  const nextBranding: GalleryBrandingConfig = {
    ...currentBranding,
    enabled: true,
    businessName: normalizedKit.businessName,
    tagline: normalizedKit.tagline || undefined,
    displayMode: nextDisplayMode,
    lightLogo: normalizedKit.lightLogo ? { ...normalizedKit.lightLogo } : null,
    darkLogo: normalizedKit.darkLogo ? { ...normalizedKit.darkLogo } : null,
    logoVariantMode: 'auto',
    showInNav: true,
    showInFooter: true,
    creditEnabled: normalizedKit.creditEnabled,
    creditPrefixPreset: normalizedKit.creditPrefixPreset,
    creditCustomPrefix: normalizedKit.creditCustomPrefix || undefined,
    creditName: normalizedKit.creditName || normalizedKit.businessName || undefined,
    creditWebsiteUrl: normalizedKit.creditWebsiteUrl || normalizedKit.websiteUrl || undefined,
    creditPlacement: normalizedKit.creditPlacement,
    useBrandAccentColor: normalizedKit.useBrandAccentColor && Boolean(normalizedKit.brandAccentColor),
    brandAccentColor: normalizedKit.brandAccentColor || currentBranding.brandAccentColor,
    brandAccentTargets: { ...currentBranding.brandAccentTargets },
    websiteLinkEnabled: Boolean(normalizedKit.websiteUrl),
    websiteUrl: normalizedKit.websiteUrl || undefined,
    websiteOpenInNewTab: true,
    sourceMode: 'brand-kit',
    appliedBrandKitAt: nowIso,
  };

  return {
    showBranding: true,
    businessName: normalizedKit.businessName || currentConfig.businessName,
    logoText: normalizedKit.businessName || currentConfig.logoText,
    logoUrl: normalizedKit.lightLogo?.url || normalizedKit.darkLogo?.url || '',
    websiteUrl: normalizedKit.websiteUrl || '',
    branding: nextBranding,
  };
}

/**
 * Selects the optimal logo asset for the actual display surface (light vs dark),
 * falling back cleanly to the other uploaded variant if only one was provided.
 */
export function resolveEffectiveBrandLogo(
  branding: GalleryBrandingConfig,
  surfaceIsDark: boolean,
): { asset: BrandLogoAssetRef | null; variant: 'light' | 'dark' | null } {
  const light = branding.lightLogo?.url ? branding.lightLogo : null;
  const dark = branding.darkLogo?.url ? branding.darkLogo : null;

  if (!light && !dark) {
    return { asset: null, variant: null };
  }

  if (branding.logoVariantMode === 'light') {
    return light ? { asset: light, variant: 'light' } : { asset: dark, variant: 'dark' };
  }
  if (branding.logoVariantMode === 'dark') {
    return dark ? { asset: dark, variant: 'dark' } : { asset: light, variant: 'light' };
  }

  // Automatic selection based on actual surface polarity:
  // lightLogo = logo designed for light backgrounds
  // darkLogo = logo designed for dark backgrounds
  if (surfaceIsDark) {
    return dark ? { asset: dark, variant: 'dark' } : { asset: light, variant: 'light' };
  }
  return light ? { asset: light, variant: 'light' } : { asset: dark, variant: 'dark' };
}

export interface ResolvedBrandDisplay {
  showLogo: boolean;
  showName: boolean;
  logo: BrandLogoAssetRef | null;
  businessName: string;
  tagline: string;
  href: string | null;
  openInNewTab: boolean;
}

/**
 * Resolves what should actually render for a brand mark.
 * Guarantees graceful fallback to business name when logo is missing or fails to load,
 * and never renders broken images or empty placeholders.
 */
export function resolveEffectiveBrandDisplay(
  branding: GalleryBrandingConfig,
  surfaceIsDark: boolean,
  logoFailed = false,
): ResolvedBrandDisplay {
  const businessName = branding.businessName.trim();
  const tagline = branding.tagline?.trim() || '';
  const { asset } = resolveEffectiveBrandLogo(branding, surfaceIsDark);
  const usableLogo = !logoFailed && asset?.url ? asset : null;

  let showLogo = false;
  let showName = false;

  if (branding.displayMode === 'logo-only') {
    if (usableLogo) {
      showLogo = true;
    } else if (businessName) {
      // Graceful fallback to business name when no logo is available or load fails
      showName = true;
    }
  } else if (branding.displayMode === 'name-only') {
    showName = Boolean(businessName);
  } else {
    // logo-and-name
    showLogo = Boolean(usableLogo);
    showName = Boolean(businessName);
  }

  const urlCheck =
    branding.websiteLinkEnabled && branding.websiteUrl
      ? validateSafeBrandWebsiteUrl(branding.websiteUrl)
      : { valid: false, normalized: '' };

  return {
    showLogo,
    showName,
    logo: showLogo ? usableLogo : null,
    businessName,
    tagline,
    href: urlCheck.valid && urlCheck.normalized ? urlCheck.normalized : null,
    openInNewTab: branding.websiteOpenInNewTab !== false,
  };
}

export interface ResolvedLogoDimensions {
  maxWidthPx: number;
  maxHeightPx: number;
}

/**
 * Computes responsive logo bounding dimensions so logos never distort, crop,
 * or make gallery navigation bars oversized on desktop or mobile.
 */
export function resolveLogoDimensionsPx(
  branding: GalleryBrandingConfig,
  containerWidth: number,
  location: 'nav' | 'cover' | 'footer',
): ResolvedLogoDimensions {
  const isMobile = containerWidth < 640;
  const presetMeta = BRAND_LOGO_SIZE_PRESETS.find((p) => p.value === branding.logoSizePreset);
  const baseDesktopWidth =
    branding.logoSizePreset === 'custom'
      ? clampInt(branding.logoWidthPx, 40, 240, 120)
      : presetMeta?.widthPx || 120;

  const baseWidth = isMobile
    ? branding.mobileLogoWidthPx !== undefined
      ? clampInt(branding.mobileLogoWidthPx, 32, 180, Math.round(baseDesktopWidth * 0.72))
      : Math.max(36, Math.min(136, Math.round(baseDesktopWidth * 0.72)))
    : baseDesktopWidth;

  if (location === 'nav') {
    // Navigation bars must stay refined and never oversized
    const navMaxWidth = isMobile ? Math.min(baseWidth, 124) : Math.min(baseWidth, 180);
    const navMaxHeight = isMobile ? 28 : 36;
    return { maxWidthPx: navMaxWidth, maxHeightPx: navMaxHeight };
  }

  if (location === 'cover') {
    const coverMaxWidth = isMobile ? Math.min(baseWidth, 168) : Math.min(baseWidth, 240);
    const coverMaxHeight = isMobile ? 48 : 68;
    return { maxWidthPx: coverMaxWidth, maxHeightPx: coverMaxHeight };
  }

  // Footer
  const footerMaxWidth = isMobile ? Math.min(baseWidth, 160) : Math.min(baseWidth, 220);
  const footerMaxHeight = isMobile ? 38 : 52;
  return { maxWidthPx: footerMaxWidth, maxHeightPx: footerMaxHeight };
}

export interface ResolvedPhotographerCredit {
  visible: boolean;
  prefix: string;
  name: string;
  fullText: string;
  href: string | null;
  openInNewTab: boolean;
  placement: BrandCreditPlacement;
}

/**
 * Resolves the Photographer Credit text and visibility, automatically preventing
 * redundant branding when an identical business name is already rendered on the same surface.
 */
export function resolvePhotographerCredit(
  branding: GalleryBrandingConfig,
  context: {
    surface: BrandCreditPlacement;
    surfaceShowsIdenticalName?: boolean;
  },
): ResolvedPhotographerCredit {
  const empty: ResolvedPhotographerCredit = {
    visible: false,
    prefix: '',
    name: '',
    fullText: '',
    href: null,
    openInNewTab: true,
    placement: branding.creditPlacement,
  };

  if (!branding.enabled || !branding.creditEnabled) return empty;
  if (branding.creditPlacement !== context.surface) return empty;

  const name = (branding.creditName?.trim() || branding.businessName.trim()).trim();
  if (!name) return empty;

  const prefix =
    branding.creditPrefixPreset === 'custom'
      ? (branding.creditCustomPrefix || '').trim()
      : branding.creditPrefixPreset;

  // Prevent redundant branding when identical business name is already shown directly
  // on the same surface AND there is no distinct editorial credit prefix adding context
  if (
    context.surfaceShowsIdenticalName &&
    name.toLowerCase() === branding.businessName.trim().toLowerCase() &&
    !prefix
  ) {
    return empty;
  }

  // Also avoid repeating the identical studio name directly under itself on cover/footer
  // unless the credit offers a distinct photographer name or distinct link
  const brandHrefCheck =
    branding.websiteLinkEnabled && branding.websiteUrl
      ? validateSafeBrandWebsiteUrl(branding.websiteUrl)
      : { valid: false, normalized: '' };
  const rawCreditUrl = branding.creditWebsiteUrl || (branding.websiteLinkEnabled ? branding.websiteUrl : '');
  const creditHrefCheck = rawCreditUrl
    ? validateSafeBrandWebsiteUrl(rawCreditUrl)
    : { valid: false, normalized: '' };

  if (
    context.surfaceShowsIdenticalName &&
    name.toLowerCase() === branding.businessName.trim().toLowerCase() &&
    (creditHrefCheck.normalized || '') === (brandHrefCheck.normalized || '')
  ) {
    return empty;
  }

  const fullText = prefix ? `${prefix} ${name}` : name;

  return {
    visible: true,
    prefix,
    name,
    fullText,
    href: creditHrefCheck.valid && creditHrefCheck.normalized ? creditHrefCheck.normalized : null,
    openInNewTab: branding.websiteOpenInNewTab !== false,
    placement: branding.creditPlacement,
  };
}

/**
 * Applies optional custom brand accent color overrides selectively to the checked
 * gallery targets while keeping the saved base theme palette completely untouched
 * when disabled or unchecked, and guaranteeing accessible button foreground contrast.
 */
export function applyBrandColorOverridesToTheme(
  baseTheme: ResolvedGalleryTheme,
  config: GalleryDesignConfig,
): ResolvedGalleryTheme {
  const baseWithTargets: ResolvedGalleryTheme = {
    ...baseTheme,
    activeCollectionAccent: baseTheme.activeCollectionAccent || baseTheme.accent,
    linkAccent: baseTheme.linkAccent || baseTheme.accent,
    selectedAccent: baseTheme.selectedAccent || baseTheme.accent,
    decorativeAccent: baseTheme.decorativeAccent || baseTheme.accent,
  };

  if (!config.branding) {
    return baseWithTargets;
  }

  const branding = normalizeBrandingConfig(config);
  if (!branding.enabled || !branding.useBrandAccentColor || !branding.brandAccentColor) {
    return baseWithTargets;
  }

  const brandHex = normalizeHexColor(branding.brandAccentColor, baseTheme.accent);
  const targets = branding.brandAccentTargets;

  // Compute accessible button foreground color against brandHex
  const whiteContrast = getContrastRatio('#FFFFFF', brandHex);
  const darkContrast = getContrastRatio('#111114', brandHex);
  const accessibleBtnText = whiteContrast >= darkContrast ? '#FFFFFF' : '#111114';

  // Ensure links/active accents have readable contrast on the gallery background
  const bgContrast = getContrastRatio(brandHex, baseTheme.pageBg);
  const readableSurfaceAccent =
    bgContrast >= 2.6
      ? brandHex
      : isDarkColor(baseTheme.pageBg)
        ? '#FFFFFF'
        : '#111114';

  return {
    ...baseWithTargets,
    primaryBtnBg: targets.buttons ? brandHex : baseWithTargets.primaryBtnBg,
    primaryBtnText: targets.buttons ? accessibleBtnText : baseWithTargets.primaryBtnText,
    activeCollectionAccent: targets.activeCollection
      ? readableSurfaceAccent
      : baseWithTargets.activeCollectionAccent,
    linkAccent: targets.links ? readableSurfaceAccent : baseWithTargets.linkAccent,
    selectedAccent: targets.selectedStates ? brandHex : baseWithTargets.selectedAccent,
    decorativeAccent: targets.decorativeAccents ? brandHex : baseWithTargets.decorativeAccent,
  };
}
