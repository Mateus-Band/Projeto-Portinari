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
3. Execute as requisições das pastas `01-Sistema/`, `02-Poemas/`, `03-Cartas-OCR/` e `04-Obras-Cores/`.

## Etapas da API concluídas

| Etapa | Módulo | Pastas Bruno | Rotas principais |
| :--- | :--- | :--- | :--- |
| Etapa 1 | Fundação e Acervos | `01-Sistema/` | `/health`, `/acervos`, `/acervos/{id}`, `/acervos/{id}/status-modelos` |
| Etapa 2 | Poemas e Classificador | `02-Poemas/` | `/poemas`, `/poemas/lexico`, `/poemas/morfologia`, `/poemas/grafo`, `/poemas/classificador/*`, `/poemas/{poema_id}` |
| Etapa 3 | Cartas e Inspetor OCR | `03-Cartas-OCR/` | `/cartas`, `/cartas/estatisticas`, `/cartas/rede`, `/cartas/{id_doc}/ocr`, `/cartas/{id_doc}/imagem/{arquivo}` |
| Etapa 4 | Obras e Paletas | `04-Obras-Cores/` | `/obras`, `/obras/paletas`, `/obras/{obra_id}`, `/obras/{obra_id}/imagem` |

## Rodar o frontend (`plataforma/web/`)

Exige Node.js 20 ou superior.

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
