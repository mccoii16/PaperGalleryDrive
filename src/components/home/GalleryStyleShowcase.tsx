import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Download, Heart, QrCode } from 'lucide-react';
import weddingHeroImg from '../../assets/images/wedding_cebu_hero_1796299494343.jpg';
import weddingFloralImg from '../../assets/images/wedding_floral_detail_1796299494768.jpg';
import heroEditorialImg from '../../assets/images/homepage_hero_editorial_1796365497884.jpg';
import corporateGalaImg from '../../assets/images/corporate_gala_editorial_1796299497060.jpg';
import debutPortraitImg from '../../assets/images/debut_celebration_portrait_1796299495853.jpg';
import studioPortraitImg from '../../assets/images/studio_portrait_minimal_1796299497377.jpg';
import memoriesStillLifeImg from '../../assets/images/homepage_memories_stilllife_1796365498570.jpg';
import photoboothStripImg from '../../assets/images/photobooth_strip_moment_1796299499061.jpg';
import { distributeMasonryColumns } from '../../utils/masonryLayout';

type ShowcaseFilter = 'all' | 'portraits' | 'landscapes' | 'strips';

interface ShowcaseItem {
  id: string;
  kind: 'photo' | 'strip';
  category: 'portraits' | 'landscapes' | 'strips';
  aspectRatio: number;
  src?: string;
  alt: string;
  objectPosition?: string;
  stripCode?: string;
  stripFrames?: string[];
}

const SHOWCASE_ITEMS: readonly ShowcaseItem[] = [
  {
    id: 'portrait-1',
    kind: 'photo',
    category: 'portraits',
    aspectRatio: 0.72,
    src: debutPortraitImg,
    alt: 'Warm ambient celebration portrait preserved in vertical frame',
    objectPosition: '50% 22%',
  },
  {
    id: 'landscape-1',
    kind: 'photo',
    category: 'landscapes',
    aspectRatio: 1.5,
    src: weddingHeroImg,
    alt: 'Outdoor garden wedding couple walking under lights in wide landscape',
    objectPosition: '50% 28%',
  },
  {
    id: 'strip-1',
    kind: 'strip',
    category: 'strips',
    aspectRatio: 0.38,
    alt: 'Uncut 2×6 photobooth strip preserved vertically',
    stripCode: 'STRIP-018',
    stripFrames: [photoboothStripImg, debutPortraitImg, weddingHeroImg],
  },
  {
    id: 'portrait-2',
    kind: 'photo',
    category: 'portraits',
    aspectRatio: 0.8,
    src: studioPortraitImg,
    alt: 'Minimal natural light studio portrait',
    objectPosition: '50% 20%',
  },
  {
    id: 'landscape-2',
    kind: 'photo',
    category: 'landscapes',
    aspectRatio: 1.42,
    src: corporateGalaImg,
    alt: 'Evening gala celebration group portrait',
    objectPosition: '50% 34%',
  },
  {
    id: 'landscape-3',
    kind: 'photo',
    category: 'landscapes',
    aspectRatio: 1.35,
    src: weddingFloralImg,
    alt: 'Botanical floral reception centerpiece detail',
    objectPosition: '50% 45%',
  },
  {
    id: 'portrait-3',
    kind: 'photo',
    category: 'portraits',
    aspectRatio: 0.76,
    src: heroEditorialImg,
    alt: 'Couple portrait framed under stone courtyard archways',
    objectPosition: '50% 22%',
  },
  {
    id: 'landscape-4',
    kind: 'photo',
    category: 'landscapes',
    aspectRatio: 1.38,
    src: memoriesStillLifeImg,
    alt: 'Printed keepsake photographs arranged on warm table',
    objectPosition: '50% 50%',
  },
  {
    id: 'strip-2',
    kind: 'strip',
    category: 'strips',
    aspectRatio: 0.38,
    alt: 'Reception booth 2×6 strip without cropping',
    stripCode: 'STRIP-021',
    stripFrames: [corporateGalaImg, weddingFloralImg, debutPortraitImg],
  },
];

const FILTER_TABS: ReadonlyArray<{ id: ShowcaseFilter; label: string }> = [
  { id: 'all', label: 'All shapes' },
  { id: 'portraits', label: 'Portraits' },
  { id: 'landscapes', label: 'Landscapes' },
  { id: 'strips', label: '2×6 Photostrips' },
];

interface GalleryStyleShowcaseProps {
  reducedMotion: boolean;
}

