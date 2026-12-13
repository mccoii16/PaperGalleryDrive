import test from 'node:test';
import assert from 'node:assert/strict';
import {
  distributeMasonryColumns,
  formatGalleryExpiration,
  formatShortEventDate,
  getDashboardCardHeightWeight,
  getDashboardMasonryColumns,
  getNormalizedAspectRatio,
  getPublicGalleryMasonryColumns,
  getUserInitials,
  resolveCanonicalGalleryLayout,
} from './masonryLayout';

test('resolveCanonicalGalleryLayout maps all legacy and unknown layouts safely to masonry', () => {
  assert.equal(resolveCanonicalGalleryLayout('masonry'), 'masonry');
  assert.equal(resolveCanonicalGalleryLayout('editorial'), 'masonry');
  assert.equal(resolveCanonicalGalleryLayout('classic'), 'masonry');
  assert.equal(resolveCanonicalGalleryLayout('mosaic'), 'masonry');
  assert.equal(resolveCanonicalGalleryLayout('photostrip'), 'masonry');
  assert.equal(resolveCanonicalGalleryLayout('grid'), 'masonry');
  assert.equal(resolveCanonicalGalleryLayout(undefined), 'masonry');
  assert.equal(resolveCanonicalGalleryLayout(null), 'masonry');
});

test('getDashboardMasonryColumns enforces 3 desktop / 2 tablet / 1 mobile breakpoints', () => {
  assert.equal(getDashboardMasonryColumns(1440), 3);
  assert.equal(getDashboardMasonryColumns(1024), 3);
  assert.equal(getDashboardMasonryColumns(1023), 2);
  assert.equal(getDashboardMasonryColumns(768), 2);
  assert.equal(getDashboardMasonryColumns(640), 2);
  assert.equal(getDashboardMasonryColumns(639), 1);
  assert.equal(getDashboardMasonryColumns(390), 1);
});

test('getPublicGalleryMasonryColumns enforces 5 desktop / 3 tablet / 2 mobile defaults and density scaling', () => {
  assert.equal(getPublicGalleryMasonryColumns(2560, 0), 5);
  assert.equal(getPublicGalleryMasonryColumns(1440, 0), 5);
  assert.equal(getPublicGalleryMasonryColumns(1200, 0), 5);
  assert.equal(getPublicGalleryMasonryColumns(1199, 0), 3);
  assert.equal(getPublicGalleryMasonryColumns(768, 0), 3);
  assert.equal(getPublicGalleryMasonryColumns(767, 0), 2);
  assert.equal(getPublicGalleryMasonryColumns(390, 0), 2);

  // Density adjustments adjust column count only
  assert.equal(getPublicGalleryMasonryColumns(1440, -1), 6);
  assert.equal(getPublicGalleryMasonryColumns(1440, 1), 4);
  assert.equal(getPublicGalleryMasonryColumns(1440, 2), 3);
  assert.equal(getPublicGalleryMasonryColumns(900, -1), 4);
  assert.equal(getPublicGalleryMasonryColumns(900, 1), 2);
  assert.equal(getPublicGalleryMasonryColumns(390, -1), 3);
  assert.equal(getPublicGalleryMasonryColumns(390, 1), 1);
});

test('distributeMasonryColumns stacks items into shortest available column while preserving order', () => {
  const items = [
    { id: 'tall-1', h: 1.8 },
    { id: 'short-2', h: 0.7 },
    { id: 'short-3', h: 0.8 },
    { id: 'next-4', h: 1.0 },
    { id: 'next-5', h: 1.0 },
  ];

  const { columns } = distributeMasonryColumns(items, 3, (item) => item.h);

  // First three fill columns 0, 1, 2 in exact left-to-right sort order
  assert.equal(columns[0][0].item.id, 'tall-1');
  assert.equal(columns[1][0].item.id, 'short-2');
  assert.equal(columns[2][0].item.id, 'short-3');

  // 4th goes into column 1 (height 0.7 < 0.8 < 1.8)
  assert.equal(columns[1][1].item.id, 'next-4');
  // 5th goes into column 2 (height 0.8 < 1.7 < 1.8)
  assert.equal(columns[2][1].item.id, 'next-5');
});

