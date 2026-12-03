from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Response

from plataforma.api.config import ConfigPlataforma, obter_config
from plataforma.api.schemas.obras import (
    ObraDetalhe,
    ObrasPaginadasResponse,
    PaletasObrasResponse,
)
from plataforma.api.seguranca import exigir_autenticacao
from plataforma.api.services import cores_service

router_obras = APIRouter(
    prefix="/api/v1/acervos/{acervo_id}/obras",
    tags=["Obras e Cores"],
    dependencies=[Depends(exigir_autenticacao)],
)


@router_obras.get("", response_model=ObrasPaginadasResponse)
def listar_obras(
    acervo_id: str,
    pagina: int = Query(1, ge=1),
    limite: int = Query(20, ge=1, le=50),
    decada: str | None = Query(None, max_length=16),
    tecnica: str | None = Query(None, max_length=60),
    tema: str | None = Query(None, max_length=80),
    cor: str | None = Query(None, max_length=30),
    busca: str | None = Query(None, max_length=120),
    config: ConfigPlataforma = Depends(obter_config),
) -> ObrasPaginadasResponse:
    return cores_service.listar_obras(
        config=config,
        acervo_id=acervo_id,
        pagina=pagina,
        limite=limite,
        decada=decada,
        tecnica=tecnica,
        tema=tema,
        cor=cor,
        busca=busca,
    )


@router_obras.get("/paletas", response_model=PaletasObrasResponse)
def paletas_obras(
    acervo_id: str,
    config: ConfigPlataforma = Depends(obter_config),
) -> PaletasObrasResponse:
    return cores_service.obter_paletas(config=config, acervo_id=acervo_id)


@router_obras.get("/{obra_id}", response_model=ObraDetalhe)
def obter_obra(
    acervo_id: str,
    obra_id: str,
    config: ConfigPlataforma = Depends(obter_config),
) -> ObraDetalhe:
    return cores_service.obter_obra(
        config=config,
        acervo_id=acervo_id,
        obra_id=obra_id,
    )


@router_obras.get("/{obra_id}/imagem")
def obter_imagem_obra(
    acervo_id: str,
    obra_id: str,
    config: ConfigPlataforma = Depends(obter_config),
) -> Response:
    jpeg_bytes = cores_service.obter_imagem_obra_web(
        config=config,
        acervo_id=acervo_id,
        obra_id=obra_id,
    )
    return Response(
        content=jpeg_bytes,
        media_type="image/jpeg",
        headers={"Cache-Control": "private, no-store"},
    )
