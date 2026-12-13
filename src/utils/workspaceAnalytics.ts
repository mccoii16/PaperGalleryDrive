import type {
  DailyAnalyticsPoint,
  EventCategory,
  FavoriteSubmission,
  GalleryRecord,
  GalleryStatus,
} from '../types/gallery';

export type AnalyticsRange = '7d' | '14d' | 'all';

export type AnalyticsSortKey =
  | 'eventName'
  | 'category'
  | 'visits'
  | 'photoDownloads'
  | 'bulkDownloads'
  | 'favoritesCount';

export interface AnalyticsSummaryTotals {
  visits: number;
  uniqueSessions: number;
  photoDownloads: number;
  bulkDownloads: number;
  favoritesCount: number;
}

export interface GalleryPerformanceRow {
  galleryId: string;
  eventName: string;
  slug: string;
  category: EventCategory | '';
  status: GalleryStatus;
  photoCount: number;
  visits: number;
  uniqueSessions: number;
  photoDownloads: number;
  bulkDownloads: number;
  favoritesCount: number;
  allTimeDownloadsStarted: number;
  updatedAt: string;
}

export interface WorkspaceAnalyticsViewModel {
  range: AnalyticsRange;
  rangeLabel: string;
  cutoffDateKey: string | null;
  todayDateKey: string;
  totals: AnalyticsSummaryTotals;
  dailySeries: DailyAnalyticsPoint[];
  galleryRows: GalleryPerformanceRow[];
  hasPerGalleryRangeData: boolean;
  allTimeOverviewDownloadsStarted: number;
}

export function getUtcDateKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function getRangeLabel(range: AnalyticsRange): string {
  if (range === '7d') return '7 days';
  if (range === '14d') return '14 days';
  return 'All time';
}

/**
 * Returns the inclusive UTC YYYY-MM-DD start boundary for a timeframe.
 * - '7d': today and the previous 6 UTC days (7 days total)
 * - '14d': today and the previous 13 UTC days (14 days total)
 * - 'all': null (no lower cutoff)
 */
export function getRangeCutoffDateKey(range: AnalyticsRange, now: Date = new Date()): string | null {
  if (range === 'all') return null;
  const daysBack = range === '7d' ? 6 : 13;
  const startMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - daysBack * 86_400_000;
  return new Date(startMs).toISOString().slice(0, 10);
}

export function filterPointsByRange(
  points: DailyAnalyticsPoint[],
  range: AnalyticsRange,
  now: Date = new Date(),
): DailyAnalyticsPoint[] {
  const cutoff = getRangeCutoffDateKey(range, now);
  const todayKey = getUtcDateKey(now);
  return points
    .filter((point) => {
      if (!point.dateKey) return false;
      if (point.dateKey > todayKey) return false;
      if (cutoff && point.dateKey < cutoff) return false;
      return true;
    })
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
}

function buildDateWindowKeys(range: AnalyticsRange, existingKeys: string[], now: Date): string[] {
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  if (range === '7d' || range === '14d') {
    const count = range === '7d' ? 7 : 14;
    const keys: string[] = [];
    for (let offset = count - 1; offset >= 0; offset -= 1) {
      keys.push(new Date(todayUtc - offset * 86_400_000).toISOString().slice(0, 10));
    }
    return keys;
  }

  return Array.from(new Set(existingKeys)).sort((a, b) => a.localeCompare(b));
}

