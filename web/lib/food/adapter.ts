/**
 * FoodCatalogAdapter: NutriGraphAPI primary, Open Food Facts fallback.
 *
 * - 24h TTL cache (hard ceiling) around successful lookups
 * - barcode normalization + GTIN variants
 * - transparent fallback on 404 / 429 / 5xx / timeout / network error
 * - preserves the stated vs inferred allergen distinction
 *
 * Open Food Facts uses the v2 product endpoint and the Search-a-licious
 * endpoint (search.openfoodfacts.org) - NOT the deprecated /cgi/search.pl.
 */
import { canonicalBarcode, normalizeBarcode } from './barcode';
import { MAX_CACHE_TTL_MS, MemoryTtlCache } from './cache';
import type {
  Attribution,
  CacheStore,
  FoodProduct,
  FoodSearchHit,
  FoodSearchResponse,
} from './types';

const NUTRIGRAPH_BASE = 'https://api.nutrigraphapi.com/v1';
const OFF_PRODUCT_BASE = 'https://world.openfoodfacts.org/api/v2/product';
const OFF_SEARCH_BASE = 'https://search.openfoodfacts.org/search';

const NUTRIGRAPH_ATTRIBUTION: Attribution = {
  text: 'Data by NutriGraphAPI',
  url: 'https://www.nutrigraphapi.com',
};

const OFF_ATTRIBUTION: Attribution = {
  text: 'Data by Open Food Facts (ODbL)',
  url: 'https://world.openfoodfacts.org',
};

export interface FoodAdapterOptions {
  /** Server-only NutriGraphAPI key. Omit to run OFF-only. */
  nutriGraphApiKey?: string;
  /** Required by Open Food Facts so automated traffic is not blocked. */
  openFoodFactsUserAgent: string;
  /** Optional shared cache (e.g., Upstash Redis). Defaults to in-memory. */
  cache?: CacheStore;
  /** Cache TTL in ms (automatically capped at 24h). */
  ttlMs?: number;
  /** Per-provider HTTP timeout in ms. */
  timeoutMs?: number;
}

export class FoodCatalogAdapter {
  private readonly apiKey?: string;
  private readonly offUserAgent: string;
  private readonly cache: CacheStore;
  private readonly ttlMs: number;
  private readonly timeoutMs: number;

  constructor(options: FoodAdapterOptions) {
    this.apiKey = options.nutriGraphApiKey?.trim() || undefined;
    this.offUserAgent = options.openFoodFactsUserAgent;
    this.cache = options.cache ?? new MemoryTtlCache();
    this.ttlMs = Math.min(options.ttlMs ?? MAX_CACHE_TTL_MS, MAX_CACHE_TTL_MS);
    this.timeoutMs = options.timeoutMs ?? 5_000;
  }

  /**
   * Look up a packaged product by UPC/EAN barcode.
   * cache -> NutriGraphAPI /v1/fetch -> Open Food Facts v2.
   */
  async fetchByBarcode(rawBarcode: string): Promise<FoodProduct | null> {
    const normalized = normalizeBarcode(rawBarcode);
    if (!normalized.code) {
      return null;
    }

    // Key on UPC-12 (NutriGraph's recommended cache key) so UPC-A/EAN-13 share one entry.
    const cacheKey = `food:barcode:${canonicalBarcode(normalized.code) || normalized.code}`;
    const cached = await this.cache.get<FoodProduct>(cacheKey);
    if (cached) {
      return cached;
    }

    // 1. Primary: NutriGraphAPI
    if (this.apiKey) {
      const ngProduct = await this.fetchFromNutriGraph(normalized.code);
      if (ngProduct) {
        await this.cache.set(cacheKey, ngProduct, this.ttlMs);
        return ngProduct;
      }
    }

    // 2. Fallback: Open Food Facts (try UPC-A / EAN-13 variants)
    for (const variant of normalized.variants) {
      const offProduct = await this.fetchFromOpenFoodFacts(variant);
      if (offProduct) {
        await this.cache.set(cacheKey, offProduct, this.ttlMs);
        return offProduct;
      }
    }

    return null;
  }

