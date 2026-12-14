import weddingCoverImg from '../assets/images/wedding_cebu_hero_1796299494343.jpg';
import weddingFirstDanceImg from '../assets/images/wedding_first_dance_1797233742927.jpg';
import weddingCeremonyVowsImg from '../assets/images/wedding_ceremony_vows_1797233742236.jpg';
import weddingCourtyardCoupleImg from '../assets/images/homepage_hero_editorial_1796365497884.jpg';
import weddingCakeChampagneImg from '../assets/images/wedding_cake_champagne_1797233743974.jpg';
import weddingAisleRecessionalImg from '../assets/images/wedding_aisle_recessional_1797233745830.jpg';
import weddingBouquetPortraitImg from '../assets/images/wedding_bouquet_portrait_1797233743695.jpg';
import weddingCourtyardBrideImg from '../assets/images/wedding_floral_detail_1796299494768.jpg';
import weddingDinnerToastImg from '../assets/images/auth_split_editorial_1796365500622.jpg';
import weddingReceptionBanquetImg from '../assets/images/corporate_gala_editorial_1796299497060.jpg';
import weddingFloralTablescapeImg from '../assets/images/debut_celebration_portrait_1796299495853.jpg';
import weddingKeepsakePrintsImg from '../assets/images/homepage_memories_stilllife_1796365498570.jpg';
import weddingBoothCandidImg from '../assets/images/wedding_photobooth_candid_1797233746391.jpg';
import weddingBoothMomentImg from '../assets/images/photobooth_strip_moment_1796299499061.jpg';
import weddingBoothToastImg from '../assets/images/studio_portrait_minimal_1796299497377.jpg';
import type {
  GalleryDesignConfig,
  PublicGalleryMediaItem,
  PublicGalleryResponse,
} from '../types/gallery';

export const PUBLIC_DEMO_GALLERY_SLUG = 'cebu-garden-wedding';
export const SHOWCASE_STUDIO_NAME = 'Solana Photo Co.';
export const SHOWCASE_EVENT_TITLE = 'Isabella & Mateo';
export const SHOWCASE_EVENT_SUBTITLE = 'Garden Wedding & Reception';
export const SHOWCASE_COVER_IMAGE = weddingCoverImg;

export interface ShowcasePhotoItem {
  id: string;
  filename: string;
  collectionId: 'ceremony' | 'portraits' | 'reception' | 'photobooth';
  width: number;
  height: number;
  aspectRatio: number;
  src: string;
  alt: string;
  objectPosition?: string;
  isPhotostrip?: boolean;
  stripCaption?: string;
  stripFrames?: string[];
}

/**
 * 12 unique, non-repeating photographs & authentic vertical 2×6 photobooth strip
 * from one cohesive garden wedding collection. The cover banner uses a dedicated
 * 13th photograph so no image repeats inside the homepage gallery preview.
 */
