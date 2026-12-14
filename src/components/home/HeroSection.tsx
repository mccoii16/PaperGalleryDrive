import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { HeroMotionPreview, type HeroDemoMode } from './HeroMotionPreview';

import {
  DEFAULT_PUBLIC_BETA_BANNER_TEXT,
  resolvePublicBetaMode,
} from '../../config/publicSiteFlags';

interface HeroSectionProps {
  isSignedIn: boolean;
  reducedMotion: boolean;
  demoGalleryPath?: string;
  publicBetaEnabled?: boolean;
  betaBannerText?: string;
}

export function HeroSection({
  isSignedIn,
  reducedMotion,
  demoGalleryPath = '/g/cebu-garden-wedding',
  publicBetaEnabled = resolvePublicBetaMode(),
  betaBannerText = DEFAULT_PUBLIC_BETA_BANNER_TEXT,
}: HeroSectionProps) {
  const [demoMode, setDemoMode] = useState<HeroDemoMode>('motion');

  const animClass = reducedMotion ? '' : 'pc-fade-up';
  const delay = (ms: number): React.CSSProperties | undefined =>
    reducedMotion ? undefined : { animationDelay: `${ms}ms` };

  return (
    <section
      data-testid="homepage-hero"
      className="pc-hero-wash relative pt-[96px] sm:pt-[108px] lg:pt-[112px] pb-16 sm:pb-24 px-5 sm:px-8"
    >
      <div className="max-w-[1220px] mx-auto">
        {publicBetaEnabled && (
          <div
            role="status"
            data-testid="public-beta-banner"
            className="max-w-[920px] mx-auto mb-6 sm:mb-7 rounded-xl bg-[#F4EFFF]/90 border border-[#7020F8]/18 px-4 py-2.5 text-center sm:text-left sm:flex sm:items-center sm:justify-center sm:gap-2.5"
          >
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#7020F8] text-white text-[11px] font-semibold tracking-[0.01em] shrink-0 mb-1 sm:mb-0">
              Public Beta
            </span>
            <p className="text-[13px] sm:text-[13.5px] leading-[1.45] text-[#2F2B3D] font-medium">
              {betaBannerText}
            </p>
          </div>
        )}

        {/* Centered Hero Copy Block */}
        <div className="max-w-[1060px] mx-auto text-center">
          <h1
            style={delay(0)}
            className={`${animClass} text-[clamp(2.2rem,4.55vw,4.35rem)] font-bold leading-[1.06] tracking-[-0.048em] text-[#111114]`}
          >
            <span className="sm:whitespace-nowrap">Turn your Google Drive folder</span>
            <span className="block">
              into a <span className="text-[#7020F8]">client gallery.</span>
            </span>
          </h1>

          <p
            style={delay(70)}
            className={`${animClass} mt-4 sm:mt-5 text-[16px] sm:text-[18px] leading-[1.55] text-[#53535F] max-w-[560px] mx-auto font-normal`}
          >
            Paste a folder link, customize your gallery, and share your photos with a link or QR
            code. No need to upload them again.
          </p>

          {/* Primary & Secondary CTAs */}
          <div
            style={delay(130)}
            className={`${animClass} mt-6 sm:mt-7 flex flex-wrap items-center justify-center gap-3.5`}
          >
            <Link
              to={isSignedIn ? '/dashboard' : '/register'}
              className="min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-[12px] bg-[#7020F8] text-white text-[15px] font-semibold shadow-[0_6px_20px_rgba(112,32,248,0.24)] hover:bg-[#5814D4] transition-all duration-150 active:scale-[0.99] whitespace-nowrap"
            >
              <span>{isSignedIn ? 'Open dashboard' : 'Create a gallery'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>

            <a
              href={demoGalleryPath}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="hero-view-demo-cta"
              className="min-h-[46px] inline-flex items-center justify-center gap-2.5 px-6 py-2.5 rounded-[12px] bg-white border border-[#E7E5EF] text-[#111114] text-[15px] font-semibold hover:border-[#111114]/30 hover:bg-[#FAF9FF] transition-all duration-150 whitespace-nowrap"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 16 16"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
                className="shrink-0"
              >
                <path
                  d="M4.25 3.1C4.25 2.48 4.93 2.1 5.46 2.43L13.15 7.33C13.63 7.64 13.63 8.36 13.15 8.67L5.46 13.57C4.93 13.9 4.25 13.52 4.25 12.9V3.1Z"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
              </svg>
              <span>View demo</span>
            </a>
          </div>

          <p
            style={delay(180)}
            className={`${animClass} mt-3.5 text-[13px] font-normal text-[#747480]`}
          >
            {publicBetaEnabled
              ? 'Free during Public Beta. No payment or credit card required.'
              : 'Start free with 3 active galleries. No credit card required.'}
          </p>
        </div>

        {/* Hero Motion Demonstration & Interactive Before/After Comparison */}
        <div style={delay(220)} className={`${animClass} mt-8 sm:mt-10`}>
          <HeroMotionPreview
            mode={demoMode}
            onModeChange={setDemoMode}
            reducedMotion={reducedMotion}
          />
        </div>
      </div>
    </section>
  );
}
