import { afterEach, describe, expect, it, vi } from 'vitest';
import { FoodCatalogAdapter } from '../lib/food/adapter';
import { MemoryTtlCache } from '../lib/food/cache';

// ---------------------------------------------------------------------------
// Fixtures (shaped like the documented provider payloads)
// ---------------------------------------------------------------------------

// Shaped like the real documented NutriGraphAPI response (docs.html, v1.0).
const NG_FIXTURE = {
  gtin_barcode: '4006381333931',
  scraped_data: { product_name: 'Crunchy Peanut Butter' },
  analysed_data: {
    generalData: {
      upc12: '4006381333931',
      brandName: 'TestBrand',
      category: 'Spreads',
      numberOfIngredients: 3,
    },
    additionalInfo: {
      nova_group: '3',
      nutriscore_grade: 'D',
      ecoscore: 'C',
      dietary_preference: { Vegan: true, Vegetarian: true },
    },
    npiFoodPackagesAllergensIntolerances: {
      peanutsQualified: 'Contains peanuts',
      dairyQualified: 'May contain milk',
      glutenQualified: 'Gluten-free',
    },
    food_safety_labels: { Carcinogenic: false, ProductRecalls: false },
    nutritionalInformation: {
      stated: {
        macronutrients: [
          { name: 'Energy', value: 600 },
          { name: 'Protein', value: 25 },
          { name: 'Carbohydrates', value: 20 },
          { name: 'Sugars', value: 10 },
          { name: 'Fat', value: 50 },
          { name: 'Saturated Fat', value: 8 },
          { name: 'Fiber', value: 6 },
          { name: 'Sodium', value: 400 },
        ],
      },
      qualified: { macronutrients: [], backfillNutrientsProcessed: false },
    },
  },
};

const OFF_FIXTURE = {
  status: 1,
  code: '036000291452',
  product: {
    product_name: 'Off Brand Cereal',
    brands: 'OffCo',
    categories: 'Cereals, Breakfast',
    nutriments: {
      'energy-kcal_100g': 380,
      proteins_100g: 8,
      carbohydrates_100g: 70,
      sugars_100g: 20,
      fat_100g: 5,
      'saturated-fat_100g': 1,
      fiber_100g: 3,
      sodium_100g: 0.3,
    },
    nutriscore_grade: 'b',
    nova_group: 4,
    ecoscore_grade: 'a',
    allergens_tags: ['en:gluten', 'en:milk'],
    ingredients_analysis_tags: ['en:vegetarian'],
    labels_tags: ['en:gluten-free'],
  },
};

const OFF_SEARCH_FIXTURE = {
  count: 2,
  hits: [
    {
      code: '111',
      product_name: 'Item One',
      brands: ['A'],
      categories: ['Cat1'],
      image_front_small_url: 'https://img/1.jpg',
      nutriscore_grade: 'a',
    },
    { code: '222', product_name: 'Item Two' },
  ],
};

// ---------------------------------------------------------------------------
// Fetch mock
// ---------------------------------------------------------------------------

type RouteResult = { status: number; body?: unknown } | 'throw';

