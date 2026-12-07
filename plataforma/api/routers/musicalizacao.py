from __future__ import annotations

from fastapi import APIRouter, Depends

from plataforma.api.config import ConfigPlataforma, obter_config
from plataforma.api.schemas.musicalizacao import StatusMusicalizacaoResponse
from plataforma.api.seguranca import exigir_autenticacao
from plataforma.api.services import musicalizacao_service

router_musicalizacao = APIRouter(
    prefix="/api/v1/acervos/{acervo_id}/musicalizacao",
    tags=["Musicalização"],
    dependencies=[Depends(exigir_autenticacao)],
)


@router_musicalizacao.get("/status", response_model=StatusMusicalizacaoResponse)
def status_musicalizacao(
    acervo_id: str,
    config: ConfigPlataforma = Depends(obter_config),
) -> StatusMusicalizacaoResponse:
    return musicalizacao_service.obter_status_musicalizacao(
        config=config,
        acervo_id=acervo_id,
    )
