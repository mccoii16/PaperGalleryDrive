import React, { useState } from 'react';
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

export type GalleryStyleId = 'editorial' | 'mosaic' | 'classic' | 'photostrip';

interface StyleOption {
  id: GalleryStyleId;
  label: string;
  collectionTitle: string;
  studioName: string;
  photoCount: string;
  summary: string;
  sampleSlug: string;
}

const STYLE_OPTIONS: readonly StyleOption[] = [
  {
    id: 'editorial',
    label: 'Editorial',
    collectionTitle: 'Isabella & Mateo — Outdoor Wedding',
    studioName: 'Solana Photo Co.',
    photoCount: '124 photos',
    summary:
      'Wide feature plates paired with balanced diptychs for outdoor weddings and visual stories.',
    sampleSlug: '/g/cebu-garden-wedding',
  },
  {
    id: 'mosaic',
    label: 'Mosaic',
    collectionTitle: 'Cebu & Island Lifestyle Sessions',
    studioName: 'Northwind Visuals',
    photoCount: '186 photos',
    summary:
      'Preserves every horizontal and vertical aspect ratio naturally without forcing uniform crops.',
    sampleSlug: '/g/ayala-corporate-gala',
  },
  {
    id: 'classic',
    label: 'Classic',
    collectionTitle: 'Camille & Ken — Studio Portraits',
    studioName: 'Atelier MNL',
    photoCount: '72 photos',
    summary:
      'Uniform frames and generous spacing built for portrait sessions, lookbooks, and client picks.',
    sampleSlug: '/g/camille-ken-studio',
  },
  {
    id: 'photostrip',
    label: 'Photostrip',
    collectionTitle: 'Maya & Paolo — 2×6 Reception Booth',
    studioName: 'Snapframe Booth PH',
    photoCount: '240 strips',
    summary:
      'Presents full uncut vertical 2×6 photobooth strips edge-to-edge without cropping or distortion.',
    sampleSlug: '/g/maya-paolo-photobooth',
  },
];

interface GalleryStyleShowcaseProps {
  reducedMotion: boolean;
}

