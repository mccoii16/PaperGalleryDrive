import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { HeroMotionPreview, type HeroDemoMode } from './HeroMotionPreview';

import { resolvePublicBetaMode } from '../../config/publicSiteFlags';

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
}: HeroSectionProps) {
  const [demoMode, setDemoMode] = useState<HeroDemoMode>('motion');

  const animClass = reducedMotion ? '' : 'pc-fade-up';
  const delay = (ms: number): React.CSSProperties | undefined =>
    reducedMotion ? undefined : { animationDelay: `${ms}ms` };

  return (
    <section
      data-testid="homepage-hero"
      className="pc-hero-wash relative pt-[92px] sm:pt-[100px] lg:pt-[104px] pb-16 sm:pb-24 px-5 sm:px-8"
    >
      <div className="max-w-[1220px] mx-auto">
        {/* Centered Hero Copy Block */}
        <div className="max-w-[1060px] mx-auto text-center">
          <h1
            style={delay(0)}
            className={`${animClass} text-[clamp(2rem,4vw,3.65rem)] font-bold leading-[1.06] tracking-[-0.048em] text-[#111114]`}
          >
            <span className="sm:whitespace-nowrap">Turn your Google Drive folder</span>
            <span className="block">
              into a <span className="text-[#7020F8]">client gallery.</span>
            </span>
          </h1>

          <p
            style={delay(70)}
            className={`${animClass} mt-3 sm:mt-3.5 text-[15.5px] sm:text-[17px] leading-[1.52] text-[#53535F] max-w-[560px] mx-auto font-normal`}
          >
            Paste a folder link, customize your gallery, and share your photos with a link or QR
            code. No need to upload them again.
          </p>
        </div>

        {/* Hero Motion Demonstration & Interactive Before/After Comparison */}
        <div
          style={delay(130)}
          className={`${animClass} mt-5 sm:mt-6 max-w-[880px] xl:max-w-[940px] mx-auto`}
        >
          <HeroMotionPreview
            mode={demoMode}
            onModeChange={setDemoMode}
            reducedMotion={reducedMotion}
          />
        </div>

        {/* Primary & Secondary CTAs + Public Beta Notice */}
        <div className="max-w-[1060px] mx-auto text-center">
          <div
            style={delay(190)}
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
            style={delay(230)}
            className={`${animClass} mt-3.5 text-[13px] font-normal text-[#747480]`}
          >
            {publicBetaEnabled
              ? 'Free during Public Beta. No payment or credit card required.'
              : 'Start free with 3 active galleries. No credit card required.'}
          </p>
        </div>
      </div>
    </section>
  );
}
