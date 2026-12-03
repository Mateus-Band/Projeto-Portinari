from __future__ import annotations

from typing import Awaitable, Callable

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware

from plataforma.api.config import ConfigPlataforma, obter_config
from plataforma.api.routers.acervos import router_acervos, router_sistema
from plataforma.api.routers.cartas import router_cartas
from plataforma.api.routers.obras import router_obras
from plataforma.api.routers.poemas import router_poemas


def criar_app(config: ConfigPlataforma | None = None) -> FastAPI:
    cfg = config or obter_config()
    em_prod = cfg.env == "prod"

    aplicacao = FastAPI(
        title="API Projeto Portinari",
        version=cfg.versao,
        docs_url=None if em_prod else "/docs",
        redoc_url=None if em_prod else "/redoc",
        openapi_url=None if em_prod else "/openapi.json",
    )

    aplicacao.dependency_overrides[obter_config] = lambda: cfg

    aplicacao.add_middleware(
        CORSMiddleware,
        allow_origins=list(cfg.cors_origins),
        allow_credentials=True,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @aplicacao.middleware("http")
    async def aplicar_cabecalhos_protecao(
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        resposta = await call_next(request)
        resposta.headers.setdefault("X-Content-Type-Options", "nosniff")
        resposta.headers.setdefault("Referrer-Policy", "no-referrer")
        if request.url.path.startswith("/api/v1/acervos"):
            resposta.headers.setdefault("Cache-Control", "private, no-store")
        return resposta

    aplicacao.include_router(router_sistema)
    aplicacao.include_router(router_acervos)
    aplicacao.include_router(router_poemas)
    aplicacao.include_router(router_cartas)
    aplicacao.include_router(router_obras)
    return aplicacao


app = criar_app()