export const SHOWCASE_PHOTOS: readonly ShowcasePhotoItem[] = [
  {
    id: 'showcase-first-dance',
    filename: 'Isabella-Mateo-014.jpg',
    collectionId: 'reception',
    width: 896,
    height: 1200,
    aspectRatio: 896 / 1200,
    src: weddingFirstDanceImg,
    alt: 'Newlywed couple sharing their first dance beneath glowing garden string lights',
    objectPosition: '50% 28%',
  },
  {
    id: 'showcase-ceremony-vows',
    filename: 'Isabella-Mateo-004.jpg',
    collectionId: 'ceremony',
    width: 1264,
    height: 848,
    aspectRatio: 1264 / 848,
    src: weddingCeremonyVowsImg,
    alt: 'Bride and groom exchanging vows beneath a stone floral garden arch',
    objectPosition: '50% 35%',
  },
  {
    id: 'showcase-courtyard-couple',
    filename: 'Isabella-Mateo-008.jpg',
    collectionId: 'portraits',
    width: 896,
    height: 1200,
    aspectRatio: 896 / 1200,
    src: weddingCourtyardCoupleImg,
    alt: 'Newlyweds embracing beneath sunlit stone courtyard archways',
    objectPosition: '50% 22%',
  },
  {
    id: 'showcase-cake-champagne',
    filename: 'Isabella-Mateo-021.jpg',
    collectionId: 'reception',
    width: 1200,
    height: 896,
    aspectRatio: 1200 / 896,
    src: weddingCakeChampagneImg,
    alt: 'Three-tier buttercream wedding cake with fresh garden roses beside crystal coupes',
    objectPosition: '50% 45%',
  },
  {
    id: 'showcase-photostrip-018',
    filename: 'Isabella-Mateo-STRIP-018.jpg',
    collectionId: 'photobooth',
    width: 600,
    height: 1800,
    aspectRatio: 1 / 3,
    src: weddingBoothCandidImg,
    alt: 'Uncut vertical 2×6 reception photobooth strip preserved in original proportions',
    isPhotostrip: true,
    stripCaption: 'Isabella & Mateo',
    stripFrames: [weddingBoothCandidImg, weddingBoothMomentImg, weddingBoothToastImg],
  },
  {
    id: 'showcase-aisle-recessional',
    filename: 'Isabella-Mateo-011.jpg',
    collectionId: 'ceremony',
    width: 1264,
    height: 848,
    aspectRatio: 1264 / 848,
    src: weddingAisleRecessionalImg,
    alt: 'Newlyweds walking hand in hand down the garden aisle through tossed flower petals',
    objectPosition: '50% 35%',
  },
  {
    id: 'showcase-bouquet-detail',
    filename: 'Isabella-Mateo-003.jpg',
    collectionId: 'portraits',
    width: 896,
    height: 1200,
    aspectRatio: 896 / 1200,
    src: weddingBouquetPortraitImg,
    alt: 'Close portrait of bride holding organic blush garden rose and ranunculus bouquet',
    objectPosition: '50% 38%',
  },
  {
    id: 'showcase-floral-tablescape',
    filename: 'Isabella-Mateo-017.jpg',
    collectionId: 'reception',
    width: 1200,
    height: 896,
    aspectRatio: 1200 / 896,
    src: weddingFloralTablescapeImg,
    alt: 'Botanical garden reception tablescape dressed with blush roses and taper candles',
    objectPosition: '50% 48%',
  },
  {
    id: 'showcase-courtyard-bride',
    filename: 'Isabella-Mateo-012.jpg',
    collectionId: 'portraits',
    width: 896,
    height: 1200,
    aspectRatio: 896 / 1200,
    src: weddingCourtyardBrideImg,
    alt: 'Bridal portrait under sunlit stone archways with blush garden rose bouquet',
    objectPosition: '50% 24%',
  },
  {
    id: 'showcase-dinner-toast',
    filename: 'Isabella-Mateo-025.jpg',
    collectionId: 'reception',
    width: 896,
    height: 1200,
    aspectRatio: 896 / 1200,
    src: weddingDinnerToastImg,
    alt: 'Black-and-white documentary reception dinner toast by candlelight',
    objectPosition: '50% 42%',
  },
  {
    id: 'showcase-keepsake-prints',
    filename: 'Isabella-Mateo-034.jpg',
    collectionId: 'ceremony',
    width: 1200,
    height: 896,
    aspectRatio: 1200 / 896,
    src: weddingKeepsakePrintsImg,
    alt: 'Printed wedding keepsake photographs and linen album arranged on a stone table',
    objectPosition: '50% 50%',
  },
  {
    id: 'showcase-reception-banquet',
    filename: 'Isabella-Mateo-029.jpg',
    collectionId: 'reception',
    width: 1376,
    height: 768,
    aspectRatio: 1376 / 768,
    src: weddingReceptionBanquetImg,
    alt: 'Candlelit evening reception banquet dinner filled with family and friends',
    objectPosition: '50% 42%',
  },
];

export const SHOWCASE_PUBLIC_ITEMS: PublicGalleryMediaItem[] = SHOWCASE_PHOTOS.map((item, idx) => ({
  id: item.id,
  filename: item.filename,
  mimeType: 'image/jpeg',
  sizeBytes: 0,
  width: item.width,
  height: item.height,
  takenAt: '2026-11-18T16:00:00.000Z',
  collectionId: item.collectionId,
  sortOrder: idx + 1,
  isPhotostrip: Boolean(item.isPhotostrip),
  stripCaption: item.stripCaption,
  stripFrames: item.stripFrames,
  thumbUrl: item.src,
  previewUrl: item.src,
  fallbackThumbUrl: item.src,
  fallbackPreviewUrl: item.src,
  downloadUrl: item.src,
}));

