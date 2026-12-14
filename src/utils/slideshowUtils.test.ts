import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampDisplayDurationSec,
  computeProgressRatio,
  createLinearOrder,
  createNextLoopShuffleOrder,
  createShuffleOrder,
  DEFAULT_SLIDESHOW_PREFERENCES,
  getSlideshowPreloadIndices,
  isEditableKeyboardTarget,
  normalizeFadeDurationMs,
  normalizeSlideshowPreferences,
  stepSequencePosition,
} from './slideshowUtils';

test('clampDisplayDurationSec clamps custom intervals strictly to 1..120 seconds', () => {
  assert.equal(clampDisplayDurationSec(0), 1);
  assert.equal(clampDisplayDurationSec(-15), 1);
  assert.equal(clampDisplayDurationSec(5), 5);
  assert.equal(clampDisplayDurationSec(12.6), 13);
  assert.equal(clampDisplayDurationSec(999), 120);
  assert.equal(clampDisplayDurationSec('not-a-number'), DEFAULT_SLIDESHOW_PREFERENCES.displayDurationSec);
});

test('normalizeFadeDurationMs accepts only supported cinematic transition speeds', () => {
  assert.equal(normalizeFadeDurationMs(300), 300);
  assert.equal(normalizeFadeDurationMs(800), 800);
  assert.equal(normalizeFadeDurationMs(1200), 1200);
  assert.equal(normalizeFadeDurationMs(2000), 2000);
  assert.equal(normalizeFadeDurationMs(450), 800);
  assert.equal(normalizeFadeDurationMs(null), 800);
});

test('normalizeSlideshowPreferences validates partial or corrupt stored data safely', () => {
  assert.deepEqual(normalizeSlideshowPreferences(null), DEFAULT_SLIDESHOW_PREFERENCES);
  assert.deepEqual(
    normalizeSlideshowPreferences({
      displayDurationSec: 200,
      fadeDurationMs: 1200,
      loop: false,
      shuffle: true,
      showCounter: 'yes',
      showProgress: false,
    }),
    {
      displayDurationSec: 120,
      fadeDurationMs: 1200,
      loop: false,
      shuffle: true,
      showCounter: true,
      showProgress: false,
    },
  );
});

test('createShuffleOrder preserves startIndex first and visits every photo once without repeats', () => {
  let seed = 0.37;
  const rng = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const order = createShuffleOrder(12, 4, rng);
  assert.equal(order.length, 12);
  assert.equal(order[0], 4);
  assert.deepEqual([...order].sort((a, b) => a - b), createLinearOrder(12));
});

test('createNextLoopShuffleOrder never repeats lastPhotoIndex immediately on loop boundary', () => {
  // Deterministic RNG returning 0 would place index 0 at the front unless deduplicated
  const zeroRng = () => 0;
  for (let lastIdx = 0; lastIdx < 6; lastIdx += 1) {
    const nextOrder = createNextLoopShuffleOrder(6, lastIdx, zeroRng);
    assert.equal(nextOrder.length, 6);
    assert.notEqual(nextOrder[0], lastIdx);
    assert.deepEqual([...nextOrder].sort((a, b) => a - b), createLinearOrder(6));
  }
  assert.deepEqual(createNextLoopShuffleOrder(1, 0, zeroRng), [0]);
});

test('stepSequencePosition handles loop, non-loop end, backward wrap, and single-photo galleries', () => {
  assert.deepEqual(stepSequencePosition(0, 5, 1, true), {
    nextPos: 1,
    wrapped: false,
    reachedEnd: false,
  });
  assert.deepEqual(stepSequencePosition(4, 5, 1, true), {
    nextPos: 0,
    wrapped: true,
    reachedEnd: false,
  });
  assert.deepEqual(stepSequencePosition(4, 5, 1, false), {
    nextPos: 4,
    wrapped: false,
    reachedEnd: true,
  });
  assert.deepEqual(stepSequencePosition(0, 5, -1, true), {
    nextPos: 4,
    wrapped: true,
    reachedEnd: false,
  });
  assert.deepEqual(stepSequencePosition(0, 5, -1, false), {
    nextPos: 0,
    wrapped: false,
    reachedEnd: false,
  });
  assert.deepEqual(stepSequencePosition(0, 1, 1, false), {
    nextPos: 0,
    wrapped: false,
    reachedEnd: true,
  });
});

test('getSlideshowPreloadIndices returns deduplicated neighbor window with optional lookahead', () => {
  const order = [3, 0, 4, 1, 2];
  assert.deepEqual(getSlideshowPreloadIndices(order, 0, true, true), [3, 0, 2, 4]);
  assert.deepEqual(getSlideshowPreloadIndices(order, 0, false, false), [3, 0]);
  assert.deepEqual(getSlideshowPreloadIndices(order, 4, false, true), [2, 1]);
  assert.deepEqual(getSlideshowPreloadIndices([7], 0, true, true), [7]);
});

test('computeProgressRatio clamps smoothly between 0 and 1', () => {
  assert.equal(computeProgressRatio(5000, 5000), 0);
  assert.equal(computeProgressRatio(2500, 5000), 0.5);
  assert.equal(computeProgressRatio(0, 5000), 1);
  assert.equal(computeProgressRatio(-200, 5000), 1);
  assert.equal(computeProgressRatio(7000, 5000), 0);
  assert.equal(computeProgressRatio(1000, 0), 0);
});

test('isEditableKeyboardTarget guards inputs, textareas, selects, and contenteditable elements', () => {
  assert.equal(isEditableKeyboardTarget({ tagName: 'INPUT' } as unknown as EventTarget), true);
  assert.equal(isEditableKeyboardTarget({ tagName: 'TEXTAREA' } as unknown as EventTarget), true);
  assert.equal(isEditableKeyboardTarget({ tagName: 'SELECT' } as unknown as EventTarget), true);
  assert.equal(
    isEditableKeyboardTarget({ tagName: 'DIV', isContentEditable: true } as unknown as EventTarget),
    true,
  );
  assert.equal(isEditableKeyboardTarget({ tagName: 'BUTTON' } as unknown as EventTarget), false);
  assert.equal(isEditableKeyboardTarget(null), false);
});
