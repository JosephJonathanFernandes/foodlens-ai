---
name: foodlens-test-suite
description: Run and interpret the FoodLens AI test suites across backend (pytest), mobile (jest) and web (vitest). Use when verifying a change, before committing, or when a test fails and you need to know which suite and command to run.
---

# FoodLens Test Suite

## When to use
- Before committing or opening a PR
- After changing backend services, mobile screens, or the web adapter
- When a test fails and you need the exact command

## Steps

1. **Backend unit/service suites** (no server needed), from `backend/`:
   ```powershell
   python tests/test_services.py
   python tests/test_nova.py
   python tests/test_dates.py
   python tests/test_nutrigraph.py
   ```
   Each ends with `ALL ... PASSED` or a `Results: N passed, M failed` line. Expect 0 failed.

2. **Endpoint / E2E suites** need the API running. Start it in the SAME shell call as the
   tests (background servers are torn down between shell calls):
   ```powershell
   cd backend
   python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
   ```
   Then run:
   ```powershell
   python tests/test_endpoints.py
   python tests/test_report_translate.py
   python tests/test_full_e2e.py
   ```

3. **Mobile**, from `mobile/`:
   ```powershell
   npx tsc --noEmit
   npm test
   ```

4. **Web**, from `web/`:
   ```powershell
   npm run typecheck
   npm test
   ```

## Gotchas
- `test_full_e2e.py` hits the live Open Food Facts API and runs OCR - it can flake on network.
  Re-run before assuming a code bug.
- The first OCR call downloads EasyOCR models and is slow (~30s).
- `expo-doctor` patch-version drift warnings are expected; only investigate functional failures.
