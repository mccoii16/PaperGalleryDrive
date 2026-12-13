import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeGridColumns,
  computeLightboxTargetRect,
  computeTileRevealDelayMs,
  getTileFraming,
  hasValidEventDate,
  resolveGalleryTheme,
  resolveInitialGuestLayout,
  sortGalleryMedia,
} from './galleryGridUtils';
import type { GalleryDesignConfig, PublicGalleryMediaItem } from '../types/gallery';

function makeMedia(
  overrides: Partial<PublicGalleryMediaItem> & { id: string },
): PublicGalleryMediaItem {
  return {
    filename: `${overrides.id}.jpg`,
    mimeType: 'image/jpeg',
    width: 1600,
    height: 1200,
    sizeBytes: 2000000,
    collectionId: 'col-1',
    sortOrder: 0,
    isPhotostrip: false,
    takenAt: '2026-11-18T12:00:00Z',
    thumbUrl: '/thumb.jpg',
    previewUrl: '/preview.jpg',
    downloadUrl: '/download.jpg',
    ...overrides,
  };
}

function makeConfig(overrides: Partial<GalleryDesignConfig> = {}): GalleryDesignConfig {
  return {
    coverMediaId: 'm1',
    coverStyle: 'split',
    coverFocalX: 50,
    coverFocalY: 42,
    overlayOpacity: 32,
    titleAlignment: 'left',
    coverHeight: 'standard',
    headingFont: 'Cormorant Garamond',
    bodyFont: 'Manrope',
    headingSize: 'lg',
    bodySize: 'md',
    headingWeight: 400,
    textAlignment: 'left',
    headingColor: '#142D2B',
    bodyColor: '#3B5754',
    theme: 'light',
    backgroundColor: '#F3ECDF',
    accentColor: '#B84634',
    imageSpacing: 'balanced',
    contentWidth: 'standard',
    showBranding: true,
    showHeader: true,
    showFooter: true,
    layout: 'editorial',
    businessName: 'Studio',
    logoText: 'Studio',
    logoUrl: '',
    websiteUrl: '',
    facebookUrl: '',
    messengerUrl: '',
    bookingCtaEnabled: false,
    bookingCtaLabel: '',
    footerMessage: '',
    welcomeMessage: '',
    ...overrides,
  };
}

test('computeGridColumns enforces exact 5/4/3/2 responsive column defaults', () => {
  assert.equal(computeGridColumns(2560, 0), 5);
  assert.equal(computeGridColumns(1448, 0), 5);
  assert.equal(computeGridColumns(1280, 0), 5);
  assert.equal(computeGridColumns(1200, 0), 5);
  assert.equal(computeGridColumns(1199, 0), 4);
  assert.equal(computeGridColumns(1024, 0), 4);
  assert.equal(computeGridColumns(900, 0), 4);
  assert.equal(computeGridColumns(899, 0), 3);
  assert.equal(computeGridColumns(768, 0), 3);
  assert.equal(computeGridColumns(640, 0), 3);
  assert.equal(computeGridColumns(639, 0), 2);
  assert.equal(computeGridColumns(390, 0), 2);
  assert.equal(computeGridColumns(360, 0), 2);
});

test('computeGridColumns applies explicit density adjustments cleanly', () => {
  assert.equal(computeGridColumns(1448, -1), 6);
  assert.equal(computeGridColumns(1448, 1), 4);
  assert.equal(computeGridColumns(1448, 2), 3);
  assert.equal(computeGridColumns(390, -1), 3);
  assert.equal(computeGridColumns(390, 2), 1);
});

test('resolveInitialGuestLayout opens standard/masonry galleries in 5-col grid while preserving photostrips', () => {
  assert.equal(resolveInitialGuestLayout('classic', false), 'grid');
  assert.equal(resolveInitialGuestLayout('mosaic', false), 'grid');
  assert.equal(resolveInitialGuestLayout('editorial', false), 'grid');
  assert.equal(resolveInitialGuestLayout('photostrip', false), 'photostrip');

  // Editor live preview reflects chosen style while mapping classic -> 5-col grid
  assert.equal(resolveInitialGuestLayout('classic', true), 'grid');
  assert.equal(resolveInitialGuestLayout('mosaic', true), 'mosaic');
  assert.equal(resolveInitialGuestLayout('editorial', true), 'editorial');
  assert.equal(resolveInitialGuestLayout('photostrip', true), 'photostrip');
});

