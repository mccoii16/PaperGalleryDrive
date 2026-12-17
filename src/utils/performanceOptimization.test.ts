import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createSharedObserverRegistry } from './sharedIntersectionObserver';
import {
  computeJustifiedRows,
  resolveEffectiveLayoutSettings,
} from './galleryLayoutEngine';
import { createDefaultDesignConfig } from './galleryUtils';
import type { AppSettings } from '../types/gallery';

const MOCK_SETTINGS: AppSettings = {
  businessName: 'Test Studio',
  logoText: 'Test Studio',
  logoUrl: '',
  contactEmail: 'hello@example.com',
  websiteUrl: '',
  facebookUrl: '',
  messengerUrl: '',
  footerMessage: '',
  publicBaseUrl: '',
  defaultExpirationDays: 90,
  defaultAllowIndividualDownload: true,
  defaultAllowBulkDownload: true,
  defaultTheme: 'light',
  defaultBackgroundColor: '#FFFFFF',
  defaultAccentColor: '#7020F8',
  defaultHeadingFont: 'Cormorant Garamond',
  defaultBodyFont: 'Manrope',
  hidePlatformAttribution: false,
  maxZipFiles: 100,
  maxZipMb: 500,
};

const MOCK_THEME = {
  isDark: false,
  borderSubtle: 'rgba(17, 17, 20, 0.12)',
};

describe('Phase 6B — Shared IntersectionObserver Registry', () => {
  it('pools 500 elements into a single IntersectionObserver instance and disconnects cleanly', () => {
    let createdCount = 0;
    let disconnectCount = 0;
    const observed = new Set<Element>();
    let lastCallback: IntersectionObserverCallback | null = null;

    class FakeIntersectionObserver implements IntersectionObserver {
      readonly root = null;
      readonly rootMargin = '60px 0px';
      readonly scrollMargin = '0px';
      readonly thresholds = [0.04];

      constructor(cb: IntersectionObserverCallback) {
        createdCount += 1;
        lastCallback = cb;
      }

      observe(target: Element): void {
        observed.add(target);
      }

      unobserve(target: Element): void {
        observed.delete(target);
      }

      disconnect(): void {
        disconnectCount += 1;
        observed.clear();
      }

      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
    }

    const registry = createSharedObserverRegistry(
      FakeIntersectionObserver as unknown as typeof IntersectionObserver,
    );

    const elements = Array.from({ length: 500 }, (_, i) => ({ id: i } as unknown as Element));
    let revealed = 0;
    const cleanups = elements.map((el) =>
      registry.observeOnce(el, () => {
        revealed += 1;
      }),
    );

    assert.equal(createdCount, 1, 'Expected 1 pooled IntersectionObserver for 500 elements');
    assert.equal(registry.getActiveObserverCount(), 1);
    assert.equal(registry.getObservedElementCount(), 500);
    assert.equal(observed.size, 500);

    // Trigger intersection on the first 250 elements
    const entries = elements.slice(0, 250).map(
      (target) =>
        ({
          target,
          isIntersecting: true,
        }) as unknown as IntersectionObserverEntry,
    );
    lastCallback!(entries, {} as IntersectionObserver);

    assert.equal(revealed, 250);
    assert.equal(registry.getObservedElementCount(), 250);
    assert.equal(disconnectCount, 0);

    // Clean up remaining 250 elements (simulating unmount)
    for (let i = 250; i < 500; i += 1) {
      cleanups[i]();
    }

    assert.equal(registry.getObservedElementCount(), 0);
    assert.equal(registry.getActiveObserverCount(), 0);
    assert.equal(disconnectCount, 1, 'Observer should disconnect once all elements are removed');
  });

  it('triggers safety fallback once when IntersectionObserver never fires', async () => {
    class SilentObserver implements IntersectionObserver {
      readonly root = null;
      readonly rootMargin = '0px';
      readonly scrollMargin = '0px';
      readonly thresholds = [0];
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
    }

    const registry = createSharedObserverRegistry(
      SilentObserver as unknown as typeof IntersectionObserver,
    );
    const el = {} as Element;
    let calls = 0;

    registry.observeOnce(
      el,
      () => {
        calls += 1;
      },
      { safetyTimeoutMs: 30 },
    );

    await new Promise((resolve) => setTimeout(resolve, 90));
    assert.equal(calls, 1);
    assert.equal(registry.getObservedElementCount(), 0);
    assert.equal(registry.getActiveObserverCount(), 0);
  });

  it('reveals immediately when IntersectionObserver is unavailable', () => {
    const registry = createSharedObserverRegistry(undefined);
    let called = false;
    registry.observeOnce({} as Element, () => {
      called = true;
    });
    assert.equal(called, true);
  });
});

