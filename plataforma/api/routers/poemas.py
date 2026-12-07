from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, Query, Response

from plataforma.api.config import ConfigPlataforma, obter_config
from plataforma.api.schemas.poemas import (
    AvaliacaoClassificadorResponse,
    GrafoResponse,
    LexicoResponse,
    MorfologiaResponse,
    PoemaDetalhe,
    PoemasPaginadosResponse,
    PredicaoBertimbauRequest,
    PredicaoBertimbauResponse,
)
from plataforma.api.seguranca import exigir_autenticacao
from plataforma.api.services import poemas_service

router_poemas = APIRouter(
    prefix="/api/v1/acervos/{acervo_id}/poemas",
    tags=["Poemas"],
    dependencies=[Depends(exigir_autenticacao)],
)


@router_poemas.get("", response_model=PoemasPaginadosResponse)
def listar_poemas(
    acervo_id: str,
    pagina: int = Query(1, ge=1),
    limite: int = Query(20, ge=1, le=50),
    busca: str | None = Query(None, max_length=120),
    ano: str | None = Query(None, max_length=16),
    com_obra: bool | None = None,
    config: ConfigPlataforma = Depends(obter_config),
) -> PoemasPaginadosResponse:
    return poemas_service.listar_poemas(
        config=config,
        acervo_id=acervo_id,
        pagina=pagina,
        limite=limite,
        busca=busca,
        ano=ano,
        com_obra=com_obra,
    )


@router_poemas.get("/lexico", response_model=LexicoResponse)
def lexico_poemas(
    acervo_id: str,
    sem_stopwords: bool = True,
    top_n: int = Query(25, ge=1, le=50),
    config: ConfigPlataforma = Depends(obter_config),
) -> LexicoResponse:
    return poemas_service.obter_lexico(
        config=config,
        acervo_id=acervo_id,
        sem_stopwords=sem_stopwords,
        top_n=top_n,
    )


@router_poemas.get("/morfologia", response_model=MorfologiaResponse)
def morfologia_poemas(
    acervo_id: str,
    sem_stopwords: bool = True,
    top_tracos: int = Query(15, ge=1, le=50),
    config: ConfigPlataforma = Depends(obter_config),
) -> MorfologiaResponse:
    return poemas_service.obter_morfologia(
        config=config,
        acervo_id=acervo_id,
        sem_stopwords=sem_stopwords,
        top_tracos=top_tracos,
    )


@router_poemas.get("/grafo", response_model=GrafoResponse)
def grafo_poemas(
    acervo_id: str,
    origem: str | None = Query(None, max_length=64),
    destino: str | None = Query(None, max_length=64),
    raiz: str | None = Query(None, max_length=64),
    peso_min: int = Query(3, ge=1, le=50),
    max_nos: int = Query(25, ge=2, le=50),
    config: ConfigPlataforma = Depends(obter_config),
) -> GrafoResponse:
    return poemas_service.obter_grafo(
        config=config,
        acervo_id=acervo_id,
        origem=origem,
        destino=destino,
        raiz=raiz,
        peso_min=peso_min,
        max_nos=max_nos,
    )


@router_poemas.get("/classificador/avaliacao", response_model=AvaliacaoClassificadorResponse)
def classificador_avaliacao(
    acervo_id: str,
    conjunto: Literal["teste", "validacao"] = "teste",
    config: ConfigPlataforma = Depends(obter_config),
) -> AvaliacaoClassificadorResponse:
    return poemas_service.obter_avaliacao_classificador(
        config=config,
        acervo_id=acervo_id,
        conjunto=conjunto,
    )


@router_poemas.post("/classificador/predizer", response_model=PredicaoBertimbauResponse)
def classificador_predizer(
    acervo_id: str,
    payload: PredicaoBertimbauRequest,
    config: ConfigPlataforma = Depends(obter_config),
) -> PredicaoBertimbauResponse:
    return poemas_service.predizer_bertimbau(
        config=config,
        acervo_id=acervo_id,
        texto=payload.texto,
    )


@router_poemas.get("/{poema_id}", response_model=PoemaDetalhe)
def obter_poema(
    acervo_id: str,
    poema_id: str,
    config: ConfigPlataforma = Depends(obter_config),
) -> PoemaDetalhe:
    return poemas_service.obter_poema(
        config=config,
        acervo_id=acervo_id,
        poema_id=poema_id,
    )


@router_poemas.get("/{poema_id}/imagem")
def obter_imagem_obra_poema(
    acervo_id: str,
    poema_id: str,
    config: ConfigPlataforma = Depends(obter_config),
) -> Response:
    jpeg_bytes = poemas_service.obter_imagem_obra_poema(
        config=config,
        acervo_id=acervo_id,
        poema_id=poema_id,
    )
    return Response(
        content=jpeg_bytes,
        media_type="image/jpeg",
        headers={"Cache-Control": "private, no-store"},
    )
