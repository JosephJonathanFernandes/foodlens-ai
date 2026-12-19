/**
 * Bounded in-memory TTL cache with a hard 24-hour ceiling.
 *
 * Implements the async `CacheStore` interface so it can be swapped for
 * Upstash Redis (see cache-upstash.ts) without touching the adapter.
 */
import type { CacheStore } from './types';

export const MAX_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours hard ceiling

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export class MemoryTtlCache implements CacheStore {
  private store = new Map<string, CacheEntry<unknown>>();
  private readonly maxEntries: number;

  constructor(maxEntries = 1_000) {
    this.maxEntries = maxEntries;
  }

  async get<T>(key: string): Promise<T | null> {
    const entry = this.store.get(key);
    if (!entry) return null;

    if (Date.now() >= entry.expiresAt) {
      this.store.delete(key);
      return null;
    }

    // Refresh insertion order for simple LRU eviction
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value as T;
  }

  async set<T>(key: string, value: T, ttlMs: number): Promise<void> {
    const clampedTtl = Math.max(1_000, Math.min(ttlMs, MAX_CACHE_TTL_MS));

    if (this.store.size >= this.maxEntries && !this.store.has(key)) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }

    this.store.set(key, {
      value,
      expiresAt: Date.now() + clampedTtl,
    });
  }
}
