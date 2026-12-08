# Plataforma Web e API

Interface visual e API para explorar o acervo de Cândido Portinari e rodar os pipelines de análise sem editar código.

## Arquitetura

Leia [ARQUITETURA.md](ARQUITETURA.md) para consultar as rotas em `/api/v1`, as regras de proteção de dados, a estrutura multi-acervo e o plano de implantação em dois estágios.

## Rodar a API Python (`plataforma/api/`)

Exige Python 3.10 ou superior gerenciado com `uv`.

```bash
uv sync
uv run uvicorn plataforma.api.app:app --reload --port 8000
```

## Testar rotas no Bruno (`plataforma/bruno/`)

1. Abra o aplicativo **Bruno** e selecione **Open Collection** apontando para `plataforma/bruno/`.
2. No seletor de ambiente no canto superior direito, escolha **Local** (`http://localhost:8000/api/v1`).
3. Execute as requisições das pastas `01-Sistema/`, `02-Poemas/`, `03-Cartas-OCR/`, `04-Obras-Cores/` e `05-Estudio-e-Musicalizacao/`.

## Etapas da API concluídas

| Etapa | Módulo | Pastas Bruno | Rotas principais |
| :--- | :--- | :--- | :--- |
| Etapa 1 | Fundação e Acervos | `01-Sistema/` | `/health`, `/acervos`, `/acervos/{id}`, `/acervos/{id}/status-modelos` |
| Etapa 2 | Poemas e Classificador | `02-Poemas/` | `/poemas`, `/poemas/lexico`, `/poemas/morfologia`, `/poemas/grafo`, `/poemas/classificador/*`, `/poemas/{poema_id}` |
| Etapa 3 | Cartas e Inspetor OCR | `03-Cartas-OCR/` | `/cartas`, `/cartas/estatisticas`, `/cartas/rede`, `/cartas/{id_doc}/ocr`, `/cartas/{id_doc}/imagem/{arquivo}` |
| Etapa 4 | Obras e Paletas | `04-Obras-Cores/` | `/obras`, `/obras/paletas`, `/obras/{obra_id}`, `/obras/{obra_id}/imagem` |
| Etapa 5 | Modo Estúdio e Musicalização | `05-Estudio-e-Musicalizacao/` | `/estudio/cores/extrair`, `/estudio/poemas/executar`, `/musicalizacao/status` |
| Etapa 6 | Hardening, Auditoria e Documentação | Todas as pastas | Cabeçalhos `no-store`/`DENY`/`nosniff`, handler 500 fechado e auditoria automatizada |

## Variáveis de ambiente da API

Configure a partir de [`.env.example`](../.env.example):

- `PORTINARI_ENV`: `dev` (local) ou `prod` (desabilita `/docs`, `/redoc`, `/openapi.json` e exige token).
- `PORTINARI_DATA_DIR`: diretório raiz dos acervos (padrão local aponta para `data/`).
- `PORTINARI_AUTH_MODE`: `none` (local) ou `token` (exige Bearer em `/api/v1/acervos/*`).
- `PORTINARI_API_TOKEN`: token Bearer exigido quando `PORTINARI_AUTH_MODE=token` ou `PORTINARI_ENV=prod`.
- `PORTINARI_CORS_ORIGINS`: origens permitidas separadas por vírgula.

## Testes e verificação

```bash
uv run pytest -q
cd plataforma/web && npm run build
```

## Rodar o frontend (`plataforma/web/`)

Exige Node.js 20 ou superior. Todas as 6 seções visuais (`Visão Geral`, `Poemas`, `Cartas e OCR`, `Obras e Cores`, `Estúdio de Análise` e `Musicalização`) estão conectadas à API FastAPI, com autenticação Bearer opcional em sessão e leitura de imagens autenticada em memória.

```bash
cd plataforma/web
npm install
npm run dev
```

Acesse `http://localhost:8001` no navegador. O proxy local encaminha chamadas `/api` para a porta `8000`.

## Build estático

```bash
cd plataforma/web
npm run build
```

O pacote compilado fica em `plataforma/web/dist/`.

## Vitrine estática e GitHub Pages

Para publicar no GitHub Pages mesmo sem a API FastAPI hospedada, o frontend detecta `GET /api/v1/health` e usa a vitrine sanitizada em `plataforma/web/public/vitrine/portinari/` caso a API não responda (mantendo prioridade para a API local ou configurada via `VITE_API_URL` quando ativa).

Para atualizar os JSONs agregados e as miniaturas redimensionadas (sem EXIF, sem fac-símiles de cartas e sem caminhos de disco):

```bash
uv run python -m plataforma.scripts.exportar_vitrine_estatica
```

O workflow [`.github/workflows/deploy-plataforma.yml`](../.github/workflows/deploy-plataforma.yml) compila `plataforma/web` e valida antes de publicar que `dist/` contém a vitrine, não inclui `.csv`, `.jsonl`, `.db`, `.sqlite` ou `manifesto.json` e mantém todos os arquivos abaixo de `5 MB`.
