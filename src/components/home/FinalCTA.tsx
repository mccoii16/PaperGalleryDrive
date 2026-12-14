import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import weddingHeroImg from '../../assets/images/wedding_cebu_hero_1796299494343.jpg';
import studioPortraitImg from '../../assets/images/studio_portrait_minimal_1796299497377.jpg';

interface FinalCTAProps {
  isSignedIn: boolean;
  demoGalleryPath?: string;
}

export function FinalCTA({
  isSignedIn,
  demoGalleryPath = '/g/cebu-garden-wedding',
}: FinalCTAProps) {
  return (
    <section
      data-testid="final-cta-section"
      className="pc-surface-dark relative bg-[#101014] text-white py-24 sm:py-32 px-5 sm:px-8 overflow-hidden"
    >
      {/* Restrained ambient purple glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-full"
        style={{
          background:
            'radial-gradient(52% 65% at 50% 0%, rgba(112, 32, 248, 0.22) 0%, rgba(16, 16, 20, 0) 72%)',
        }}
      />

      {/* Subtle framed photography accents on desktop edges — never obscuring copy */}
      <div
        aria-hidden="true"
        className="hidden xl:block pointer-events-none absolute left-8 top-1/2 -translate-y-1/2 w-[176px] aspect-[3/4] rounded-2xl overflow-hidden border border-white/10 opacity-35"
      >
        <img
          src={weddingHeroImg}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-[52%_24%]"
        />
      </div>
      <div
        aria-hidden="true"
        className="hidden xl:block pointer-events-none absolute right-8 top-1/2 -translate-y-1/2 w-[176px] aspect-[3/4] rounded-2xl overflow-hidden border border-white/10 opacity-35"
      >
        <img
          src={studioPortraitImg}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-[50%_20%]"
        />
      </div>

      <div className="relative z-10 max-w-[700px] mx-auto text-center">
        <h2 className="text-[clamp(2.25rem,4.6vw,3.85rem)] font-bold leading-[1.04] tracking-[-0.048em] text-white">
          Your next gallery starts with a link.
        </h2>

        <p className="mt-5 text-[16px] sm:text-[18px] leading-[1.6] text-white/72 max-w-[520px] mx-auto">
          Turn the photos you already have into a gallery your clients can enjoy.
        </p>

        <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            to={isSignedIn ? '/dashboard' : '/register'}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-7 py-3 rounded-[12px] bg-[#7020F8] text-white text-[15px] font-semibold shadow-[0_8px_28px_rgba(112,32,248,0.38)] hover:bg-[#5814D4] transition-colors whitespace-nowrap"
          >
            <span>{isSignedIn ? 'Open your dashboard' : 'Create your free gallery'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>

          <a
            href={demoGalleryPath}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] inline-flex items-center justify-center px-4 py-2 text-[14px] font-medium text-white/80 hover:text-white underline underline-offset-4 decoration-white/30 hover:decoration-white transition-colors whitespace-nowrap"
          >
            View sample gallery
          </a>
        </div>
      </div>
    </section>
  );
}
