# Projeto Portinari

Repositório do Tema de Estudo Dirigido (TED) sobre o acervo de pinturas, poemas e cartas de Cândido Portinari. O código fica dividido em frentes independentes dentro de `frentes/` e compartilha utilitários pelo pacote `portinari` em `src/portinari/`.

## Dados e Google Drive

> [!IMPORTANT]
> **Não envie dados nem imagens para o GitHub.**
> Metadados, textos dos poemas, correspondências e pinturas ficam na pasta do Google Drive do projeto por direitos de acervo e privacidade.

### Como baixar os dados

1. Peça acesso à pasta do Drive pelo e-mail institucional (`al.mateus.torres@impatech.edu.br`).
2. Baixe o conteúdo para `data/` na raiz do repositório (o `.gitignore` já bloqueia essa pasta).
3. Para manter a cópia sincronizada via `rclone`:
   ```bash
   # Cópia completa:
   rclone sync portinari_drive:Projeto-Portinari/data data/

   # Cópia leve sem pastas de imagens pesadas:
   rclone sync portinari_drive:Projeto-Portinari/data data/ --exclude "**/imagens/**" --exclude "**/imagens_livro/**"
   ```

Estrutura esperada em `data/`:

```text
data/
├── acervos/
│   └── portinari/
│       ├── manifesto.json
│       ├── obras/            # brutos/, processados/, imagens/
│       ├── poemas/           # brutos/, processados/, imagens_livro/
│       ├── correspondencias/ # processados/, ocr/, imagens/
│       └── modelos/          # pesos locais opcionais (ex: bertimbau_portinari/)
└── referencias/              # portuguese-poems.csv
```

## Estrutura do repositório

```text
projeto-portinari/
├── README.md
├── CONTRIBUTING.md       # fluxo de branches, sincronização e PRs
├── pyproject.toml        # dependências e configuração do pacote
├── uv.lock
├── .gitignore
├── assets/               # logo e identidade visual
├── src/portinari/        # pacote Python compartilhado
│   ├── caminhos.py       # caminhos relativos à raiz e à pasta data/
│   ├── dados.py          # loaders de obras, poemas, correspondências e OCR
│   └── cores/            # extração de paletas e análise cromática
├── plataforma/           # API REST (FastAPI) e interface web (React + Vite)
├── frentes/              # frentes de pesquisa
│   ├── coleta/           # scraper em Node.js/Puppeteer e limpeza das obras
│   ├── cores/            # paletas cromáticas, amostras e mosaicos
│   ├── poemas/           # análise morfológica, coocorrência e classificador BERTimbau
│   ├── analise_poemas/   # pipeline comparativo de modelos de PLN
│   ├── duplicatas/       # auditoria de FCO e número CR
│   ├── correspondencias/ # exploração das cartas e telegramas
│   └── ocr/              # transcrição de manuscritos
├── apresentacoes/        # slides e notebooks para exposições e bancas
├── arquivo/              # experimentos antigos preservados
└── data/                 # [fora do Git] cópia local do Drive
```

## Frentes de pesquisa

* **Coleta (`frentes/coleta/`):** scraper em Node.js com Puppeteer para baixar metadados e URLs de imagens do portal Portinari, seguido por notebooks de limpeza.
* **Cores (`frentes/cores/`):** extração de cores predominantes com OpenCV, NumPy e Scikit-Learn (K-means, Mean Shift e binning em HSV) e visualizações por obra e década.
* **Poemas (`frentes/poemas/` e `frentes/analise_poemas/`):** análise morfossintática com spaCy, matriz de coocorrência, nuvens de palavras e fine-tuning do BERTimbau (`neuralmind/bert-base-portuguese-cased`) para estilometria.
* **Duplicatas (`frentes/duplicatas/`):** checagem de identificadores FCO, número CR e registros repetidos no catálogo.

## Ambiente

Usamos `uv` com `pyproject.toml` e `uv.lock` para manter as mesmas versões de pacotes em todas as máquinas:

```bash
uv sync
uv run jupyter notebook
```

## Pacote `portinari`

Importe o pacote em qualquer script ou notebook para ler as bases sem caminhos fixos de máquina:

```python
import portinari

df_obras = portinari.carregar_obras()
df_cores = portinari.carregar_obras_cores()
df_poemas = portinari.carregar_poemas()
df_cartas = portinari.carregar_correspondencias()
ocr = portinari.carregar_ocr_correspondencias()

print(portinari.caminhos.RAIZ)
print(portinari.caminhos.DADOS_DIR)
print(portinari.caminhos.IMAGENS_DIR)
```

Veja [CONTRIBUTING.md](CONTRIBUTING.md) para regras de branches e Pull Requests.
