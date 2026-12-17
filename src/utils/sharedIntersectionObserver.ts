/**
 * Shared IntersectionObserver registry for gallery tiles & story blocks.
 *
 * Replaces per-tile IntersectionObserver + per-tile setTimeout instances
 * with a single pooled observer per (scrollRoot, rootMargin, threshold)
 * tuple and a single coalesced safety timer. Scales cleanly to 2,000+ photos
 * without leaking observers or timers.
 */

export interface ObserveOnceOptions {
  root?: Element | null;
  rootMargin?: string;
  threshold?: number;
  /** Optional safety fallback ms in case an observer callback never fires (e.g. headless/offscreen quirks). */
  safetyTimeoutMs?: number;
}

interface ObserverPoolEntry {
  observer: IntersectionObserver;
  callbacks: Map<Element, Set<() => void>>;
}

interface SafetyItem {
  dueAt: number;
  callback: () => void;
}

export interface SharedObserverRegistry {
  observeOnce: (
    element: Element,
    onIntersect: () => void,
    options?: ObserveOnceOptions,
  ) => () => void;
  getActiveObserverCount: () => number;
  getObservedElementCount: () => number;
}

export function createSharedObserverRegistry(
  ObserverCtor: typeof IntersectionObserver | undefined =
    typeof IntersectionObserver !== 'undefined' ? IntersectionObserver : undefined,
): SharedObserverRegistry {
  const viewportPools = new Map<string, ObserverPoolEntry>();
  const rootPools = new WeakMap<Element, Map<string, ObserverPoolEntry>>();
  const activePoolSet = new Set<ObserverPoolEntry>();

  // Coalesced safety sweep avoids spawning hundreds of independent setTimeout handles
  const safetyItems = new Set<SafetyItem>();
  let safetyTimer: ReturnType<typeof setTimeout> | null = null;

  const scheduleSafetyTick = () => {
    if (safetyTimer !== null) {
      clearTimeout(safetyTimer);
      safetyTimer = null;
    }
    if (safetyItems.size === 0) return;

    const now = Date.now();
    let earliest = Infinity;
    for (const item of safetyItems) {
      if (item.dueAt < earliest) earliest = item.dueAt;
    }
    const waitMs = Math.max(16, earliest - now);
    safetyTimer = setTimeout(() => {
      safetyTimer = null;
      const tickNow = Date.now();
      const due: SafetyItem[] = [];
      for (const item of safetyItems) {
        if (item.dueAt <= tickNow + 16) {
          due.push(item);
        }
      }
      for (const item of due) {
        safetyItems.delete(item);
        item.callback();
      }
      scheduleSafetyTick();
    }, waitMs);
  };

  const getMapForRoot = (root: Element | null): Map<string, ObserverPoolEntry> => {
    if (!root) return viewportPools;
    let map = rootPools.get(root);
    if (!map) {
      map = new Map<string, ObserverPoolEntry>();
      rootPools.set(root, map);
    }
    return map;
  };

  const getOrCreatePool = (
    root: Element | null,
    rootMargin: string,
    threshold: number,
  ): ObserverPoolEntry | null => {
    if (!ObserverCtor) return null;
    const key = `${rootMargin}|${threshold}`;
    const map = getMapForRoot(root);
    const existing = map.get(key);
    if (existing) return existing;

    const callbacks = new Map<Element, Set<() => void>>();
    const observer = new ObserverCtor(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const target = entry.target;
          const set = callbacks.get(target);
          if (!set) continue;
          const toRun = Array.from(set);
          callbacks.delete(target);
          observer.unobserve(target);
          for (const fn of toRun) {
            fn();
          }
        }
        if (callbacks.size === 0) {
          observer.disconnect();
          map.delete(key);
          activePoolSet.delete(poolEntry);
        }
      },
      {
        root,
        rootMargin,
        threshold,
      },
    );

    const poolEntry: ObserverPoolEntry = { observer, callbacks };
    map.set(key, poolEntry);
    activePoolSet.add(poolEntry);
    return poolEntry;
  };

  const observeOnce = (
    element: Element,
    onIntersect: () => void,
    options: ObserveOnceOptions = {},
  ): (() => void) => {
    const root = options.root ?? null;
    const rootMargin = options.rootMargin ?? '60px 0px';
    const threshold = options.threshold ?? 0.04;
    const pool = getOrCreatePool(root, rootMargin, threshold);

    if (!pool) {
      onIntersect();
      return () => {};
    }

    let settled = false;
    let safetyEntry: SafetyItem | null = null;

    const cleanup = () => {
      if (safetyEntry) {
        safetyItems.delete(safetyEntry);
        safetyEntry = null;
        if (safetyItems.size === 0 && safetyTimer !== null) {
          clearTimeout(safetyTimer);
          safetyTimer = null;
        }
      }
      const set = pool.callbacks.get(element);
      if (set) {
        set.delete(trigger);
        if (set.size === 0) {
          pool.callbacks.delete(element);
          pool.observer.unobserve(element);
        }
      }
      if (pool.callbacks.size === 0) {
        pool.observer.disconnect();
        const key = `${rootMargin}|${threshold}`;
        getMapForRoot(root).delete(key);
        activePoolSet.delete(pool);
      }
    };

    const trigger = () => {
      if (settled) return;
      settled = true;
      cleanup();
      onIntersect();
    };

    let set = pool.callbacks.get(element);
    if (!set) {
      set = new Set();
      pool.callbacks.set(element, set);
      pool.observer.observe(element);
    }
    set.add(trigger);

    if (typeof options.safetyTimeoutMs === 'number' && options.safetyTimeoutMs > 0) {
      safetyEntry = {
        dueAt: Date.now() + options.safetyTimeoutMs,
        callback: trigger,
      };
      safetyItems.add(safetyEntry);
      scheduleSafetyTick();
    }

    return cleanup;
  };

  return {
    observeOnce,
    getActiveObserverCount: () => activePoolSet.size,
    getObservedElementCount: () => {
      let total = 0;
      for (const pool of activePoolSet) {
        total += pool.callbacks.size;
      }
      return total;
    },
  };
}

export const sharedGalleryObserver = createSharedObserverRegistry();
