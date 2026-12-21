---
description: Review the currently staged git changes
agent: reviewer
---

Review the staged changes in this repository.

Run `git diff --staged` to see them, then review against the FoodLens AI invariants
(no secrets; no invented label data; stated vs inferred allergens separated; no top-level
`app.*` imports in services; static routes before `/{param}`; `ensure_schema()` for new columns;
`useThemedStyles` in mobile screens).

Report findings by severity with `file:line` and concrete fixes.

Focus: $ARGUMENTS
