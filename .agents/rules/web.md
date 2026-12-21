---
trigger: glob
globs: web/**/*.{ts,tsx}
---

# Web adapter rules (TypeScript)

- `web/lib/food/` stays zero-dependency (no runtime deps). Optional integrations (Upstash) use
  dependency injection with structural types.
- Keep provider-specific fields out of UI types - normalize inside the `adapter.ts` mappers.
- Preserve stated vs inferred allergens (`allergens` vs `inferredAllergens`).
- Cache TTL is capped at 24h (`MAX_CACHE_TTL_MS`); key barcode caches on UPC-12.
- Unit tests must mock `fetch` - never make live API calls from `__tests__/`.
- Verify with `npm run typecheck` and `npm test`.
