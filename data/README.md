# Dicionário de Dados

Este diretório guarda todas as bases locais sincronizadas com o Google Drive institucional e organizadas por acervo. Nenhum arquivo desta pasta vai para o GitHub.

## Estrutura padrão em `data/`

```text
data/
├── acervos/
│   └── portinari/                  # Mesmo molde usado para futuros autores ou artistas
│       ├── manifesto.json          # Nome, descrição e caminhos dos módulos ativos
│       ├── obras/
│       │   ├── brutos/             # obras.json
│       │   ├── processados/        # obras.csv, obras_limpo.json, obras_cores.csv
│       │   └── imagens/            # JPEGs das pinturas
│       ├── poemas/
│       │   ├── brutos/             # Poemas-de-Portinari.pdf, Textos_Curatoriais_China.pdf, poemas_back.csv
│       │   ├── processados/        # poemas.csv, poemas_com_obras.csv, poemas_principais.csv, poemas_palavras.csv
│       │   └── imagens_livro/      # Ilustrações extraídas do livro de poemas
│       ├── correspondencias/
│       │   ├── processados/        # correspondencias.csv (fonte única de metadados)
│       │   ├── ocr/                # OCR_normalizado.jsonl, OCR_alinhado.jsonl
│       │   └── imagens/            # Documentos_escritos/, Documentos_digitados/, Documentos_com_imagem/
│       └── modelos/
│           └── bertimbau_portinari/ # Pesos exportados do classificador (~435 MB, opcional)
└── referencias/
    └── portuguese-poems.csv        # Corpus literário externo para comparação estilométrica
```

## 1. Obras (`data/acervos/portinari/obras/`)

* `brutos/obras.json`: saída direta do scraper (`frentes/coleta/scraper/Scrapper.js`) com títulos, URLs, dimensões, técnicas, suporte e temas.
* `processados/obras.csv`: metadados tabulares das 1.826 obras tratadas, com `altura`, `largura`, `ano`, `decada` e temas.
* `processados/obras_limpo.json`: versão JSON dos metadados pós-limpeza.
* `processados/obras_cores.csv`: base enriquecida com cor predominante (`cor`) e proporção (`cor_proporcao`).
* `imagens/`: fotografias das pinturas do acervo.

## 2. Poemas (`data/acervos/portinari/poemas/`)

* `processados/poemas.csv`: base consolidada dos 111 poemas com IDs (`poema_001` a `poema_111`), número de página e estrofes.
* `processados/poemas_com_obras.csv`: poemas vinculados às pinturas correspondentes no livro.
* `processados/poemas_principais.csv`: recorte de poemas selecionados para análises detalhadas.
* `processados/poemas_palavras.csv`: matriz lexical e contagens por termo.
* `brutos/` e `imagens_livro/`: PDFs originais e ilustrações extraídas do livro.

## 3. Correspondências e OCR (`data/acervos/portinari/correspondencias/`)

* `processados/correspondencias.csv`: 4.147 registros catalogados (`CO_0001` a `CO_5892`), com `remetente`, `destinatario`, `data`, `tipo_doc`, `onomastico` e `memo_resumo`.
* `ocr/OCR_normalizado.jsonl`: 3.809 registros extraídos na Passada 1 pelo Qwen multimodal, ordenados pelo número da correspondência.
* `ocr/OCR_alinhado.jsonl`: base reconciliada com `correspondencias.csv` na Passada 2 (quando gerada).
* `imagens/`: páginas digitalizadas divididas em `Documentos_escritos/`, `Documentos_digitados/` e `Documentos_com_imagem/`.

## 4. Referências (`data/referencias/`)

* `portuguese-poems.csv`: corpus de poesia em língua portuguesa usado como classe negativa no classificador BERTimbau e em paralelos literários.

## Sincronização com `rclone`

Sincronização completa (inclui todas as imagens, ~2 GB+):

```bash
rclone sync portinari_drive:Projeto-Portinari/data data/
```

Sincronização leve para notebooks com pouco espaço em disco (baixa apenas tabelas, JSONs e registros de OCR, ~50 MB):

```bash
rclone sync portinari_drive:Projeto-Portinari/data data/ --exclude "**/imagens/**" --exclude "**/imagens_livro/**"
```

## Leitura no Python

Use o pacote `portinari` para carregar qualquer base sem depender de caminhos fixos:

```python
import portinari

manifesto = portinari.carregar_manifesto_acervo("portinari")
df_obras = portinari.carregar_obras()
df_cores = portinari.carregar_obras_cores()
df_poemas = portinari.carregar_poemas()
df_cartas = portinari.carregar_correspondencias()
ocr = portinari.carregar_ocr_correspondencias()
```
