import React, { useEffect, useRef } from 'react';
import type { TextRoleMotionConfig } from '../../types/gallery';
import {
  splitLettersByWordForMotion,
  splitWordsForMotion,
} from '../../utils/galleryMotion';

interface AnimatedCoverTextProps {
  text: string;
  motion: TextRoleMotionConfig;
  enabled: boolean;
  replayKey: number;
  paused?: boolean;
}

/**
 * Accessible, compositor-only cover text animation component.
 * - Preserves original typography, line wrapping, alignment, and responsive layout.
 * - For Word Reveal and Letter Reveal, renders an `sr-only` full phrase alongside
 *   `aria-hidden="true"` visual tokens so screen readers read the text once cleanly
 *   without spelling individual characters or repeating words.
 */
export function AnimatedCoverText({
  text,
  motion,
  enabled,
  replayKey,
  paused = false,
}: AnimatedCoverTextProps) {
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const active = enabled && motion.type !== 'none';

  // Replay CSS animations cleanly when replayKey increments without remounting ancestors
  useEffect(() => {
    if (!active || replayKey === 0) return;
    const node = containerRef.current;
    if (!node) return;
    const animatedNodes =
      motion.type === 'word-reveal' || motion.type === 'letter-reveal'
        ? Array.from(node.querySelectorAll<HTMLElement>('.pc-tm-token'))
        : [node];
    for (const el of animatedNodes) {
      el.style.animationName = 'none';
    }
    // Single synchronous reflow to restart CSS keyframe cleanly on explicit replay
    void node.offsetWidth;
    for (const el of animatedNodes) {
      el.style.animationName = '';
    }
  }, [active, motion.type, replayKey]);

  if (!active || !text) {
    return <>{text}</>;
  }

  if (motion.type === 'word-reveal') {
    const tokens = splitWordsForMotion(text);
    const maxStaggerCap = 420;
    return (
      <span
        ref={containerRef}
        data-text-motion="word-reveal"
        data-motion-paused={paused ? 'true' : 'false'}
        className="inline"
      >
        <span className="sr-only">{text}</span>
        <span aria-hidden="true" className="inline">
          {tokens.map((tok, i) =>
            tok.isSpace ? (
              <React.Fragment key={`sp-${i}`}>{tok.text}</React.Fragment>
            ) : (
              <span
                key={`w-${i}`}
                className="pc-tm-token"
                style={
                  {
                    animationDuration: `${motion.durationMs}ms`,
                    animationDelay: `${motion.delayMs + Math.min(tok.index * motion.staggerMs, maxStaggerCap)}ms`,
                    '--pc-tm-dist': `${motion.distancePx}px`,
                  } as React.CSSProperties
                }
              >
                {tok.text}
              </span>
            ),
          )}
        </span>
      </span>
    );
  }

  if (motion.type === 'letter-reveal') {
    const groups = splitLettersByWordForMotion(text, 48);
    const letterStagger = Math.max(12, Math.min(55, Math.round(motion.staggerMs * 0.65)));
    const maxStaggerCap = 480;
    return (
      <span
        ref={containerRef}
        data-text-motion="letter-reveal"
        data-motion-paused={paused ? 'true' : 'false'}
        className="inline"
      >
        <span className="sr-only">{text}</span>
        <span aria-hidden="true" className="inline">
          {groups.map((group, gIdx) =>
            group.isSpace ? (
              <React.Fragment key={`gsp-${gIdx}`}>{group.spaceText}</React.Fragment>
            ) : (
              <span key={`gw-${gIdx}`} className="inline-block whitespace-nowrap">
                {group.letters.map((item, cIdx) => (
                  <span
                    key={`ch-${gIdx}-${cIdx}`}
                    className="pc-tm-token"
                    style={
                      {
                        animationDuration: `${motion.durationMs}ms`,
                        animationDelay: `${motion.delayMs + Math.min(item.index * letterStagger, maxStaggerCap)}ms`,
                        '--pc-tm-dist': `${Math.max(6, Math.round(motion.distancePx * 0.75))}px`,
                      } as React.CSSProperties
                    }
                  >
                    {item.char}
                  </span>
                ))}
              </span>
            ),
          )}
        </span>
      </span>
    );
  }

  const classMap: Record<
    Exclude<TextRoleMotionConfig['type'], 'word-reveal' | 'letter-reveal'>,
    string
  > = {
    none: '',
    'soft-fade': 'pc-tm-soft-fade',
    'fade-up': 'pc-tm-fade-up',
    'mask-reveal': 'pc-tm-mask-reveal',
    'blur-to-focus': 'pc-tm-blur-to-focus',
  };

  return (
    <span
      ref={containerRef}
      data-text-motion={motion.type}
      data-motion-paused={paused ? 'true' : 'false'}
      className={`inline-block max-w-full ${classMap[motion.type]}`}
      style={
        {
          animationDuration: `${motion.durationMs}ms`,
          animationDelay: `${motion.delayMs}ms`,
          '--pc-tm-dist': `${motion.distancePx}px`,
        } as React.CSSProperties
      }
    >
      {text}
    </span>
  );
}
