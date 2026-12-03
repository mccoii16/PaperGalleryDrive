import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AppSettings,
  DailyAnalyticsPoint,
  FavoriteSubmission,
  GalleryCollection,
  GalleryDesignConfig,
  GalleryMediaItem,
  GalleryRecord,
  PublicGalleryResponse,
} from '../src/types/gallery.js';
import {
  addDaysIso,
  createDefaultDesignConfig,
  isGalleryExpired,
  normalizePublicBaseUrl,
} from '../src/utils/galleryUtils.js';
import { hashGalleryPassword, verifyGalleryPassword } from './security.js';
import { resizeGoogleThumbnailUrl } from './driveProvider.js';

// Generated bespoke editorial photography assets (relative to project root / Vite public resolution)
export const DEMO_PHOTO_ASSETS = {
  weddingHero: '/src/assets/images/wedding_cebu_hero_1796299494343.jpg',
  weddingFloral: '/src/assets/images/wedding_floral_detail_1796299494768.jpg',
  debutTablescape: '/src/assets/images/debut_celebration_portrait_1796299495853.jpg',
  corporateGala: '/src/assets/images/corporate_gala_editorial_1796299497060.jpg',
  studioCouple: '/src/assets/images/studio_portrait_minimal_1796299497377.jpg',
  photoboothToast: '/src/assets/images/photobooth_strip_moment_1796299499061.jpg',
} as const;

interface InternalGallery extends GalleryRecord {
  passwordHash?: string;
}

export interface ServerStoreState {
  settings: AppSettings;
  galleries: InternalGallery[];
  collections: GalleryCollection[];
  media: GalleryMediaItem[];
  favorites: FavoriteSubmission[];
  analytics: DailyAnalyticsPoint[];
}

function makeInitialSettings(): AppSettings {
  return {
    businessName: 'Paper Dreams Cebu',
    logoText: 'PaperGallery',
    logoUrl: '',
    contactEmail: 'hello@paperdreamscebu.com',
    websiteUrl: 'https://paperdreamscebu.com',
    facebookUrl: 'https://facebook.com/paperdreamscebu',
    messengerUrl: 'https://m.me/paperdreamscebu',
    footerMessage: 'Beautiful moments, captured by Paper Dreams Cebu.',
    defaultTheme: 'light',
    defaultExpirationDays: 90,
    defaultAllowIndividualDownload: true,
    defaultAllowBulkDownload: true,
    publicBaseUrl: normalizePublicBaseUrl(
      process.env.PUBLIC_BASE_URL ||
        (process.env.VERCEL_PROJECT_PRODUCTION_URL
          ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
          : ''),
    ),
    updatedAt: new Date().toISOString(),
  };
}

function buildDemoAnalytics(): DailyAnalyticsPoint[] {
  const days: DailyAnalyticsPoint[] = [];
  const today = new Date();
  const basePattern = [
    [42, 28, 19, 3, 14],
    [58, 36, 27, 5, 22],
    [35, 22, 16, 2, 11],
    [74, 49, 44, 7, 31],
    [91, 63, 52, 9, 38],
    [66, 44, 38, 6, 25],
    [83, 55, 49, 8, 34],
    [108, 72, 61, 11, 46],
    [95, 64, 54, 8, 40],
    [79, 51, 41, 6, 29],
    [116, 78, 68, 12, 51],
    [129, 85, 74, 14, 58],
    [104, 69, 63, 10, 44],
    [138, 92, 81, 15, 62],
  ];

  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(today.getTime() - i * 86400000);
    const key = d.toISOString().slice(0, 10);
    const [visits, uniqueSessions, photoDownloads, bulkDownloads, favoritesCount] =
      basePattern[13 - i] || [40, 26, 20, 3, 12];
    days.push({
      dateKey: key,
      visits,
      uniqueSessions,
      photoDownloads,
      bulkDownloads,
      favoritesCount,
    });
  }
  return days;
}

