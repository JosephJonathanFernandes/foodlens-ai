/**
 * Upstash Redis CacheStore for serverless Next.js (Vercel / Lambda).
 *
 * The adapter stays zero-dependency: instead of importing @upstash/redis here,
 * we accept any client that satisfies this small structural interface. In your
 * app you create the client once and pass it in:
 *
 *   import { Redis } from "@upstash/redis";
 *   import { UpstashCacheStore } from "@/lib/food/cache-upstash";
 *   const cache = new UpstashCacheStore(Redis.fromEnv());
 *
 * This mirrors the MemoryTtlCache API and enforces the same 24h ceiling.
 */
import { MAX_CACHE_TTL_MS } from './cache';
import type { CacheStore } from './types';

/** Minimal structural shape of @upstash/redis (or any Redis JSON client). */
export interface UpstashRedisLike {
  get<T = unknown>(key: string): Promise<T | null>;
  set(
    key: string,
    value: unknown,
    opts?: { px?: number; ex?: number }
  ): Promise<unknown>;
}

export class UpstashCacheStore implements CacheStore {
  private readonly redis: UpstashRedisLike;
  private readonly prefix: string;

  constructor(redis: UpstashRedisLike, prefix = 'foodlens:food:') {
    this.redis = redis;
    this.prefix = prefix;
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const raw = await this.redis.get<T | string>(this.prefix + key);
      if (raw === null || raw === undefined) return null;
      // Upstash auto-deserializes JSON; if it returns a string, parse it.
      if (typeof raw === 'string') {
        try {
          return JSON.parse(raw) as T;
        } catch {
          return raw as unknown as T;
        }
      }
      return raw as T;
    } catch {
      return null;
    }
  }

  async set<T>(key: string, value: T, ttlMs: number): Promise<void> {
    // Enforce the same 24h hard ceiling as the in-memory cache.
    const px = Math.max(1_000, Math.min(ttlMs, MAX_CACHE_TTL_MS));
    try {
      await this.redis.set(this.prefix + key, JSON.stringify(value), { px });
    } catch {
      // Never let a cache failure break a lookup.
    }
  }
}
