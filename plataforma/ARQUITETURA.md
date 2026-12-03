# Arquitetura da Plataforma: Acervos Culturais e Humanidades Digitais

Especificação técnica da plataforma web e da API REST construída na pasta `plataforma/`.

---

## 1. Visão Geral, Objetivos e Não-Objetivos (v1)

A plataforma expõe em uma interface web única os resultados e as ferramentas desenvolvidas no Projeto Portinari, sem exigir execução manual de notebooks. O produto nasce conectado ao acervo de Cândido Portinari (`acervo_id = "portinari"`), com o motor de leitura orientado por `manifesto.json` para aceitar qualquer outro autor ou artista no futuro.

### Dois modos de uso na mesma aplicação

* **Modo Explorador:** voltado para pesquisadores de humanidades, curadores e demonstrações. Oferece filtros interativos, busca textual, visualização de redes, inspeção de cartas e galeria cromática.
* **Modo Estúdio:** voltado para a equipe técnica. Permite parametrizar e disparar análises (como rodar o pipeline de `frentes/analise_poemas/src/`, recalcular subgrafos de coocorrência ou extrair a paleta de uma pintura enviada via upload) direto pela interface.

### Não-objetivos da v1

* Sistema de cobrança, planos ou faturamento (*billing*).
* Abertura pública multi-tenant para uploads anônimos na internet.
* Treinamento ou fine-tuning de modelos de linguagem pesados (BERTimbau ou Qwen) a partir do navegador.

---

## 2. Estrutura de Diretórios em `plataforma/`

Todo o código da API e da interface fica isolado dentro de `plataforma/` na raiz do repositório, separado das pastas de pesquisa em `frentes/`:

```text
plataforma/
├── ARQUITETURA.md
├── README.md
├── api/                        # Backend Python (FastAPI)
│   ├── app.py                  # Ponto de entrada FastAPI, CORS e healthcheck
│   ├── config.py               # Variáveis de ambiente, caminhos e flags de hardware
│   ├── schemas/                # Modelos Pydantic v2 (acervo, poemas, cartas, obras, jobs)
│   ├── services/               # Adaptadores que chamam src/portinari e frentes/analise_poemas/src
│   │   ├── acervo_service.py
│   │   ├── poemas_service.py   # spaCy, métricas, grafos NetworkX + Dijkstra, BERTimbau lazy
│   │   ├── cartas_service.py   # timelines, remetentes, rede epistolar NetworkX, inspetor OCR
│   │   └── cores_service.py    # catálogo cromático, filtros por década/paleta, extração sob demanda
│   └── routers/
│       ├── acervos.py
│       ├── poemas.py
│       ├── cartas.py
│       └── obras.py
└── web/                        # Frontend React + TypeScript + Vite + Tailwind CSS
    ├── package.json
    ├── vite.config.ts          # Configurável com base path para GitHub Pages no Estágio 2
    └── src/
        ├── api/                # Cliente HTTP tipado
        ├── components/         # Gráficos Plotly, Grafo Canvas (react-force-graph-2d), Cards
        └── pages/
            ├── VisaoGeral.tsx
            ├── Poemas.tsx      # Léxico/Morfologia, Grafo de Palavras + Dijkstra, Classificador BERTimbau
            ├── Cartas.tsx      # Explorador Temporal, Rede Social, Inspetor Imagem vs OCR vs Metadado
            ├── ObrasCores.tsx  # Galeria por Cor/Década, Extrator de Paleta em Nova Imagem
            └── Estudio.tsx     # Disparo de pipelines parametrizados e status de modelos
```

### Stack de visualização

* **Gráficos estatísticos e séries temporais:** `Plotly.js` no frontend, compatível com o padrão já adotado no repositório Python (`plotly`) e com exportação nativa em PNG/SVG de alta resolução.
* **Grafos interativos:** `react-force-graph-2d` renderizado em Canvas HTML5 a partir de JSONs leves (< 200 KB) gerados pelo `NetworkX` na API, substituindo os HTMLs pesados (~12 MB) do Pyvis.

---

## 3. Contrato Multi-Acervo e Estratégia de Hardware (CPU vs. GPU)

### Descoberta de acervos

Ao iniciar, `acervo_service.py` varre `data/acervos/*/manifesto.json`. Cada acervo declara seus módulos ativos (`obras`, `poemas`, `correspondencias`, `modelos`) e os caminhos relativos das tabelas e imagens. Para adicionar um segundo artista no futuro, basta criar uma nova pasta em `data/acervos/<novo_id>/` com seu `manifesto.json` seguindo o mesmo esquema.

### Detecção de capacidades (`GET /api/v1/acervos/{id}/status-modelos`)

A plataforma se adapta ao hardware disponível na máquina sem quebrar rotas:

