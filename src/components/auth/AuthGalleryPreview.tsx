import React from 'react';
import { ChevronDown, Download, Heart } from 'lucide-react';
import siargaoCoverLagoon from '../../assets/images/siargao_cover_lagoon_1797248269055.jpg';
import siargaoSurferWave from '../../assets/images/siargao_surfer_wave_1797248269269.jpg';
import siargaoBeachPortrait from '../../assets/images/siargao_beach_portrait_1797248271095.jpg';
import siargaoPalmRoad from '../../assets/images/siargao_palm_road_1797248269120.jpg';
import siargaoSunsetShore from '../../assets/images/siargao_sunset_shore_1797248271019.jpg';
import siargaoSurfboardsSand from '../../assets/images/siargao_surfboards_sand_1797248270433.jpg';

interface PreviewTile {
  id: string;
  src: string;
  alt: string;
  aspectRatio: string;
  objectPosition?: string;
  staggerIndex: number;
}

/**
 * Curated five-column tropical masonry showcase inspired by Siargao Sessions.
 * Mixed portrait (3:4) and landscape (4:3) ratios preserve authentic Piclaya gallery proportions.
 */
const MASONRY_COLUMNS: readonly (readonly PreviewTile[])[] = [
  [
    {
      id: 'col1-surfer',
      src: siargaoSurferWave,
      alt: 'Surfer riding a turquoise wave in Siargao',
      aspectRatio: '3 / 4',
      objectPosition: '50% 35%',
      staggerIndex: 0,
    },
    {
      id: 'col1-surfboards',
      src: siargaoSurfboardsSand,
      alt: 'Retro surfboards on white sand',
      aspectRatio: '4 / 3',
      objectPosition: '70% 45%',
      staggerIndex: 5,
    },
  ],
  [
    {
      id: 'col2-palm-road',
      src: siargaoPalmRoad,
      alt: 'Lush coconut palm valley overlooking Siargao',
      aspectRatio: '4 / 3',
      objectPosition: '50% 45%',
      staggerIndex: 1,
    },
    {
      id: 'col2-lagoon-pier',
      src: siargaoCoverLagoon,
      alt: 'Crystal turquoise lagoon pier and coral reef',
      aspectRatio: '4 / 3',
      objectPosition: '42% 86%',
      staggerIndex: 6,
    },
  ],
  [
    {
      id: 'col3-portrait',
      src: siargaoBeachPortrait,
      alt: 'Sunlit tropical beach portrait beside palm fronds',
      aspectRatio: '3 / 4',
      objectPosition: '50% 25%',
      staggerIndex: 2,
    },
    {
      id: 'col3-sunset-sky',
      src: siargaoSunsetShore,
      alt: 'Warm pastel sunset clouds over the ocean',
      aspectRatio: '4 / 3',
      objectPosition: '50% 20%',
      staggerIndex: 7,
    },
  ],
  [
    {
      id: 'col4-surfboards',
      src: siargaoSurfboardsSand,
      alt: 'Retro surfboards beside leaning coconut palms',
      aspectRatio: '4 / 3',
      objectPosition: '40% 50%',
      staggerIndex: 3,
    },
    {
      id: 'col4-wave-crest',
      src: siargaoSurferWave,
      alt: 'Sunlit ocean wave crest and tropical horizon',
      aspectRatio: '4 / 3',
      objectPosition: '62% 28%',
      staggerIndex: 8,
    },
  ],
  [
    {
      id: 'col5-sunset',
      src: siargaoSunsetShore,
      alt: 'Friends walking along a glassy sunset beach in Siargao',
      aspectRatio: '3 / 4',
      objectPosition: '50% 48%',
      staggerIndex: 4,
    },
    {
      id: 'col5-palm-canopy',
      src: siargaoPalmRoad,
      alt: 'Sunlit coconut palm grove canopy',
      aspectRatio: '4 / 3',
      objectPosition: '25% 65%',
      staggerIndex: 9,
    },
  ],
];

