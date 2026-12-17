import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { AccountBrandKit, GalleryBrandingConfig, GalleryDesignConfig } from '../types/gallery';
import {
  MAX_BRAND_LOGO_BYTES,
  applyBrandColorOverridesToTheme,
  buildGalleryBrandingPatchFromBrandKit,
  createDefaultAccountBrandKit,
  createDefaultBrandingConfig,
  extractBrandAssetIdsFromBranding,
  isAccountBrandKitConfigured,
  isRedundantPlatformAttributionText,
  normalizeAccountBrandKit,
  normalizeBrandingConfig,
  resolveEffectiveBrandDisplay,
  resolveEffectiveBrandLogo,
  resolveLogoDimensionsPx,
  resolvePhotographerCredit,
  sanitizeBrandLogoRef,
  validateLogoFileMetadata,
  validateSafeBrandWebsiteUrl,
} from './brandingEngine';
import type { AppSettings } from '../types/gallery';
import { createDefaultDesignConfig } from './galleryUtils';
import { getContrastRatio, resolveStudioGalleryTheme } from './galleryDesignStudio';

const TEST_SETTINGS: AppSettings = {
  businessName: 'Atelier Solis Photography',
  logoText: 'SOLIS',
  logoUrl: '',
  contactEmail: 'hello@ateliersolis.ph',
  websiteUrl: 'https://ateliersolis.ph',
  facebookUrl: '',
  messengerUrl: '',
  footerMessage: '',
  publicBaseUrl: '',
  defaultExpirationDays: 90,
  defaultAllowIndividualDownload: true,
  defaultAllowBulkDownload: true,
  defaultTheme: 'light',
  defaultBackgroundColor: '#FFFFFF',
  defaultAccentColor: '#7020F8',
  defaultHeadingFont: 'Cormorant Garamond',
  defaultBodyFont: 'Manrope',
  hidePlatformAttribution: false,
  maxZipFiles: 100,
  maxZipMb: 500,
};

function makeConfig(overrides: Partial<GalleryDesignConfig> = {}): GalleryDesignConfig {
  return {
    ...createDefaultDesignConfig(TEST_SETTINGS),
    designVersion: 2,
    ...overrides,
  };
}

function makeBranding(overrides: Partial<GalleryBrandingConfig> = {}): GalleryBrandingConfig {
  return {
    ...createDefaultBrandingConfig({
      businessName: 'Studio Lumiere',
      websiteUrl: 'https://studiolumiere.ph',
      showBranding: true,
    }),
    ...overrides,
  };
}

describe('brandingEngine — footer attribution deduplication', () => {
  it('detects legacy Piclaya attribution defaults without suppressing real studio footers', () => {
    assert.equal(isRedundantPlatformAttributionText('Delivered with Piclaya.'), true);
    assert.equal(isRedundantPlatformAttributionText('Photographs delivered with Piclaya.'), true);
    assert.equal(isRedundantPlatformAttributionText('  Delivered with Piclaya  '), true);
    assert.equal(isRedundantPlatformAttributionText('Powered by Piclaya'), true);
    assert.equal(isRedundantPlatformAttributionText('Photographs by Atelier Solis'), false);
    assert.equal(isRedundantPlatformAttributionText('Thank you for celebrating with us!'), false);
    assert.equal(isRedundantPlatformAttributionText(''), false);
    assert.equal(isRedundantPlatformAttributionText(undefined), false);
  });
});

