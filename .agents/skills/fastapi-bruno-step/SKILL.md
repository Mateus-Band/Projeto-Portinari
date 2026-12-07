---
name: fastapi-bruno-step
description: Use when implementing a new FastAPI router, service, Pydantic schema, or Bruno test collection file inside plataforma/api or plataforma/bruno. Don't use for pure frontend styling or offline research notebooks in frentes/.
---

# FastAPI + Bruno Stage Workflow

1. Follow `acervo-data-protection`: closed Pydantic v2 `response_model` (`extra="forbid"`), `limite <= 50`, no OS paths in JSON, `Path.resolve().is_relative_to(...)` on file routes.
2. Use sync `def` for CPU/disk routes (`pandas`, `networkx`, `opencv`, `pillow`) and `async def` only for async I/O (`UploadFile`).
3. Write failing `pytest` tests (`TestClient` with isolated temporary `manifesto.json` fixture) before production code, then run `uv run pytest -q`.
4. Add or update matching **Bruno OpenCollection YAML (`.yml`)** files inside `plataforma/bruno/` (never create legacy `.bru` or `bruno.json` files):
   - Collection root: `plataforma/bruno/opencollection.yml` (`opencollection: 1.0.0`) and environments in `plataforma/bruno/environments/*.yml`.
   - Requests use `.yml` with `info` (`name`, `type: http`, `seq`), `http` (`method`, `url: "{{baseUrl}}/..."`, optional `params` with `type: query`, optional `body`, and `auth` with `type: bearer` and `token: "{{apiToken}}"`), plus `settings` (`encodeUrl: true`, `timeout: 0`, `followRedirects: true`, `maxRedirects: 5`, `forwardAuthorizationHeader: true`).
   - For JSON payloads use `body: { type: json, data: | ... }`.
   - For file uploads use `body: { type: multipart-form, data: [...] }` with `type: text` fields and `type: file` entries whose `value` is a YAML list of paths relative to `plataforma/bruno/` (e.g. `value: ["../web/public/portinari-icone.png"]`).
