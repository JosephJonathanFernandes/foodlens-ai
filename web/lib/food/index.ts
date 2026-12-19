import 'server-only';
import { FoodCatalogAdapter } from './adapter';

/**
 * Server-only singleton. Kept on globalThis so Next.js dev hot-reloads do not
 * recreate the adapter (and its in-memory cache). NUTRIGRAPH_API_KEY is read
 * from the server environment only - never bundled for the browser.
 */
const globalForFood = globalThis as unknown as {
  foodCatalog?: FoodCatalogAdapter;
};

export const foodCatalog =
  globalForFood.foodCatalog ??
  new FoodCatalogAdapter({
    nutriGraphApiKey: process.env.NUTRIGRAPH_API_KEY,
    openFoodFactsUserAgent: 'FoodLensAI/1.0 (https://your-app-domain.com)',
  });

if (process.env.NODE_ENV !== 'production') {
  globalForFood.foodCatalog = foodCatalog;
}

export { FoodCatalogAdapter } from './adapter';
export * from './types';
export { normalizeBarcode, isValidGtinCheckDigit } from './barcode';
export { MemoryTtlCache, MAX_CACHE_TTL_MS } from './cache';
export { UpstashCacheStore } from './cache-upstash';
