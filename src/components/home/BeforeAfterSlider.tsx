import React, { useCallback, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Heart,
  HelpCircle,
  LayoutGrid,
  MoreVertical,
  Search,
  Settings,
} from 'lucide-react';
import { PiclayaLogo } from '../PiclayaLogo';
import weddingHeroImg from '../../assets/images/wedding_cebu_hero_1796299494343.jpg';
import weddingFloralImg from '../../assets/images/wedding_floral_detail_1796299494768.jpg';
import debutPortraitImg from '../../assets/images/debut_celebration_portrait_1796299495853.jpg';
import corporateGalaImg from '../../assets/images/corporate_gala_editorial_1796299497060.jpg';
import studioPortraitImg from '../../assets/images/studio_portrait_minimal_1796299497377.jpg';
import heroEditorialImg from '../../assets/images/homepage_hero_editorial_1796365497884.jpg';

const DEMO_PHOTOS = [
  { filename: 'DSC_0124.jpg', src: weddingHeroImg, alt: 'Couple walking along a garden path under evening lights' },
  { filename: 'DSC_0125.jpg', src: weddingFloralImg, alt: 'Botanical floral table detail' },
  { filename: 'DSC_0126.jpg', src: debutPortraitImg, alt: 'Evening celebration portrait in warm light' },
  { filename: 'DSC_0127.jpg', src: corporateGalaImg, alt: 'Banquet hall reception gathering' },
  { filename: 'DSC_0128.jpg', src: studioPortraitImg, alt: 'Minimal studio portrait session' },
  { filename: 'DSC_0129.jpg', src: heroEditorialImg, alt: 'Courtyard portrait under stone archways' },
] as const;

export function GoogleDriveMark({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 87.3 78" className={className} aria-hidden="true">
      <path
        d="M6.6 66.85l3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8H0c0 1.55.4 3.1 1.2 4.5l5.4 9.35z"
        fill="#0066DA"
      />
      <path
        d="M43.65 25L29.9 1.2c-1.35.8-2.5 1.9-3.3 3.3L1.2 48.5A9.06 9.06 0 000 53h27.5l16.15-28z"
        fill="#00AC47"
      />
      <path
        d="M73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5H59.8l5.85 11.5 7.9 12.3z"
        fill="#EA4335"
      />
      <path
        d="M43.65 25L57.4 1.2C56.05.4 54.5 0 52.9 0H34.4c-1.6 0-3.15.45-4.5 1.2L43.65 25z"
        fill="#00832D"
      />
      <path
        d="M59.8 53H27.5L13.75 76.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2L59.8 53z"
        fill="#2684FC"
      />
      <path
        d="M73.4 26.5l-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3L43.65 25 59.8 53h27.45c0-1.55-.4-3.1-1.2-4.5L73.4 26.5z"
        fill="#FFBA00"
      />
    </svg>
  );
}