test('distributeMasonryColumns preserves earlier placements when paginating additional items', () => {
  const baseItems = [
    { id: 'a', h: 1.5 },
    { id: 'b', h: 0.75 },
    { id: 'c', h: 1.0 },
    { id: 'd', h: 0.9 },
  ];
  const extendedItems = [...baseItems, { id: 'e', h: 1.2 }, { id: 'f', h: 0.8 }];

  const first = distributeMasonryColumns(baseItems, 3, (x) => x.h);
  const second = distributeMasonryColumns(extendedItems, 3, (x) => x.h);

  for (let col = 0; col < 3; col++) {
    for (let row = 0; row < first.columns[col].length; row++) {
      assert.equal(second.columns[col][row].item.id, first.columns[col][row].item.id);
    }
  }
});

test('getNormalizedAspectRatio preserves portraits, landscapes, and uncut 2x6 photostrips', () => {
  assert.ok(getNormalizedAspectRatio(1000, 1500, false) < 0.7); // portrait
  assert.ok(getNormalizedAspectRatio(1800, 1200, false) > 1.4); // landscape
  assert.equal(getNormalizedAspectRatio(600, 1800, true), 1 / 3); // 2x6 photostrip
  assert.equal(getNormalizedAspectRatio(0, 0, true), 1 / 3); // fallback photostrip
  assert.equal(getNormalizedAspectRatio(0, 0, false), 4 / 3); // fallback standard
});

test('getDashboardCardHeightWeight yields taller weight for portrait covers than landscape covers', () => {
  const portraitWeight = getDashboardCardHeightWeight(1200, 1600);
  const landscapeWeight = getDashboardCardHeightWeight(1600, 1067);
  assert.ok(portraitWeight > landscapeWeight);
});

test('formatGalleryExpiration never shows negative days and highlights expiring soon', () => {
  const now = Date.parse('2026-12-01T12:00:00Z');
  assert.deepEqual(formatGalleryExpiration('2027-02-22T12:00:00Z', 'published', now), {
    label: '83 days left',
    tone: 'normal',
    daysRemaining: 83,
  });
  assert.deepEqual(formatGalleryExpiration('2026-12-10T12:00:00Z', 'published', now), {
    label: '9 days left',
    tone: 'warning',
    daysRemaining: 9,
  });
  assert.deepEqual(formatGalleryExpiration('2026-12-02T12:00:00Z', 'published', now), {
    label: '1 day left',
    tone: 'warning',
    daysRemaining: 1,
  });
  assert.deepEqual(formatGalleryExpiration('2026-11-20T12:00:00Z', 'published', now), {
    label: 'Expired',
    tone: 'expired',
    daysRemaining: 0,
  });
  assert.deepEqual(formatGalleryExpiration('', 'published', now), {
    label: 'No expiry',
    tone: 'normal',
    daysRemaining: null,
  });
  assert.deepEqual(formatGalleryExpiration('2027-02-22T12:00:00Z', 'archived', now), {
    label: 'Archived',
    tone: 'normal',
    daysRemaining: null,
  });
});

test('formatShortEventDate formats ISO dates cleanly and getUserInitials extracts initials', () => {
  assert.equal(formatShortEventDate('2026-12-06'), 'Dec 6, 2026');
  assert.equal(formatShortEventDate(''), '');
  assert.equal(getUserInitials('Mark Anthony', 'mark@example.com'), 'MA');
  assert.equal(getUserInitials('Elena', 'elena@example.com'), 'EL');
  assert.equal(getUserInitials('', 'studio@piclaya.app'), 'ST');
});
