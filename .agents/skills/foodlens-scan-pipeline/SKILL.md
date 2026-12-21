---
name: foodlens-scan-pipeline
description: Understand, extend, or debug the FoodLens scan pipeline (upload -> preprocessing -> OCR -> extraction -> report). Use when changing OCR, ingredient/nutrition parsing, report output, or investigating why a scan produced no or wrong data.
---

# FoodLens Scan Pipeline

## Data flow
`POST /api/scan/upload` (multipart images) then `POST /api/scan/process`.
`backend/app/api/v1/endpoints/scan.py` orchestrates:

1. `preprocessing_service.preprocess(path)` -> processed image + quality (`is_blurry`, blur score)
2. `ocr_service.OCRService().extract_text()` - EasyOCR, reader cached as a singleton
3. `text_extraction_service` -> sections + fields
4. `ingredient_service.match_ingredient()` - knowledge-base lookup
5. `nutrition_service.parse()`, `allergen_service.detect()`, `claims_service.detect()`
6. `report_service.build_report()` + `translation_service`

## Key files
- Orchestration: `backend/app/api/v1/endpoints/scan.py`
- OCR: `backend/services/ocr_service.py` (engine `OCR_ENGINE`, languages `OCR_LANGUAGES`)
- Knowledge base: `backend/knowledge_base/ingredients.json`

## Steps to extend extraction
1. Add parsing logic in the relevant `*_service.py` (never inline in the endpoint).
2. Persist to an `Extracted*` model in `backend/models/scan.py`; add `ensure_schema()` if new columns.
3. Expose `GET /api/scan/{scan_id}/<thing>` (declare static routes before `/{scan_id}`).
4. Add a fixture in `backend/tests/fixtures/sample_labels.py` and assertions in `backend/tests/test_services.py`.
5. Run `python tests/test_services.py` and the E2E.

## Invariants
- Never invent data - mark missing values as None/unknown.
- Preserve raw OCR text.
- Run OCR once per image and reuse the results.
