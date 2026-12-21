---
name: foodlens-schema-evolution
description: Add or change database models and columns in the SQLite backend safely. Use when creating a SQLAlchemy model, adding a column, or when an existing table is missing a field at runtime.
---

# Schema Evolution (SQLite)

The backend uses SQLAlchemy + SQLite without wired-in Alembic migrations.
`Base.metadata.create_all` creates NEW tables but does NOT alter existing ones.

## Steps
1. Add/change the model in `backend/models/scan.py` or `backend/models/user.py`.
2. Export it in `backend/models/__init__.py`.
3. Add the Pydantic schema in `backend/schemas/`.
4. For a new column on an EXISTING table, add an idempotent `ALTER TABLE` in
   `backend/database/session.py::ensure_schema()`:
   ```python
   columns = {c["name"] for c in inspect(engine).get_columns("scans")}
   if "new_col" not in columns:
       conn.execute(text("ALTER TABLE scans ADD COLUMN new_col TEXT"))
       conn.commit()
   ```
5. A String primary key needs an explicit id at creation (`id=str(uuid.uuid4())`) - SQLite will
   not autogenerate it.

## Gotchas
- Restart the API after model changes; stale `__pycache__` can mask edits (delete it).
- `backend/foodlens.db` is gitignored; deleting it recreates a clean database.
