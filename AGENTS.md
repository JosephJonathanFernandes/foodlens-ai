# AGENTS.md

FoodLens AI - a multilingual food-label scanner/simplifier. Monorepo with three packages:

- `mobile/` - Expo SDK 58 + React Native + TypeScript + Expo Router (the app)
- `backend/` - FastAPI + SQLAlchemy + SQLite + EasyOCR (Python)
- `web/` - zero-dependency TypeScript adapter for NutriGraphAPI + Open Food Facts (Next.js App Router compatible)
- `docs/` - architecture, API, setup and NutriGraph integration notes

## Commands

### Backend (`backend/`)
```powershell
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000   # API + docs at /docs
pytest tests/                                              # all tests (incl. server-dependent suites)
python run_tests.py                                        # runner: service + endpoint suites
python tests/test_services.py                              # one suite
```
`test_endpoints.py`, `test_report_translate.py`, `test_full_e2e.py` require the server on port 8000.

### Mobile (`mobile/`)
```powershell
npm install --legacy-peer-deps   # peer conflict with react-dom; always use this flag
npx tsc --noEmit                # typecheck
npm test                        # jest
npx expo start                  # dev server (Expo Go / emulator)
npx expo-doctor                 # dependency/config health
```
No lint script is configured.

### Web (`web/`)
```powershell
npm install
npm run typecheck               # tsc --noEmit
npm test                        # vitest run
```

## Architecture

Scan pipeline: image upload -> OpenCV preprocessing -> EasyOCR -> text extraction ->
ingredient/nutrition/allergen/claim parsing -> knowledge-base match -> report -> translation.
Orchestration is in `backend/app/api/v1/endpoints/scan.py`; logic lives in `backend/services/`.

Barcode lookup chain (`GET /api/product/lookup/{barcode}`):
local DB -> NutriGraphAPI (optional) -> Open Food Facts.

Key services (`backend/services/`): OCR, preprocessing, text extraction, ingredient, nutrition,
allergen, claims, report, translation, barcode providers (NutriGraph / Open Food Facts), NOVA,
label compliance, dates, personalization, diary, pantry, shopping.

## Critical invariants

- **Never commit secrets.** Keys live in `backend/.env` (gitignored); only `.env.example` is committed.
  The mobile app never holds a provider key - it talks to the backend only.
- **Never invent label data.** If OCR did not read it, report it as unavailable. No made-up
  ingredients, nutrition, or dates.
- **Distinguish stated vs inferred.** On-pack allergens are separate from AI-inferred /
  cross-contamination flags. NOVA/processing level is not a health score.
- **Preserve raw OCR text**; unclassified text goes to "Other package information".
- **Services must not import `app.*` at module top level** (circular import) - import `settings`
  lazily inside functions/constructors.
- **New SQLite columns need `ensure_schema()`** in `backend/database/session.py`; `create_all`
  will not alter existing tables.
- **Static FastAPI routes before `/{param}` routes** (e.g. `/products/search` before
  `/products/{id}`) or the param route captures them.
- **Mobile screens use `useThemedStyles(baseStyles)`** for dark mode.

## Environment notes

- Windows + PowerShell: `&&`/`||` are invalid - use `;` and separate commands. No `head`/`tail`/`grep`.
- Keep the API server and the tests in the SAME shell call (background servers are torn down
  between calls): start uvicorn, sleep, run tests, then stop python.
- No CI is configured - run the suites locally before pushing.
- Python is 3.14 here: versions are loosely pinned for wheel availability; `paddleocr` is not
  installable, EasyOCR is. `pydantic-core` needs a recent version.
- `expo-status-bar` `StatusBar` accepts only `style` (no `backgroundColor`).
- Backend state lives in `backend/foodlens.db` and `backend/uploads/` (both gitignored).
