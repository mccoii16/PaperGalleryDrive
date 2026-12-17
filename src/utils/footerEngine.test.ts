import assert from 'node:assert/strict';
import test from 'node:test';
import type {
  AccountBrandKit,
  GalleryDesignConfig,
  GalleryStorytellingConfig,
} from '../types/gallery';
import {
  buildGalleryFooterPatchFromBrandKit,
  buildResetFooterPatch,
  createDefaultFooterConfig,
  FOOTER_CLOSING_MESSAGE_PRESETS,
  FOOTER_SOCIAL_PLATFORMS,
  hasCustomFooterConfig,
  hasStorytellingClosingMessage,
  MAX_FOOTER_ACTION_BUTTONS,
  normalizeAccountFooterDefaults,
  normalizeFooterConfig,
  resolveFooterActionDestination,
  resolveFooterButtonColors,
  resolveFooterCopyrightText,
  resolveFooterSurfaceColors,
  resolveVisibleFooterActions,
  resolveVisibleFooterSocialLinks,
  sanitizeFooterConfigForPersistence,
  sanitizeFooterMultilineText,
  validateFooterEmail,
  validateFooterMessenger,
  validateFooterPhone,
  validateFooterWhatsApp,
  validateSafeFooterWebUrl,
} from './footerEngine';
import { normalizeBrandingConfig } from './brandingEngine';
import { getContrastRatio, resolveStudioGalleryTheme } from './galleryDesignStudio';

function makeBaseConfig(overrides: Partial<GalleryDesignConfig> = {}): GalleryDesignConfig {
  return {
    coverMediaId: 'm1',
    coverStyle: 'fullscreen',
    coverFocalX: 50,
    coverFocalY: 50,
    overlayOpacity: 35,
    titleAlignment: 'center',
    coverHeight: 'standard',
    headingFont: 'Cormorant Garamond',
    bodyFont: 'Manrope',
    headingSize: 'md',
    bodySize: 'md',
    headingWeight: 500,
    textAlignment: 'center',
    headingColor: '#1C1B1A',
    bodyColor: '#66635E',
    theme: 'light',
    themePresetId: 'canvas',
    backgroundColor: '#FAF9F7',
    accentColor: '#7020F8',
    imageSpacing: 'balanced',
    contentWidth: 'standard',
    showBranding: true,
    showHeader: true,
    showFooter: true,
    layout: 'masonry',
    businessName: 'Studio Lumina',
    logoText: 'Studio Lumina',
    logoUrl: '',
    websiteUrl: 'https://studiolumina.com',
    facebookUrl: 'https://facebook.com/studiolumina',
    messengerUrl: 'https://m.me/studiolumina',
    bookingCtaEnabled: false,
    bookingCtaLabel: 'Inquire now',
    footerMessage: '',
    welcomeMessage: '',
    designVersion: 2,
    ...overrides,
  };
}

test('hasCustomFooterConfig preserves untouched legacy galleries when footer is undefined', () => {
  const legacy = makeBaseConfig();
  assert.equal(hasCustomFooterConfig(legacy), false);
  assert.equal(sanitizeFooterConfigForPersistence(legacy), undefined);

  const customized = makeBaseConfig({
    footer: createDefaultFooterConfig(legacy),
  });
  assert.equal(hasCustomFooterConfig(customized), true);
  assert.ok(sanitizeFooterConfigForPersistence(customized));
});

test('strict URL validator accepts https/http and rejects unsafe schemes & malformed URLs', () => {
  const goodHttps = validateSafeFooterWebUrl('https://instagram.com/studiolumina');
  assert.equal(goodHttps.valid, true);
  assert.equal(goodHttps.href, 'https://instagram.com/studiolumina');

  const autoHttps = validateSafeFooterWebUrl('studiolumina.com/portfolio');
  assert.equal(autoHttps.valid, true);
  assert.equal(autoHttps.href, 'https://studiolumina.com/portfolio');

  for (const unsafe of [
    'javascript:alert(1)',
    'JAVASCRIPT:void(0)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'file:///etc/passwd',
    'https://evil.com/path with spaces',
    'not-a-domain',
  ]) {
    const res = validateSafeFooterWebUrl(unsafe);
    assert.equal(res.valid, false, `Expected "${unsafe}" to be rejected`);
    assert.equal(res.href, '');
  }
});