/** Realistic Google Drive folder view layer (renders full width inside container, never stretched) */
export function DriveBeforeLayer() {
  return (
    <div className="w-full h-full bg-white text-[#1F1F1F] flex flex-col select-none">
      {/* Drive Top Header */}
      <div className="flex items-center justify-between gap-3 px-4 sm:px-6 pt-3.5 pb-2.5 border-b border-[#EFEFF3]">
        <div className="flex items-center gap-2 shrink-0">
          <GoogleDriveMark className="w-5 h-5 sm:w-6 sm:h-6" />
          <span className="text-[14px] sm:text-[16px] font-medium text-[#444746]">Drive</span>
        </div>

        <div className="flex-1 max-w-[290px] hidden sm:flex items-center gap-2 h-8 px-3.5 rounded-full bg-[#EDF2FA] text-[#5F6368] text-[12px]">
          <Search className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Search in Drive</span>
        </div>

        <div className="flex items-center gap-2.5 text-[#5F6368] shrink-0">
          <HelpCircle className="w-4 h-4 hidden md:block" />
          <Settings className="w-4 h-4 hidden md:block" />
          <LayoutGrid className="w-4 h-4 hidden sm:block" />
          <span className="w-6 h-6 rounded-full bg-[#D8DFEC] text-[#444746] text-[10px] font-semibold flex items-center justify-center">
            M
          </span>
        </div>
      </div>

      {/* Breadcrumb Row */}
      <div className="flex items-center justify-between px-4 sm:px-6 py-2.5 text-[12px] sm:text-[13.5px] text-[#3C4043]">
        <div className="flex items-center gap-1.5 truncate">
          <span className="text-[#5F6368]">My Drive</span>
          <ChevronRight className="w-3.5 h-3.5 text-[#747480] shrink-0" />
          <span className="font-semibold text-[#111114] truncate">Cebu Garden</span>
        </div>
        <div className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#E0E3EB] text-[#5F6368]">
          <LayoutGrid className="w-3.5 h-3.5" />
        </div>
      </div>

      {/* Drive File Cards Grid */}
      <div className="flex-1 px-4 sm:px-6 pb-4 sm:pb-6 grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3.5 min-h-0">
        {DEMO_PHOTOS.map((photo, idx) => (
          <div
            key={photo.filename}
            className={`rounded-xl bg-[#F8F9FC] border border-[#E8EAF0] p-2 flex-col min-h-0 ${
              idx >= 4 ? 'hidden sm:flex' : 'flex'
            }`}
          >
            <div className="flex items-center justify-between gap-1.5 px-1 pb-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="w-3.5 h-3.5 rounded-[3px] bg-[#D93025] text-white text-[7px] font-bold flex items-center justify-center shrink-0">
                  J
                </span>
                <span className="text-[10px] sm:text-[11px] font-medium text-[#202124] truncate tabular-nums">
                  {photo.filename}
                </span>
              </div>
              <MoreVertical className="w-3 h-3 text-[#5F6368] shrink-0" />
            </div>
            <div className="flex-1 rounded-lg overflow-hidden bg-[#EAECEF] min-h-0">
              <img
                src={photo.src}
                alt=""
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Polished Piclaya client gallery layer using the exact same photographs */
export function PiclayaAfterLayer() {
  return (
    <div className="w-full h-full bg-white text-[#111114] flex flex-col select-none">
      {/* Full-bleed Gallery Cover Header */}
      <div className="relative flex-[1.22] min-h-0 overflow-hidden bg-[#101014]">
        <img
          src={weddingHeroImg}
          alt="Cebu Garden client gallery cover presented in Piclaya"
          decoding="async"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-[54%_26%]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/72 via-black/18 to-black/15" />

        {/* Subtle Top-Right Download Affordance */}
        <div className="absolute top-3.5 right-4 sm:top-5 sm:right-6 flex items-center gap-2">
          <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-black/35 backdrop-blur-xs border border-white/25 text-white flex items-center justify-center">
            <Download className="w-4 h-4" />
          </span>
        </div>

        {/* Cover Title Overlay */}
        <div className="absolute bottom-4 left-4 right-4 sm:bottom-6 sm:left-8 sm:right-8 text-white">
          <p className="text-[10px] sm:text-[11px] font-semibold tracking-[0.14em] uppercase text-white/80">
            Garden Sessions
          </p>
          <p className="mt-0.5 text-[24px] sm:text-[38px] lg:text-[44px] font-bold tracking-[-0.04em] leading-none">
            Cebu Garden
          </p>
        </div>
      </div>

      {/* Piclaya Client Navigation Tabs */}
      <div className="flex items-center justify-between px-4 sm:px-8 border-b border-[#E7E5EF] bg-white shrink-0">
        <div className="flex items-center gap-5 sm:gap-7 text-[11.5px] sm:text-[13px] font-medium">
          <span className="py-2.5 sm:py-3 text-[#111114] font-semibold border-b-2 border-[#7020F8]">
            All photos
          </span>
          <span className="py-2.5 sm:py-3 text-[#747480]">Ceremony</span>
          <span className="py-2.5 sm:py-3 text-[#747480]">Portraits</span>
        </div>
        <div className="flex items-center gap-3 text-[#53535F]">
          <Heart className="w-4 h-4" />
        </div>
      </div>

      {/* Crisp Editorial Photo Grid Below Tabs */}
      <div className="flex-[0.78] min-h-0 px-4 sm:px-8 py-3 sm:py-4 grid grid-cols-3 gap-2.5 sm:gap-3.5 bg-white">
        {[DEMO_PHOTOS[1], DEMO_PHOTOS[2], DEMO_PHOTOS[4]].map((photo) => (
          <div
            key={photo.filename}
            className="rounded-lg overflow-hidden bg-[#F4EFFF] h-full"
          >
            <img
              src={photo.src}
              alt=""
              decoding="async"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        ))}
      </div>
    </div>
  );
}

interface BeforeAfterSliderProps {
  /** Initial divider percentage (0-100). Defaults to 50. */
  initialPosition?: number;
}

export function BeforeAfterSlider({ initialPosition = 50 }: BeforeAfterSliderProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState(initialPosition);
  const [dragging, setDragging] = useState(false);

  const clampPos = (value: number) => Math.max(6, Math.min(94, value));

  const updateFromClientX = useCallback((clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(clampPos(pct));
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragging) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture already released
      }
      setDragging(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 10 : 4;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setPosition((p) => clampPos(p - step));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setPosition((p) => clampPos(p + step));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setPosition(6);
    } else if (e.key === 'End') {
      e.preventDefault();
      setPosition(94);
    }
  };

  return (
    <div data-testid="before-after-slider" className="w-full">
      {/* Before / After Labels Directly Above the Stage */}
      <div className="flex items-center justify-between gap-4 mb-3.5 px-1">
        <div className="inline-flex items-center gap-2 text-[13px] sm:text-[15px] font-semibold text-[#111114]">
          <GoogleDriveMark className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
          <span>Before · Google Drive</span>
        </div>
        <div className="inline-flex items-center gap-2 text-[13px] sm:text-[15px] font-semibold text-[#111114]">
          <PiclayaLogo variant="symbol" tone="light" size="sm" />
          <span>After · Piclaya</span>
        </div>
      </div>

      {/* Dual-Layer Clipped 16:9 Stage (zero image stretching; preserves vertical mobile scroll) */}
      <div
        ref={containerRef}
        onClick={(e) => {
          if (!dragging) updateFromClientX(e.clientX);
        }}
        className="relative w-full aspect-[4/3] sm:aspect-[16/9] rounded-[20px] sm:rounded-[22px] border border-[#E7E5EF] bg-white shadow-[0_24px_70px_rgba(17,17,20,0.08)] overflow-hidden touch-pan-y select-none"
      >
        {/* Full-size After Layer (Piclaya) */}
        <div className="absolute inset-0">
          <PiclayaAfterLayer />
        </div>

        {/* Full-size Before Layer (Google Drive) clipped cleanly to divider X */}
        <div
          aria-hidden="true"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
          className="absolute inset-0"
        >
          <DriveBeforeLayer />
        </div>

        {/* Thin Vertical Purple Dividing Line + Accessible Draggable Handle */}
        <div
          role="slider"
          tabIndex={0}
          data-testid="comparison-handle"
          aria-label="Compare Google Drive folder and Piclaya gallery"
          aria-valuemin={6}
          aria-valuemax={94}
          aria-valuenow={Math.round(position)}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={handleKeyDown}
          style={{ left: `${position}%` }}
          className="absolute inset-y-0 -ml-6 w-12 z-20 flex items-center justify-center cursor-ew-resize touch-none focus-visible:outline-none group"
        >
          {/* Vertical Purple Hairline */}
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[2px] bg-[#7020F8]"
          />

          {/* Circular White Handle with Directional Chevrons */}
          <span
            aria-hidden="true"
            className={`relative w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white border border-[#E7E5EF] shadow-[0_6px_22px_rgba(17,17,20,0.16)] flex items-center justify-center text-[#7020F8] transition-transform duration-150 group-hover:scale-105 group-focus-visible:ring-2 group-focus-visible:ring-[#7020F8] group-focus-visible:ring-offset-2 ${
              dragging ? 'scale-105 ring-2 ring-[#7020F8]/30' : ''
            }`}
          >
            <ChevronLeft className="w-4 h-4 -mr-0.5" strokeWidth={2.4} />
            <ChevronRight className="w-4 h-4 -ml-0.5" strokeWidth={2.4} />
          </span>
        </div>
      </div>
    </div>
  );
}