test('computeTileRevealDelayMs staggers by 45ms capped at 225ms and zeroes on reduced motion', () => {
  assert.equal(computeTileRevealDelayMs(0, false), 0);
  assert.equal(computeTileRevealDelayMs(1, false), 45);
  assert.equal(computeTileRevealDelayMs(4, false), 180);
  assert.equal(computeTileRevealDelayMs(5, false), 225);
  assert.equal(computeTileRevealDelayMs(20, false), 225);
  assert.equal(computeTileRevealDelayMs(3, true), 0);
});

test('getTileFraming uses upper bias for portraits and contain for strips/panoramas', () => {
  assert.deepEqual(
    getTileFraming({ width: 1200, height: 1600, isPhotostrip: false }),
    { objectFit: 'cover', objectPosition: '50% 24%' },
  );
  assert.deepEqual(
    getTileFraming({ width: 1920, height: 1080, isPhotostrip: false }),
    { objectFit: 'cover', objectPosition: '50% 42%' },
  );
  assert.deepEqual(
    getTileFraming({ width: 600, height: 1800, isPhotostrip: true }),
    { objectFit: 'contain', objectPosition: '50% 50%' },
  );
  assert.deepEqual(
    getTileFraming({ width: 3000, height: 1000, isPhotostrip: false }),
    { objectFit: 'contain', objectPosition: '50% 50%' },
  );
});

test('resolveGalleryTheme applies crisp white Piclaya defaults and honors custom owner colors and dark mode', () => {
  const defaultLight = resolveGalleryTheme(makeConfig());
  assert.equal(defaultLight.pageBg, '#FFFFFF');
  assert.equal(defaultLight.textPrimary, '#111114');
  assert.equal(defaultLight.accent, '#7020F8');

  const customOwner = resolveGalleryTheme(
    makeConfig({ backgroundColor: '#F5F0EB', accentColor: '#0F766E' }),
  );
  assert.equal(customOwner.pageBg, '#F5F0EB');
  assert.equal(customOwner.accent, '#0F766E');

  const darkMode = resolveGalleryTheme(
    makeConfig({ theme: 'dark', backgroundColor: '#141413', headingColor: '#F9F8F5' }),
  );
  assert.equal(darkMode.isDark, true);
  assert.equal(darkMode.pageBg, '#111114');
  assert.equal(darkMode.textPrimary, '#F7F7FA');
});

test('sortGalleryMedia sorts deterministically without mutating source array', () => {
  const items = [
    makeMedia({ id: 'b', filename: 'IMG_10.jpg', sortOrder: 1, takenAt: '2026-11-18T15:00:00Z' }),
    makeMedia({ id: 'a', filename: 'IMG_2.jpg', sortOrder: 0, takenAt: '2026-11-18T18:00:00Z' }),
    makeMedia({ id: 'c', filename: 'IMG_1.jpg', sortOrder: 2, takenAt: '2026-11-18T12:00:00Z' }),
  ];

  assert.deepEqual(sortGalleryMedia(items, 'order').map((i) => i.id), ['a', 'b', 'c']);
  assert.deepEqual(sortGalleryMedia(items, 'newest').map((i) => i.id), ['a', 'b', 'c']);
  assert.deepEqual(sortGalleryMedia(items, 'oldest').map((i) => i.id), ['c', 'b', 'a']);
  assert.deepEqual(sortGalleryMedia(items, 'filename').map((i) => i.id), ['c', 'a', 'b']);
  // Input untouched
  assert.equal(items[0].id, 'b');
});

test('hasValidEventDate omits empty or invalid dates', () => {
  assert.equal(hasValidEventDate('2026-11-18'), true);
  assert.equal(hasValidEventDate(''), false);
  assert.equal(hasValidEventDate('   '), false);
  assert.equal(hasValidEventDate('not-a-date'), false);
});

test('computeLightboxTargetRect fits uncropped image cleanly within viewport bounds', () => {
  const rect = computeLightboxTargetRect(1448, 900, 1920, 1080);
  assert.ok(rect.width <= 1448 - 128);
  assert.ok(rect.height <= 900 - 100);
  assert.ok(Math.abs(rect.width / rect.height - 16 / 9) < 0.02);
});