test('protocol-specific action destinations format email, phone, WhatsApp, and Messenger cleanly', () => {
  const email = validateFooterEmail('bookings@studiolumina.com', 'Wedding Inquiry 2026');
  assert.equal(email.valid, true);
  assert.equal(
    email.href,
    'mailto:bookings@studiolumina.com?subject=Wedding%20Inquiry%202026',
  );
  assert.equal(email.openInNewTab, false);
  assert.equal(validateFooterEmail('not-an-email').valid, false);

  const phone = validateFooterPhone('+63 (917) 555-0148');
  assert.equal(phone.valid, true);
  assert.equal(phone.href, 'tel:+639175550148');
  assert.equal(phone.openInNewTab, false);
  assert.equal(validateFooterPhone('123').valid, false);

  const wa = validateFooterWhatsApp('+63 917 555 0148', 'Hi! Loved this gallery.');
  assert.equal(wa.valid, true);
  assert.equal(wa.href, 'https://wa.me/639175550148?text=Hi!%20Loved%20this%20gallery.');
  assert.equal(wa.openInNewTab, true);
  assert.equal(validateFooterWhatsApp('javascript:alert(1)').valid, false);

  const msgHandle = validateFooterMessenger('@studiolumina.ph');
  assert.equal(msgHandle.valid, true);
  assert.equal(msgHandle.href, 'https://m.me/studiolumina.ph');

  const msgUrl = validateFooterMessenger('https://m.me/studiolumina');
  assert.equal(msgUrl.valid, true);
  assert.equal(msgUrl.href, 'https://m.me/studiolumina');

  assert.equal(validateFooterMessenger('https://evil.example.com/phish').valid, false);
  assert.equal(validateFooterMessenger('javascript:alert(1)').valid, false);
});

test('resolveVisibleFooterActions caps visible buttons at 2 and skips invalid destinations', () => {
  const base = createDefaultFooterConfig();
  base.actionButtons = [
    {
      ...base.actionButtons[0],
      enabled: true,
      label: 'Book Now',
      actionType: 'booking',
      destination: 'https://studiolumina.com/book',
    },
    {
      ...base.actionButtons[1],
      enabled: true,
      label: 'WhatsApp Us',
      actionType: 'whatsapp',
      destination: '+63 917 555 0148',
      whatsappMessage: 'Hello!',
    },
    {
      ...base.actionButtons[0],
      id: 'extra-3',
      enabled: true,
      label: 'Third Button',
      actionType: 'website',
      destination: 'https://studiolumina.com',
    },
  ];
  const visible = resolveVisibleFooterActions(base);
  assert.equal(visible.length, MAX_FOOTER_ACTION_BUTTONS);
  assert.equal(visible[0].href, 'https://studiolumina.com/book');
  assert.equal(visible[1].href, 'https://wa.me/639175550148?text=Hello!');

  // Invalid destination is excluded even if enabled (so only the 1 valid button remains out of 2)
  base.actionButtons = base.actionButtons.slice(0, 2);
  base.actionButtons[0].destination = 'javascript:alert(1)';
  const afterUnsafe = resolveVisibleFooterActions(base);
  assert.equal(afterUnsafe.length, 1);
  assert.equal(afterUnsafe[0].config.actionType, 'whatsapp');
});

test('all 8 social platforms normalize cleanly and preserve order & visibility', () => {
  assert.equal(FOOTER_SOCIAL_PLATFORMS.length, 8);
  const footer = createDefaultFooterConfig();
  footer.social.enabled = true;
  footer.social.links = [
    { id: 's1', platform: 'instagram', url: 'https://instagram.com/lumina', visible: true },
    { id: 's2', platform: 'tiktok', url: 'https://tiktok.com/@lumina', visible: false },
    { id: 's3', platform: 'threads', url: 'javascript:alert(1)', visible: true },
    { id: 's4', platform: 'pinterest', url: 'https://pinterest.com/lumina', visible: true },
  ];

  const visible = resolveVisibleFooterSocialLinks(footer);
  assert.equal(visible.length, 2);
  assert.deepEqual(
    visible.map((v) => v.item.platform),
    ['instagram', 'pinterest'],
  );
});

test('closing message preserves natural line breaks and strips HTML tags', () => {
  assert.equal(FOOTER_CLOSING_MESSAGE_PRESETS.length, 5);
  const cleaned = sanitizeFooterMultilineText(
    'Thank you for celebrating!<script>alert(1)</script>\n\nWith gratitude,\n<b>Studio Lumina</b>',
  );
  assert.equal(cleaned, 'Thank you for celebrating!alert(1)\n\nWith gratitude,\nStudio Lumina');
  assert.ok(!cleaned.includes('<script>'));
  assert.ok(!cleaned.includes('<b>'));
});

test('hasStorytellingClosingMessage detects active end-placed message blocks without mutating them', () => {
  const story: GalleryStorytellingConfig = {
    enabled: true,
    blocks: [
      {
        id: 'b1',
        type: 'personal-message',
        visible: true,
        placement: 'end',
        order: 0,
        heading: 'Thank you',
        body: 'So grateful!',
        alignment: 'center',
        containerWidth: 'medium',
        textSize: 'md',
        spacingTopPx: 40,
        spacingBottomPx: 40,
      },
    ],
  };
  assert.equal(hasStorytellingClosingMessage(story), true);

  story.blocks[0].visible = false;
  assert.equal(hasStorytellingClosingMessage(story), false);
});

