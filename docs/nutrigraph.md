# NutriGraphAPI integration (optional)

NutriGraphAPI is an **optional** barcode provider. The app works without it
(Open Food Facts is the default free source). It is kept behind an adapter so it
can be swapped out without touching the rest of the app.

## Setup

1. Get a key from `app.nutrigraphapi.com` (Developer tier).
2. Put the key in `backend/.env` (never in the mobile app):
   ```
   NUTRIGRAPH_ENABLED=true
   NUTRIGRAPH_API_KEY=your_key_here
   NUTRIGRAPH_BASE_URL=https://api.nutrigraphapi.com
   NUTRIGRAPH_CACHE_TTL_HOURS=24
   ```
3. Optionally save the published OpenAPI spec to
   `docs/nutrigraph-openapi.json` for reference. It is **not** committed with a
   key; it is only a schema reference.

## How it is used

`GET /api/product/lookup/{barcode}` tries providers in order:

```
local database  ->  NutriGraphAPI (if enabled)  ->  Open Food Facts
```

Every NutriGraph failure (404, 429, 5xx, timeout, network) falls through to the
next provider, so the user always gets a result when any source has the product.

Endpoints used: `GET /v1/fetch?barcode={code}` and `GET /v1/search?q={query}`
(mirrored by our `GET /api/product/search-nutrigraph`).

## Quota protection

A server-side TTL cache (default 24 h, capped at 24 h) prevents repeat scans of
the same barcode from spending the free quota.

## Dual-layer data

The provider distinguishes manufacturer-stated data from AI-inferred data:

| Layer | Field | Meaning |
|-------|-------|---------|
| Stated | `allergens` (from `scraped_data`) | Confirmed on the pack |
| Inferred | `allergens_inferred` / `may_contain` (from `analysed_data`) | AI-inferred or cross-contamination |

The UI shows these separately and never treats an inferred allergen as
confirmed.

## Tests

`backend/tests/test_nutrigraph.py` uses mocked JSON fixtures - no live calls.
