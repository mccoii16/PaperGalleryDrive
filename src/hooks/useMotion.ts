import { useEffect, useState, type RefObject } from 'react';
import { computeCoverDrift, computeParallaxOffset } from '../utils/motionUtils';

/**
 * Reacts live to the user's `prefers-reduced-motion: reduce` setting.
 */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

/**
 * Detects phone / compact viewports (< 768px) so parallax can be simplified for mobile performance.
 */
export function useIsCompactViewport(): boolean {
  const [compact, setCompact] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 768;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setCompact(window.innerWidth < 768);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return compact;
}

/**
 * Reveals an element once as it enters the viewport and keeps it permanently visible
 * when visitors scroll back. Returns `true` immediately when reduced motion is enabled.
 */
export function useRevealOnce(
  ref: RefObject<HTMLElement | null>,
  reducedMotion: boolean,
  rootMargin = '0px 0px -8% 0px',
): boolean {
  const [revealed, setRevealed] = useState<boolean>(reducedMotion);

  useEffect(() => {
    if (reducedMotion) {
      setRevealed(true);
      return;
    }
    if (revealed) return;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08, rootMargin },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, reducedMotion, revealed, rootMargin]);

  return reducedMotion ? true : revealed;
}

/**
 * Drives subtle, bounded hero parallax CSS custom properties directly on a container element
 * via requestAnimationFrame (zero React re-renders during scroll, compositor-only transforms).
 */
export function useHeroParallaxVars(
  containerRef: RefObject<HTMLElement | null>,
  reducedMotion: boolean,
  isCompactViewport: boolean,
): void {
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const reset = () => {
      el.style.setProperty('--pg-orbit-y', '0px');
      el.style.setProperty('--pg-card-left-y', '0px');
      el.style.setProperty('--pg-card-right-y', '0px');
    };

    if (reducedMotion) {
      reset();
      return;
    }

    let rafId: number | null = null;
    const update = () => {
      rafId = null;
      const scrollY = window.scrollY || 0;
      const range = Math.max(420, el.offsetHeight || 640);
      const orbitY = computeParallaxOffset({
        scrollY,
        maxScrollRange: range,
        speed: 0.92,
        maxOffsetPx: 24,
        reducedMotion,
        isCompactViewport,
      });
      const cardLeftY = computeParallaxOffset({
        scrollY,
        maxScrollRange: range,
        speed: -0.78,
        maxOffsetPx: 22,
        reducedMotion,
        isCompactViewport,
      });
      const cardRightY = computeParallaxOffset({
        scrollY,
        maxScrollRange: range,
        speed: 0.65,
        maxOffsetPx: 20,
        reducedMotion,
        isCompactViewport,
      });

      el.style.setProperty('--pg-orbit-y', `${orbitY}px`);
      el.style.setProperty('--pg-card-left-y', `${cardLeftY}px`);
      el.style.setProperty('--pg-card-right-y', `${cardRightY}px`);
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [containerRef, reducedMotion, isCompactViewport]);
}

/**
 * Drives a subtle vertical drift CSS custom property (--pg-cover-drift) on a gallery cover
 * wrapper as the guest scrolls down from the cover into the photo collection.
 */
export function useCoverDriftVar(
  coverRef: RefObject<HTMLElement | null>,
  reducedMotion: boolean,
  isCompactViewport: boolean,
): void {
  useEffect(() => {
    const el = coverRef.current;
    if (!el) return;

    if (reducedMotion) {
      el.style.setProperty('--pg-cover-drift', '0px');
      return;
    }

    let rafId: number | null = null;
    const update = () => {
      rafId = null;
      const scrollY = window.scrollY || 0;
      const coverHeight = Math.max(360, el.offsetHeight || 560);
      const drift = computeCoverDrift({
        scrollY,
        coverHeight,
        maxDriftPx: 20,
        reducedMotion,
        isCompactViewport,
      });
      el.style.setProperty('--pg-cover-drift', `${drift}px`);
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [coverRef, reducedMotion, isCompactViewport]);
}
