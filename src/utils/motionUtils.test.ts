import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCoverDrift,
  computeParallaxOffset,
  computeStaggerDelayMs,
  getFirstRowCount,
} from './motionUtils';

test('computeParallaxOffset bounds movement to <= 24px and honors reducedMotion and compact viewports', () => {
  // Desktop full scroll clamps to maxOffsetPx (24px)
  const desktopOrbit = computeParallaxOffset({
    scrollY: 1200,
    maxScrollRange: 640,
    speed: 1,
    maxOffsetPx: 24,
  });
  assert.equal(desktopOrbit, 24);

  // Contrasting negative speed for floating card
  const desktopCardLeft = computeParallaxOffset({
    scrollY: 320,
    maxScrollRange: 640,
    speed: -0.75,
    maxOffsetPx: 24,
  });
  assert.equal(desktopCardLeft, -9);

  // Compact phone viewport simplifies movement to <= 8px
  const mobileOrbit = computeParallaxOffset({
    scrollY: 1200,
    maxScrollRange: 640,
    speed: 1,
    maxOffsetPx: 24,
    isCompactViewport: true,
  });
  assert.ok(Math.abs(mobileOrbit) <= 8);

  // Reduced motion always returns 0
  const reduced = computeParallaxOffset({
    scrollY: 500,
    maxScrollRange: 640,
    speed: 1,
    maxOffsetPx: 24,
    reducedMotion: true,
  });
  assert.equal(reduced, 0);
});

test('computeCoverDrift smoothly clamps drift and disables under reducedMotion', () => {
  assert.equal(
    computeCoverDrift({ scrollY: 0, coverHeight: 560, maxDriftPx: 20 }),
    0,
  );
  assert.equal(
    computeCoverDrift({ scrollY: 280, coverHeight: 560, maxDriftPx: 20 }),
    10,
  );
  assert.equal(
    computeCoverDrift({ scrollY: 2000, coverHeight: 560, maxDriftPx: 20 }),
    20,
  );
  assert.ok(
    computeCoverDrift({
      scrollY: 2000,
      coverHeight: 560,
      maxDriftPx: 20,
      isCompactViewport: true,
    }) <= 8,
  );
  assert.equal(
    computeCoverDrift({
      scrollY: 400,
      coverHeight: 560,
      maxDriftPx: 20,
      reducedMotion: true,
    }),
    0,
  );
});

test('computeStaggerDelayMs staggers by 60ms and completes under 500ms', () => {
  const durationMs = 280;
  const delays = [0, 1, 2, 3].map((i) =>
    computeStaggerDelayMs(i, { stepMs: 60, durationMs, maxSequenceMs: 460 }),
  );
  assert.deepEqual(delays, [0, 60, 120, 180]);
  assert.ok(Math.max(...delays) + durationMs < 500);

  // Reduced motion immediately returns 0 for every element
  assert.equal(computeStaggerDelayMs(3, { reducedMotion: true }), 0);
});

test('getFirstRowCount matches first visible row per layout and viewport', () => {
  assert.equal(getFirstRowCount('editorial', false), 1);
  assert.equal(getFirstRowCount('mosaic', false), 3);
  assert.equal(getFirstRowCount('classic', false), 3);
  assert.equal(getFirstRowCount('photostrip', false), 4);
  assert.equal(getFirstRowCount('classic', true), 1);
  assert.equal(getFirstRowCount('photostrip', true), 2);
});
