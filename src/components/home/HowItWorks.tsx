import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Link2, QrCode } from 'lucide-react';
import { GoogleDriveMark } from './BeforeAfterSlider';
import { PiclayaLogo } from '../PiclayaLogo';
import weddingHeroImg from '../../assets/images/wedding_cebu_hero_1796299494343.jpg';
import weddingFloralImg from '../../assets/images/wedding_floral_detail_1796299494768.jpg';
import debutPortraitImg from '../../assets/images/debut_celebration_portrait_1796299495853.jpg';
import studioPortraitImg from '../../assets/images/studio_portrait_minimal_1796299497377.jpg';

interface HowItWorksProps {
  reducedMotion: boolean;
}

const STEPS = [
  {
    id: 'paste',
    number: '01',
    title: 'Paste your Google Drive link.',
    description: 'Choose the folder you want to share and paste its link into Piclaya.',
  },
  {
    id: 'customize',
    number: '02',
    title: 'Make it yours.',
    description:
      'Choose a layout, add your logo, and customize the gallery to match your brand.',
  },
  {
    id: 'share',
    number: '03',
    title: 'Share with your clients.',
    description:
      'Publish your gallery and send a link or QR code. Clients can browse and download photos from their browser.',
  },
] as const;

const STEP_DURATION_MS = 6500;

