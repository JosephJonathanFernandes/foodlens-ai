/**
 * Shared, provider-agnostic types for the food catalog.
 *
 * Both NutriGraphAPI and Open Food Facts are normalized into these shapes so
 * vendor-specific fields never leak into the UI. Each product carries the
 * attribution string required by its source.
 */

export type FoodSource = 'nutrigraph' | 'openfoodfacts';

export interface NutritionPer100g {
  energyKcal: number | null;
  proteinG: number | null;
  carbsG: number | null;
  sugarsG: number | null;
  fatG: number | null;
  saturatedFatG: number | null;
  fiberG: number | null;
  sodiumMg: number | null;
}

export interface FoodProduct {
  barcode: string;
  name: string;
  brand: string | null;
  category: string | null;
  imageUrl: string | null;
  ingredientsText: string | null;
  nutritionPer100g: NutritionPer100g;
  scores: {
    nutriScore: string | null; // "A" - "E"
    novaGroup: number | null; // 1 - 4
    ecoScore: string | null; // "A" - "E"
  };
  dietaryFlags: {
    vegan: boolean | null;
    vegetarian: boolean | null;
    glutenFree: boolean | null;
  };
  /**
   * Manufacturer-stated / on-pack allergens only.
   * AI-inferred or cross-contamination flags live in `inferredAllergens`.
   */
  allergens: string[];
  /** AI-inferred or cross-contamination allergen flags (never treated as confirmed). */
  inferredAllergens: string[];
  safetyFlags: {
    carcinogenic: boolean | null;
    activeRecall: boolean | null;
  };
  source: FoodSource;
  attribution: {
    text: string;
    url: string;
  };
  fetchedAt: string;
}

export interface FoodSearchHit {
  barcode: string;
  name: string;
  brand: string | null;
  category: string | null;
  imageUrl: string | null;
  nutriScore: string | null;
  source: FoodSource;
}

export interface FoodSearchResponse {
  query: string;
  totalItems: number;
  results: FoodSearchHit[];
  source: FoodSource;
  attribution: {
    text: string;
    url: string;
  };
}

export interface Attribution {
  text: string;
  url: string;
}

/** Pluggable cache (in-memory by default, Upstash Redis for serverless). */
export interface CacheStore {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlMs: number): Promise<void>;
}