const BUILTIN_DEMO_COVER_ITEM: PublicGalleryMediaItem = {
  id: 'showcase-cover-twilight',
  filename: 'Isabella-Mateo-001.jpg',
  mimeType: 'image/jpeg',
  sizeBytes: 0,
  width: 1376,
  height: 768,
  takenAt: '2026-11-18T17:30:00.000Z',
  collectionId: 'portraits',
  sortOrder: 0,
  isPhotostrip: false,
  thumbUrl: weddingCoverImg,
  previewUrl: weddingCoverImg,
  fallbackThumbUrl: weddingCoverImg,
  fallbackPreviewUrl: weddingCoverImg,
  downloadUrl: weddingCoverImg,
};

const BUILTIN_DEMO_DESIGN_CONFIG: GalleryDesignConfig = {
  coverMediaId: BUILTIN_DEMO_COVER_ITEM.id,
  coverStyle: 'fullscreen',
  coverFocalX: 50,
  coverFocalY: 28,
  overlayOpacity: 36,
  titleAlignment: 'left',
  coverHeight: 'standard',
  headingFont: 'Manrope',
  bodyFont: 'Manrope',
  headingSize: 'lg',
  bodySize: 'md',
  headingWeight: 600,
  textAlignment: 'left',
  headingColor: '#111114',
  bodyColor: '#53535F',
  theme: 'light',
  backgroundColor: '#FFFFFF',
  accentColor: '#7020F8',
  imageSpacing: 'balanced',
  contentWidth: 'standard',
  showBranding: true,
  showHeader: true,
  showFooter: true,
  layout: 'masonry',
  businessName: SHOWCASE_STUDIO_NAME,
  logoText: SHOWCASE_STUDIO_NAME,
  logoUrl: '',
  websiteUrl: '',
  facebookUrl: '',
  messengerUrl: '',
  bookingCtaEnabled: false,
  bookingCtaLabel: '',
  footerMessage: 'Delivered with Piclaya.',
  welcomeMessage:
    'Browse each chapter of Isabella & Mateo’s garden wedding, save your favorites, play the fullscreen slideshow, or download full-resolution keepsakes.',
};

/**
 * Built-in public demo gallery response used as a fallback when a deployment
 * runs with START_EMPTY=true or has removed sample galleries from its workspace.
 */
export function buildBuiltinShowcaseGalleryResponse(): PublicGalleryResponse {
  const media = [BUILTIN_DEMO_COVER_ITEM, ...SHOWCASE_PUBLIC_ITEMS];
  return {
    status: 'ready',
    gallery: {
      id: 'builtin-demo-cebu-wedding',
      slug: PUBLIC_DEMO_GALLERY_SLUG,
      eventName: `${SHOWCASE_EVENT_TITLE} — ${SHOWCASE_EVENT_SUBTITLE}`,
      eventDate: '2026-11-18',
      category: 'Wedding',
      description: 'Garden ceremony, golden-hour portraits, candlelit dinner, and 2×6 photobooth strips.',
      accessMode: 'unlisted',
      allowIndividualDownload: true,
      allowBulkDownload: false,
      expiresAt: '2099-12-31T23:59:59.000Z',
      photoCount: media.length,
      config: BUILTIN_DEMO_DESIGN_CONFIG,
      collections: [
        { id: 'ceremony', name: 'Ceremony', sortOrder: 0 },
        { id: 'portraits', name: 'Portraits', sortOrder: 1 },
        { id: 'reception', name: 'Reception', sortOrder: 2 },
        { id: 'photobooth', name: 'Photobooth', sortOrder: 3 },
      ],
      coverPreviewUrl: weddingCoverImg,
      maxZipFiles: 50,
      maxZipMb: 250,
      showPlatformAttribution: true,
      isSampleDemo: true,
      autoSyncEnabled: false,
    },
    media,
  };
}