test('resolveFooterSurfaceColors switches polarity automatically on custom dark/light backgrounds', () => {
  const lightConfig = makeBaseConfig({ theme: 'light', themePresetId: 'canvas' });
  const lightTheme = resolveStudioGalleryTheme(lightConfig);
  const footer = createDefaultFooterConfig(lightConfig);
  footer.appearance.backgroundMode = 'custom';
  footer.appearance.customBackgroundColor = '#121216';

  const surface = resolveFooterSurfaceColors(footer, lightTheme);
  assert.equal(surface.surfaceIsDark, true);
  assert.equal(surface.backgroundColor, '#121216');

  const btnColors = resolveFooterButtonColors(
    footer.actionButtons[0],
    surface,
    lightTheme,
    normalizeBrandingConfig(lightConfig),
  );
  assert.ok(getContrastRatio(btnColors.color, btnColors.backgroundColor) >= 4.5);
});

test('resolveFooterCopyrightText supports auto year, custom year, branding fallback, and custom override', () => {
  const autoLine = resolveFooterCopyrightText(
    {
      enabled: true,
      businessName: '',
      yearMode: 'auto',
      rightsStatement: 'All rights reserved.',
    },
    'Studio Lumina',
    2026,
  );
  assert.equal(autoLine, '© 2026 Studio Lumina. All rights reserved.');

  const customYearLine = resolveFooterCopyrightText(
    {
      enabled: true,
      businessName: 'Lumina Collective',
      yearMode: 'custom',
      customYear: '2024–2026',
      rightsStatement: 'All rights reserved.',
    },
    'Studio Lumina',
    2026,
  );
  assert.equal(customYearLine, '© 2024–2026 Lumina Collective. All rights reserved.');

  const overrideLine = resolveFooterCopyrightText(
    {
      enabled: true,
      yearMode: 'auto',
      customText: 'All photographs copyright Lumina Atelier.',
    },
    'Studio Lumina',
    2026,
  );
  assert.equal(overrideLine, 'All photographs copyright Lumina Atelier.');
});

test('buildResetFooterPatch resets only footer settings and leaves branding & storytelling untouched', () => {
  const config = makeBaseConfig({
    branding: {
      ...normalizeBrandingConfig(makeBaseConfig()),
      enabled: true,
      businessName: 'Atelier Solis',
    },
    storytelling: {
      enabled: true,
      blocks: [
        {
          id: 'sb1',
          type: 'chapter-title',
          visible: true,
          placement: 'start',
          order: 0,
          title: 'Morning Light',
          alignment: 'center',
          size: 'md',
          showDecorativeLine: true,
          spacingTopPx: 40,
          spacingBottomPx: 24,
        },
      ],
    },
    footer: {
      ...createDefaultFooterConfig(),
      layout: 'split',
    },
  });

  const patch = buildResetFooterPatch(config);
  assert.equal(patch.branding, undefined);
  assert.equal(patch.storytelling, undefined);
  assert.equal(patch.footer?.layout, 'signature');
  assert.equal(patch.footer?.closingMessage.enabled, false);
  assert.equal(patch.footer?.social.links.length, 0);
});

test('Brand Kit footerDefaults copy-on-apply builds safe footer config without private email', () => {
  const kit: AccountBrandKit = {
    businessName: 'Atelier Solis',
    tagline: 'Editorial Weddings',
    websiteUrl: 'https://ateliersolis.com',
    brandAccentColor: '#7020F8',
    useBrandAccentColor: false,
    creditEnabled: false,
    creditPrefixPreset: 'Photography by',
    creditPlacement: 'footer',
    applyToNewGalleries: true,
    footerDefaults: normalizeAccountFooterDefaults({
      socialLinks: [
        { id: 'k1', platform: 'instagram', url: 'https://instagram.com/ateliersolis', visible: true },
        { id: 'k2', platform: 'facebook', url: 'javascript:alert(1)', visible: true },
      ],
      bookingUrl: 'https://ateliersolis.com/book',
      portfolioUrl: 'https://ateliersolis.com/work',
      publicContactEmail: '',
      publicPhone: '',
      whatsappNumber: '+63 917 555 0148',
      messengerTarget: 'ateliersolis',
      primaryActionLabel: 'Book Your Event',
      primaryActionType: 'booking',
      secondaryActionLabel: 'Chat on WhatsApp',
      secondaryActionType: 'whatsapp',
      closingHeading: 'Thank you for visiting',
      closingMessage: 'We loved documenting your story.',
    }),
  };

  const patch = buildGalleryFooterPatchFromBrandKit(kit, makeBaseConfig());
  assert.ok(patch.footer);
  assert.equal(patch.footer.social.links.length, 1);
  assert.equal(patch.footer.social.links[0].platform, 'instagram');
  assert.equal(patch.footer.actionButtons[0].enabled, true);
  assert.equal(patch.footer.actionButtons[0].label, 'Book Your Event');
  assert.equal(patch.footer.actionButtons[1].enabled, true);
  assert.equal(patch.footer.actionButtons[1].actionType, 'whatsapp');
  const resolvedWa = resolveFooterActionDestination(patch.footer.actionButtons[1]);
  assert.equal(resolvedWa.href, 'https://wa.me/639175550148');
  assert.equal(patch.footer.closingMessage.heading, 'Thank you for visiting');
  assert.equal(patch.footer.copyright.businessName, 'Atelier Solis');
});
