import React, { useState } from 'react';
import { Check, Download, Lock, QrCode, RefreshCw, Smartphone } from 'lucide-react';
import weddingHeroImg from '../../assets/images/wedding_cebu_hero_1796299494343.jpg';
import weddingFloralImg from '../../assets/images/wedding_floral_detail_1796299494768.jpg';
import debutPortraitImg from '../../assets/images/debut_celebration_portrait_1796299495853.jpg';
import corporateGalaImg from '../../assets/images/corporate_gala_editorial_1796299497060.jpg';
import studioPortraitImg from '../../assets/images/studio_portrait_minimal_1796299497377.jpg';

const BRAND_PRESETS = [
  { studio: 'Studio Alon', accent: '#7020F8', surface: '#FFFFFF', text: '#111114' },
  { studio: 'Cebu Light Co.', accent: '#111114', surface: '#FAF9FF', text: '#111114' },
  { studio: 'Maris & Frame', accent: '#2563EB', surface: '#FFFFFF', text: '#111114' },
] as const;

export function FeatureShowcase() {
  const [syncedExtra, setSyncedExtra] = useState(false);
  const [brandIdx, setBrandIdx] = useState(0);

  const activeBrand = BRAND_PRESETS[brandIdx];
  const syncPhotos = syncedExtra
    ? [weddingHeroImg, weddingFloralImg, debutPortraitImg, studioPortraitImg, corporateGalaImg]
    : [weddingHeroImg, weddingFloralImg, debutPortraitImg];

  return (
    <section
      id="features"
      data-testid="features-section"
      className="scroll-mt-24 bg-white py-20 sm:py-28 px-5 sm:px-8 border-t border-[#E7E5EF]"
    >
      <div className="max-w-[1220px] mx-auto">
        <div className="max-w-[680px]">
          <h2 className="text-[clamp(2.125rem,4vw,3.5rem)] font-bold leading-[1.06] tracking-[-0.045em] text-[#111114]">
            Everything you need to deliver photos.
          </h2>
        </div>

        {/* Asymmetric Bento Composition — 3 Large Interactive Demos + 3 Supporting Features */}
        <div className="mt-12 sm:mt-14 space-y-6">
          {/* Row 1: Feature 01 (Drive Sync — wide) + Feature 02 (Your Brand) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* FEATURE 01 — GOOGLE DRIVE SYNC */}
            <article className="lg:col-span-7 rounded-[22px] bg-[#FAF9FF] border border-[#E7E5EF] p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="max-w-md space-y-2">
                  <p className="text-[12.5px] font-semibold text-[#7020F8]">Google Drive sync</p>
                  <h3 className="text-[26px] sm:text-[30px] font-bold tracking-[-0.035em] leading-[1.1] text-[#111114]">
                    Upload once. Stay in sync.
                  </h3>
                  <p className="text-[15.5px] leading-[1.6] text-[#53535F]">
                    Add photos to your Google Drive folder and keep your published gallery up to
                    date.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSyncedExtra((v) => !v)}
                  className="self-start inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E7E5EF] text-[12.5px] font-semibold text-[#111114] hover:border-[#7020F8]/50 hover:text-[#7020F8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{syncedExtra ? 'Reset demo' : 'Add 2 new photos'}</span>
                </button>
              </div>

              {/* Live Sync Visual */}
              <div className="rounded-2xl bg-white border border-[#E7E5EF] p-4 space-y-3">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-medium text-[#53535F]">
                    Drive folder · <span className="text-[#111114] font-semibold">Reception Highlights</span>
                  </span>
                  <span className="font-semibold text-[#7020F8] tabular-nums">
                    {syncedExtra ? '5 photos synced' : '3 photos synced'}
                  </span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                  {syncPhotos.map((src, idx) => (
                    <div
                      key={`${src}-${idx}`}
                      className="pg-preview-swap relative aspect-[4/3] rounded-lg overflow-hidden bg-[#F4EFFF]"
                    >
                      <img
                        src={src}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      {syncedExtra && idx >= 3 && (
                        <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[#7020F8] text-[9.5px] font-semibold text-white">
                          New
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </article>

            {/* FEATURE 02 — YOUR BRAND */}
            <article className="lg:col-span-5 rounded-[22px] bg-[#FAF9FF] border border-[#E7E5EF] p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-2">
                <p className="text-[12.5px] font-semibold text-[#7020F8]">Your brand</p>
                <h3 className="text-[26px] sm:text-[30px] font-bold tracking-[-0.035em] leading-[1.1] text-[#111114]">
                  Your gallery. Your brand.
                </h3>
                <p className="text-[15.5px] leading-[1.6] text-[#53535F]">
                  Personalize your gallery with your studio name, logo, colors, and cover photo.
                </p>
              </div>

              {/* Interactive Branding Preview */}
              <div className="space-y-3">
                <div className="flex items-center gap-1.5">
                  {BRAND_PRESETS.map((preset, idx) => (
                    <button
                      key={preset.studio}
                      type="button"
                      onClick={() => setBrandIdx(idx)}
                      className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer ${
                        brandIdx === idx
                          ? 'bg-[#111114] text-white'
                          : 'bg-white border border-[#E7E5EF] text-[#53535F] hover:text-[#111114]'
                      }`}
                    >
                      {preset.studio}
                    </button>
                  ))}
                </div>

                <div
                  style={{ backgroundColor: activeBrand.surface }}
                  className="rounded-2xl border border-[#E7E5EF] p-4 space-y-3 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[13.5px] font-bold tracking-[-0.02em] text-[#111114]">
                      {activeBrand.studio}
                    </span>
                    <span
                      style={{ backgroundColor: activeBrand.accent }}
                      className="px-2.5 py-1 rounded-md text-[10.5px] font-semibold text-white transition-colors"
                    >
                      Download ZIP
                    </span>
                  </div>
                  <div className="aspect-[16/9] rounded-xl overflow-hidden bg-[#E7E5EF]">
                    <img
                      src={studioPortraitImg}
                      alt="Branded client gallery preview"
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-[50%_20%]"
                    />
                  </div>
                </div>
              </div>
            </article>
          </div>

          {/* Row 2: Feature 03 (QR Sharing — full-width visual split) */}
          <article className="rounded-[22px] bg-[#FAF9FF] border border-[#E7E5EF] p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-3">
              <p className="text-[12.5px] font-semibold text-[#7020F8]">QR sharing</p>
              <h3 className="text-[28px] sm:text-[34px] font-bold tracking-[-0.035em] leading-[1.08] text-[#111114]">
                One scan away.
              </h3>
              <p className="text-[16px] leading-[1.6] text-[#53535F]">
                Give guests instant access to event photos with a shareable link or printable QR
                code.
              </p>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
              {/* Event QR Table Card */}
              <div className="sm:col-span-6 rounded-2xl bg-white border border-[#E7E5EF] p-6 text-center shadow-[0_12px_32px_rgba(17,17,20,0.05)]">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7020F8]">
                  Scan for photos
                </p>
                <p className="mt-1 text-[17px] font-bold tracking-[-0.02em] text-[#111114]">
                  Isabella &amp; Mateo
                </p>
                <div className="mt-4 mx-auto w-32 h-32 rounded-xl bg-[#FAF9FF] border border-[#E7E5EF] flex items-center justify-center text-[#111114]">
                  <QrCode className="w-24 h-24" strokeWidth={1.4} />
                </div>
                <p className="mt-3 text-[11.5px] text-[#747480]">No app required</p>
              </div>

              {/* Mobile Gallery Preview */}
              <div className="sm:col-span-6 mx-auto w-full max-w-[230px] rounded-[26px] bg-[#111114] p-2.5 shadow-[0_18px_42px_rgba(17,17,20,0.16)]">
                <div className="rounded-[20px] bg-white overflow-hidden">
                  <div className="relative aspect-[4/3] bg-[#101014]">
                    <img
                      src={weddingHeroImg}
                      alt="Mobile gallery preview opened from QR code"
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                    <p className="absolute bottom-2.5 left-3 text-[13px] font-bold text-white">
                      Isabella &amp; Mateo
                    </p>
                  </div>
                  <div className="p-2.5 grid grid-cols-2 gap-1.5">
                    <img
                      src={weddingFloralImg}
                      alt=""
                      className="aspect-square rounded-md object-cover"
                    />
                    <img
                      src={debutPortraitImg}
                      alt=""
                      className="aspect-square rounded-md object-cover"
                    />
                  </div>
                </div>
              </div>
            </div>
          </article>

          {/* Row 3: Supporting Features 04, 05, 06 — Clean Hairline Editorial Panels */}
          <div className="grid grid-cols-1 md:grid-cols-3 border-t border-b border-[#E7E5EF] divide-y md:divide-y-0 md:divide-x divide-[#E7E5EF]">
            {/* FEATURE 04 — ORIGINAL DOWNLOADS */}
            <article className="py-8 md:pr-8 space-y-3">
              <div className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-[#7020F8]">
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Original downloads</span>
              </div>
              <h3 className="text-[21px] font-bold tracking-[-0.025em] text-[#111114]">
                Keep every detail.
              </h3>
              <p className="text-[15px] leading-[1.6] text-[#53535F]">
                Let clients download their photos in original quality directly from their browser.
              </p>
            </article>

            {/* FEATURE 05 — PRIVACY */}
            <article className="py-8 md:px-8 space-y-3">
              <div className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-[#7020F8]">
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>Privacy</span>
              </div>
              <h3 className="text-[21px] font-bold tracking-[-0.025em] text-[#111114]">
                Choose who gets access.
              </h3>
              <p className="text-[15px] leading-[1.6] text-[#53535F]">
                Control access to your galleries with the available sharing and password protection
                settings.
              </p>
            </article>

            {/* FEATURE 06 — MOBILE EXPERIENCE */}
            <article className="py-8 md:pl-8 space-y-3">
              <div className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-[#7020F8]">
                <Smartphone className="w-4 h-4" aria-hidden="true" />
                <span>Mobile experience</span>
              </div>
              <h3 className="text-[21px] font-bold tracking-[-0.025em] text-[#111114]">
                Made for every screen.
              </h3>
              <p className="text-[15px] leading-[1.6] text-[#53535F]">
                Give clients a smooth browsing experience on phones, tablets, and computers.
              </p>
              <div className="pt-1 flex items-center gap-3 text-[12px] font-medium text-[#747480]">
                <span className="inline-flex items-center gap-1">
                  <Check className="w-3.5 h-3.5 text-[#7020F8]" />
                  Data Saver
                </span>
                <span aria-hidden="true">·</span>
                <span>No app needed</span>
              </div>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}
