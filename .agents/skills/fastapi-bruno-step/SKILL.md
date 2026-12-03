---
name: fastapi-bruno-step
description: Use when implementing a new FastAPI router, service, Pydantic schema, or Bruno test collection file inside plataforma/api or plataforma/bruno. Don't use for pure frontend styling or offline research notebooks in frentes/.
---

# FastAPI + Bruno Stage Workflow

1. Follow `acervo-data-protection`: closed Pydantic v2 `response_model`, `limite <= 50`, no OS paths in JSON, `Path.resolve().is_relative_to(...)` on file routes.
2. Use sync `def` for CPU/disk routes (`pandas`, `networkx`, `opencv`) and `async def` only for async I/O (`UploadFile`).
3. Write failing `pytest` tests (`TestClient` with isolated temporary `manifesto.json` fixture) before production code, then run `uv run pytest -q`.
4. Add or update matching `.bru` requests in `plataforma/bruno/` pointing to `{{baseUrl}}` (`http://localhost:8000/api/v1`).