function StepVisualStage({ activeIndex }: { activeIndex: number }) {
  const [accentIdx, setAccentIdx] = useState(0);
  const accents = [
    { name: 'Piclaya Purple', hex: '#7020F8' },
    { name: 'Charcoal Ink', hex: '#111114' },
    { name: 'Warm Clay', hex: '#B84634' },
  ];
  const activeAccent = accents[accentIdx];

  return (
    <div className="w-full rounded-[22px] bg-[#FAF9FF] border border-[#E7E5EF] p-4 sm:p-6 lg:p-8 shadow-[0_18px_50px_rgba(17,17,20,0.05)]">
      {/* Step 01: Paste Drive Folder Link UI */}
      {activeIndex === 0 && (
        <div key="step-0" className="pg-preview-swap bg-white rounded-2xl border border-[#E7E5EF] p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[#E7E5EF] pb-4">
            <PiclayaLogo variant="full" tone="light" size="sm" />
            <span className="text-[12px] font-medium text-[#747480]">New gallery · Step 1 of 3</span>
          </div>

          <div className="space-y-2">
            <p className="text-[13px] font-semibold text-[#111114]">Google Drive folder URL</p>
            <div className="flex items-center gap-2.5 h-12 px-3.5 rounded-xl bg-[#FAF9FF] border-2 border-[#7020F8] text-[13px]">
              <GoogleDriveMark className="w-4.5 h-4.5 shrink-0" />
              <span className="font-mono text-[12px] sm:text-[13px] text-[#111114] truncate flex-1">
                https://drive.google.com/drive/folders/1aB9c-cebu-garden
              </span>
              <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#7020F8] shrink-0">
                <Check className="w-3.5 h-3.5" />
                Connected
              </span>
            </div>
            <p className="text-[12px] text-[#747480]">
              Shared as “Anyone with the link · Viewer” — originals remain in your Drive.
            </p>
          </div>

          <div className="rounded-xl bg-[#FAF9FF] border border-[#E7E5EF] p-4 space-y-3">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[#111114]">Detected from folder</span>
              <span className="text-[#53535F] tabular-nums">124 photos · 3 subfolders</span>
            </div>
            <div className="grid grid-cols-4 gap-2.5">
              {[weddingHeroImg, weddingFloralImg, debutPortraitImg, studioPortraitImg].map(
                (src, i) => (
                  <div
                    key={i}
                    className="aspect-[4/3] rounded-lg overflow-hidden bg-[#E7E5EF]"
                  >
                    <img
                      src={src}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ),
              )}
            </div>
          </div>
        </div>
      )}

      {/* Step 02: Make It Yours — Live Customization UI */}
      {activeIndex === 1 && (
        <div key="step-1" className="pg-preview-swap bg-white rounded-2xl border border-[#E7E5EF] overflow-hidden">
          <div className="grid grid-cols-1 sm:grid-cols-12">
            {/* Mini Left Controls */}
            <div className="sm:col-span-5 p-5 border-b sm:border-b-0 sm:border-r border-[#E7E5EF] space-y-4">
              <div>
                <p className="text-[11.5px] font-semibold text-[#747480]">Studio name</p>
                <div className="mt-1.5 h-9 px-3 rounded-lg border border-[#E7E5EF] bg-[#FAF9FF] flex items-center text-[13px] font-semibold text-[#111114]">
                  Solana Photo Co.
                </div>
              </div>

              <div>
                <p className="text-[11.5px] font-semibold text-[#747480]">Gallery layout</p>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5 text-[12px] font-medium">
                  <span className="px-2.5 py-1.5 rounded-lg bg-[#7020F8] text-white text-center">
                    Editorial
                  </span>
                  <span className="px-2.5 py-1.5 rounded-lg bg-[#FAF9FF] border border-[#E7E5EF] text-[#53535F] text-center">
                    Mosaic
                  </span>
                  <span className="px-2.5 py-1.5 rounded-lg bg-[#FAF9FF] border border-[#E7E5EF] text-[#53535F] text-center">
                    Classic
                  </span>
                  <span className="px-2.5 py-1.5 rounded-lg bg-[#FAF9FF] border border-[#E7E5EF] text-[#53535F] text-center">
                    Photostrip
                  </span>
                </div>
              </div>

              <div>
                <p className="text-[11.5px] font-semibold text-[#747480]">Accent color</p>
                <div className="mt-2 flex items-center gap-2">
                  {accents.map((item, idx) => (
                    <button
                      key={item.hex}
                      type="button"
                      aria-label={`Preview ${item.name} accent`}
                      onClick={() => setAccentIdx(idx)}
                      style={{ backgroundColor: item.hex }}
                      className={`w-7 h-7 rounded-full cursor-pointer transition-transform ${
                        accentIdx === idx
                          ? 'ring-2 ring-offset-2 ring-[#7020F8] scale-105'
                          : 'opacity-75 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Live Gallery Preview */}
            <div className="sm:col-span-7 p-4 bg-[#FAF9FF] flex flex-col gap-3">
              <div className="relative aspect-[16/10] rounded-xl overflow-hidden bg-[#101014]">
                <img
                  src={weddingHeroImg}
                  alt="Customized gallery cover preview"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-[54%_24%]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between gap-2 text-white">
                  <div>
                    <p className="text-[9.5px] tracking-[0.12em] uppercase text-white/80">
                      Solana Photo Co.
                    </p>
                    <p className="text-[18px] font-bold tracking-[-0.03em] leading-tight">
                      Isabella &amp; Mateo
                    </p>
                  </div>
                  <span
                    style={{ backgroundColor: activeAccent.hex }}
                    className="px-2.5 py-1 rounded-md text-[10px] font-semibold text-white transition-colors"
                  >
                    Download all
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[weddingFloralImg, debutPortraitImg, studioPortraitImg].map((src, i) => (
                  <div key={i} className="aspect-[4/3] rounded-lg overflow-hidden bg-white">
                    <img
                      src={src}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Step 03: Share Link & QR Card UI */}
      {activeIndex === 2 && (
        <div key="step-2" className="pg-preview-swap bg-white rounded-2xl border border-[#E7E5EF] p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-3 border-b border-[#E7E5EF] pb-4">
            <div>
              <p className="text-[14px] font-semibold text-[#111114]">Gallery published</p>
              <p className="text-[12px] text-[#747480]">
                Ready for clients on desktop and mobile browsers
              </p>
            </div>
            <span className="text-[12px] font-semibold text-[#7020F8]">Live · Unlisted</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
            <div className="sm:col-span-7 space-y-3.5">
              <div className="space-y-1.5">
                <p className="text-[11.5px] font-semibold text-[#747480]">Shareable link</p>
                <div className="flex items-center justify-between gap-2 h-11 px-3 rounded-xl bg-[#FAF9FF] border border-[#E7E5EF]">
                  <span className="inline-flex items-center gap-2 text-[12.5px] font-mono text-[#111114] truncate">
                    <Link2 className="w-3.5 h-3.5 text-[#7020F8] shrink-0" />
                    piclaya.app/g/cebu-garden-wedding
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#111114] text-white text-[11px] font-semibold shrink-0">
                    <Copy className="w-3 h-3" />
                    Copy
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-[12px]">
                <div className="p-3 rounded-xl bg-[#FAF9FF] border border-[#E7E5EF]">
                  <p className="text-[#747480] text-[11px]">Downloads</p>
                  <p className="mt-0.5 font-semibold text-[#111114]">Original quality</p>
                </div>
                <div className="p-3 rounded-xl bg-[#FAF9FF] border border-[#E7E5EF]">
                  <p className="text-[#747480] text-[11px]">Guest login</p>
                  <p className="mt-0.5 font-semibold text-[#111114]">Not required</p>
                </div>
              </div>
            </div>

            <div className="sm:col-span-5 flex flex-col items-center justify-center p-5 rounded-2xl bg-[#FAF9FF] border border-[#E7E5EF] text-center">
              <div className="w-24 h-24 rounded-xl bg-white border border-[#E7E5EF] flex items-center justify-center text-[#111114] shadow-xs">
                <QrCode className="w-16 h-16" strokeWidth={1.5} />
              </div>
              <p className="mt-3 text-[12.5px] font-semibold text-[#111114]">
                Print-ready QR card
              </p>
              <p className="text-[11px] text-[#747480]">Scan to open gallery</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function HowItWorks({ reducedMotion }: HowItWorksProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isInView, setIsInView] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => setIsInView(Boolean(entries[0]?.isIntersecting)),
      { threshold: 0.2 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (reducedMotion || !isInView || isPaused) {
      setProgress(reducedMotion ? 100 : 0);
      return;
    }

    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = now - start;
      const pct = Math.min(100, (elapsed / STEP_DURATION_MS) * 100);
      setProgress(pct);
      if (elapsed >= STEP_DURATION_MS) {
        setActiveIndex((prev) => (prev + 1) % STEPS.length);
      } else {
        raf = requestAnimationFrame(tick);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [activeIndex, isInView, isPaused, reducedMotion]);

  const handleSelectStep = (idx: number) => {
    setActiveIndex(idx);
    setIsPaused(true);
    setProgress(100);
  };

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      data-testid="how-it-works-section"
      className="scroll-mt-24 bg-white py-20 sm:py-28 px-5 sm:px-8 border-t border-[#E7E5EF]"
    >
      <div className="max-w-[1220px] mx-auto">
        {/* Section Heading */}
        <div className="max-w-[680px]">
          <h2 className="text-[clamp(2.125rem,4vw,3.5rem)] font-bold leading-[1.06] tracking-[-0.045em] text-[#111114]">
            From folder to gallery in three steps.
          </h2>
          <p className="mt-4 text-[17px] sm:text-[19px] leading-[1.6] text-[#53535F]">
            Keep your photos in Google Drive. Piclaya takes care of how your clients see them.
          </p>
        </div>

        {/* Two-Column Desktop Walkthrough */}
        <div
          className="mt-12 sm:mt-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
        >
          {/* Left: Selectable Steps with Thin Animated Progress Bar */}
          <div className="lg:col-span-5 flex flex-col divide-y divide-[#E7E5EF] border-y border-[#E7E5EF]">
            {STEPS.map((step, idx) => {
              const isActive = idx === activeIndex;
              return (
                <div key={step.id} className="relative">
                  <button
                    type="button"
                    data-testid={`how-step-${step.number}`}
                    aria-pressed={isActive}
                    onClick={() => handleSelectStep(idx)}
                    onFocus={() => handleSelectStep(idx)}
                    className={`w-full text-left py-6 px-3 sm:px-4 transition-colors duration-200 cursor-pointer ${
                      isActive ? 'bg-[#FAF9FF]' : 'hover:bg-[#FAF9FF]/60'
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <span
                        className={`text-[13px] font-semibold tabular-nums mt-1 ${
                          isActive ? 'text-[#7020F8]' : 'text-[#747480]'
                        }`}
                      >
                        {step.number}
                      </span>
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <h3
                          className={`text-[19px] sm:text-[21px] font-semibold tracking-[-0.025em] transition-colors ${
                            isActive ? 'text-[#111114]' : 'text-[#53535F]'
                          }`}
                        >
                          {step.title}
                        </h3>
                        <p className="text-[15px] leading-[1.6] text-[#53535F]">
                          {step.description}
                        </p>
                      </div>
                    </div>
                  </button>

                  {/* Thin Animated Progress Indicator */}
                  <div
                    aria-hidden="true"
                    className="h-[2px] w-full bg-transparent overflow-hidden"
                  >
                    {isActive && (
                      <div
                        style={{ width: `${isPaused || reducedMotion ? 100 : progress}%` }}
                        className="h-full bg-[#7020F8] transition-[width] duration-75 ease-linear"
                      />
                    )}
                  </div>

                  {/* Mobile Inline Visual Below Active Step */}
                  {isActive && (
                    <div className="lg:hidden py-5">
                      <StepVisualStage activeIndex={activeIndex} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Right: Large Animated Product Demonstration (Desktop) */}
          <div className="hidden lg:block lg:col-span-7">
            <StepVisualStage activeIndex={activeIndex} />
          </div>
        </div>
      </div>
    </section>
  );
}
