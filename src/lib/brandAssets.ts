export const PICLAYA_BRAND_NAME = 'Piclaya';
export const PICLAYA_SUPPORT_EMAIL = 'hello@piclaya.app';
export const PICLAYA_TAGLINE = 'Turn Google Drive folders into professional photo galleries.';

export type BrandTone = 'light' | 'dark' | 'purple-on-dark' | 'white' | 'black';
export type BrandMarkResolution = 128 | 512 | 1024;

export const PICLAYA_ASSETS = {
  logos: {
    light: '/piclaya/brand/piclaya.png',
    dark: '/piclaya/brand/piclaya-dark.png',
    white: '/piclaya/brand/piclaya-white.png',
    black: '/piclaya/brand/piclaya-black.png',
  },
  marks: {
    light: {
      128: '/piclaya/brand/piclaya-mark-128.png',
      512: '/piclaya/brand/piclaya-mark-512.png',
      1024: '/piclaya/brand/piclaya-mark-1024.png',
    },
    dark: {
      128: '/piclaya/brand/piclaya-mark-dark-128.png',
      512: '/piclaya/brand/piclaya-mark-dark-512.png',
      1024: '/piclaya/brand/piclaya-mark-dark-1024.png',
    },
    white: {
      128: '/piclaya/brand/piclaya-mark-white-128.png',
      512: '/piclaya/brand/piclaya-mark-white-512.png',
      1024: '/piclaya/brand/piclaya-mark-white-1024.png',
    },
    black: {
      128: '/piclaya/brand/piclaya-mark-black-128.png',
      512: '/piclaya/brand/piclaya-mark-black-512.png',
      1024: '/piclaya/brand/piclaya-mark-black-1024.png',
    },
  },
  favicons: {
    svg: '/piclaya/favicons/favicon.svg',
    png128: '/piclaya/favicons/favicon-128.png',
    png512: '/piclaya/favicons/icon-512.png',
    manifest: '/piclaya/favicons/site.webmanifest',
  },
} as const;

export function resolveLogoAsset(tone: BrandTone = 'light'): string {
  switch (tone) {
    case 'dark':
    case 'purple-on-dark':
      return PICLAYA_ASSETS.logos.dark;
    case 'white':
      return PICLAYA_ASSETS.logos.white;
    case 'black':
      return PICLAYA_ASSETS.logos.black;
    case 'light':
    default:
      return PICLAYA_ASSETS.logos.light;
  }
}

export function resolveMarkAsset(
  tone: BrandTone = 'light',
  resolution: BrandMarkResolution = 128,
): string {
  switch (tone) {
    case 'dark':
    case 'purple-on-dark':
      return PICLAYA_ASSETS.marks.dark[resolution];
    case 'white':
      return PICLAYA_ASSETS.marks.white[resolution];
    case 'black':
      return PICLAYA_ASSETS.marks.black[resolution];
    case 'light':
    default:
      return PICLAYA_ASSETS.marks.light[resolution];
  }
}