function createInitialStore(): ServerStoreState {
  const settings = makeInitialSettings();
  const nowIso = new Date().toISOString();

  // Gallery 1: Wedding (Editorial)
  const g1Base = createDefaultDesignConfig(settings, 'm-wed-1');
  const g1Config: GalleryDesignConfig = {
    ...g1Base,
    layout: 'editorial',
    coverStyle: 'fullscreen',
    coverFocalX: 52,
    coverFocalY: 38,
    overlayOpacity: 32,
    titleAlignment: 'center',
    welcomeMessage:
      'Captured beneath golden string lights in Mactan. Browse each chapter of Isabella & Mateo’s wedding day, favorite prints for the album, or download full-resolution keepsakes.',
  };

  // Gallery 2: 18th Debut (Mosaic)
  const g2Base = createDefaultDesignConfig(settings, 'm-deb-1');
  const g2Config: GalleryDesignConfig = {
    ...g2Base,
    layout: 'mosaic',
    coverStyle: 'split',
    overlayOpacity: 22,
    titleAlignment: 'left',
    accentColor: '#B98094',
    welcomeMessage:
      'Warm candlelight, garden blooms, and every joyful toast from Chloe’s 18th celebration at Montebello Pavilion.',
  };

  // Gallery 3: Corporate Gala (Classic, Dark, Password-Protected: "cebu2026")
  const g3Base = createDefaultDesignConfig(settings, 'm-corp-1');
  const g3Config: GalleryDesignConfig = {
    ...g3Base,
    theme: 'dark',
    backgroundColor: '#141413',
    headingColor: '#F9F8F5',
    bodyColor: '#B5B0AC',
    accentColor: '#F3D5DE',
    layout: 'classic',
    coverStyle: 'minimal',
    coverHeight: 'standard',
    overlayOpacity: 40,
    welcomeMessage:
      'Private executive photography archive for the Ayala Land Cebu Annual Gala. Downloads are enabled for accredited guests.',
  };

  // Gallery 4: Photobooth 2x6 Strips (Photostrip layout)
  const g4Base = createDefaultDesignConfig(settings, 'm-pb-1');
  const g4Config: GalleryDesignConfig = {
    ...g4Base,
    layout: 'photostrip',
    coverStyle: 'split',
    coverHeight: 'compact',
    coverFocalX: 50,
    coverFocalY: 74,
    accentColor: '#B98094',
    welcomeMessage:
      'Every uncut 2×6 photobooth strip from Maya & Paolo’s reception. Tap any strip to view full height or save straight to your phone.',
  };

  // Gallery 5: Draft Studio Session (demonstrates Draft status)
  const g5Base = createDefaultDesignConfig(settings, 'm-stu-1');
  const g5Config: GalleryDesignConfig = {
    ...g5Base,
    layout: 'editorial',
    coverStyle: 'minimal',
    welcomeMessage: 'Intimate natural-light portrait session at Paper Dreams Cebu Studio.',
  };

  const galleries: InternalGallery[] = [
    {
      id: 'gal-cebu-wedding',
      slug: 'cebu-garden-wedding',
      eventName: 'Isabella & Mateo — Garden Wedding',
      clientName: 'Isabella Reyes & Mateo Tan',
      eventDate: '2026-11-18',
      category: 'Wedding',
      description: 'Golden-hour garden ceremony and candlelit dinner at Shangri-La Mactan, Cebu.',
      status: 'published',
      accessMode: 'unlisted',
      hasPassword: false,
      allowIndividualDownload: true,
      allowBulkDownload: true,
      expiresAt: addDaysIso(74),
      photoCount: 8,
      driveFolderId: '',
      driveFolderName: 'Sample Demo — Isabella & Mateo Wedding',
      driveLastSyncedAt: nowIso,
      isSampleDemo: true,
      draftConfig: g1Config,
      publishedConfig: structuredClone(g1Config),
      hasUnpublishedChanges: false,
      visitsCount: 486,
      downloadsCount: 214,
      favoritesCount: 89,
      createdAt: addDaysIso(-16),
      updatedAt: addDaysIso(-2),
    },
    {
      id: 'gal-chloe-debut',
      slug: 'chloe-18th-debut',
      eventName: 'Chloe’s 18th at Montebello Pavilion',
      clientName: 'Chloe Lim & Family',
      eventDate: '2026-11-24',
      category: 'Birthday',
      description: 'Heritage pavilion debut dinner styled in warm off-white linens and muted blush roses.',
      status: 'published',
      accessMode: 'unlisted',
      hasPassword: false,
      allowIndividualDownload: true,
      allowBulkDownload: true,
      expiresAt: addDaysIso(12), // Upcoming expiration within 14 days!
      photoCount: 6,
      driveFolderId: '',
      driveFolderName: 'Sample Demo — Chloe 18th Debut',
      driveLastSyncedAt: nowIso,
      isSampleDemo: true,
      draftConfig: g2Config,
      publishedConfig: structuredClone(g2Config),
      hasUnpublishedChanges: false,
      visitsCount: 312,
      downloadsCount: 148,
      favoritesCount: 64,
      createdAt: addDaysIso(-10),
      updatedAt: addDaysIso(-1),
    },
    {
      id: 'gal-ayala-gala',
      slug: 'ayala-corporate-gala',
      eventName: 'Ayala Land Cebu Annual Gala',
      clientName: 'Ayala Land VisMin Events',
      eventDate: '2026-11-28',
      category: 'Corporate event',
      description: 'Black-tie recognition banquet and executive portraits.',
      status: 'published',
      accessMode: 'password',
      hasPassword: true,
      passwordHash: hashGalleryPassword('cebu2026'),
      allowIndividualDownload: true,
      allowBulkDownload: true,
      expiresAt: addDaysIso(86),
      photoCount: 6,
      driveFolderId: '',
      driveFolderName: 'Sample Demo — Ayala Gala 2026',
      driveLastSyncedAt: nowIso,
      isSampleDemo: true,
      draftConfig: g3Config,
      publishedConfig: structuredClone(g3Config),
      hasUnpublishedChanges: false,
      visitsCount: 194,
      downloadsCount: 92,
      favoritesCount: 27,
      createdAt: addDaysIso(-6),
      updatedAt: addDaysIso(-1),
    },
    {
      id: 'gal-maya-photobooth',
      slug: 'maya-paolo-photobooth',
      eventName: 'Maya & Paolo — 2×6 Photobooth Strips',
      clientName: 'Maya Soriano & Paolo Villanueva',
      eventDate: '2026-12-01',
      category: 'Photobooth',
      description: 'Studio-flash vertical 2×6 photobooth keepsake strips captured live during the cocktail reception.',
      status: 'published',
      accessMode: 'unlisted',
      hasPassword: false,
      allowIndividualDownload: true,
      allowBulkDownload: true,
      expiresAt: addDaysIso(89),
      photoCount: 6,
      driveFolderId: '',
      driveFolderName: 'Sample Demo — Maya & Paolo Photobooth',
      driveLastSyncedAt: nowIso,
      isSampleDemo: true,
      draftConfig: g4Config,
      publishedConfig: structuredClone(g4Config),
      hasUnpublishedChanges: false,
      visitsCount: 268,
      downloadsCount: 189,
      favoritesCount: 53,
      createdAt: addDaysIso(-3),
      updatedAt: nowIso,
    },
    {
      id: 'gal-camille-studio',
      slug: 'camille-ken-studio',
      eventName: 'Camille & Ken — Pre-Nup Studio',
      clientName: 'Camille Go & Kenji Sato',
      eventDate: '2026-12-02',
      category: 'Studio session',
      description: 'Minimalist plaster-backdrop editorial portraits currently awaiting final color curation.',
      status: 'draft',
      accessMode: 'unlisted',
      hasPassword: false,
      allowIndividualDownload: true,
      allowBulkDownload: false,
      expiresAt: addDaysIso(90),
      photoCount: 4,
      driveFolderId: '',
      driveFolderName: 'Sample Demo — Studio Session',
      driveLastSyncedAt: nowIso,
      isSampleDemo: true,
      draftConfig: g5Config,
      publishedConfig: null,
      hasUnpublishedChanges: true,
      visitsCount: 0,
      downloadsCount: 0,
      favoritesCount: 0,
      createdAt: addDaysIso(-2),
      updatedAt: nowIso,
    },
  ];

  const collections: GalleryCollection[] = [
    { id: 'col-wed-1', galleryId: 'gal-cebu-wedding', name: 'Ceremony & Vows', sortOrder: 0, createdAt: nowIso },
    { id: 'col-wed-2', galleryId: 'gal-cebu-wedding', name: 'Bridal Portraits', sortOrder: 1, createdAt: nowIso },
    { id: 'col-wed-3', galleryId: 'gal-cebu-wedding', name: 'Garden Reception', sortOrder: 2, createdAt: nowIso },

    { id: 'col-deb-1', galleryId: 'gal-chloe-debut', name: 'Tablescape & Styling', sortOrder: 0, createdAt: nowIso },
    { id: 'col-deb-2', galleryId: 'gal-chloe-debut', name: 'Portraits & Toasts', sortOrder: 1, createdAt: nowIso },

    { id: 'col-corp-1', galleryId: 'gal-ayala-gala', name: 'Ballroom & Ambience', sortOrder: 0, createdAt: nowIso },
    { id: 'col-corp-2', galleryId: 'gal-ayala-gala', name: 'Evening Highlights', sortOrder: 1, createdAt: nowIso },

    { id: 'col-pb-1', galleryId: 'gal-maya-photobooth', name: 'Cocktail Hour Strips', sortOrder: 0, createdAt: nowIso },
    { id: 'col-pb-2', galleryId: 'gal-maya-photobooth', name: 'Late Night Strips', sortOrder: 1, createdAt: nowIso },

    { id: 'col-stu-1', galleryId: 'gal-camille-studio', name: 'Selects', sortOrder: 0, createdAt: nowIso },
  ];

  const media: GalleryMediaItem[] = [
    // Wedding (8 photos, varied aspect ratios)
    {
      id: 'm-wed-1',
      galleryId: 'gal-cebu-wedding',
      filename: 'PDC_Wedding_001_GoldenWalk.jpg',
      mimeType: 'image/jpeg',
      width: 1920,
      height: 1080,
      sizeBytes: 3420000,
      collectionId: 'col-wed-1',
      sortOrder: 0,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-18T17:12:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
      previewUrl: DEMO_PHOTO_ASSETS.weddingHero,
    },
    {
      id: 'm-wed-2',
      galleryId: 'gal-cebu-wedding',
      filename: 'PDC_Wedding_014_LimestoneArch.jpg',
      mimeType: 'image/jpeg',
      width: 1200,
      height: 1600,
      sizeBytes: 2890000,
      collectionId: 'col-wed-2',
      sortOrder: 1,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-18T16:25:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.weddingFloral,
      previewUrl: DEMO_PHOTO_ASSETS.weddingFloral,
    },
    {
      id: 'm-wed-3',
      galleryId: 'gal-cebu-wedding',
      filename: 'PDC_Wedding_029_Tablescape.jpg',
      mimeType: 'image/jpeg',
      width: 1600,
      height: 1200,
      sizeBytes: 2650000,
      collectionId: 'col-wed-3',
      sortOrder: 2,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-18T18:05:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.debutTablescape,
      previewUrl: DEMO_PHOTO_ASSETS.debutTablescape,
    },
    {
      id: 'm-wed-4',
      galleryId: 'gal-cebu-wedding',
      filename: 'PDC_Wedding_042_StudioBench.jpg',
      mimeType: 'image/jpeg',
      width: 1200,
      height: 1600,
      sizeBytes: 2740000,
      collectionId: 'col-wed-2',
      sortOrder: 3,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-18T15:40:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.studioCouple,
      previewUrl: DEMO_PHOTO_ASSETS.studioCouple,
    },
    {
      id: 'm-wed-5',
      galleryId: 'gal-cebu-wedding',
      filename: 'PDC_Wedding_063_ChampagneToast.jpg',
      mimeType: 'image/jpeg',
      width: 1080,
      height: 1920,
      sizeBytes: 2410000,
      collectionId: 'col-wed-3',
      sortOrder: 4,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-18T19:15:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.photoboothToast,
      previewUrl: DEMO_PHOTO_ASSETS.photoboothToast,
    },
    {
      id: 'm-wed-6',
      galleryId: 'gal-cebu-wedding',
      filename: 'PDC_Wedding_078_EveningDinner.jpg',
      mimeType: 'image/jpeg',
      width: 1920,
      height: 1080,
      sizeBytes: 3180000,
      collectionId: 'col-wed-3',
      sortOrder: 5,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-18T19:45:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.corporateGala,
      previewUrl: DEMO_PHOTO_ASSETS.corporateGala,
    },
    {
      id: 'm-wed-7',
      galleryId: 'gal-cebu-wedding',
      filename: 'PDC_Wedding_091_VeilLight.jpg',
      mimeType: 'image/jpeg',
      width: 1200,
      height: 1600,
      sizeBytes: 2950000,
      collectionId: 'col-wed-1',
      sortOrder: 6,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-18T16:48:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.weddingFloral,
      previewUrl: DEMO_PHOTO_ASSETS.weddingFloral,
    },
    {
      id: 'm-wed-8',
      galleryId: 'gal-cebu-wedding',
      filename: 'PDC_Wedding_104_PalmCanopy.jpg',
      mimeType: 'image/jpeg',
      width: 1920,
      height: 1080,
      sizeBytes: 3390000,
      collectionId: 'col-wed-1',
      sortOrder: 7,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-18T17:32:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
      previewUrl: DEMO_PHOTO_ASSETS.weddingHero,
    },

    // Debut (6 photos)
    {
      id: 'm-deb-1',
      galleryId: 'gal-chloe-debut',
      filename: 'PDC_Debut_001_PavilionTable.jpg',
      mimeType: 'image/jpeg',
      width: 1600,
      height: 1200,
      sizeBytes: 2790000,
      collectionId: 'col-deb-1',
      sortOrder: 0,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-24T17:10:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.debutTablescape,
      previewUrl: DEMO_PHOTO_ASSETS.debutTablescape,
    },
    {
      id: 'm-deb-2',
      galleryId: 'gal-chloe-debut',
      filename: 'PDC_Debut_012_ArchPortrait.jpg',
      mimeType: 'image/jpeg',
      width: 1200,
      height: 1600,
      sizeBytes: 2640000,
      collectionId: 'col-deb-2',
      sortOrder: 1,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-24T17:45:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.weddingFloral,
      previewUrl: DEMO_PHOTO_ASSETS.weddingFloral,
    },
    {
      id: 'm-deb-3',
      galleryId: 'gal-chloe-debut',
      filename: 'PDC_Debut_024_ToastFriends.jpg',
      mimeType: 'image/jpeg',
      width: 1080,
      height: 1920,
      sizeBytes: 2350000,
      collectionId: 'col-deb-2',
      sortOrder: 2,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-24T18:30:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.photoboothToast,
      previewUrl: DEMO_PHOTO_ASSETS.photoboothToast,
    },
    {
      id: 'm-deb-4',
      galleryId: 'gal-chloe-debut',
      filename: 'PDC_Debut_031_GardenStroll.jpg',
      mimeType: 'image/jpeg',
      width: 1920,
      height: 1080,
      sizeBytes: 3120000,
      collectionId: 'col-deb-2',
      sortOrder: 3,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-24T18:55:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
      previewUrl: DEMO_PHOTO_ASSETS.weddingHero,
    },
    {
      id: 'm-deb-5',
      galleryId: 'gal-chloe-debut',
      filename: 'PDC_Debut_047_LinenStudio.jpg',
      mimeType: 'image/jpeg',
      width: 1200,
      height: 1600,
      sizeBytes: 2510000,
      collectionId: 'col-deb-1',
      sortOrder: 4,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-24T19:20:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.studioCouple,
      previewUrl: DEMO_PHOTO_ASSETS.studioCouple,
    },
    {
      id: 'm-deb-6',
      galleryId: 'gal-chloe-debut',
      filename: 'PDC_Debut_058_Candlelight.jpg',
      mimeType: 'image/jpeg',
      width: 1920,
      height: 1080,
      sizeBytes: 2980000,
      collectionId: 'col-deb-1',
      sortOrder: 5,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-24T20:10:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.corporateGala,
      previewUrl: DEMO_PHOTO_ASSETS.corporateGala,
    },

    // Corporate Gala (6 photos)
    {
      id: 'm-corp-1',
      galleryId: 'gal-ayala-gala',
      filename: 'PDC_Gala_001_GrandBallroom.jpg',
      mimeType: 'image/jpeg',
      width: 1920,
      height: 1080,
      sizeBytes: 3560000,
      collectionId: 'col-corp-1',
      sortOrder: 0,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-28T19:05:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.corporateGala,
      previewUrl: DEMO_PHOTO_ASSETS.corporateGala,
    },
    {
      id: 'm-corp-2',
      galleryId: 'gal-ayala-gala',
      filename: 'PDC_Gala_018_ExecutiveToast.jpg',
      mimeType: 'image/jpeg',
      width: 1080,
      height: 1920,
      sizeBytes: 2490000,
      collectionId: 'col-corp-2',
      sortOrder: 1,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-28T19:40:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.photoboothToast,
      previewUrl: DEMO_PHOTO_ASSETS.photoboothToast,
    },
    {
      id: 'm-corp-3',
      galleryId: 'gal-ayala-gala',
      filename: 'PDC_Gala_027_TableSetting.jpg',
      mimeType: 'image/jpeg',
      width: 1600,
      height: 1200,
      sizeBytes: 2810000,
      collectionId: 'col-corp-1',
      sortOrder: 2,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-28T18:50:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.debutTablescape,
      previewUrl: DEMO_PHOTO_ASSETS.debutTablescape,
    },
    {
      id: 'm-corp-4',
      galleryId: 'gal-ayala-gala',
      filename: 'PDC_Gala_039_LeadershipPortrait.jpg',
      mimeType: 'image/jpeg',
      width: 1200,
      height: 1600,
      sizeBytes: 2630000,
      collectionId: 'col-corp-2',
      sortOrder: 3,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-28T20:15:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.studioCouple,
      previewUrl: DEMO_PHOTO_ASSETS.studioCouple,
    },
    {
      id: 'm-corp-5',
      galleryId: 'gal-ayala-gala',
      filename: 'PDC_Gala_051_CourtyardWalk.jpg',
      mimeType: 'image/jpeg',
      width: 1920,
      height: 1080,
      sizeBytes: 3110000,
      collectionId: 'col-corp-2',
      sortOrder: 4,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-28T20:42:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
      previewUrl: DEMO_PHOTO_ASSETS.weddingHero,
    },
    {
      id: 'm-corp-6',
      galleryId: 'gal-ayala-gala',
      filename: 'PDC_Gala_064_BallroomLights.jpg',
      mimeType: 'image/jpeg',
      width: 1920,
      height: 1080,
      sizeBytes: 3290000,
      collectionId: 'col-corp-1',
      sortOrder: 5,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-11-28T21:10:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.corporateGala,
      previewUrl: DEMO_PHOTO_ASSETS.corporateGala,
    },

    // Photobooth 2x6 vertical strips (6 strips, 1:3 aspect ratio, zero cropping)
    {
      id: 'm-pb-1',
      galleryId: 'gal-maya-photobooth',
      filename: 'Strip_001_2x6_MayaPaolo.jpg',
      mimeType: 'image/jpeg',
      width: 600,
      height: 1800,
      sizeBytes: 1840000,
      collectionId: 'col-pb-1',
      sortOrder: 0,
      hidden: false,
      isPhotostrip: true,
      takenAt: '2026-12-01T18:15:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.photoboothToast,
      previewUrl: DEMO_PHOTO_ASSETS.photoboothToast,
      stripFrames: [DEMO_PHOTO_ASSETS.photoboothToast, DEMO_PHOTO_ASSETS.studioCouple, DEMO_PHOTO_ASSETS.weddingHero],
      stripCaption: 'Maya & Paolo · 12.01.26',
    },
    {
      id: 'm-pb-2',
      galleryId: 'gal-maya-photobooth',
      filename: 'Strip_002_2x6_MayaPaolo.jpg',
      mimeType: 'image/jpeg',
      width: 600,
      height: 1800,
      sizeBytes: 1790000,
      collectionId: 'col-pb-1',
      sortOrder: 1,
      hidden: false,
      isPhotostrip: true,
      takenAt: '2026-12-01T18:22:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.studioCouple,
      previewUrl: DEMO_PHOTO_ASSETS.studioCouple,
      stripFrames: [DEMO_PHOTO_ASSETS.studioCouple, DEMO_PHOTO_ASSETS.weddingFloral, DEMO_PHOTO_ASSETS.photoboothToast],
      stripCaption: 'Maya & Paolo · 12.01.26',
    },
    {
      id: 'm-pb-3',
      galleryId: 'gal-maya-photobooth',
      filename: 'Strip_003_2x6_MayaPaolo.jpg',
      mimeType: 'image/jpeg',
      width: 600,
      height: 1800,
      sizeBytes: 1820000,
      collectionId: 'col-pb-1',
      sortOrder: 2,
      hidden: false,
      isPhotostrip: true,
      takenAt: '2026-12-01T18:36:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.weddingFloral,
      previewUrl: DEMO_PHOTO_ASSETS.weddingFloral,
      stripFrames: [DEMO_PHOTO_ASSETS.weddingFloral, DEMO_PHOTO_ASSETS.debutTablescape, DEMO_PHOTO_ASSETS.photoboothToast],
      stripCaption: 'Maya & Paolo · 12.01.26',
    },
    {
      id: 'm-pb-4',
      galleryId: 'gal-maya-photobooth',
      filename: 'Strip_004_2x6_MayaPaolo.jpg',
      mimeType: 'image/jpeg',
      width: 600,
      height: 1800,
      sizeBytes: 1910000,
      collectionId: 'col-pb-2',
      sortOrder: 3,
      hidden: false,
      isPhotostrip: true,
      takenAt: '2026-12-01T19:44:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.corporateGala,
      previewUrl: DEMO_PHOTO_ASSETS.corporateGala,
      stripFrames: [DEMO_PHOTO_ASSETS.photoboothToast, DEMO_PHOTO_ASSETS.corporateGala, DEMO_PHOTO_ASSETS.studioCouple],
      stripCaption: 'Maya & Paolo · 12.01.26',
    },
    {
      id: 'm-pb-5',
      galleryId: 'gal-maya-photobooth',
      filename: 'Strip_005_2x6_MayaPaolo.jpg',
      mimeType: 'image/jpeg',
      width: 600,
      height: 1800,
      sizeBytes: 1870000,
      collectionId: 'col-pb-2',
      sortOrder: 4,
      hidden: false,
      isPhotostrip: true,
      takenAt: '2026-12-01T20:10:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.debutTablescape,
      previewUrl: DEMO_PHOTO_ASSETS.debutTablescape,
      stripFrames: [DEMO_PHOTO_ASSETS.debutTablescape, DEMO_PHOTO_ASSETS.photoboothToast, DEMO_PHOTO_ASSETS.weddingFloral],
      stripCaption: 'Maya & Paolo · 12.01.26',
    },
    {
      id: 'm-pb-6',
      galleryId: 'gal-maya-photobooth',
      filename: 'Strip_006_2x6_MayaPaolo.jpg',
      mimeType: 'image/jpeg',
      width: 600,
      height: 1800,
      sizeBytes: 1850000,
      collectionId: 'col-pb-2',
      sortOrder: 5,
      hidden: false,
      isPhotostrip: true,
      takenAt: '2026-12-01T20:38:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
      previewUrl: DEMO_PHOTO_ASSETS.weddingHero,
      stripFrames: [DEMO_PHOTO_ASSETS.weddingHero, DEMO_PHOTO_ASSETS.photoboothToast, DEMO_PHOTO_ASSETS.studioCouple],
      stripCaption: 'Maya & Paolo · 12.01.26',
    },

    // Draft Studio Session (4 photos)
    {
      id: 'm-stu-1',
      galleryId: 'gal-camille-studio',
      filename: 'PDC_Studio_001_PlasterBench.jpg',
      mimeType: 'image/jpeg',
      width: 1200,
      height: 1600,
      sizeBytes: 2780000,
      collectionId: 'col-stu-1',
      sortOrder: 0,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-12-02T10:15:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.studioCouple,
      previewUrl: DEMO_PHOTO_ASSETS.studioCouple,
    },
    {
      id: 'm-stu-2',
      galleryId: 'gal-camille-studio',
      filename: 'PDC_Studio_009_Archway.jpg',
      mimeType: 'image/jpeg',
      width: 1200,
      height: 1600,
      sizeBytes: 2620000,
      collectionId: 'col-stu-1',
      sortOrder: 1,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-12-02T10:32:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.weddingFloral,
      previewUrl: DEMO_PHOTO_ASSETS.weddingFloral,
    },
    {
      id: 'm-stu-3',
      galleryId: 'gal-camille-studio',
      filename: 'PDC_Studio_017_GardenWalk.jpg',
      mimeType: 'image/jpeg',
      width: 1920,
      height: 1080,
      sizeBytes: 3150000,
      collectionId: 'col-stu-1',
      sortOrder: 2,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-12-02T11:04:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
      previewUrl: DEMO_PHOTO_ASSETS.weddingHero,
    },
    {
      id: 'm-stu-4',
      galleryId: 'gal-camille-studio',
      filename: 'PDC_Studio_025_Details.jpg',
      mimeType: 'image/jpeg',
      width: 1600,
      height: 1200,
      sizeBytes: 2480000,
      collectionId: 'col-stu-1',
      sortOrder: 3,
      hidden: false,
      isPhotostrip: false,
      takenAt: '2026-12-02T11:28:00Z',
      thumbUrl: DEMO_PHOTO_ASSETS.debutTablescape,
      previewUrl: DEMO_PHOTO_ASSETS.debutTablescape,
    },
  ];

  const favorites: FavoriteSubmission[] = [
    {
      id: 'fav-demo-1',
      galleryId: 'gal-cebu-wedding',
      galleryName: 'Isabella & Mateo — Garden Wedding',
      sessionKey: 'guest-isabella-01',
      guestName: 'Isabella Reyes',
      guestEmail: 'isabella.reyes@example.ph',
      note: 'Would love 8x10 fine art matte prints of these three for our parents!',
      mediaIds: ['m-wed-1', 'm-wed-2', 'm-wed-4'],
      filenames: [
        'PDC_Wedding_001_GoldenWalk.jpg',
        'PDC_Wedding_014_LimestoneArch.jpg',
        'PDC_Wedding_042_StudioBench.jpg',
      ],
      isPrintInquiry: true,
      createdAt: addDaysIso(-3),
    },
    {
      id: 'fav-demo-2',
      galleryId: 'gal-chloe-debut',
      galleryName: 'Chloe’s 18th at Montebello Pavilion',
      sessionKey: 'guest-chloe-02',
      guestName: 'Tita Marisol Lim',
      guestEmail: '',
      note: 'Album shortlist for linen coffee-table book.',
      mediaIds: ['m-deb-1', 'm-deb-2'],
      filenames: ['PDC_Debut_001_PavilionTable.jpg', 'PDC_Debut_012_ArchPortrait.jpg'],
      isPrintInquiry: true,
      createdAt: addDaysIso(-1),
    },
  ];

  return {
    settings,
    galleries,
    collections,
    media,
    favorites,
    analytics: buildDemoAnalytics(),
  };
}

