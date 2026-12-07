from __future__ import annotations

from typing import Awaitable, Callable

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from plataforma.api.config import ConfigPlataforma, obter_config
from plataforma.api.routers.acervos import router_acervos, router_sistema
from plataforma.api.routers.cartas import router_cartas
from plataforma.api.routers.estudio import router_estudio
from plataforma.api.routers.musicalizacao import router_musicalizacao
from plataforma.api.routers.obras import router_obras
from plataforma.api.routers.poemas import router_poemas


def _cabecalhos_protecao(caminho: str) -> dict[str, str]:
    cabecalhos = {
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "X-Frame-Options": "DENY",
    }
    if caminho.startswith("/api/v1/acervos"):
        cabecalhos["Cache-Control"] = "private, no-store"
    return cabecalhos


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
        for chave, valor in _cabecalhos_protecao(request.url.path).items():
            resposta.headers.setdefault(chave, valor)
        return resposta

    @aplicacao.exception_handler(Exception)
    async def tratar_erro_interno(request: Request, exc: Exception) -> JSONResponse:
        return JSONResponse(
            status_code=500,
            content={"detail": "Erro interno no servidor"},
            headers=_cabecalhos_protecao(request.url.path),
        )

    aplicacao.include_router(router_sistema)
    aplicacao.include_router(router_acervos)
    aplicacao.include_router(router_poemas)
    aplicacao.include_router(router_cartas)
    aplicacao.include_router(router_obras)
    aplicacao.include_router(router_estudio)
    aplicacao.include_router(router_musicalizacao)
    return aplicacao


app = criar_app()