describe('brandingEngine — safe website URL validation & logo sanitization', () => {
  it('accepts safe http/https URLs and auto-prepends https for clean domains', () => {
    const bare = validateSafeBrandWebsiteUrl('ateliersolis.ph/weddings');
    assert.equal(bare.valid, true);
    assert.equal(bare.normalized, 'https://ateliersolis.ph/weddings');

    const httpsRes = validateSafeBrandWebsiteUrl('https://www.studio-cebu.com/portfolio?ref=1');
    assert.equal(httpsRes.valid, true);
    assert.equal(httpsRes.normalized, 'https://www.studio-cebu.com/portfolio?ref=1');

    const empty = validateSafeBrandWebsiteUrl('   ');
    assert.equal(empty.valid, true);
    assert.equal(empty.normalized, '');
  });

  it('blocks XSS and non-HTTP schemes (javascript:, data:, vbscript:, file:, ftp:)', () => {
    for (const bad of [
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'file:///etc/passwd',
      'ftp://files.example.com',
      'https://',
      'not a valid domain',
    ]) {
      const res = validateSafeBrandWebsiteUrl(bad);
      assert.equal(res.valid, false, `Expected "${bad}" to be rejected`);
      assert.equal(res.normalized, '');
      assert.ok(res.error);
    }
  });

  it('validates logo file MIME type and 2MB size cap strictly', () => {
    assert.equal(
      validateLogoFileMetadata({ type: 'image/png', size: 120_000, name: 'logo.png' }).valid,
      true,
    );
    assert.equal(
      validateLogoFileMetadata({ type: 'image/webp', size: 800_000, name: 'logo.webp' }).valid,
      true,
    );
    assert.equal(
      validateLogoFileMetadata({ type: 'image/jpeg', size: 900_000, name: 'logo.jpg' }).valid,
      true,
    );
    assert.equal(
      validateLogoFileMetadata({ type: 'image/svg+xml', size: 12_000, name: 'evil.svg' }).valid,
      false,
    );
    assert.equal(
      validateLogoFileMetadata({
        type: 'image/png',
        size: MAX_BRAND_LOGO_BYTES + 1,
        name: 'huge.png',
      }).valid,
      false,
    );
    assert.equal(
      validateLogoFileMetadata({ type: 'image/png', size: 0, name: 'empty.png' }).valid,
      false,
    );
  });

  it('rejects data:, blob:, and javascript: URLs in logo references while accepting /api/brand-assets/*', () => {
    assert.equal(sanitizeBrandLogoRef({ url: 'data:image/png;base64,iVBORw0KGgo=' }), null);
    assert.equal(sanitizeBrandLogoRef({ url: 'blob:https://example.com/1234' }), null);
    assert.equal(sanitizeBrandLogoRef({ url: 'javascript:alert(1)' }), null);

    const safe = sanitizeBrandLogoRef({
      assetId: 'ba_12345',
      url: '/api/brand-assets/ba_12345',
      mimeType: 'image/png',
      width: 480,
      height: 160,
      sizeBytes: 24_000,
    });
    assert.ok(safe);
    assert.equal(safe?.assetId, 'ba_12345');
    assert.equal(safe?.url, '/api/brand-assets/ba_12345');
  });
});

describe('brandingEngine — light/dark logo resolution, fallback modes, and responsive sizing', () => {
  const lightLogo = {
    assetId: 'ba_light',
    url: '/api/brand-assets/ba_light',
    width: 400,
    height: 120,
  };
  const darkLogo = {
    assetId: 'ba_dark',
    url: '/api/brand-assets/ba_dark',
    width: 400,
    height: 120,
  };

  it('selects dark logo on dark surfaces and light logo on light surfaces in auto mode', () => {
    const branding = makeBranding({
      enabled: true,
      lightLogo,
      darkLogo,
      logoVariantMode: 'auto',
    });

    assert.equal(resolveEffectiveBrandLogo(branding, false).asset?.assetId, 'ba_light');
    assert.equal(resolveEffectiveBrandLogo(branding, true).asset?.assetId, 'ba_dark');

    // Manual overrides always win
    assert.equal(
      resolveEffectiveBrandLogo({ ...branding, logoVariantMode: 'light' }, true).asset?.assetId,
      'ba_light',
    );
    assert.equal(
      resolveEffectiveBrandLogo({ ...branding, logoVariantMode: 'dark' }, false).asset?.assetId,
      'ba_dark',
    );
  });

  it('gracefully falls back when only one logo or only business name is configured', () => {
    const singleLogoBranding = makeBranding({
      enabled: true,
      lightLogo,
      darkLogo: null,
      logoVariantMode: 'auto',
    });
    assert.equal(resolveEffectiveBrandLogo(singleLogoBranding, true).asset?.assetId, 'ba_light');

    // Logo-only mode with missing logo falls back to name if present, avoiding empty broken placeholder
    const missingLogo = makeBranding({
      enabled: true,
      displayMode: 'logo-only',
      lightLogo: null,
      darkLogo: null,
    });
    const resolved = resolveEffectiveBrandDisplay(missingLogo, false);
    assert.equal(resolved.showLogo, false);
    assert.equal(resolved.showName, true);
    assert.equal(resolved.businessName, 'Studio Lumiere');

    // Logo load failure gracefully falls back to business name
    const withLogo = makeBranding({
      enabled: true,
      displayMode: 'logo-only',
      lightLogo,
    });
    const failedLoad = resolveEffectiveBrandDisplay(withLogo, false, true);
    assert.equal(failedLoad.showLogo, false);
    assert.equal(failedLoad.showName, true);
    assert.equal(failedLoad.businessName, 'Studio Lumiere');
  });

  it('caps navigation logo height while honoring desktop and mobile custom widths', () => {
    const branding = makeBranding({
      logoSizePreset: 'custom',
      logoWidthPx: 220,
      mobileLogoWidthPx: 140,
      lightLogo: { url: '/api/brand-assets/ba_1', width: 440, height: 110 },
    });

    const navDesktop = resolveLogoDimensionsPx(branding, 1280, 'nav');
    assert.equal(navDesktop.maxWidthPx, 180);
    assert.ok(navDesktop.maxHeightPx <= 36, 'Nav desktop height must stay refined');

    const navMobile = resolveLogoDimensionsPx(branding, 390, 'nav');
    assert.equal(navMobile.maxWidthPx, 124);
    assert.ok(navMobile.maxHeightPx <= 28, 'Nav mobile height must prevent header bloat');

    const coverDesktop = resolveLogoDimensionsPx(branding, 1280, 'cover');
    assert.equal(coverDesktop.maxWidthPx, 220);
    assert.ok(coverDesktop.maxHeightPx > navDesktop.maxHeightPx);
  });
});

