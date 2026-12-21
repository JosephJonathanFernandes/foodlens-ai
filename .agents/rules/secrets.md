---
trigger: always_on
---

# Secrets & safety

- Never commit `.env` files, API keys, tokens, or credentials. `.env` is gitignored; only
  `.env.example` is committed.
- Provider keys (NutriGraphAPI, LLM, translation) are server-side only. Mobile client code must
  never contain them.
- If a secret is exposed, stop, remove it from the file, and rotate it.
- Do not print secrets in logs or command output.