  /**
   * Search packaged products by name.
   * cache -> NutriGraphAPI /v1/search -> Open Food Facts Search-a-licious.
   */
  async searchProducts(rawQuery: string, limit = 15): Promise<FoodSearchResponse> {
    const query = rawQuery.trim().replace(/\s+/g, ' ');
    if (!query) {
      return {
        query: '',
        totalItems: 0,
        results: [],
        source: this.apiKey ? 'nutrigraph' : 'openfoodfacts',
        attribution: this.apiKey ? NUTRIGRAPH_ATTRIBUTION : OFF_ATTRIBUTION,
      };
    }

    const clampedLimit = Math.max(1, Math.min(limit, 50));
    const cacheKey = `food:search:${query.toLowerCase()}:${clampedLimit}`;
    const cached = await this.cache.get<FoodSearchResponse>(cacheKey);
    if (cached) {
      return cached;
    }

    // 1. Primary: NutriGraphAPI
    if (this.apiKey) {
      const ngResult = await this.searchNutriGraph(query, clampedLimit);
      if (ngResult && ngResult.results.length > 0) {
        await this.cache.set(cacheKey, ngResult, this.ttlMs);
        return ngResult;
      }
    }

    // 2. Fallback: Open Food Facts (Search-a-licious)
    const offResult = await this.searchOpenFoodFacts(query, clampedLimit);
    if (offResult.results.length > 0) {
      await this.cache.set(cacheKey, offResult, this.ttlMs);
    }
    return offResult;
  }

  // ---------------------------------------------------------------------------
  // NutriGraphAPI
  // ---------------------------------------------------------------------------