* **Sempre ativos em CPU:** estatísticas lexicais e morfológicas (`spaCy`), cálculo de centralidade, comunidades e caminhos mínimos de Dijkstra (`NetworkX`), dashboards de correspondências, leitura dos registros de OCR e extração de paletas (`OpenCV` + `scikit-learn`).
* **Ativo sob presença de pesos (~435 MB em CPU ou GPU):** o classificador autoral BERTimbau em `modelos/bertimbau_portinari/` usa carregamento *lazy singleton* via `transformers` na primeira requisição. Quando a pasta de pesos não existir no disco, a rota retorna os 941 resultados pré-computados (`val_resultados.csv` + `resultados_teste.csv`) e a matriz de confusão, e a interface desabilita o campo de predição de texto livre com aviso explicativo.
* **Apenas leitura local (ou GPU remota opcional):** os pesos do Qwen (6 GB a 17 GB) ficam fora da plataforma web. A API lê os resultados pré-processados em `OCR_alinhado.jsonl` (com fallback para `OCR_normalizado.jsonl`) e entrega a imagem digitalizada de `correspondencias/imagens/` para conferência visual.

### Proteção de dados e isolamento do acervo

Para impedir acesso direto aos dados brutos a partir do navegador e preparar a migração para servidor institucional com criptografia em repouso (como PUC-Behring), todas as etapas seguem cinco travas desde a Etapa 1:

1. **Isolamento físico de `data/`:** nenhum arquivo de `data/acervos/` entra no bundle do frontend (`plataforma/web/dist`) e a API nunca expõe `data/` via `StaticFiles`.
2. **Bloqueio de *path traversal* e zero caminhos físicos:** toda leitura de arquivo resolve `Path.resolve().is_relative_to(base_dir.resolve())` e nenhuma resposta HTTP expõe caminhos reais de disco (como `data_root`, `/home/...`, `/srv/...` ou `imagemLocal`).
3. **Paginação limitada e schemas fechados:** listagens aplicam teto máximo fixo (`limite <= 50`) e toda rota declara `response_model` Pydantic fechado (proibido despejar DataFrames ou CSV/JSONL completos).
4. **Entrega controlada de imagens:** obras e manuscritos podem ser entregues em versão web redimensionada e sem metadados EXIF, com cabeçalho `Cache-Control: private, no-store` em correspondências e documentos sensíveis.
5. **Trava de ambiente e servidor criptografado:** as variáveis `PORTINARI_DATA_DIR`, `PORTINARI_ENV` (`dev`/`prod`), `PORTINARI_AUTH_MODE` (`none`/`token`), `PORTINARI_API_TOKEN` e `PORTINARI_CORS_ORIGINS` controlam acesso e CORS; em produção (`prod`), todas as rotas `/api/v1/acervos/*` (inclusive imagens) exigem autenticação no servidor, `/docs` e `/redoc` ficam desativados e `PORTINARI_DATA_DIR` aponta para volume criptografado em repouso sob HTTPS/TLS.

---

## 4. Especificação das Rotas REST (`/api/v1`)

### Sistema e Acervos

* `GET /api/v1/health`: estado da API, versão e indicador booleano de disponibilidade dos dados (sem expor caminhos físicos do servidor).
* `GET /api/v1/acervos`: lista os acervos disponíveis a partir de `data/acervos/*/manifesto.json`.
* `GET /api/v1/acervos/{id}`: retorna o manifesto completo e contagens globais do acervo.
* `GET /api/v1/acervos/{id}/status-modelos`: informa quais módulos pesados (BERTimbau ao vivo, OCR alinhado, pastas de imagens) estão disponíveis no ambiente local.

### Poemas

* `GET /api/v1/acervos/{id}/poemas`: lista poemas com busca textual e filtros por ano ou obra pictórica associada.
* `GET /api/v1/acervos/{id}/poemas/lexico`: top formas e lemas, curva de Zipf, proporção de hapax e filtros por stopwords e classe UPOS.
* `GET /api/v1/acervos/{id}/poemas/morfologia`: distribuição de classes UPOS e traços morfológicos (`VerbForm`, `Tense`, `Number`, `Gender`).
* `GET /api/v1/acervos/{id}/poemas/grafo`: nós e arestas de coocorrência calculados em `NetworkX`, métricas de centralidade, detecção de comunidades e rota de caminho mínimo via Dijkstra entre duas palavras (`?origem=lua&destino=terra`).
* `GET /api/v1/acervos/{id}/poemas/classificador/avaliacao`: matriz de confusão e métricas dos arquivos de validação/teste.
* `POST /api/v1/acervos/{id}/poemas/classificador/predizer`: classifica texto livre quando os pesos de `bertimbau_portinari` estiverem presentes.
* `POST /api/v1/acervos/{id}/estudio/poemas/executar`: dispara o pipeline de `frentes/analise_poemas/src/` com parâmetros escolhidos na interface (`modelo`, `contexto`, `normalizar_maiusculas`, `sem_stopwords`).

