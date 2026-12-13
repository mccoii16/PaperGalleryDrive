import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import {
  BeforeAfterSlider,
  DriveBeforeLayer,
  GoogleDriveMark,
  PiclayaAfterLayer,
} from './BeforeAfterSlider';
import { PiclayaLogo } from '../PiclayaLogo';
import weddingHeroImg from '../../assets/images/wedding_cebu_hero_1796299494343.jpg';
import weddingFloralImg from '../../assets/images/wedding_floral_detail_1796299494768.jpg';
import debutPortraitImg from '../../assets/images/debut_celebration_portrait_1796299495853.jpg';
import studioPortraitImg from '../../assets/images/studio_portrait_minimal_1796299497377.jpg';

export type HeroDemoMode = 'motion' | 'compare';

interface HeroMotionPreviewProps {
  mode: HeroDemoMode;
  onModeChange: (mode: HeroDemoMode) => void;
  reducedMotion: boolean;
}

const MOTION_STAGES = [
  { id: 'drive', label: 'Google Drive folder' },
  { id: 'lift', label: 'Syncing photographs' },
  { id: 'gallery', label: 'Piclaya client gallery' },
  { id: 'compare', label: 'Before & after transform' },
] as const;

export function HeroMotionPreview({
  mode,
  onModeChange,
  reducedMotion,
}: HeroMotionPreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [isInView, setIsInView] = useState(true);
  const [isPaused, setIsPaused] = useState(reducedMotion);
  const [videoAvailable, setVideoAvailable] = useState(true);
  const [videoReady, setVideoReady] = useState(false);

  // Built-in animated fallback stage when /public/videos/piclaya-hero.mp4 is not present yet
  // Start on stage 3 (Before/After split transform) so initial paint immediately communicates Drive -> Piclaya
  const [stageIndex, setStageIndex] = useState(3);
  const [sweepPct, setSweepPct] = useState(50);

  useEffect(() => {
    setIsPaused(reducedMotion);
    if (reducedMotion) setStageIndex(3);
  }, [reducedMotion]);

  // Pause when scrolled outside viewport, resume when visible again
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        setIsInView(Boolean(entry?.isIntersecting));
      },
      { threshold: 0.2 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Control real HTML5 video playback
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !videoAvailable || mode !== 'motion') return;
    if (isPaused || !isInView || reducedMotion) {
      video.pause();
    } else {
      video.play().catch(() => {
        // Ignore autoplay rejection on constrained browsers
      });
    }
  }, [isPaused, isInView, reducedMotion, videoAvailable, mode]);

  // Animated 4-beat sequence fallback when local MP4 is not yet supplied
  useEffect(() => {
    if (videoAvailable && videoReady) return;
    if (mode !== 'motion' || isPaused || !isInView || reducedMotion) return;

    const durations = [2400, 1700, 2600, 3200];
    const timer = window.setTimeout(() => {
      setStageIndex((prev) => (prev + 1) % MOTION_STAGES.length);
    }, durations[stageIndex]);

    return () => window.clearTimeout(timer);
  }, [stageIndex, videoAvailable, videoReady, mode, isPaused, isInView, reducedMotion]);

  // Gentle before/after sweep inside stage 3 of the fallback sequence
  useEffect(() => {
    if ((videoAvailable && videoReady) || mode !== 'motion' || stageIndex !== 3) {
      setSweepPct(50);
      return;
    }
    if (isPaused || !isInView || reducedMotion) {
      setSweepPct(50);
      return;
    }

    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / 3000);
      // Smooth sine sweep: 50% -> 22% -> 76% -> 50%
      const value = 50 + Math.sin(t * Math.PI * 2) * 26;
      setSweepPct(value);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [stageIndex, videoAvailable, videoReady, mode, isPaused, isInView, reducedMotion]);

  const showFallbackMotion = !videoAvailable || !videoReady;

  return (
    <div ref={containerRef} className="w-full max-w-[1220px] mx-auto">
      {mode === 'compare' ? (
        <BeforeAfterSlider initialPosition={50} />
      ) : (
        <div data-testid="hero-motion-stage" className="w-full">
          {/* Before / After visual context headers matching Concept 02 */}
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

          <div className="relative w-full aspect-[4/3] sm:aspect-[16/9] rounded-[20px] sm:rounded-[22px] border border-[#E7E5EF] bg-white shadow-[0_24px_70px_rgba(17,17,20,0.08)] overflow-hidden">
            {/* Local MP4 Hero Motion Video (automatically plays when /public/videos/piclaya-hero.mp4 is hosted) */}
            {videoAvailable && (
              <video
                ref={videoRef}
                src="/videos/piclaya-hero.mp4"
                poster={weddingHeroImg}
                autoPlay={!reducedMotion}
                muted
                loop
                playsInline
                preload="metadata"
                onCanPlay={() => setVideoReady(true)}
                onError={() => {
                  setVideoAvailable(false);
                  setVideoReady(false);
                }}
                aria-label="Piclaya motion demonstration showing a Google Drive folder transforming into a client photo gallery"
                className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
                  videoReady ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
              />
            )}

            {/* Seamless Multi-Stage Motion Fallback (Drive -> Floating Photos -> Piclaya Gallery -> Before/After Sweep) */}
            {showFallbackMotion && (
              <div className="absolute inset-0 overflow-hidden bg-white">
                {/* Base Piclaya Gallery Layer */}
                <div
                  className={`absolute inset-0 transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    stageIndex >= 2 ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  <PiclayaAfterLayer />
                </div>

                {/* Drive Folder Layer (visible in stage 0 and clipped in stage 3) */}
                <div
                  style={{
                    clipPath:
                      stageIndex === 3
                        ? `inset(0 ${100 - sweepPct}% 0 0)`
                        : stageIndex === 0
                          ? 'inset(0 0% 0 0)'
                          : 'inset(0 100% 0 0)',
                  }}
                  className={`absolute inset-0 ${
                    stageIndex === 3
                      ? 'transition-none'
                      : 'transition-[clip-path,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]'
                  }`}
                >
                  <DriveBeforeLayer />
                </div>

                {/* Floating Photographs Transition Beat (stage 1) */}
                <div
                  aria-hidden="true"
                  className={`absolute inset-0 bg-[#FAF9FF] flex items-center justify-center transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    stageIndex === 1 ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                >
                  <div className="relative w-full max-w-[640px] h-[220px] sm:h-[320px] flex items-center justify-center">
                    <img
                      src={weddingFloralImg}
                      alt=""
                      className={`w-[34%] aspect-[4/3] object-cover rounded-xl shadow-[0_18px_40px_rgba(17,17,20,0.14)] border border-white transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        stageIndex === 1
                          ? '-translate-x-10 -translate-y-4 -rotate-6 scale-100'
                          : 'translate-x-0 translate-y-4 rotate-0 scale-95'
                      }`}
                    />
                    <img
                      src={weddingHeroImg}
                      alt=""
                      className={`absolute w-[48%] aspect-[16/10] object-cover rounded-2xl shadow-[0_28px_60px_rgba(112,32,248,0.18)] border-2 border-white z-10 transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        stageIndex === 1 ? 'translate-y-0 scale-105' : 'translate-y-6 scale-95'
                      }`}
                    />
                    <img
                      src={debutPortraitImg}
                      alt=""
                      className={`w-[34%] aspect-[4/3] object-cover rounded-xl shadow-[0_18px_40px_rgba(17,17,20,0.14)] border border-white transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        stageIndex === 1
                          ? 'translate-x-10 translate-y-4 rotate-6 scale-100'
                          : 'translate-x-0 -translate-y-2 rotate-0 scale-95'
                      }`}
                    />
                    <img
                      src={studioPortraitImg}
                      alt=""
                      className={`hidden sm:block absolute bottom-2 right-12 w-[20%] aspect-square object-cover rounded-xl shadow-lg border-2 border-white z-20 transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        stageIndex === 1 ? 'translate-y-0 rotate-3' : 'translate-y-6 rotate-0'
                      }`}
                    />
                  </div>
                </div>

                {/* Animated Vertical Purple Divider Line during Stage 3 */}
                {stageIndex === 3 && (
                  <div
                    aria-hidden="true"
                    style={{ left: `${sweepPct}%` }}
                    className="absolute inset-y-0 w-[2px] bg-[#7020F8] z-10 pointer-events-none"
                  >
                    <span className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 left-1/2 w-9 h-9 rounded-full bg-white border border-[#E7E5EF] shadow-[0_6px_22px_rgba(17,17,20,0.16)] flex items-center justify-center text-[#7020F8] text-xs font-bold">
                      ‹ ›
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Subtle Accessible Pause / Play Control */}
            <button
              type="button"
              data-testid="motion-play-toggle"
              onClick={() => setIsPaused((p) => !p)}
              aria-label={isPaused ? 'Play motion preview' : 'Pause motion preview'}
              className="absolute bottom-3.5 right-3.5 sm:bottom-4 sm:right-4 z-20 inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-white/92 backdrop-blur-xs border border-[#E7E5EF] text-[12px] font-medium text-[#111114] shadow-xs hover:border-[#7020F8]/50 hover:text-[#7020F8] transition-colors cursor-pointer"
            >
              {isPaused ? (
                <>
                  <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                  <span>Play</span>
                </>
              ) : (
                <>
                  <Pause className="w-3 h-3" aria-hidden="true" />
                  <span>Pause</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Subtle Centered Mode Toggle Beneath the Demonstration */}
      <div className="mt-5 flex justify-center">
        <div
          role="tablist"
          aria-label="Hero product preview mode"
          data-testid="hero-mode-toggle"
          className="inline-flex items-center p-1 rounded-[12px] bg-white border border-[#E7E5EF] shadow-[0_2px_10px_rgba(17,17,20,0.03)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'motion'}
            onClick={() => onModeChange('motion')}
            className={`min-h-[36px] px-4 py-1.5 rounded-[9px] text-[13.5px] font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap ${
              mode === 'motion'
                ? 'bg-[#111114] text-white'
                : 'text-[#53535F] hover:text-[#111114]'
            }`}
          >
            Motion preview
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'compare'}
            onClick={() => onModeChange('compare')}
            className={`min-h-[36px] px-4 py-1.5 rounded-[9px] text-[13.5px] font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap ${
              mode === 'compare'
                ? 'bg-[#7020F8] text-white'
                : 'text-[#53535F] hover:text-[#111114]'
            }`}
          >
            Compare
          </button>
        </div>
      </div>
    </div>
  );
}