export function GalleryStyleShowcase({ reducedMotion }: GalleryStyleShowcaseProps) {
  const [selected, setSelected] = useState<GalleryStyleId>('editorial');
  const active = STYLE_OPTIONS.find((s) => s.id === selected) || STYLE_OPTIONS[0];

  return (
    <section
      id="gallery-styles"
      data-testid="gallery-styles-section"
      className="scroll-mt-24 bg-[#FAF9FF] py-20 sm:py-28 px-5 sm:px-8 border-t border-[#E7E5EF]"
    >
      <div className="max-w-[1220px] mx-auto">
        {/* Centered Header */}
        <div className="max-w-[680px] mx-auto text-center">
          <h2 className="text-[clamp(2.125rem,4vw,3.5rem)] font-bold leading-[1.06] tracking-[-0.045em] text-[#111114]">
            One folder. Different ways to show it.
          </h2>
          <p className="mt-4 text-[17px] sm:text-[19px] leading-[1.6] text-[#53535F]">
            Choose a gallery layout that fits your photos and your clients.
          </p>

          {/* Centered Style Selector */}
          <div
            role="tablist"
            aria-label="Gallery layout styles"
            className="mt-8 inline-flex flex-wrap items-center justify-center gap-1 p-1.5 rounded-2xl bg-white border border-[#E7E5EF] shadow-[0_2px_12px_rgba(17,17,20,0.03)]"
          >
            {STYLE_OPTIONS.map((option) => {
              const isSelected = option.id === selected;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="tab"
                  data-testid={`gallery-style-tab-${option.id}`}
                  aria-selected={isSelected}
                  onClick={() => setSelected(option.id)}
                  className={`min-h-[40px] px-4 sm:px-5 py-2 rounded-xl text-[14px] font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#7020F8] text-white shadow-[0_4px_14px_rgba(112,32,248,0.24)]'
                      : 'text-[#53535F] hover:text-[#111114] hover:bg-[#FAF9FF]'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Large Interactive Gallery Preview Stage */}
        <div
          data-testid="gallery-style-stage"
          data-active-style={active.id}
          className="mt-10 sm:mt-12 rounded-[24px] bg-white border border-[#E7E5EF] shadow-[0_24px_64px_rgba(17,17,20,0.06)] overflow-hidden"
        >
          {/* Realistic Gallery Browser Chrome */}
          <div className="px-5 sm:px-8 py-4 border-b border-[#E7E5EF] flex flex-wrap items-center justify-between gap-3 bg-white">
            <div className="min-w-0">
              <p className="text-[12px] font-medium text-[#747480]">
                {active.studioName} · {active.photoCount}
              </p>
              <h3 className="text-[17px] sm:text-[19px] font-semibold tracking-[-0.02em] text-[#111114] truncate">
                {active.collectionTitle}
              </h3>
            </div>
            <div className="flex items-center gap-2.5 text-[12.5px] font-medium text-[#53535F]">
              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E7E5EF]">
                <Heart className="w-3.5 h-3.5 text-[#7020F8]" />
                Favorites
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111114] text-white">
                <Download className="w-3.5 h-3.5" />
                Download all
              </span>
            </div>
          </div>

          {/* Dynamic Layout Canvas */}
          <div
            key={active.id}
            className={`p-5 sm:p-8 bg-[#FAF9FF]/50 ${reducedMotion ? '' : 'pg-preview-swap'}`}
          >
            {active.id === 'editorial' && (
              <div className="space-y-4 sm:space-y-5">
                <div className="aspect-[16/8.2] w-full rounded-xl overflow-hidden bg-[#E7E5EF]">
                  <img
                    src={weddingHeroImg}
                    alt="Outdoor wedding couple walking under garden lights"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-[50%_26%]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 sm:gap-5">
                  <div className="sm:col-span-7 aspect-[16/10] rounded-xl overflow-hidden bg-[#E7E5EF]">
                    <img
                      src={weddingFloralImg}
                      alt="Outdoor wedding botanical floral centerpiece"
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="sm:col-span-5 aspect-[4/3] sm:aspect-auto rounded-xl overflow-hidden bg-[#E7E5EF]">
                    <img
                      src={heroEditorialImg}
                      alt="Couple portrait framed under stone courtyard archways"
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-[50%_20%]"
                    />
                  </div>
                </div>
              </div>
            )}

            {active.id === 'mosaic' && (
              <div className="columns-2 md:columns-3 gap-4 space-y-4">
                {[
                  { src: corporateGalaImg, ratio: 'aspect-[4/3]', alt: 'Evening lifestyle celebration' },
                  { src: debutPortraitImg, ratio: 'aspect-[3/4]', alt: 'Warm ambient celebration portrait' },
                  { src: weddingHeroImg, ratio: 'aspect-[16/10]', alt: 'Golden hour outdoor walk' },
                  { src: studioPortraitImg, ratio: 'aspect-[4/5]', alt: 'Natural light lifestyle frame' },
                  { src: memoriesStillLifeImg, ratio: 'aspect-[4/3]', alt: 'Printed photographs on table' },
                  { src: weddingFloralImg, ratio: 'aspect-[3/4]', alt: 'Tropical botanical detail' },
                ].map((item, idx) => (
                  <div
                    key={idx}
                    className={`break-inside-avoid ${item.ratio} rounded-xl overflow-hidden bg-[#E7E5EF]`}
                  >
                    <img
                      src={item.src}
                      alt={item.alt}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    />
                  </div>
                ))}
              </div>
            )}

            {active.id === 'classic' && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
                {[
                  { src: studioPortraitImg, alt: 'Minimal studio portrait session' },
                  { src: heroEditorialImg, alt: 'Architectural courtyard portrait' },
                  { src: debutPortraitImg, alt: 'Evening portrait in warm studio light' },
                  { src: memoriesStillLifeImg, alt: 'Editorial print still life' },
                ].map((item, idx) => (
                  <div
                    key={idx}
                    className="bg-white p-2.5 sm:p-3 rounded-xl border border-[#E7E5EF] shadow-[0_2px_10px_rgba(17,17,20,0.03)]"
                  >
                    <div className="aspect-[4/5] rounded-lg overflow-hidden bg-[#FAF9FF]">
                      <img
                        src={item.src}
                        alt={item.alt}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top hover:scale-[1.03] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {active.id === 'photostrip' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 max-w-[920px] mx-auto">
                  {[
                    { code: 'STRIP-018', frames: [photoboothStripImg, debutPortraitImg, weddingHeroImg] },
                    { code: 'STRIP-019', frames: [debutPortraitImg, photoboothStripImg, corporateGalaImg] },
                    { code: 'STRIP-020', frames: [weddingHeroImg, studioPortraitImg, photoboothStripImg] },
                    { code: 'STRIP-021', frames: [corporateGalaImg, weddingFloralImg, debutPortraitImg] },
                  ].map((strip) => (
                    <div
                      key={strip.code}
                      className="bg-white rounded-xl border border-[#E7E5EF] p-2.5 shadow-[0_10px_28px_rgba(17,17,20,0.06)] flex flex-col gap-2"
                    >
                      {strip.frames.map((src, fIdx) => (
                        <div
                          key={fIdx}
                          className="aspect-[4/3] w-full rounded-[4px] overflow-hidden bg-[#FAF9FF]"
                        >
                          <img
                            src={src}
                            alt={`${strip.code} frame ${fIdx + 1}`}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className={`w-full h-full object-cover ${
                              src === photoboothStripImg ? 'object-[50%_75%]' : 'object-[50%_22%]'
                            }`}
                          />
                        </div>
                      ))}
                      <div className="pt-1.5 pb-1 text-center border-t border-[#E7E5EF]/70">
                        <p className="text-[10px] font-bold tracking-[0.08em] uppercase text-[#111114]">
                          Maya &amp; Paolo
                        </p>
                        <p className="text-[9px] text-[#747480] tabular-nums">{strip.code} · 2×6</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-center gap-2 text-[12.5px] text-[#53535F]">
                  <QrCode className="w-4 h-4 text-[#7020F8]" aria-hidden="true" />
                  <span>Full uncut 2×6 vertical strips — guests scan QR and save directly to camera roll</span>
                </div>
              </div>
            )}
          </div>

          {/* Caption Bar + Sample Gallery CTA */}
          <div className="px-5 sm:px-8 py-4 border-t border-[#E7E5EF] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-[14px] text-[#53535F]">{active.summary}</p>
            <Link
              to={active.sampleSlug}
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