### Cartas e OCR

* `GET /api/v1/acervos/{id}/cartas`: paginação e filtros por remetente, destinatário, tipo documental, intervalo de datas e busca no resumo ou texto OCR.
* `GET /api/v1/acervos/{id}/cartas/estatisticas`: séries temporais, distribuição por tipo de documento e rankings de remetentes e destinatários (incorporando as visões de `portinari-metadata`).
* `GET /api/v1/acervos/{id}/cartas/rede`: grafo social de correspondentes calculado com `NetworkX` e lista de interlocutores centrais.
* `GET /api/v1/acervos/{id}/cartas/{id_doc}/ocr`: retorna metadados oficiais de `correspondencias.csv`, `texto_diplomatico`, `texto_normalizado` e URLs locais das páginas digitalizadas.
* `GET /api/v1/acervos/{id}/cartas/{id_doc}/imagem/{arquivo}`: entrega a imagem da carta residente em `correspondencias/imagens/`.

### Obras e Cores

* `GET /api/v1/acervos/{id}/obras`: filtros por década, técnica, tema e cor predominante.
* `GET /api/v1/acervos/{id}/obras/paletas`: evolução cromática por década e distribuição de cores (K-means, Mean Shift e binning HSV).
* `GET /api/v1/acervos/{id}/obras/{obra_id}/imagem`: entrega a imagem da pintura residente em `obras/imagens/` (com 404 explicativo se o usuário sincronizou o Drive sem imagens).
* `POST /api/v1/acervos/{id}/estudio/cores/extrair`: recebe upload de imagem, aplica os algoritmos de `src/portinari/cores/` e devolve a paleta dominante e proporções em JSON.

---

## 5. Evolução de Implantação: Estágio 1 para Estágio 2

### Estágio 1: Execução local sobre `data/`

Cada integrante sincroniza a pasta `data/` via Google Drive (`rclone`) e sobe dois processos na própria máquina:

```bash
# Terminal 1: API Python
uv run uvicorn plataforma.api.app:app --reload --port 8000

# Terminal 2: Interface Web
cd plataforma/web && npm run dev
```

### Estágio 2: Publicação web mantendo dados privados

1. **Frontend estático (`plataforma/web/dist`):** um workflow `.github/workflows/deploy-plataforma.yml` compila `plataforma/web` e publica no GitHub Pages (usando GitHub Education Pro para manter o repositório privado) ou no Cloudflare Pages. Nenhum dado do acervo entra no bundle estático.
2. **Servidor institucional criptografado e autenticação:** a API FastAPI roda em servidor Linux institucional (como PUC-Behring, com volume criptografado em repouso apontado por `PORTINARI_DATA_DIR` e transporte HTTPS/TLS atrás de proxy reverso) ou container privado. Todas as rotas de dados e imagens exigem token/sessão válida no servidor (`PORTINARI_AUTH_MODE`), mantendo `/docs` e `/redoc` desativados em produção (`PORTINARI_ENV=prod`).

---

## 6. Etapas de Implementação da API e Plataforma

A construção do backend e sua integração seguem seis etapas incrementais com TDD (`pytest`) e coleção de testes no Bruno (`plataforma/bruno/`):

1. **Etapa 1 (Fundação FastAPI, Proteção de Dados e Bruno):** configuração em `plataforma/api/` com `PORTINARI_DATA_DIR`, trava `dev`/`prod` e autenticação, loader de `manifesto.json`, zero vazamento de caminhos em JSONs, rotas de saúde/acervos/status e coleção inicial no Bruno.
2. **Etapa 2 (Módulo de Poemas):** catálogo paginado, estatísticas lexicais e morfológicas, grafos de coocorrência e Dijkstra em `NetworkX`, matriz BERTimbau e predição *lazy*.
3. **Etapa 3 (Módulo de Cartas e Inspetor de OCR):** listagem paginada (`limite <= 50`), séries temporais, rede epistolar em `NetworkX`, cruzamento catálogo vs. OCR e entrega segura de imagens com bloqueio de *path traversal*.
4. **Etapa 4 (Módulo de Obras e Paletas Cromáticas):** catálogo paginado de pinturas, evolução cromática por década e entrega controlada de imagens web.
5. **Etapa 5 (Modo Estúdio e Contrato de Musicalização):** upload de imagem para extração cromática, execução parametrizada do pipeline de PLN e rota de status para a seção de Musicalização.
6. **Etapa 6 (Acabamento, Segurança e Documentação):** revisão de cabeçalhos `Cache-Control` e respostas HTTP, bateria final em `pytest` e guia de uso da API e do Bruno em `plataforma/README.md`.
