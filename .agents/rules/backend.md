---
trigger: glob
globs: backend/**/*.py
---

# Backend rules (FastAPI / Python)

- Services in `backend/services/` must not import `app.*` at module top level. Import `settings`
  lazily (`from app.core.config import settings` inside `__init__`/function) to avoid circular imports.
- Keep endpoints thin: orchestration in `app/api/v1/endpoints/`, logic in `services/`.
- Declare static routes before `/{param}` routes (e.g. `/products/search` before `/products/{id}`).
- New columns on existing tables need an idempotent `ALTER TABLE` in `ensure_schema()`
  (`backend/database/session.py`).
- Every SQLAlchemy insert with a String primary key must pass an explicit `id`.
- Never fabricate label data - return None/unknown for values that were not read.
- OCR readers are cached singletons; never instantiate a new EasyOCR Reader per request.
- Run OCR once per image and reuse the results.
- Verify with `pytest tests/` (start the server first for the endpoint suites).