export function computeWorkspaceAnalytics(params: {
  galleries: GalleryRecord[];
  analytics: DailyAnalyticsPoint[];
  analyticsByGallery?: Record<string, DailyAnalyticsPoint[]>;
  favorites?: FavoriteSubmission[];
  range: AnalyticsRange;
  now?: Date;
}): WorkspaceAnalyticsViewModel {
  const { galleries, analytics, analyticsByGallery, range } = params;
  const now = params.now ?? new Date();
  const cutoffDateKey = getRangeCutoffDateKey(range, now);
  const todayDateKey = getUtcDateKey(now);

  const ownedGalleryIds = new Set(galleries.map((g) => g.id));
  const allTimeOverviewDownloadsStarted = galleries.reduce((sum, g) => sum + (g.downloadsCount || 0), 0);

  const perGallerySourcePresent = Boolean(
    analyticsByGallery &&
      Object.entries(analyticsByGallery).some(
        ([galId, pts]) => ownedGalleryIds.has(galId) && Array.isArray(pts) && pts.length > 0,
      ),
  );

  const dailyBucketMap = new Map<string, DailyAnalyticsPoint>();
  const galleryRows: GalleryPerformanceRow[] = [];

  if (perGallerySourcePresent && analyticsByGallery) {
    for (const gallery of galleries) {
      const rawPoints = analyticsByGallery[gallery.id] || [];
      const filteredPoints = filterPointsByRange(rawPoints, range, now);

      let visits = 0;
      let uniqueSessions = 0;
      let photoDownloads = 0;
      let bulkDownloads = 0;
      let favoritesCount = 0;

      for (const point of filteredPoints) {
        visits += point.visits || 0;
        uniqueSessions += point.uniqueSessions || 0;
        photoDownloads += point.photoDownloads || 0;
        bulkDownloads += point.bulkDownloads || 0;
        favoritesCount += point.favoritesCount || 0;

        const existing = dailyBucketMap.get(point.dateKey);
        if (existing) {
          existing.visits += point.visits || 0;
          existing.uniqueSessions += point.uniqueSessions || 0;
          existing.photoDownloads += point.photoDownloads || 0;
          existing.bulkDownloads += point.bulkDownloads || 0;
          existing.favoritesCount += point.favoritesCount || 0;
        } else {
          dailyBucketMap.set(point.dateKey, {
            dateKey: point.dateKey,
            visits: point.visits || 0,
            uniqueSessions: point.uniqueSessions || 0,
            photoDownloads: point.photoDownloads || 0,
            bulkDownloads: point.bulkDownloads || 0,
            favoritesCount: point.favoritesCount || 0,
          });
        }
      }

      galleryRows.push({
        galleryId: gallery.id,
        eventName: gallery.eventName,
        slug: gallery.slug,
        category: gallery.category,
        status: gallery.status,
        photoCount: gallery.photoCount,
        visits,
        uniqueSessions,
        photoDownloads,
        bulkDownloads,
        favoritesCount,
        allTimeDownloadsStarted: gallery.downloadsCount || 0,
        updatedAt: gallery.updatedAt,
      });
    }
  } else {
    // Fallback when per-gallery daily breakdown is not populated yet (e.g., fresh workspace or legacy snapshot)
    const filteredGlobal = filterPointsByRange(analytics || [], range, now);
    for (const point of filteredGlobal) {
      dailyBucketMap.set(point.dateKey, {
        dateKey: point.dateKey,
        visits: point.visits || 0,
        uniqueSessions: point.uniqueSessions || 0,
        photoDownloads: point.photoDownloads || 0,
        bulkDownloads: point.bulkDownloads || 0,
        favoritesCount: point.favoritesCount || 0,
      });
    }

    for (const gallery of galleries) {
      galleryRows.push({
        galleryId: gallery.id,
        eventName: gallery.eventName,
        slug: gallery.slug,
        category: gallery.category,
        status: gallery.status,
        photoCount: gallery.photoCount,
        visits: range === 'all' ? gallery.visitsCount || 0 : 0,
        uniqueSessions: 0,
        photoDownloads: 0,
        bulkDownloads: 0,
        favoritesCount: range === 'all' ? gallery.favoritesCount || 0 : 0,
        allTimeDownloadsStarted: gallery.downloadsCount || 0,
        updatedAt: gallery.updatedAt,
      });
    }
  }

  const windowKeys = buildDateWindowKeys(range, Array.from(dailyBucketMap.keys()), now);
  const dailySeries: DailyAnalyticsPoint[] = windowKeys.map((dateKey) => {
    const found = dailyBucketMap.get(dateKey);
    return (
      found || {
        dateKey,
        visits: 0,
        uniqueSessions: 0,
        photoDownloads: 0,
        bulkDownloads: 0,
        favoritesCount: 0,
      }
    );
  });

  const totals: AnalyticsSummaryTotals = dailySeries.reduce(
    (acc, point) => ({
      visits: acc.visits + point.visits,
      uniqueSessions: acc.uniqueSessions + point.uniqueSessions,
      photoDownloads: acc.photoDownloads + point.photoDownloads,
      bulkDownloads: acc.bulkDownloads + point.bulkDownloads,
      favoritesCount: acc.favoritesCount + point.favoritesCount,
    }),
    { visits: 0, uniqueSessions: 0, photoDownloads: 0, bulkDownloads: 0, favoritesCount: 0 },
  );

  // Default order: highest visits first, then most recently updated
  galleryRows.sort((a, b) => {
    if (b.visits !== a.visits) return b.visits - a.visits;
    return Date.parse(b.updatedAt || '') - Date.parse(a.updatedAt || '');
  });

  return {
    range,
    rangeLabel: getRangeLabel(range),
    cutoffDateKey,
    todayDateKey,
    totals,
    dailySeries,
    galleryRows,
    hasPerGalleryRangeData: perGallerySourcePresent,
    allTimeOverviewDownloadsStarted,
  };
}

export function sortGalleryPerformanceRows(
  rows: GalleryPerformanceRow[],
  sortKey: AnalyticsSortKey,
  direction: 'asc' | 'desc',
): GalleryPerformanceRow[] {
  const factor = direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (sortKey === 'eventName') {
      return factor * a.eventName.localeCompare(b.eventName);
    }
    if (sortKey === 'category') {
      return factor * (a.category || '').localeCompare(b.category || '');
    }
    const diff = (a[sortKey] - b[sortKey]) * factor;
    if (diff !== 0) return diff;
    return a.eventName.localeCompare(b.eventName);
  });
}

export function formatAnalyticsShortDate(dateKey: string): string {
  if (!dateKey || dateKey.length < 10) return dateKey;
  const parsed = new Date(`${dateKey}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return dateKey;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}