const STORE_DATA_FILE = process.env.VERCEL
  ? path.join('/tmp', 'papergallery-data.json')
  : path.resolve(process.cwd(), '.papergallery-data.json');

const REDIS_STATE_KEY = 'papergallery:studio_state:v1';

interface RemoteKvConfig {
  url: string;
  token: string;
  provider: string;
}

function getRemoteKvConfig(): RemoteKvConfig | null {
  const upstashUrl = (process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
  const upstashToken = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (upstashUrl && upstashToken) {
    return { url: upstashUrl, token: upstashToken, provider: 'Upstash Redis' };
  }

  const kvUrl = (process.env.KV_REST_API_URL || '').trim().replace(/\/+$/, '');
  const kvToken = (process.env.KV_REST_API_TOKEN || '').trim();
  if (kvUrl && kvToken) {
    return { url: kvUrl, token: kvToken, provider: 'Vercel KV / Upstash' };
  }

  // Support custom-prefixed Vercel Marketplace Upstash Redis variables (e.g. STORAGE_KV_REST_API_URL)
  for (const [key, rawVal] of Object.entries(process.env)) {
    const val = (rawVal || '').trim().replace(/\/+$/, '');
    if (!val || !val.startsWith('https://')) continue;
    if (key.endsWith('_REST_API_URL')) {
      const tokenKey = key.replace(/_REST_API_URL$/, '_REST_API_TOKEN');
      const token = (process.env[tokenKey] || '').trim();
      if (token) {
        return { url: val, token, provider: 'Vercel Upstash Redis' };
      }
    }
    if (key.endsWith('_REDIS_REST_URL')) {
      const tokenKey = key.replace(/_REDIS_REST_URL$/, '_REDIS_REST_TOKEN');
      const token = (process.env[tokenKey] || '').trim();
      if (token) {
        return { url: val, token, provider: 'Upstash Redis' };
      }
    }
  }

  return null;
}

function hydrateMediaUrls(item: GalleryMediaItem): GalleryMediaItem {
  if (!item.driveFileId) return item;
  const encodedId = encodeURIComponent(item.driveFileId);
  return {
    ...item,
    thumbUrl: item.thumbUrl || `/api/admin/drive-media/${encodedId}/thumb`,
    previewUrl: item.previewUrl || `/api/admin/drive-media/${encodedId}/preview`,
  };
}

function hydrateLoadedState(parsed: Partial<ServerStoreState>, fallback: ServerStoreState): ServerStoreState | null {
  if (!Array.isArray(parsed.galleries) || !Array.isArray(parsed.media)) {
    return null;
  }
  const demoCorporate = fallback.galleries.find((g) => g.id === 'gal-ayala-gala');
  const hydratedGalleries: InternalGallery[] = parsed.galleries.map((g) => {
    const copy = { ...g } as InternalGallery;
    if (copy.id === 'gal-ayala-gala' && !copy.passwordHash && demoCorporate?.passwordHash) {
      copy.passwordHash = demoCorporate.passwordHash;
    }
    return copy;
  });
  const mergedSettings: AppSettings = {
    ...fallback.settings,
    ...(parsed.settings || {}),
    publicBaseUrl: normalizePublicBaseUrl(
      parsed.settings?.publicBaseUrl ||
        process.env.PUBLIC_BASE_URL ||
        (process.env.VERCEL_PROJECT_PRODUCTION_URL
          ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
          : ''),
    ),
  };
  return {
    settings: mergedSettings,
    galleries: hydratedGalleries,
    collections: Array.isArray(parsed.collections) ? parsed.collections : [],
    media: parsed.media.map(hydrateMediaUrls),
    favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
    analytics: Array.isArray(parsed.analytics) ? parsed.analytics : fallback.analytics,
  };
}

export class GalleryServerStore {
  private state: ServerStoreState;
  private readonly dataFilePath: string;
  private remoteHydratedAt = 0;
  private inFlightHydration: Promise<void> | null = null;
  private pendingRemoteWrite: Promise<void> | null = null;
  private lastRemoteError: string | null = null;

  constructor(dataFilePath: string = STORE_DATA_FILE) {
    this.dataFilePath = dataFilePath;
    this.state = this.loadLocalFileOrInitial();
  }

  private createSeedState(): ServerStoreState {
    if (process.env.START_EMPTY === 'true') {
      return {
        settings: makeInitialSettings(),
        galleries: [],
        collections: [],
        media: [],
        favorites: [],
        analytics: [],
      };
    }
    return createInitialStore();
  }

  private loadLocalFileOrInitial(): ServerStoreState {
    const fallback = this.createSeedState();
    try {
      if (fs.existsSync(this.dataFilePath)) {
        const raw = fs.readFileSync(this.dataFilePath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<ServerStoreState>;
        const hydrated = hydrateLoadedState(parsed, fallback);
        if (hydrated) return hydrated;
      }
    } catch {
      // Fall back cleanly if local file is unreadable
    }
    return fallback;
  }

  getPersistenceStatus(): {
    mode: 'redis' | 'local_file' | 'ephemeral_tmp';
    persistent: boolean;
    provider: string;
    lastError: string | null;
  } {
    const kv = getRemoteKvConfig();
    if (kv) {
      return {
        mode: 'redis',
        persistent: true,
        provider: kv.provider,
        lastError: this.lastRemoteError,
      };
    }
    if (process.env.VERCEL) {
      return {
        mode: 'ephemeral_tmp',
        persistent: false,
        provider: 'Vercel temporary memory (connect Upstash Redis for permanent storage)',
        lastError: null,
      };
    }
    return {
      mode: 'local_file',
      persistent: true,
      provider: 'Local disk storage',
      lastError: null,
    };
  }

  /**
   * Loads the latest persisted state from Upstash Redis / Vercel KV when configured.
   * Deduplicates concurrent reads so bursts of image requests fire only 1 Redis call.
   */
  async ensureHydrated(force: boolean = false): Promise<void> {
    const kv = getRemoteKvConfig();
    if (!kv) return;

    const now = Date.now();
    if (!force && this.remoteHydratedAt > 0 && now - this.remoteHydratedAt < 15_000) {
      return;
    }

    if (this.inFlightHydration) {
      await this.inFlightHydration;
      if (!force) return;
    }

    const task = (async () => {
      try {
        const res = await fetch(`${kv.url}/get/${encodeURIComponent(REDIS_STATE_KEY)}`, {
          headers: { Authorization: `Bearer ${kv.token}` },
          cache: 'no-store',
        });
        if (!res.ok) {
          this.lastRemoteError = `Remote storage read failed (${res.status})`;
          return;
        }
        const body = (await res.json()) as { result?: string | null };
        if (typeof body.result === 'string' && body.result.length > 2) {
          const parsed = JSON.parse(body.result) as Partial<ServerStoreState>;
          const hydrated = hydrateLoadedState(parsed, this.createSeedState());
          if (hydrated) {
            this.state = hydrated;
          }
        } else if (this.remoteHydratedAt === 0) {
          // First boot on an empty Redis database: persist initial state once
          await this.writeRemoteState(kv);
        }
        this.remoteHydratedAt = Date.now();
        this.lastRemoteError = null;
      } catch (err) {
        this.lastRemoteError = err instanceof Error ? err.message : 'Unable to reach remote storage.';
      }
    })().finally(() => {
      if (this.inFlightHydration === task) {
        this.inFlightHydration = null;
      }
    });

    this.inFlightHydration = task;
    await task;
  }

  private async writeRemoteState(kv: RemoteKvConfig): Promise<void> {
    try {
      const res = await fetch(kv.url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${kv.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(['SET', REDIS_STATE_KEY, JSON.stringify(this.state)]),
      });
      if (!res.ok) {
        this.lastRemoteError = `Remote storage write failed (${res.status})`;
      } else {
        this.remoteHydratedAt = Date.now();
        this.lastRemoteError = null;
      }
    } catch (err) {
      this.lastRemoteError = err instanceof Error ? err.message : 'Unable to save to remote storage.';
    }
  }

  private persistState() {
    try {
      const tmpPath = `${this.dataFilePath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(this.state), 'utf8');
      fs.renameSync(tmpPath, this.dataFilePath);
    } catch {
      // Non-fatal in read-only filesystems
    }

    const kv = getRemoteKvConfig();
    if (kv) {
      const prev = this.pendingRemoteWrite || Promise.resolve();
      const next = prev.catch(() => undefined).then(() => this.writeRemoteState(kv));
      this.pendingRemoteWrite = next;
    }
  }

  /**
   * Awaits any in-flight remote persistence write so Vercel Serverless functions
   * never terminate before gallery creations/deletions are durably stored.
   */
  async flushPersistence(): Promise<void> {
    const current = this.pendingRemoteWrite;
    if (current) {
      try {
        await current;
      } finally {
        if (this.pendingRemoteWrite === current) {
          this.pendingRemoteWrite = null;
        }
      }
    }
  }

  getAdminBootstrap() {
    return {
      settings: this.state.settings,
      galleries: this.state.galleries.map((g) => this.stripInternalGallery(g)),
      collections: this.state.collections,
      media: this.state.media.map(hydrateMediaUrls),
      favorites: this.state.favorites,
      analytics: this.state.analytics,
      persistence: this.getPersistenceStatus(),
    };
  }

  private stripInternalGallery(g: InternalGallery): GalleryRecord {
    const { passwordHash: _omitted, ...publicAdminRecord } = g;
    return publicAdminRecord;
  }

  findGalleryBySlug(slug: string): InternalGallery | undefined {
    return this.state.galleries.find((g) => g.slug.toLowerCase() === slug.toLowerCase());
  }

  findGalleryById(id: string): InternalGallery | undefined {
    return this.state.galleries.find((g) => g.id === id);
  }

  findMediaForGallery(galleryId: string, mediaId: string): GalleryMediaItem | undefined {
    return this.state.media.find((m) => m.galleryId === galleryId && m.id === mediaId && !m.hidden);
  }

  verifyPasswordForSlug(slug: string, candidatePassword: string): boolean {
    const gallery = this.findGalleryBySlug(slug);
    if (!gallery || !gallery.passwordHash) return false;
    return verifyGalleryPassword(candidatePassword, gallery.passwordHash);
  }

  findCoverMediaForGallery(gallery: InternalGallery): GalleryMediaItem | undefined {
    const galleryMedia = this.state.media
      .filter((m) => m.galleryId === gallery.id && !m.hidden)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const coverId = gallery.publishedConfig?.coverMediaId || gallery.draftConfig.coverMediaId;
    return galleryMedia.find((m) => m.id === coverId) || galleryMedia[0];
  }

  buildPublicGalleryResponse(
    slug: string,
    hasValidSession: boolean,
    maxZipFiles: number,
    maxZipMb: number,
    sessionToken?: string | null,
    resolveDirectThumbLink?: (driveFileId: string) => string | null,
  ): PublicGalleryResponse {
    const gallery = this.findGalleryBySlug(slug);
    if (!gallery || gallery.status === 'draft' || gallery.status === 'archived' || !gallery.publishedConfig) {
      return {
        state: 'unavailable',
        message: 'This gallery is not currently published or has been archived.',
      };
    }

    if (gallery.status === 'expired' || isGalleryExpired(gallery.expiresAt)) {
      return {
        state: 'expired',
        message: 'This gallery link has expired. Contact Paper Dreams Cebu to request an extension.',
      };
    }

    const config = gallery.publishedConfig;
    const galleryMedia = this.state.media
      .filter((m) => m.galleryId === gallery.id && !m.hidden)
      .sort((a, b) => a.sortOrder - b.sortOrder);

    const coverItem =
      galleryMedia.find((m) => m.id === config.coverMediaId) || galleryMedia[0];

    if (gallery.accessMode === 'password' && !hasValidSession) {
      const lockedCoverUrl = coverItem?.driveFileId
        ? `/api/public/galleries/${encodeURIComponent(gallery.slug)}/cover`
        : coverItem?.previewUrl || DEMO_PHOTO_ASSETS.corporateGala;

      return {
        state: 'locked',
        lockedPreview: {
          slug: gallery.slug,
          eventName: gallery.eventName,
          eventDate: gallery.eventDate,
          coverUrl: lockedCoverUrl,
          businessName: config.businessName || this.state.settings.businessName,
          theme: config.theme,
          backgroundColor: config.backgroundColor,
          accentColor: config.accentColor,
          footerMessage: config.footerMessage || this.state.settings.footerMessage,
        },
      };
    }

    // Record visit counter
    gallery.visitsCount += 1;
    this.bumpTodayAnalytics('visits', 1);

    const galleryCollections = this.state.collections
      .filter((c) => c.galleryId === gallery.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((c) => ({ id: c.id, name: c.name, sortOrder: c.sortOrder }));

    const mediaTokenQuery =
      gallery.accessMode === 'password' && sessionToken
        ? `?st=${encodeURIComponent(sessionToken)}`
        : '';

    const allowDirectCdn = gallery.accessMode === 'unlisted' && Boolean(resolveDirectThumbLink);

    return {
      state: 'ready',
      gallery: {
        slug: gallery.slug,
        eventName: gallery.eventName,
        clientName: gallery.clientName,
        eventDate: gallery.eventDate,
        category: gallery.category,
        description: gallery.description,
        allowIndividualDownload: gallery.allowIndividualDownload,
        allowBulkDownload: gallery.allowBulkDownload,
        expiresAt: gallery.expiresAt,
        config,
        collections: galleryCollections,
        media: galleryMedia.map((m) => {
          const proxyThumb = `/api/media/${encodeURIComponent(gallery.slug)}/${encodeURIComponent(m.id)}/thumb${mediaTokenQuery}`;
          const proxyPreview = `/api/media/${encodeURIComponent(gallery.slug)}/${encodeURIComponent(m.id)}/preview${mediaTokenQuery}`;
          const directLink =
            allowDirectCdn && m.driveFileId && resolveDirectThumbLink
              ? resolveDirectThumbLink(m.driveFileId)
              : null;

          return {
            id: m.id,
            filename: m.filename,
            mimeType: m.mimeType,
            width: m.width,
            height: m.height,
            sizeBytes: m.sizeBytes,
            collectionId: m.collectionId,
            sortOrder: m.sortOrder,
            isPhotostrip: m.isPhotostrip,
            takenAt: m.takenAt,
            // Direct Google edge CDN for unlisted galleries (PicSpot speed, zero serverless hop)
            // with automatic proxy fallback if a CDN link expires or is blocked
            thumbUrl: m.driveFileId
              ? directLink
                ? resizeGoogleThumbnailUrl(directLink, 640)
                : proxyThumb
              : m.thumbUrl,
            previewUrl: m.driveFileId
              ? directLink
                ? resizeGoogleThumbnailUrl(directLink, 1600)
                : proxyPreview
              : m.previewUrl,
            fallbackThumbUrl: m.driveFileId && directLink ? proxyThumb : undefined,
            fallbackPreviewUrl: m.driveFileId && directLink ? proxyPreview : undefined,
            downloadUrl: `/api/media/${encodeURIComponent(gallery.slug)}/${encodeURIComponent(m.id)}/download`,
            stripFrames: m.stripFrames,
            stripCaption: m.stripCaption,
          };
        }),
        maxZipFiles,
        maxZipMb,
      },
    };
  }

  createGallery(payload: {
    gallery: Omit<GalleryRecord, 'id' | 'createdAt' | 'updatedAt' | 'visitsCount' | 'downloadsCount' | 'favoritesCount'>;
    password?: string;
    collections: GalleryCollection[];
    media: GalleryMediaItem[];
  }): { gallery: GalleryRecord; collections: GalleryCollection[]; media: GalleryMediaItem[] } {
    const id = `gal-${crypto.randomBytes(5).toString('hex')}`;
    const now = new Date().toISOString();

    const uniqueSlug = this.ensureUniqueSlug(payload.gallery.slug);
    const hasPassword = payload.gallery.accessMode === 'password' && Boolean(payload.password?.trim());
    const passwordHash = hasPassword && payload.password ? hashGalleryPassword(payload.password.trim()) : undefined;

    const record: InternalGallery = {
      ...payload.gallery,
      id,
      slug: uniqueSlug,
      hasPassword,
      passwordHash,
      publishedConfig:
        payload.gallery.status === 'published'
          ? structuredClone(payload.gallery.draftConfig)
          : payload.gallery.publishedConfig,
      hasUnpublishedChanges: payload.gallery.status !== 'published',
      visitsCount: 0,
      downloadsCount: 0,
      favoritesCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    const mappedCollections = payload.collections.map((c, idx) => ({
      ...c,
      id: c.id || `col-${crypto.randomBytes(4).toString('hex')}`,
      galleryId: id,
      sortOrder: idx,
      createdAt: c.createdAt || now,
    }));

    const mappedMedia = payload.media.map((m, idx) =>
      hydrateMediaUrls({
        ...m,
        id: m.id || `m-${crypto.randomBytes(4).toString('hex')}`,
        galleryId: id,
        sortOrder: idx,
      }),
    );

    record.photoCount = mappedMedia.filter((m) => !m.hidden).length;

    this.state.galleries.unshift(record);
    this.state.collections.push(...mappedCollections);
    this.state.media.push(...mappedMedia);
    this.persistState();

    return {
      gallery: this.stripInternalGallery(record),
      collections: mappedCollections,
      media: mappedMedia,
    };
  }

  updateGallery(
    id: string,
    patch: Partial<GalleryRecord> & { newPassword?: string; media?: GalleryMediaItem[]; collections?: GalleryCollection[] },
  ): GalleryRecord | null {
    const target = this.findGalleryById(id);
    if (!target) return null;

    if (patch.slug && patch.slug !== target.slug) {
      target.slug = this.ensureUniqueSlug(patch.slug, id);
    }

    if (patch.eventName !== undefined) target.eventName = patch.eventName;
    if (patch.clientName !== undefined) target.clientName = patch.clientName;
    if (patch.eventDate !== undefined) target.eventDate = patch.eventDate;
    if (patch.category !== undefined) target.category = patch.category;
    if (patch.description !== undefined) target.description = patch.description;
    if (patch.status !== undefined) target.status = patch.status;
    if (patch.accessMode !== undefined) target.accessMode = patch.accessMode;
    if (patch.allowIndividualDownload !== undefined) target.allowIndividualDownload = patch.allowIndividualDownload;
    if (patch.allowBulkDownload !== undefined) target.allowBulkDownload = patch.allowBulkDownload;
    if (patch.expiresAt !== undefined) target.expiresAt = patch.expiresAt;
    if (patch.driveFolderId !== undefined) target.driveFolderId = patch.driveFolderId;
    if (patch.driveFolderName !== undefined) target.driveFolderName = patch.driveFolderName;
    if (patch.driveLastSyncedAt !== undefined) target.driveLastSyncedAt = patch.driveLastSyncedAt;
    if (patch.isSampleDemo !== undefined) target.isSampleDemo = patch.isSampleDemo;

    if (patch.newPassword && patch.newPassword.trim().length > 0) {
      target.passwordHash = hashGalleryPassword(patch.newPassword.trim());
      target.hasPassword = true;
    } else if (patch.accessMode === 'unlisted') {
      target.passwordHash = undefined;
      target.hasPassword = false;
    }

    if (patch.draftConfig) {
      target.draftConfig = patch.draftConfig;
      target.hasUnpublishedChanges = true;
    }

    if (patch.media) {
      this.state.media = [
        ...this.state.media.filter((m) => m.galleryId !== id),
        ...patch.media.map((m, idx) => hydrateMediaUrls({ ...m, galleryId: id, sortOrder: idx })),
      ];
      target.photoCount = patch.media.filter((m) => !m.hidden).length;
    }

    if (patch.collections) {
      this.state.collections = [
        ...this.state.collections.filter((c) => c.galleryId !== id),
        ...patch.collections.map((c, idx) => ({ ...c, galleryId: id, sortOrder: idx })),
      ];
    }

    target.updatedAt = new Date().toISOString();
    this.persistState();
    return this.stripInternalGallery(target);
  }

  publishGalleryRevision(id: string): GalleryRecord | null {
    const target = this.findGalleryById(id);
    if (!target) return null;
    target.publishedConfig = structuredClone(target.draftConfig);
    target.status = 'published';
    target.hasUnpublishedChanges = false;
    target.updatedAt = new Date().toISOString();
    this.persistState();
    return this.stripInternalGallery(target);
  }

  duplicateGallery(id: string): { gallery: GalleryRecord; collections: GalleryCollection[]; media: GalleryMediaItem[] } | null {
    const source = this.findGalleryById(id);
    if (!source) return null;

    const newId = `gal-${crypto.randomBytes(5).toString('hex')}`;
    const now = new Date().toISOString();
    const colMap = new Map<string, string>();

    const newCollections = this.state.collections
      .filter((c) => c.galleryId === id)
      .map((c) => {
        const mappedId = `col-${crypto.randomBytes(4).toString('hex')}`;
        colMap.set(c.id, mappedId);
        return { ...c, id: mappedId, galleryId: newId, createdAt: now };
      });

    const mediaMap = new Map<string, string>();
    const newMedia = this.state.media
      .filter((m) => m.galleryId === id)
      .map((m) => {
        const mappedId = `m-${crypto.randomBytes(4).toString('hex')}`;
        mediaMap.set(m.id, mappedId);
        return hydrateMediaUrls({
          ...m,
          id: mappedId,
          galleryId: newId,
          collectionId: colMap.get(m.collectionId) || newCollections[0]?.id || '',
        });
      });

    const clonedDraft = structuredClone(source.draftConfig);
    clonedDraft.coverMediaId = mediaMap.get(clonedDraft.coverMediaId) || newMedia[0]?.id || '';

    const copy: InternalGallery = {
      ...structuredClone(source),
      id: newId,
      slug: this.ensureUniqueSlug(`${source.slug}-copy`),
      eventName: `${source.eventName} (Copy)`,
      status: 'draft',
      draftConfig: clonedDraft,
      publishedConfig: null,
      hasUnpublishedChanges: true,
      visitsCount: 0,
      downloadsCount: 0,
      favoritesCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    this.state.galleries.unshift(copy);
    this.state.collections.push(...newCollections);
    this.state.media.push(...newMedia);
    this.persistState();

    return {
      gallery: this.stripInternalGallery(copy),
      collections: newCollections,
      media: newMedia,
    };
  }

  deleteGallery(id: string): boolean {
    const before = this.state.galleries.length;
    this.state.galleries = this.state.galleries.filter((g) => g.id !== id);
    this.state.collections = this.state.collections.filter((c) => c.galleryId !== id);
    this.state.media = this.state.media.filter((m) => m.galleryId !== id);
    this.state.favorites = this.state.favorites.filter((f) => f.galleryId !== id);
    const deleted = this.state.galleries.length < before;
    if (deleted) this.persistState();
    return deleted;
  }

  recordFavoriteSubmission(
    slug: string,
    input: {
      sessionKey: string;
      guestName?: string;
      guestEmail?: string;
      note?: string;
      mediaIds: string[];
      isPrintInquiry: boolean;
    },
  ): FavoriteSubmission | null {
    const gallery = this.findGalleryBySlug(slug);
    if (!gallery) return null;

    const validMedia = this.state.media.filter(
      (m) => m.galleryId === gallery.id && !m.hidden && input.mediaIds.includes(m.id),
    );
    if (validMedia.length === 0) return null;

    const submission: FavoriteSubmission = {
      id: `fav-${crypto.randomBytes(5).toString('hex')}`,
      galleryId: gallery.id,
      galleryName: gallery.eventName,
      sessionKey: input.sessionKey.slice(0, 100),
      guestName: (input.guestName || '').trim().slice(0, 120),
      guestEmail: (input.guestEmail || '').trim().slice(0, 254),
      note: (input.note || '').trim().slice(0, 600),
      mediaIds: validMedia.map((m) => m.id),
      filenames: validMedia.map((m) => m.filename),
      isPrintInquiry: Boolean(input.isPrintInquiry),
      createdAt: new Date().toISOString(),
    };

    this.state.favorites.unshift(submission);
    gallery.favoritesCount += validMedia.length;
    this.bumpTodayAnalytics('favoritesCount', validMedia.length);
    this.persistState();
    return submission;
  }

  recordDownload(slug: string, type: 'single' | 'bulk', count: number = 1) {
    const gallery = this.findGalleryBySlug(slug);
    if (!gallery) return;
    gallery.downloadsCount += count;
    this.bumpTodayAnalytics(type === 'bulk' ? 'bulkDownloads' : 'photoDownloads', type === 'bulk' ? 1 : count);
    this.persistState();
  }

  updateSettings(patch: Partial<AppSettings>): AppSettings {
    const normalizedPatch =
      typeof patch.publicBaseUrl === 'string'
        ? { ...patch, publicBaseUrl: normalizePublicBaseUrl(patch.publicBaseUrl) }
        : patch;
    this.state.settings = {
      ...this.state.settings,
      ...normalizedPatch,
      updatedAt: new Date().toISOString(),
    };
    this.persistState();
    return this.state.settings;
  }

  private bumpTodayAnalytics(
    field: 'visits' | 'uniqueSessions' | 'photoDownloads' | 'bulkDownloads' | 'favoritesCount',
    delta: number,
  ) {
    const todayKey = new Date().toISOString().slice(0, 10);
    let point = this.state.analytics.find((a) => a.dateKey === todayKey);
    if (!point) {
      point = {
        dateKey: todayKey,
        visits: 0,
        uniqueSessions: 0,
        photoDownloads: 0,
        bulkDownloads: 0,
        favoritesCount: 0,
      };
      this.state.analytics.push(point);
    }
    point[field] += delta;
  }

  private ensureUniqueSlug(desired: string, excludeId?: string): string {
    const base = desired.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'gallery';
    let candidate = base;
    let suffix = 2;
    while (this.state.galleries.some((g) => g.slug === candidate && g.id !== excludeId)) {
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }
    return candidate;
  }
}

export const galleryStore = new GalleryServerStore();