  private async fetchFromNutriGraph(barcode: string): Promise<FoodProduct | null> {
    try {
      const url = new URL(`${NUTRIGRAPH_BASE}/fetch`);
      url.searchParams.set('barcode', barcode);

      const res = await fetch(url, {
        headers: {
          'X-API-Key': this.apiKey!,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(this.timeoutMs),
        cache: 'no-store',
      });

      // 404 (not in catalog), 429 (quota), 5xx -> fall back cleanly
      if (!res.ok) return null;

      const payload = (await res.json()) as Record<string, unknown>;
      return mapNutriGraphProduct(barcode, payload);
    } catch {
      return null;
    }
  }

  private async searchNutriGraph(query: string, limit: number): Promise<FoodSearchResponse | null> {
    try {
      const url = new URL(`${NUTRIGRAPH_BASE}/search`);
      url.searchParams.set('q', query);

      const res = await fetch(url, {
        headers: {
          'X-API-Key': this.apiKey!,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(this.timeoutMs),
        cache: 'no-store',
      });

      if (!res.ok) return null;

      const data = (await res.json()) as {
        total_items?: number;
        results?: Array<{
          barcode?: string;
          name?: string;
          brand?: string | null;
          image_url?: string | null;
          nutriscore_grade?: string | null;
          category?: string | null;
        }>;
      };

      const results: FoodSearchHit[] = (data.results ?? [])
        .slice(0, limit)
        .filter((item) => Boolean(item.barcode && item.name))
        .map((item) => ({
          barcode: String(item.barcode),
          name: String(item.name),
          brand: item.brand ?? null,
          category: item.category ?? null,
          imageUrl: item.image_url ?? null,
          nutriScore: item.nutriscore_grade ? item.nutriscore_grade.toUpperCase() : null,
          source: 'nutrigraph',
        }));

      return {
        query,
        totalItems: data.total_items ?? results.length,
        results,
        source: 'nutrigraph',
        attribution: NUTRIGRAPH_ATTRIBUTION,
      };
    } catch {
      return null;
    }
  }

  // ---------------------------------------------------------------------------
  // Open Food Facts
  // ---------------------------------------------------------------------------

  private async fetchFromOpenFoodFacts(barcode: string): Promise<FoodProduct | null> {
    try {
      const fields = [
        'code',
        'product_name',
        'brands',
        'categories',
        'image_front_url',
        'ingredients_text',
        'nutriments',
        'nutriscore_grade',
        'nova_group',
        'ecoscore_grade',
        'allergens_tags',
        'ingredients_analysis_tags',
        'labels_tags',
      ].join(',');

      const url = `${OFF_PRODUCT_BASE}/${encodeURIComponent(barcode)}.json?fields=${fields}`;

      const res = await fetch(url, {
        headers: {
          'User-Agent': this.offUserAgent,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(this.timeoutMs),
        cache: 'no-store',
      });

      if (!res.ok) return null;

      const data = (await res.json()) as {
        status?: number;
        code?: string;
        product?: Record<string, unknown>;
      };

      if (data.status !== 1 || !data.product) return null;

      return mapOpenFoodFactsProduct(data.code ?? barcode, data.product);
    } catch {
      return null;
    }
  }

  private async searchOpenFoodFacts(query: string, limit: number): Promise<FoodSearchResponse> {
    const empty: FoodSearchResponse = {
      query,
      totalItems: 0,
      results: [],
      source: 'openfoodfacts',
      attribution: OFF_ATTRIBUTION,
    };
    try {
      const url = new URL(OFF_SEARCH_BASE);
      url.searchParams.set('q', query);
      url.searchParams.set('page_size', String(limit));
      url.searchParams.set(
        'fields',
        'code,product_name,brands,categories,image_front_small_url,nutriscore_grade'
      );

      const res = await fetch(url, {
        headers: {
          'User-Agent': this.offUserAgent,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(this.timeoutMs),
        cache: 'no-store',
      });

      if (!res.ok) return empty;

      const data = (await res.json()) as {
        count?: number;
        hits?: Array<{
          code?: string;
          product_name?: string;
          brands?: string | string[];
          categories?: string | string[];
          image_front_small_url?: string;
          nutriscore_grade?: string;
        }>;
      };

      const results: FoodSearchHit[] = (data.hits ?? [])
        .filter((hit) => Boolean(hit.code && hit.product_name))
        .map((hit) => ({
          barcode: String(hit.code),
          name: String(hit.product_name),
          brand: Array.isArray(hit.brands) ? (hit.brands[0] ?? null) : (hit.brands ?? null),
          category: Array.isArray(hit.categories)
            ? (hit.categories[0] ?? null)
            : (hit.categories ?? null),
          imageUrl: hit.image_front_small_url ?? null,
          nutriScore:
            hit.nutriscore_grade && /^[a-e]$/i.test(hit.nutriscore_grade)
              ? hit.nutriscore_grade.toUpperCase()
              : null,
          source: 'openfoodfacts',
        }));

      return {
        query,
        totalItems: data.count ?? results.length,
        results,
        source: 'openfoodfacts',
        attribution: OFF_ATTRIBUTION,
      };
    } catch {
      return empty;
    }
  }
}

// -----------------------------------------------------------------------------
// Provider mappers
// -----------------------------------------------------------------------------

function asRecord(val: unknown): Record<string, unknown> {
  return val && typeof val === 'object' ? (val as Record<string, unknown>) : {};
}

function toNum(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const parsed = parseFloat(val);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function toBool(val: unknown): boolean | null {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const lower = val.toLowerCase();
    if (lower === 'yes' || lower === 'true') return true;
    if (lower === 'no' || lower === 'false') return false;
  }
  return null;
}

function normalizeGrade(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const upper = val.trim().toUpperCase();
  return /^[A-E]$/.test(upper) ? upper : null;
}

/**
 * Maps a NutriGraphAPI /v1/fetch response, built against `analysed_data`.
 * Cross-check nutrition sub-keys against the downloaded openapi.json once a
 * live sample is available.
 */
/**
 * Parses a NutriGraph nutrient array ([{ name, value, ... }]) into a
 * name -> value map (lowercased names).
 */
function parseNutrientArray(list: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!Array.isArray(list)) return out;
  for (const entry of list) {
    const rec = asRecord(entry);
    const rawName = rec.name ?? rec.nutrient ?? rec.label ?? rec.nutrientName ?? rec.key;
    const value = toNum(rec.value ?? rec.amount ?? rec.value100g ?? rec.quantity);
    if (rawName === undefined || value === null) continue;
    const key = String(rawName).toLowerCase();
    if (!(key in out)) out[key] = value;
  }
  return out;
}

/** First nutrient value whose name satisfies the predicate. */
function pickNutrient(
  map: Record<string, number>,
  predicate: (name: string) => boolean
): number | null {
  for (const [name, value] of Object.entries(map)) {
    if (predicate(name)) return value;
  }
  return null;
}

/**
 * Maps a NutriGraphAPI /v1/fetch response using the real documented schema:
 *   analysed_data.generalData     -> brandName, category, upc12
 *   analysed_data.additionalInfo  -> nova_group, nutriscore_grade, ecoscore, dietary_preference
 *   analysed_data.nutritionalInformation.{stated,qualified}.macronutrients[]
 *   analysed_data.npiFoodPackagesAllergensIntolerances.*Qualified
 *   analysed_data.food_safety_labels
 */
function mapNutriGraphProduct(
  barcode: string,
  payload: Record<string, unknown>
): FoodProduct | null {
  const analysed = asRecord(payload.analysed_data);
  if (Object.keys(analysed).length === 0) return null;

  const general = asRecord(analysed.generalData);
  const additionalInfo = asRecord(analysed.additionalInfo);
  const dietary = asRecord(additionalInfo.dietary_preference);
  const safety = asRecord(analysed.food_safety_labels);
  const allergensObj = asRecord(analysed.npiFoodPackagesAllergensIntolerances);
  const scraped = asRecord(payload.scraped_data);

  // ---- Nutrition: prefer stated (on-label), fill gaps from qualified ----
  const nutritionalInfo = asRecord(analysed.nutritionalInformation);
  const stated = asRecord(nutritionalInfo.stated);
  const qualified = asRecord(nutritionalInfo.qualified);
  const macros = {
    ...parseNutrientArray(qualified.macronutrients),
    ...parseNutrientArray(stated.macronutrients),
  };

  const name = String(
    analysed.product_name ??
      general.productName ??
      scraped.product_name ??
      scraped.name ??
      general.category ??
      'Unknown Product'
  ).trim();

  // ---- Allergens: Qualified fields only (per docs for safety logic) ----
  const allergenEntries = Object.entries(allergensObj).filter(
    ([key, val]) => key.endsWith('Qualified') && typeof val !== 'object'
  );
  const confirmedAllergens: string[] = [];
  const inferredAllergens: string[] = [];
  for (const [key, val] of allergenEntries) {
    const str = String(val ?? '').toLowerCase();
    if (!str || str.includes('free') || str.startsWith('no')) continue; // absence
    const present =
      val === true || str.includes('yes') || str.includes('contain') || str.includes('present');
    if (!present) continue;
    const allergen = key
      .replace(/Qualified$/, '')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .toLowerCase()
      .trim();
    if (str.includes('may contain') || str.includes('trace') || str.includes('cross')) {
      inferredAllergens.push(allergen);
    } else {
      confirmedAllergens.push(allergen);
    }
  }

  const glutenStatus = String(allergensObj.glutenQualified ?? '').toLowerCase();

  // ---- Ingredients text ----
  let ingredientsText: string | null = null;
  if (typeof analysed.ingredients === 'string') {
    ingredientsText = analysed.ingredients;
  } else if (Array.isArray(analysed.ingredients)) {
    ingredientsText =
      analysed.ingredients
        .map((i) => asRecord(i).name)
        .filter(Boolean)
        .join(', ') || null;
  } else if (typeof scraped.ingredients_text === 'string') {
    ingredientsText = scraped.ingredients_text;
  }

  return {
    barcode: String(payload.gtin_barcode ?? general.upc12 ?? barcode),
    name,
    brand: typeof general.brandName === 'string' ? general.brandName : null,
    category: typeof general.category === 'string' ? general.category : null,
    imageUrl: typeof general.imageUrl === 'string' ? general.imageUrl : null,
    ingredientsText,
    nutritionPer100g: {
      energyKcal: pickNutrient(macros, (n) => n.includes('energy') || n.includes('calorie')),
      proteinG: pickNutrient(macros, (n) => n.includes('protein')),
      carbsG: pickNutrient(macros, (n) => n.includes('carb') && !n.includes('sugar')),
      sugarsG: pickNutrient(macros, (n) => n.includes('sugar') && !n.includes('added')),
      fatG: pickNutrient(
        macros,
        (n) =>
          (n === 'fat' || n.includes('total fat') || n.includes('fat')) &&
          !n.includes('saturat') &&
          !n.includes('trans')
      ),
      saturatedFatG: pickNutrient(macros, (n) => n.includes('saturat')),
      fiberG: pickNutrient(macros, (n) => n.includes('fiber') || n.includes('fibre')),
      sodiumMg: pickNutrient(macros, (n) => n.includes('sodium')),
    },
    scores: {
      nutriScore: normalizeGrade(additionalInfo.nutriscore_grade ?? analysed.nutriscore_grade),
      novaGroup: toNum(additionalInfo.nova_group ?? analysed.nova_group),
      ecoScore: normalizeGrade(additionalInfo.ecoscore ?? analysed.ecoscore),
    },
    dietaryFlags: {
      vegan: toBool(dietary.Vegan),
      vegetarian: toBool(dietary.Vegetarian),
      glutenFree: glutenStatus ? glutenStatus.includes('free') || glutenStatus === 'no' : null,
    },
    allergens: confirmedAllergens,
    inferredAllergens,
    safetyFlags: {
      carcinogenic: toBool(safety.Carcinogenic),
      activeRecall: toBool(safety.ProductRecalls),
    },
    source: 'nutrigraph',
    attribution: NUTRIGRAPH_ATTRIBUTION,
    fetchedAt: new Date().toISOString(),
  };
}

function mapOpenFoodFactsProduct(
  barcode: string,
  product: Record<string, unknown>
): FoodProduct {
  const nutriments = asRecord(product.nutriments);
  const analysisTags = Array.isArray(product.ingredients_analysis_tags)
    ? (product.ingredients_analysis_tags as string[])
    : [];
  const labelTags = Array.isArray(product.labels_tags)
    ? (product.labels_tags as string[])
    : [];
  const allergenTags = Array.isArray(product.allergens_tags)
    ? (product.allergens_tags as string[])
    : [];

  const sodiumG = toNum(nutriments.sodium_100g);

  return {
    barcode,
    name: String(product.product_name ?? 'Unknown Product').trim(),
    brand: typeof product.brands === 'string' ? product.brands : null,
    category:
      typeof product.categories === 'string'
        ? product.categories.split(',')[0]?.trim() || null
        : null,
    imageUrl: typeof product.image_front_url === 'string' ? product.image_front_url : null,
    ingredientsText:
      typeof product.ingredients_text === 'string' ? product.ingredients_text : null,
    nutritionPer100g: {
      energyKcal: toNum(nutriments['energy-kcal_100g']),
      proteinG: toNum(nutriments.proteins_100g),
      carbsG: toNum(nutriments.carbohydrates_100g),
      sugarsG: toNum(nutriments.sugars_100g),
      fatG: toNum(nutriments.fat_100g),
      saturatedFatG: toNum(nutriments['saturated-fat_100g']),
      fiberG: toNum(nutriments.fiber_100g),
      sodiumMg: sodiumG !== null ? Math.round(sodiumG * 1000) : null,
    },
    scores: {
      nutriScore: normalizeGrade(product.nutriscore_grade),
      novaGroup: toNum(product.nova_group),
      ecoScore: normalizeGrade(product.ecoscore_grade),
    },
    dietaryFlags: {
      vegan: analysisTags.includes('en:vegan')
        ? true
        : analysisTags.includes('en:non-vegan')
          ? false
          : null,
      vegetarian: analysisTags.includes('en:vegetarian')
        ? true
        : analysisTags.includes('en:non-vegetarian')
          ? false
          : null,
      glutenFree: labelTags.includes('en:gluten-free') ? true : null,
    },
    allergens: allergenTags.map((tag) => tag.replace(/^[a-z]{2}:/, '')),
    inferredAllergens: [],
    safetyFlags: {
      carcinogenic: null,
      activeRecall: null,
    },
    source: 'openfoodfacts',
    attribution: OFF_ATTRIBUTION,
    fetchedAt: new Date().toISOString(),
  };
}
