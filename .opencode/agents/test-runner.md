---
description: Runs the FoodLens AI test suites and summarizes results
mode: subagent
---

Run the project test suites and report a compact pass/fail table.

Backend (from `backend/`):
- Unit: `python tests/test_services.py`, `test_nova.py`, `test_dates.py`, `test_nutrigraph.py`
- With the API running on port 8000: `python tests/test_endpoints.py`, `test_report_translate.py`,
  `test_full_e2e.py`

Mobile (from `mobile/`): `npx tsc --noEmit`, `npm test`
Web (from `web/`): `npm run typecheck`, `npm test`

Quote only failing assertions. Do not change source code to make tests pass.
