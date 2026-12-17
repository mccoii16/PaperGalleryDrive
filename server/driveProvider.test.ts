import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AsyncConcurrencyLimiter,
  ByteBoundedLruCache,
  resizeGoogleThumbnailUrl,
} from './driveProvider.js';

describe('Phase 6B — Google Drive Concurrency Limiter', () => {
  it('caps active concurrent tasks and drains waiters in FIFO order', async () => {
    const limiter = new AsyncConcurrencyLimiter(3);
    let active = 0;
    let maxObserved = 0;
    const startOrder: number[] = [];

    const tasks = Array.from({ length: 12 }, (_, idx) =>
      limiter.run(async () => {
        active += 1;
        maxObserved = Math.max(maxObserved, active);
        startOrder.push(idx);
        await new Promise((resolve) => setTimeout(resolve, 12));
        active -= 1;
        return idx;
      }),
    );

    const results = await Promise.all(tasks);
    assert.equal(maxObserved, 3);
    assert.equal(limiter.getActiveCount(), 0);
    assert.equal(limiter.getQueuedCount(), 0);
    assert.deepEqual(
      results,
      Array.from({ length: 12 }, (_, i) => i),
    );
    assert.deepEqual(
      startOrder,
      Array.from({ length: 12 }, (_, i) => i),
    );
  });

  it('releases the slot when a task throws', async () => {
    const limiter = new AsyncConcurrencyLimiter(1);
    await assert.rejects(
      () =>
        limiter.run(async () => {
          throw new Error('upstream failure');
        }),
      /upstream failure/,
    );
    assert.equal(limiter.getActiveCount(), 0);
    const nextResult = await limiter.run(async () => 'recovered');
    assert.equal(nextResult, 'recovered');
  });
});

describe('Phase 6B — ByteBoundedLruCache', () => {
  it('evicts least-recently-used entries to stay within byte budget and promotes MRU on get', () => {
    const cache = new ByteBoundedLruCache<string>(4096, 10);
    const t0 = 1_000_000;

    assert.equal(cache.set('a', 'A', 1500, 60_000, t0), true);
    assert.equal(cache.set('b', 'B', 1500, 60_000, t0), true);
    assert.equal(cache.getTotalBytes(), 3000);

    // Access 'a' so 'b' becomes LRU
    assert.equal(cache.get('a', t0 + 10), 'A');

    // Insert 'c' (1500 bytes): 3000 + 1500 > 4096 => evicts 'b'
    assert.equal(cache.set('c', 'C', 1500, 60_000, t0 + 20), true);
    assert.equal(cache.get('b', t0 + 30), null);
    assert.equal(cache.get('a', t0 + 30), 'A');
    assert.equal(cache.get('c', t0 + 30), 'C');
    assert.equal(cache.getTotalBytes(), 3000);
  });

  it('enforces maxEntries and TTL expiration while reclaiming bytes', () => {
    const cache = new ByteBoundedLruCache<string>(64_000, 2);
    const t0 = 5_000_000;

    cache.set('k1', 'v1', 500, 1_000, t0);
    cache.set('k2', 'v2', 600, 5_000, t0);
    assert.equal(cache.getSize(), 2);

    // 3rd entry evicts oldest (k1)
    cache.set('k3', 'v3', 700, 5_000, t0 + 100);
    assert.equal(cache.getSize(), 2);
    assert.equal(cache.get('k1', t0 + 200), null);
    assert.equal(cache.getTotalBytes(), 1300);

    // After TTL passes, k2 expires and reclaims its bytes
    assert.equal(cache.get('k2', t0 + 6_000), null);
    assert.equal(cache.getTotalBytes(), 700);
  });

  it('rejects oversized single items without evicting existing entries', () => {
    const cache = new ByteBoundedLruCache<string>(2048, 5);
    cache.set('small', 'ok', 512, 60_000, 1000);
    const stored = cache.set('huge', 'nope', 4096, 60_000, 1000);
    assert.equal(stored, false);
    assert.equal(cache.get('small', 1000), 'ok');
    assert.equal(cache.getTotalBytes(), 512);
  });
});

describe('Google Drive Thumbnail URL Resizing', () => {
  it('rewrites =sNNN suffix safely within 240..2048 bounds', () => {
    assert.equal(
      resizeGoogleThumbnailUrl('https://lh3.googleusercontent.com/abc=s220', 960),
      'https://lh3.googleusercontent.com/abc=s960',
    );
    assert.equal(
      resizeGoogleThumbnailUrl('https://lh3.googleusercontent.com/abc=s220-c', 5000),
      'https://lh3.googleusercontent.com/abc=s2048',
    );
    assert.equal(
      resizeGoogleThumbnailUrl('https://lh3.googleusercontent.com/abc=s220', 50),
      'https://lh3.googleusercontent.com/abc=s240',
    );
  });
});
