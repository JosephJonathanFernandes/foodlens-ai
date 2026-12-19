import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_CACHE_TTL_MS, MemoryTtlCache } from '../lib/food/cache';

describe('MemoryTtlCache', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('stores and retrieves values', async () => {
    const cache = new MemoryTtlCache();
    await cache.set('k', { a: 1 }, 60_000);
    expect(await cache.get('k')).toEqual({ a: 1 });
  });

  it('returns null for missing keys', async () => {
    const cache = new MemoryTtlCache();
    expect(await cache.get('missing')).toBeNull();
  });

  it('expires entries after their TTL', async () => {
    const cache = new MemoryTtlCache();
    await cache.set('k', 'v', 5_000);
    vi.advanceTimersByTime(4_999);
    expect(await cache.get('k')).toBe('v');
    vi.advanceTimersByTime(2);
    expect(await cache.get('k')).toBeNull();
  });

  it('clamps TTL to the 24h ceiling', async () => {
    const cache = new MemoryTtlCache();
    // Request 10 days; should be clamped to 24h.
    await cache.set('k', 'v', 10 * 24 * 60 * 60 * 1000);
    vi.advanceTimersByTime(MAX_CACHE_TTL_MS - 1);
    expect(await cache.get('k')).toBe('v');
    vi.advanceTimersByTime(2);
    expect(await cache.get('k')).toBeNull();
  });

  it('enforces a minimum TTL so ttl=0 still stores briefly', async () => {
    const cache = new MemoryTtlCache();
    await cache.set('k', 'v', 0);
    expect(await cache.get('k')).toBe('v');
  });

  it('evicts the least-recently-used entry when full', async () => {
    const cache = new MemoryTtlCache(2);
    await cache.set('a', 1, 60_000);
    await cache.set('b', 2, 60_000);
    // Touch 'a' so 'b' becomes least-recently-used.
    await cache.get('a');
    await cache.set('c', 3, 60_000);

    expect(await cache.get('a')).toBe(1);
    expect(await cache.get('b')).toBeNull();
    expect(await cache.get('c')).toBe(3);
  });
});