export function GalleryStyleShowcase({ reducedMotion }: GalleryStyleShowcaseProps) {
  const [filter, setFilter] = useState<ShowcaseFilter>('all');

  const visibleItems = useMemo(
    () =>
      filter === 'all'
        ? SHOWCASE_ITEMS
        : SHOWCASE_ITEMS.filter((item) => item.category === filter),
    [filter],
  );

  const desktopMasonry = useMemo(() => {
    const colCount = filter === 'strips' ? 2 : filter === 'all' ? 4 : 3;
    return distributeMasonryColumns(visibleItems, colCount, (item) => 1 / item.aspectRatio);
  }, [visibleItems, filter]);

  return (
    <section
      id="gallery-styles"
      data-testid="gallery-styles-section"
      className="scroll-mt-24 bg-[#FAF9FF] py-20 sm:py-28 px-5 sm:px-8 border-t border-[#E7E5EF]"
    >
      <div className="max-w-[1220px] mx-auto">
        {/* Centered Header */}
        <div className="max-w-[700px] mx-auto text-center">
          <h2 className="text-[clamp(2.125rem,4vw,3.5rem)] font-bold leading-[1.06] tracking-[-0.045em] text-[#111114]">
            Every photo, in its original shape.
          </h2>
          <p className="mt-4 text-[17px] sm:text-[19px] leading-[1.6] text-[#53535F]">
            Portraits, landscapes, and photobooth strips fit together naturally in one gallery,
            without awkward cropping.
          </p>

          {/* Interactive Photo Shape Filter */}
          <div
            role="tablist"
            aria-label="Filter masonry gallery preview"
            className="mt-8 inline-flex flex-wrap items-center justify-center gap-1 p-1.5 rounded-2xl bg-white border border-[#E7E5EF] shadow-[0_2px_12px_rgba(17,17,20,0.03)]"
          >
            {FILTER_TABS.map((tab) => {
              const isSelected = tab.id === filter;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  data-testid={`masonry-showcase-tab-${tab.id}`}
                  aria-selected={isSelected}
                  onClick={() => setFilter(tab.id)}
                  className={`min-h-[40px] px-4 sm:px-5 py-2 rounded-xl text-[14px] font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#7020F8] text-white shadow-[0_4px_14px_rgba(112,32,248,0.24)]'
                      : 'text-[#53535F] hover:text-[#111114] hover:bg-[#FAF9FF]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Responsive Masonry Gallery Preview Stage */}
        <div
          data-testid="gallery-style-stage"
          data-active-style="masonry"
          className="mt-10 sm:mt-12 rounded-[24px] bg-white border border-[#E7E5EF] shadow-[0_24px_64px_rgba(17,17,20,0.06)] overflow-hidden"
        >
          {/* Realistic Gallery Browser Chrome */}
          <div className="px-5 sm:px-8 py-4 border-b border-[#E7E5EF] flex flex-wrap items-center justify-between gap-3 bg-white">
            <div className="min-w-0">
              <p className="text-[12px] font-medium text-[#747480]">
                Solana Photo Co. · Responsive Masonry
              </p>
              <h3 className="text-[17px] sm:text-[19px] font-semibold tracking-[-0.02em] text-[#111114] truncate">
                Isabella &amp; Mateo — Garden Wedding &amp; Reception Booth
              </h3>
            </div>
            <div className="flex items-center gap-2.5 text-[12.5px] font-medium text-[#53535F]">
              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E7E5EF]">
                <Heart className="w-3.5 h-3.5 text-[#7020F8]" aria-hidden="true" />
                Favorites
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111114] text-white">
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Download all
              </span>
            </div>
          </div>

          {/* True Shortest-Column Masonry Stage */}
          <div
            key={filter}
            className={`p-4 sm:p-7 bg-[#FAF9FF]/55 ${reducedMotion ? '' : 'pg-preview-swap'}`}
          >
            <div
              className={`grid gap-3 sm:gap-3.5 items-start ${
                filter === 'strips'
                  ? 'grid-cols-2 max-w-[540px] mx-auto'
                  : filter === 'all'
                    ? 'grid-cols-2 md:grid-cols-4'
                    : 'grid-cols-2 md:grid-cols-3'
              }`}
            >
              {desktopMasonry.columns.map((col, colIdx) => (
                <div key={`home-masonry-col-${colIdx}`} className="flex flex-col gap-3 sm:gap-3.5">
                  {col.map(({ item }) =>
                    item.kind === 'strip' && item.stripFrames ? (
                      <div
                        key={item.id}
                        className="bg-white rounded-[10px] border border-[#E7E5EF] p-2 shadow-[0_8px_24px_rgba(17,17,20,0.06)] flex flex-col gap-1.5"
                      >
                        {item.stripFrames.map((src, fIdx) => (
                          <div
                            key={fIdx}
                            className="aspect-[4/3] w-full rounded-[4px] overflow-hidden bg-[#FAF9FF]"
                          >
                            <img
                              src={src}
                              alt={`${item.stripCode} frame ${fIdx + 1}`}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              className={`w-full h-full object-cover ${
                                src === photoboothStripImg ? 'object-[50%_75%]' : 'object-[50%_22%]'
                              }`}
                            />
                          </div>
                        ))}
                        <div className="pt-1 pb-0.5 text-center border-t border-[#E7E5EF]/70">
                          <p className="text-[9.5px] font-bold tracking-[0.08em] uppercase text-[#111114]">
                            Isabella &amp; Mateo
                          </p>
                          <p className="text-[8.5px] text-[#747480] tabular-nums">
                            {item.stripCode} · 2×6
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div
                        key={item.id}
                        style={{ aspectRatio: String(item.aspectRatio) }}
                        className="w-full rounded-[10px] overflow-hidden bg-[#E7E5EF]"
                      >
                        <img
                          src={item.src}
                          alt={item.alt}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          style={{ objectPosition: item.objectPosition || '50% 42%' }}
                          className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        />
                      </div>
                    ),
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Caption Bar + Sample Gallery CTA */}
          <div className="px-5 sm:px-8 py-4 border-t border-[#E7E5EF] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-[14px] text-[#53535F] inline-flex items-center gap-2">
              <QrCode className="w-4 h-4 text-[#7020F8] shrink-0" aria-hidden="true" />
              <span>
                Automatic responsive masonry preserves every vertical, horizontal, and 2×6 strip
                original.
              </span>
            </p>
            <Link
              to="/g/cebu-garden-wedding"
              className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#7020F8] hover:text-[#5814D4] transition-colors whitespace-nowrap shrink-0"
            >
              <span>Explore a sample gallery</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