describe('brandingEngine — Photographer Credit & redundancy suppression', () => {
  it('formats prefix + name and suppresses redundant credit when business name already appears on the same surface', () => {
    const branding = makeBranding({
      enabled: true,
      businessName: 'Elena Cruz Photography',
      showInCover: true,
      coverPlacement: 'above-title',
      showInFooter: true,
      creditEnabled: true,
      creditPrefixPreset: 'Photography by',
      creditName: 'Elena Cruz Photography',
      creditWebsiteUrl: '',
      creditPlacement: 'below-cover-description',
      websiteUrl: 'https://elenacruz.photo',
      websiteLinkEnabled: true,
    });

    // Cover already renders "Elena Cruz Photography" with same link -> suppress duplicate credit
    const onCover = resolvePhotographerCredit(branding, {
      surface: 'below-cover-description',
      surfaceShowsIdenticalName: true,
    });
    assert.equal(onCover.visible, false);

    // Distinct photographer name inside a studio -> show credit
    const distinctCredit = resolvePhotographerCredit(
      { ...branding, creditName: 'Marco & Elena' },
      { surface: 'below-cover-description', surfaceShowsIdenticalName: true },
    );
    assert.equal(distinctCredit.visible, true);
    assert.equal(distinctCredit.fullText, 'Photography by Marco & Elena');
    assert.equal(distinctCredit.href, 'https://elenacruz.photo/');

    // Non-matching placement stays hidden
    assert.equal(
      resolvePhotographerCredit(branding, { surface: 'above-gallery' }).visible,
      false,
    );
  });
});

describe('brandingEngine — selective Brand Accent Color overrides', () => {
  it('leaves the base theme untouched when accent override is disabled', () => {
    const config = makeConfig({
      theme: 'light',
      themePresetId: 'canvas',
      branding: makeBranding({
        enabled: true,
        businessName: 'Studio A',
        useBrandAccentColor: false,
        brandAccentColor: '#D97706',
      }),
    });

    const theme = resolveStudioGalleryTheme(config);
    assert.notEqual(theme.primaryBtnBg, '#D97706');
  });

  it('applies brand accent selectively to toggled targets while guaranteeing readable contrast', () => {
    const baseConfig = makeConfig({
      theme: 'dark',
      themePresetId: 'noir',
      branding: makeBranding({
        enabled: true,
        businessName: 'Noir Studio',
        useBrandAccentColor: true,
        brandAccentColor: '#2563EB',
        brandAccentTargets: {
          activeCollection: true,
          buttons: true,
          links: false,
          selectedStates: true,
          decorativeAccents: false,
        },
      }),
    });

    const theme = resolveStudioGalleryTheme(baseConfig);
    assert.equal(theme.primaryBtnBg, '#2563EB');
    assert.equal(theme.activeCollectionAccent, '#2563EB');
    assert.equal(theme.selectedAccent, '#2563EB');
    assert.equal(theme.linkAccent, theme.accent);
    assert.equal(theme.decorativeAccent, theme.accent);
    // Button text contrast against brand accent must be clearly readable (>= 4.5:1)
    assert.ok(getContrastRatio(theme.primaryBtnBg, theme.primaryBtnText) >= 4.5);

    // Direct helper test: toggling buttons off leaves primaryBtnBg as base theme button color
    const disabledConfig = makeConfig({
      theme: 'light',
      themePresetId: 'canvas',
      branding: makeBranding({ enabled: false }),
    });
    const baseOnly = resolveStudioGalleryTheme(disabledConfig);
    const linksOnlyConfig = makeConfig({
      theme: 'light',
      themePresetId: 'canvas',
      branding: makeBranding({
        enabled: true,
        useBrandAccentColor: true,
        brandAccentColor: '#0F766E',
        brandAccentTargets: {
          activeCollection: false,
          buttons: false,
          links: true,
          selectedStates: false,
          decorativeAccents: true,
        },
      }),
    });
    const linksOnly = applyBrandColorOverridesToTheme(baseOnly, linksOnlyConfig);
    assert.equal(linksOnly.primaryBtnBg, baseOnly.primaryBtnBg);
    assert.equal(linksOnly.linkAccent, '#0F766E');
    assert.equal(linksOnly.decorativeAccent, '#0F766E');
    assert.equal(linksOnly.activeCollectionAccent, baseOnly.accent);
  });
});

