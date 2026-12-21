---
description: Scaffold a new FastAPI endpoint following repo conventions
---

Create a new FastAPI endpoint in the FoodLens AI backend following existing conventions.

Requested endpoint: $ARGUMENTS

Steps:
1. Inspect the closest existing endpoint in `backend/app/api/v1/endpoints/`.
2. Put business logic in a service under `backend/services/` (never import `app.*` at module scope).
3. Add Pydantic schemas in `backend/schemas/`.
4. Register the router in `backend/app/api/v1/__init__.py`.
5. Remember: static routes before `/{param}` routes; add `ensure_schema()` if you touch existing tables.
6. Add a test in `backend/tests/` and run `python tests/test_services.py`.
