---
name: foodlens-barcode-provider
description: Work with the barcode provider chain (local DB -> NutriGraphAPI -> Open Food Facts) in the Python backend or the TypeScript web adapter. Use when adding or replacing a provider, debugging lookup results, or touching NutriGraph/Open Food Facts mapping.
---

# Barcode Provider Chain

## Architecture
`GET /api/product/lookup/{barcode}` (backend) tries, in order:
1. local `products` table
2. NutriGraphAPI - only if `NUTRIGRAPH_ENABLED=true` and `NUTRIGRAPH_API_KEY` is set
3. Open Food Facts

Every provider failure (404 / 429 / 5xx / timeout) falls through to the next. Responses carry
`source`, and NutriGraph results include `attribution: "Data by NutriGraphAPI"`.

The TypeScript equivalent is `web/lib/food/adapter.ts` (`FoodCatalogAdapter`).

## Configuration (`backend/.env`)
```
NUTRIGRAPH_ENABLED=false
NUTRIGRAPH_API_KEY=
NUTRIGRAPH_BASE_URL=https://api.nutrigraphapi.com
NUTRIGRAPH_CACHE_TTL_HOURS=24
```

## Real NutriGraph schema (v1.0 - checked against the live docs)
- brand: `analysed_data.generalData.brandName`
- nutrition: `analysed_data.nutritionalInformation.{stated,qualified}.macronutrients[]`
- allergens: `analysed_data.npiFoodPackagesAllergensIntolerances.*Qualified`
- nova: `analysed_data.additionalInfo.nova_group` (a string)
- Cache keyed on UPC-12, 24h ceiling.

## Steps to add a provider
1. Implement `fetch_product`/`search` returning a normalized dict (or None on failure).
2. Insert it into the chain in `backend/app/api/v1/endpoints/product.py`.
3. Unit-test with a mocked `_http_get` in `backend/tests/test_nutrigraph.py` - no live calls.