function installFetch(route: (url: string) => RouteResult) {
  const fn = vi.fn(async (input: unknown) => {
    const r = route(String(input));
    if (r === 'throw') throw new Error('network error');
    return {
      ok: r.status < 400,
      status: r.status,
      json: async () => r.body,
    } as unknown as Response;
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

function makeAdapter(opts: Partial<ConstructorParameters<typeof FoodCatalogAdapter>[0]> = {}) {
  return new FoodCatalogAdapter({
    openFoodFactsUserAgent: 'Test/1.0',
    cache: new MemoryTtlCache(),
    timeoutMs: 1_000,
    ...opts,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('FoodCatalogAdapter.fetchByBarcode', () => {
  it('maps a NutriGraphAPI product (from analysed_data)', async () => {
    installFetch((url) =>
      url.includes('nutrigraphapi.com') ? { status: 200, body: NG_FIXTURE } : { status: 404 }
    );
    const adapter = makeAdapter({ nutriGraphApiKey: 'ng_test' });
    const p = await adapter.fetchByBarcode('4006381333931');

    expect(p).not.toBeNull();
    expect(p!.source).toBe('nutrigraph');
    expect(p!.name).toBe('Crunchy Peanut Butter');
    expect(p!.attribution.text).toBe('Data by NutriGraphAPI');
    expect(p!.attribution.url).toContain('nutrigraphapi.com');
    expect(p!.nutritionPer100g.energyKcal).toBe(600);
    expect(p!.nutritionPer100g.sodiumMg).toBe(400);
    expect(p!.scores.nutriScore).toBe('D');
    expect(p!.scores.novaGroup).toBe(3);
    expect(p!.scores.ecoScore).toBe('C');
    expect(p!.dietaryFlags.vegan).toBe(true);
    expect(p!.dietaryFlags.vegetarian).toBe(true);
    expect(p!.dietaryFlags.glutenFree).toBe(true);
    expect(p!.safetyFlags.carcinogenic).toBe(false);
    expect(p!.safetyFlags.activeRecall).toBe(false);
  });

  it('keeps on-pack allergens separate from inferred ones', async () => {
    installFetch((url) =>
      url.includes('nutrigraphapi.com') ? { status: 200, body: NG_FIXTURE } : { status: 404 }
    );
    const adapter = makeAdapter({ nutriGraphApiKey: 'ng_test' });
    const p = await adapter.fetchByBarcode('4006381333931');

    expect(p!.allergens).toEqual(['peanuts']);
    expect(p!.inferredAllergens).toEqual(['dairy']);
  });

  it('caches successful lookups (fetch called once for two lookups)', async () => {
    const fetchMock = installFetch((url) =>
      url.includes('nutrigraphapi.com') ? { status: 200, body: NG_FIXTURE } : { status: 404 }
    );
    const adapter = makeAdapter({ nutriGraphApiKey: 'ng_test' });

    await adapter.fetchByBarcode('4006381333931');
    await adapter.fetchByBarcode('4006381333931');

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['404', { status: 404 } as RouteResult],
    ['429 (quota)', { status: 429 } as RouteResult],
    ['500', { status: 500 } as RouteResult],
    ['network error', 'throw' as RouteResult],
  ])('falls back to Open Food Facts on %s', async (_label, ngResult) => {
    installFetch((url) => {
      if (url.includes('nutrigraphapi.com')) return ngResult;
      if (url.includes('/api/v2/product/')) return { status: 200, body: OFF_FIXTURE };
      return { status: 404 };
    });
    const adapter = makeAdapter({ nutriGraphApiKey: 'ng_test' });
    const p = await adapter.fetchByBarcode('036000291452');

    expect(p).not.toBeNull();
    expect(p!.source).toBe('openfoodfacts');
    expect(p!.name).toBe('Off Brand Cereal');
    expect(p!.attribution.text).toContain('Open Food Facts');
    expect(p!.nutritionPer100g.sodiumMg).toBe(300);
    expect(p!.allergens).toEqual(['gluten', 'milk']);
  });

  it('tries the EAN-13 variant when the UPC-A lookup misses', async () => {
    installFetch((url) => {
      if (url.includes('/0036000291452.json')) return { status: 200, body: OFF_FIXTURE };
      return { status: 404 };
    });
    const adapter = makeAdapter(); // no NutriGraph key
    const p = await adapter.fetchByBarcode('036000291452');

    expect(p).not.toBeNull();
    expect(p!.source).toBe('openfoodfacts');
  });

  it('returns null when every provider misses', async () => {
    installFetch(() => ({ status: 404 }));
    const adapter = makeAdapter({ nutriGraphApiKey: 'ng_test' });
    expect(await adapter.fetchByBarcode('9999999999999')).toBeNull();
  });
});

describe('FoodCatalogAdapter.searchProducts', () => {
  it('maps NutriGraphAPI search hits', async () => {
    installFetch((url) =>
      url.includes('/v1/search')
        ? {
            status: 200,
            body: {
              total_items: 1,
              results: [{ barcode: '111', name: 'NG Item', brand: 'B', nutriscore_grade: 'a' }],
            },
          }
        : { status: 404 }
    );
    const adapter = makeAdapter({ nutriGraphApiKey: 'ng_test' });
    const res = await adapter.searchProducts('peanut');

    expect(res.source).toBe('nutrigraph');
    expect(res.totalItems).toBe(1);
    expect(res.results[0].name).toBe('NG Item');
    expect(res.results[0].nutriScore).toBe('A');
    expect(res.attribution.text).toBe('Data by NutriGraphAPI');
  });

  it('falls back to Open Food Facts Search-a-licious', async () => {
    installFetch((url) => {
      if (url.includes('nutrigraphapi.com')) return { status: 500 };
      if (url.includes('search.openfoodfacts.org')) return { status: 200, body: OFF_SEARCH_FIXTURE };
      return { status: 404 };
    });
    const adapter = makeAdapter({ nutriGraphApiKey: 'ng_test' });
    const res = await adapter.searchProducts('cereal');

    expect(res.source).toBe('openfoodfacts');
    expect(res.totalItems).toBe(2);
    expect(res.results).toHaveLength(2);
    expect(res.results[0].brand).toBe('A');
    expect(res.attribution.text).toContain('Open Food Facts');
  });

  it('returns an empty response for a blank query', async () => {
    const adapter = makeAdapter();
    const res = await adapter.searchProducts('   ');
    expect(res.results).toEqual([]);
    expect(res.totalItems).toBe(0);
  });

  it('caches search results', async () => {
    const fetchMock = installFetch((url) =>
      url.includes('search.openfoodfacts.org')
        ? { status: 200, body: OFF_SEARCH_FIXTURE }
        : { status: 404 }
    );
    const adapter = makeAdapter();
    await adapter.searchProducts('cereal');
    await adapter.searchProducts('cereal');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
