---
name: acervo-data-protection
description: Use when building, modifying, or reviewing API endpoints, frontend data loaders, file-serving routes, or deployment configs that handle private cultural archive assets, copyrighted images, manuscripts, or restricted datasets.
---

# Proteção de Dados de Acervos Privados

## Overview

O frontend nunca acessa `data/` diretamente. O backend entrega apenas recortes autenticados, paginados, filtrados por schema fechado e sem expor caminhos físicos nem metadados internos do servidor.

## When to Use

Use sempre que:
- Criar ou alterar rotas FastAPI que leiam CSVs, JSONLs, imagens ou manifestos em `data/acervos/`.
- Implementar rotas de download ou visualização de obras, poemas, correspondências e manuscritos.
- Conectar o cliente HTTP do frontend (`plataforma/web/src/api/`) ou configurar builds e deploys.
- Configurar variáveis de ambiente entre desenvolvimento local e servidor institucional (ex.: PUC-Behring).

**Não use** em notebooks ou scripts científicos locais isolados em `frentes/` que não abrem servidor HTTP nem geram artefatos públicos.

## Core Controls

| Camada | Regra obrigatória | O que evitar |
| :--- | :--- | :--- |
| 1. Isolamento físico | Manter `data/` fora de `plataforma/web/public/` e do bundle Vite; servir arquivos só via rotas Python controladas. | Montar `StaticFiles(directory="data")` ou copiar arquivos privados para o frontend. |
| 2. Caminhos e *path traversal* | Resolver todo caminho com `Path.resolve()` e exigir `caminho.is_relative_to(base_dir.resolve())`; ocultar caminhos de disco nas respostas. | Retornar `/home/...`, `/srv/...`, `imagemLocal` ou `data_root` em JSONs ou mensagens de erro. |
| 3. Anti-dump e schemas fechados | Exigir paginação com teto fixo (`limite <= 50`) e declarar `response_model` Pydantic fechado em toda rota. | Devolver `df.to_dict()` sem filtro, CSV/JSONL inteiro ou aceitar `limite=10000`. |
| 4. Imagens sob controle | Entregar cópias web redimensionadas (ex.: máx. `1200px`, sem EXIF) e enviar `Cache-Control: private, no-store` em cartas e manuscritos. | Entregar arquivos brutos com metadados EXIF ou permitir cache compartilhado (`public`). |
| 5. Ambiente e produção | Ler `PORTINARI_DATA_DIR`, `PORTINARI_ENV`, `PORTINARI_AUTH_MODE`, `PORTINARI_API_TOKEN` e `PORTINARI_CORS_ORIGINS` do ambiente; em `prod`, exigir auth em `/api/v1/acervos/*`, travar CORS e desativar `/docs` e `/redoc`. | Embutir tokens/chaves no código React ou deixar rotas de imagem fora da dependência de autenticação. |

## Core Pattern

```python
from pathlib import Path
from fastapi import Depends, HTTPException, Query
from pydantic import BaseModel


class CartaItem(BaseModel):
    id_doc: str
    remetente: str
    destinatario: str
    data: str


def resolver_caminho_seguro(base_dir: Path, nome_arquivo: str) -> Path:
    base_resolvida = base_dir.resolve()
    alvo = (base_resolvida / nome_arquivo).resolve()
    if not alvo.is_relative_to(base_resolvida) or not alvo.is_file():
        raise HTTPException(status_code=404, detail="Recurso não encontrado")
    return alvo


@router.get("/cartas", response_model=list[CartaItem])
def listar_cartas(
    pagina: int = Query(1, ge=1),
    limite: int = Query(20, ge=1, le=50),
    _: None = Depends(exigir_autenticacao),
) -> list[CartaItem]:
    ...
```

## Common Mistakes

| Atalho perigoso | Correção exigida |
| :--- | :--- |
| "É só localhost agora, depois travo." | Contratos e schemas vazados hoje viram dependência no frontend; oculte caminhos e feche schemas já na Etapa 1. |
| Retornar `data_root` em `GET /api/v1/health`. | Retorne apenas `"dados_disponiveis": true/false`, sem revelar a estrutura de diretórios do servidor. |
| Proteger apenas endpoints JSON e esquecer rotas de imagem. | Aplique o mesmo `Depends(exigir_autenticacao)` nas rotas `/imagem` e `/imagem/{arquivo}`. |
| Confiar apenas no `os.path.join` para nomes vindos da URL. | Use sempre `Path.resolve()` + `.is_relative_to(base.resolve())` contra `../`. |
| Criptografia de disco solta na nuvem/servidor. | No servidor institucional (PUC-Behring), aponte `PORTINARI_DATA_DIR` para volume criptografado em repouso (`LUKS`/`dm-crypt` ou `rclone mount`) atrás de HTTPS/TLS. |

## Verification Checklist

Antes de concluir qualquer etapa da API, valide nos testes (`pytest`):

1. Nenhum payload JSON retorna caminhos absolutos do sistema de arquivos (`/home`, `/srv`, `C:\`) nem campos brutos não declarados no schema.
2. Tentativas de *path traversal* (`..%2F..%2Fetc%2Fpasswd`, `../manifesto.json`) retornam `400` ou `404`.
3. Rotas paginadas rejeitam `limite > 50` com `422`.
4. Com `PORTINARI_AUTH_MODE=token` e `PORTINARI_ENV=prod`, requisições sem credencial válida falham com `401`/`403` em JSONs e imagens, e `/docs` e `/redoc` ficam indisponíveis.
5. `plataforma/web/dist/` não contém arquivos de `data/acervos/`.