describe('Phase 6A + 6B — Responsive & Large-Gallery Layout Scalability', () => {
  const TARGET_WIDTHS = [320, 360, 375, 390, 412, 430, 768, 820, 1024, 1280, 1440, 1920];

  it('computes 2,000-photo Justified layout quickly and without horizontal overflow across all target widths', () => {
    const photos = Array.from({ length: 2000 }, (_, i) => ({
      id: `p-${i}`,
      ratio: i % 5 === 0 ? 0.67 : i % 3 === 0 ? 1.5 : i % 7 === 0 ? 2.2 : 1.33,
    }));

    // Stress-test timing on desktop 1440px
    const start = performance.now();
    const desktopRows = computeJustifiedRows(photos, 1340, 260, 12, (p) => p.ratio);
    const elapsedMs = performance.now() - start;

    assert.ok(elapsedMs < 150, `Expected 2,000-photo justified layout < 150ms, got ${elapsedMs.toFixed(1)}ms`);

    let flattenedCount = 0;
    for (const row of desktopRows) {
      flattenedCount += row.items.length;
      const totalWidth =
        row.items.reduce((sum, item) => sum + item.widthPx, 0) +
        12 * Math.max(0, row.items.length - 1);
      assert.ok(
        totalWidth <= 1340 + 1,
        `Desktop row width ${totalWidth} exceeded container width 1340`,
      );
    }
    assert.equal(flattenedCount, 2000);

    // Check strict non-overflow across all 12 mobile/tablet/desktop viewports on a representative slice
    const sample = photos.slice(0, 65);
    for (const width of TARGET_WIDTHS) {
      const innerWidth = Math.max(240, width - 32);
      const gap = width < 430 ? 8 : 12;
      const targetHeight = width < 640 ? 170 : 260;
      const rows = computeJustifiedRows(sample, innerWidth, targetHeight, gap, (p) => p.ratio);
      for (const row of rows) {
        const totalWidth =
          row.items.reduce((sum, item) => sum + item.widthPx, 0) +
          gap * Math.max(0, row.items.length - 1);
        assert.ok(
          totalWidth <= innerWidth + 1,
          `Viewport ${width}px (inner ${innerWidth}px) overflowed with row width ${totalWidth}px`,
        );
      }
    }
  });

  it('caps spacious gallery gap on compact mobile screens (< 430px) to prevent cramped grids', () => {
    const config = {
      ...createDefaultDesignConfig(MOCK_SETTINGS, undefined),
      designVersion: 2 as const,
      layout: 'grid' as const,
      imageSpacing: 'airy' as const,
      imageSpacingPx: 48,
    };

    const mobile320 = resolveEffectiveLayoutSettings(config, MOCK_THEME, 320);
    const mobile390 = resolveEffectiveLayoutSettings(config, MOCK_THEME, 390);
    const desktop1440 = resolveEffectiveLayoutSettings(config, MOCK_THEME, 1440);

    assert.ok(mobile320.gapPx <= 16, `Expected 320px gap <= 16px, got ${mobile320.gapPx}`);
    assert.ok(mobile390.gapPx <= 16, `Expected 390px gap <= 16px, got ${mobile390.gapPx}`);
    assert.ok(desktop1440.gapPx > 16, `Expected desktop gap > 16px, got ${desktop1440.gapPx}`);
    assert.ok(mobile320.innerWidthPx <= 320);
  });
});