export function AuthGalleryPreview() {
  return (
    <aside
      aria-label="Piclaya client gallery preview"
      className="pc-auth-panel-in w-full rounded-[24px] bg-[#F4EFFF] px-7 py-7 lg:px-9 lg:py-8 xl:px-11 xl:py-9 flex flex-col justify-center"
    >
      {/* Centered Showcase Heading & Description */}
      <div className="text-center max-w-[460px] mx-auto">
        <h2 className="text-[24px] lg:text-[26px] xl:text-[28px] font-bold tracking-[-0.035em] leading-[1.15] text-[#111114]">
          From Google Drive to client gallery.
        </h2>
        <p className="mt-1.5 text-[14.5px] xl:text-[15.5px] leading-[1.5] text-[#53535F]">
          Share your photos with a link or QR code.
        </p>
      </div>

      {/* Decorative Miniature Piclaya Client Gallery Preview */}
      <div
        aria-hidden="true"
        data-testid="auth-gallery-preview"
        className="mt-6 xl:mt-7 w-full max-w-[740px] mx-auto rounded-[16px] bg-white border border-[#E5E0F5] shadow-[0_14px_38px_rgba(17,17,20,0.06)] overflow-hidden select-none"
      >
        {/* Landscape Cover Photograph */}
        <div className="pc-auth-preview-tile relative aspect-[16/7.6] w-full overflow-hidden bg-[#DDD6F3]">
          <img
            src={siargaoCoverLagoon}
            alt="Siargao Sessions tropical lagoon gallery cover"
            referrerPolicy="no-referrer"
            decoding="async"
            className="pc-auth-preview-img block w-full h-full object-cover object-[50%_52%]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#111114]/72 via-[#111114]/18 to-transparent pointer-events-none" />
          <div className="absolute inset-x-0 bottom-0 px-4 py-3 lg:px-5 lg:py-3.5 text-white">
            <p className="text-[10.5px] lg:text-[11px] font-medium tracking-[0.04em] text-white/80">
              Solana Photo Co. · Tropical Collection
            </p>
            <p className="mt-0.5 text-[20px] lg:text-[22px] font-bold tracking-[-0.03em] leading-[1.08]">
              Siargao Sessions
            </p>
          </div>
        </div>

        {/* Miniature Gallery Control Bar (Decorative — Non-Interactive) */}
        <div className="px-3.5 lg:px-4 h-[38px] border-b border-[#EFEFF5] bg-white flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#111114]">
            <span>All photos</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#747480]" strokeWidth={1.9} />
          </div>

          <div className="inline-flex items-center gap-3 text-[#53535F]">
            <Heart className="w-3.5 h-3.5" strokeWidth={1.8} />
            <Download className="w-3.5 h-3.5" strokeWidth={1.8} />
          </div>
        </div>

        {/* Five-Column Masonry Photo Grid */}
        <div className="relative px-3 pt-2.5 pb-3 bg-white max-h-[192px] lg:max-h-[208px] xl:max-h-[224px] overflow-hidden">
          <div
            data-testid="auth-preview-masonry-grid"
            className="grid grid-cols-5 gap-[7px] items-start"
          >
            {MASONRY_COLUMNS.map((column, colIdx) => (
              <div key={`auth-col-${colIdx}`} className="flex flex-col gap-[7px] min-w-0">
                {column.map((tile) => {
                  const delayMs = 140 + tile.staggerIndex * 30;
                  return (
                    <div
                      key={tile.id}
                      style={{
                        aspectRatio: tile.aspectRatio,
                        animationDelay: `${delayMs}ms`,
                      }}
                      className="pc-auth-photo-in pc-auth-preview-tile w-full rounded-[7px] overflow-hidden bg-[#EDE8FA]"
                    >
                      <img
                        src={tile.src}
                        alt={tile.alt}
                        referrerPolicy="no-referrer"
                        decoding="async"
                        style={{ objectPosition: tile.objectPosition || '50% 45%' }}
                        className="pc-auth-preview-img block w-full h-full object-cover"
                      />
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Gentle bottom fade blending lower masonry row into the preview window */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-9 bg-gradient-to-t from-white via-white/75 to-transparent" />
        </div>
      </div>
    </aside>
  );
}