describe('brandingEngine — Account Brand Kit normalization & copy-on-apply', () => {
  it('normalizes Brand Kit, detects configured state, and creates an independent copy on gallery apply', () => {
    const emptyKit = createDefaultAccountBrandKit();
    assert.equal(isAccountBrandKitConfigured(emptyKit), false);

    const kit: AccountBrandKit = normalizeAccountBrandKit({
      businessName: 'Vela Wedding Films',
      tagline: 'Timeless visual stories',
      websiteUrl: 'velafilms.ph',
      lightLogo: { assetId: 'ba_light_1', url: '/api/brand-assets/ba_light_1', width: 320, height: 100 },
      darkLogo: { assetId: 'ba_dark_1', url: '/api/brand-assets/ba_dark_1', width: 320, height: 100 },
      brandAccentColor: '#9A3412',
      useBrandAccentColor: true,
      creditPrefixPreset: 'Captured by',
      creditName: 'Vela Studio',
      creditEnabled: true,
      applyToNewGalleries: true,
    });

    assert.equal(isAccountBrandKitConfigured(kit), true);
    assert.equal(kit.websiteUrl, 'https://velafilms.ph/');

    const galleryConfig = makeConfig({ businessName: 'Old Gallery Studio' });
    const patch = buildGalleryBrandingPatchFromBrandKit(kit, galleryConfig);
    assert.equal(patch.showBranding, true);
    assert.equal(patch.businessName, 'Vela Wedding Films');
    assert.equal(patch.websiteUrl, 'https://velafilms.ph/');
    assert.equal(patch.branding?.sourceMode, 'brand-kit');
    assert.equal(patch.branding?.lightLogo?.assetId, 'ba_light_1');
    assert.equal(patch.branding?.darkLogo?.assetId, 'ba_dark_1');
    assert.equal(patch.branding?.creditPrefixPreset, 'Captured by');
    assert.equal(patch.branding?.creditName, 'Vela Studio');
    assert.equal(patch.branding?.creditEnabled, true);

    // Mutating the returned branding copy must NOT mutate the source Account Brand Kit
    if (patch.branding) {
      patch.branding.businessName = 'Per-Gallery Custom Name';
      if (patch.branding.lightLogo) patch.branding.lightLogo.url = '/api/brand-assets/other_123';
    }
    assert.equal(kit.businessName, 'Vela Wedding Films');
    assert.equal(kit.lightLogo?.url, '/api/brand-assets/ba_light_1');

    // Asset ID extraction picks up both variants
    const ids = extractBrandAssetIdsFromBranding(
      normalizeBrandingConfig({
        ...galleryConfig,
        branding: makeBranding({
          lightLogo: { assetId: 'ba_light_1', url: '/api/brand-assets/ba_light_1' },
          darkLogo: { assetId: 'ba_dark_1', url: '/api/brand-assets/ba_dark_1' },
        }),
      }),
    );
    assert.deepEqual(ids.sort(), ['ba_dark_1', 'ba_light_1']);
  });
});
