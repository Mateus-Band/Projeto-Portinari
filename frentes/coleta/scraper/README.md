# Portinari Scraper

Extrai metadados e imagens das obras do [Projeto Portinari](https://www.portinari.org.br) usando Node.js e Puppeteer.

## Instalação

```bash
cd frentes/coleta/scraper
npm install
```

O Puppeteer baixa o Chromium (~170 MB) na primeira instalação.

## Uso

```bash
node Scrapper.js
```

O script salva os arquivos em `./output/`:

```text
output/
├── obras.json        # metadados em JSON
└── imagens/
    ├── 14831_cafe.jpg
    └── ...
```

## Configuração

Edite o objeto `CONFIG` no topo de `Scrapper.js`:

| Propriedade | Função |
| --- | --- |
| `listingUrl` | URL da página de listagem de obras |
| `outputDir` | Pasta de saída |
| `timeout` | Tempo limite de carregamento da página (ms) |
| `delayBetweenRequests` | Pausa entre requisições (ms); mantenha em pelo menos 1000 ms |
| `limit` | Limite de obras coletadas (`null` = todas) |

## Ajuste de seletores CSS

O portal renderiza conteúdo no cliente. Se o scraper voltar vazio, o HTML mudou. Descomente o modo diagnóstico no bloco `try` de `Scrapper.js`:

```js
await diagnosticarPagina(page, CONFIG.listingUrl);
await diagnosticarPagina(page, "https://www.portinari.org.br/acervo/obras/14831/cafe");
await browser.close();
return;
```

O comando imprime os primeiros 5000 caracteres do HTML no terminal. Confira as classes e atualize `extrairMetadadosDeObra()`.

## Debug com navegador visível

Troque `headless: true` por `headless: false` em `puppeteer.launch()`:

```js
const browser = await puppeteer.launch({
  headless: false,
  slowMo: 100,
});
```

## Formato de `obras.json`

```json
[
  {
    "id": "14831",
    "url": "https://www.portinari.org.br/acervo/obras/14831/cafe",
    "titulo": "Café",
    "autor": "Cândido Portinari",
    "ano": "1935",
    "tecnica": "Óleo sobre tela",
    "dimensoes": "130 x 195 cm",
    "localizacao": "Museu Nacional de Belas Artes",
    "descricao": "...",
    "imageUrl": "https://...",
    "imagemLocal": "14831_Caf_.jpg",
    "camposAdicionais": {}
  }
]
```
