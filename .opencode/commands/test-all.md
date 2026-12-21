---
description: Run every test suite across backend, mobile and web
---

Run the full FoodLens AI test sweep and summarize the results.

1. Backend unit suites (from `backend/`):
   `python tests/test_services.py`, `test_nova.py`, `test_dates.py`, `test_nutrigraph.py`
2. Start the API (`python -m uvicorn app.main:app --host 0.0.0.0 --port 8000`) and, in the same
   shell, run `python tests/test_endpoints.py`, `test_report_translate.py`, `test_full_e2e.py`.
3. Mobile (from `mobile/`): `npx tsc --noEmit`, `npm test`
4. Web (from `web/`): `npm run typecheck`, `npm test`

Output a table: suite -> passed/failed. Quote only failing assertions.

Extra context: $ARGUMENTS
