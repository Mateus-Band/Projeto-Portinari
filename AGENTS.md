# Projeto Portinari

Análise computacional do acervo de Cândido Portinari (obras, poemas, correspondências/OCR) e plataforma web/API em `plataforma/`.

## Comandos
- Ambiente Python: `uv sync` e `uv add <pacote>` (nunca usar `pip install` global)
- Testes Python: `uv run pytest -q`
- Frontend dev (`http://localhost:8001`): `cd plataforma/web && npm run dev`
- Build e typecheck frontend: `cd plataforma/web && npm run build`
- API local (`http://localhost:8000`, quando criada): `uv run uvicorn plataforma.api.app:app --reload --port 8000`

## Estrutura
- `src/portinari/`: biblioteca compartilhada (`caminhos.py`, `dados.py`, `cores/`)
- `frentes/`: pesquisas e pipelines (`analise_poemas/`, `poemas/`, `cores/`, `ocr/`, `coleta/`)
- `plataforma/web/`: interface React 19 + TypeScript + Vite + Tailwind v4
- `plataforma/api/`: backend FastAPI (6 etapas planejadas em `plataforma/ARQUITETURA.md`)
- `data/acervos/`: acervo privado local (ignorado pelo git; nunca versionar)
- `tests/`: suíte de testes automatizados

## Invariantes
- Nunca copiar arquivos privados de `data/` para `plataforma/web/public/`, nunca embutir no bundle Vite e nunca montar `data/` em `StaticFiles`.
- Toda rota de API deve validar `Path.resolve().is_relative_to(...)`, ocultar caminhos reais de disco em JSONs, aplicar paginação limitada (`limite <= 50`) e usar schemas Pydantic fechados.
- Nunca editar `.env*` reais nem alterar `uv.lock` ou `package-lock.json` manualmente.
