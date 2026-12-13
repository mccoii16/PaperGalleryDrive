import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEditorialBlocks } from './editorialLayout.js';

test('buildEditorialBlocks handles empty and small photo counts without orphans or dropped items', () => {
  assert.deepEqual(buildEditorialBlocks([]), []);

  const one = buildEditorialBlocks(['a']);
  assert.equal(one.length, 1);
  assert.equal(one[0].kind, 'feature');
  assert.deepEqual(one[0].items, [{ item: 'a', index: 0 }]);

  const two = buildEditorialBlocks(['a', 'b']);
  assert.equal(two.length, 1);
  assert.equal(two[0].kind, 'diptych');
  assert.equal(two[0].items.length, 2);

  const three = buildEditorialBlocks(['a', 'b', 'c']);
  assert.deepEqual(
    three.map((b) => [b.kind, b.items.length]),
    [
      ['feature', 1],
      ['diptych', 2],
    ],
  );

  const four = buildEditorialBlocks(['a', 'b', 'c', 'd']);
  assert.deepEqual(
    four.map((b) => [b.kind, b.items.length]),
    [
      ['feature', 1],
      ['diptych', 2],
      ['feature', 1],
    ],
  );
});

test('buildEditorialBlocks preserves exact ordering and every index for arbitrary counts', () => {
  for (const count of [0, 1, 2, 3, 4, 5, 6, 7, 11, 24]) {
    const source = Array.from({ length: count }, (_, i) => `photo-${i}`);
    const blocks = buildEditorialBlocks(source);
    const flattened = blocks.flatMap((b) => b.items);
    assert.equal(flattened.length, count, `count ${count} should preserve every item`);
    flattened.forEach((entry, idx) => {
      assert.equal(entry.index, idx);
      assert.equal(entry.item, `photo-${idx}`);
    });
  }
});

test('buildEditorialBlocks alternates asymmetric orientation across cycles', () => {
  const source = Array.from({ length: 12 }, (_, i) => `p${i}`);
  const blocks = buildEditorialBlocks(source);
  const asym = blocks.filter((b) => b.kind === 'asymmetric');
  assert.equal(asym.length, 2);
  assert.equal(asym[0].flip, false);
  assert.equal(asym[1].flip, true);
});
