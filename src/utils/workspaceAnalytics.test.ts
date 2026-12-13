import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeWorkspaceAnalytics,
  getRangeCutoffDateKey,
  sortGalleryPerformanceRows,
} from './workspaceAnalytics';
import type { DailyAnalyticsPoint, GalleryRecord } from '../types/gallery';
import { createDefaultDesignConfig } from './galleryUtils';

function makeGallery(id: string, eventName: string, overrides: Partial<GalleryRecord> = {}): GalleryRecord {
  const baseConfig = createDefaultDesignConfig(
    {
      businessName: 'Studio Test',
      logoText: 'Studio Test',
      logoUrl: '',
      contactEmail: 'hello@example.com',
      websiteUrl: '',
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
      maxZipFiles: 50,
      maxZipMb: 250,
    },
    '',
  );

  return {
    id,
    ownerId: 'owner-1',
    slug: `${id}-slug`,
    eventName,
    clientName: '',
    eventDate: '',
    category: '',
    description: '',
    status: 'published',
    accessMode: 'unlisted',
    hasPassword: false,
    allowIndividualDownload: true,
    allowBulkDownload: true,
    expiresAt: '2027-01-01T00:00:00.000Z',
    photoCount: 24,
    driveFolderId: `folder-${id}`,
    driveFolderName: eventName,
    driveLastSyncedAt: '2026-12-10T00:00:00.000Z',
    isSampleDemo: false,
    draftConfig: baseConfig,
    publishedConfig: baseConfig,
    hasUnpublishedChanges: false,
    visitsCount: 100,
    downloadsCount: 497,
    favoritesCount: 5,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-12-10T00:00:00.000Z',
    ...overrides,
  };
}

test('getRangeCutoffDateKey computes exact inclusive UTC boundaries', () => {
  const fixedNow = new Date('2026-12-13T18:30:00.000Z');
  assert.equal(getRangeCutoffDateKey('7d', fixedNow), '2026-12-07');
  assert.equal(getRangeCutoffDateKey('14d', fixedNow), '2026-11-30');
  assert.equal(getRangeCutoffDateKey('all', fixedNow), null);
});

test('computeWorkspaceAnalytics keeps totals, gallery rows, and daily series in exact UTC sync', () => {
  const fixedNow = new Date('2026-12-13T12:00:00.000Z');
  const galleries = [
    makeGallery('g1', 'Symphony of Icons', { category: 'Corporate event', downloadsCount: 400 }),
    makeGallery('g2', 'Cate', { category: 'Photobooth', downloadsCount: 97 }),
  ];

  const analyticsByGallery: Record<string, DailyAnalyticsPoint[]> = {
    g1: [
      { dateKey: '2026-11-20', visits: 30, uniqueSessions: 25, photoDownloads: 50, bulkDownloads: 2, favoritesCount: 1 }, // outside 14d
      { dateKey: '2026-12-02', visits: 11, uniqueSessions: 10, photoDownloads: 40, bulkDownloads: 1, favoritesCount: 0 }, // inside 14d, outside 7d
      { dateKey: '2026-12-10', visits: 40, uniqueSessions: 35, photoDownloads: 150, bulkDownloads: 4, favoritesCount: 2 }, // inside 7d
    ],
    g2: [
      { dateKey: '2026-12-12', visits: 5, uniqueSessions: 5, photoDownloads: 31, bulkDownloads: 2, favoritesCount: 0 }, // inside 7d
    ],
    // Another user's gallery leaked in map should be ignored because it is not in owned galleries
    'foreign-g3': [
      { dateKey: '2026-12-12', visits: 999, uniqueSessions: 999, photoDownloads: 999, bulkDownloads: 99, favoritesCount: 99 },
    ],
  };

  const view7d = computeWorkspaceAnalytics({
    galleries,
    analytics: [],
    analyticsByGallery,
    range: '7d',
    now: fixedNow,
  });

  assert.equal(view7d.totals.visits, 45);
  assert.equal(view7d.totals.uniqueSessions, 40);
  assert.equal(view7d.totals.photoDownloads, 181);
  assert.equal(view7d.totals.bulkDownloads, 6);
  assert.equal(view7d.totals.favoritesCount, 2);
  assert.equal(view7d.dailySeries.length, 7);
  assert.equal(
    view7d.galleryRows.reduce((s, r) => s + r.visits, 0),
    view7d.totals.visits,
  );
  assert.equal(view7d.galleryRows[0].galleryId, 'g1');
  assert.equal(view7d.galleryRows[0].visits, 40);
  assert.equal(view7d.galleryRows[1].galleryId, 'g2');
  assert.equal(view7d.galleryRows[1].visits, 5);

  const view14d = computeWorkspaceAnalytics({
    galleries,
    analytics: [],
    analyticsByGallery,
    range: '14d',
    now: fixedNow,
  });
  assert.equal(view14d.totals.visits, 56);
  assert.equal(view14d.totals.photoDownloads, 221);
  assert.equal(view14d.totals.bulkDownloads, 7);
  assert.equal(view14d.dailySeries.length, 14);
  assert.equal(view14d.allTimeOverviewDownloadsStarted, 497);

  const viewAll = computeWorkspaceAnalytics({
    galleries,
    analytics: [],
    analyticsByGallery,
    range: 'all',
    now: fixedNow,
  });
  assert.equal(viewAll.totals.visits, 86);
  assert.equal(viewAll.totals.favoritesCount, 3);
});

test('sortGalleryPerformanceRows sorts numeric and string columns cleanly', () => {
  const fixedNow = new Date('2026-12-13T12:00:00.000Z');
  const galleries = [
    makeGallery('g1', 'Beta Shoot', { category: 'Wedding' }),
    makeGallery('g2', 'Alpha Shoot', { category: '' }),
  ];
  const analyticsByGallery: Record<string, DailyAnalyticsPoint[]> = {
    g1: [{ dateKey: '2026-12-12', visits: 10, uniqueSessions: 9, photoDownloads: 5, bulkDownloads: 1, favoritesCount: 4 }],
    g2: [{ dateKey: '2026-12-12', visits: 30, uniqueSessions: 25, photoDownloads: 20, bulkDownloads: 0, favoritesCount: 1 }],
  };

  const vm = computeWorkspaceAnalytics({ galleries, analytics: [], analyticsByGallery, range: '7d', now: fixedNow });
  const byNameAsc = sortGalleryPerformanceRows(vm.galleryRows, 'eventName', 'asc');
  assert.equal(byNameAsc[0].eventName, 'Alpha Shoot');

  const byFavoritesDesc = sortGalleryPerformanceRows(vm.galleryRows, 'favoritesCount', 'desc');
  assert.equal(byFavoritesDesc[0].galleryId, 'g1');
});
