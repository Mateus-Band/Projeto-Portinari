from __future__ import annotations

from fastapi import APIRouter, Depends

from plataforma.api.config import ConfigPlataforma, obter_config
from plataforma.api.schemas.acervos import (
    HealthResponse,
    ResumoAcervo,
    StatusModelosResponse,
)
from plataforma.api.seguranca import exigir_autenticacao
from plataforma.api.services import acervo_service

router_sistema = APIRouter(prefix="/api/v1", tags=["Sistema"])
router_acervos = APIRouter(
    prefix="/api/v1/acervos",
    tags=["Acervos"],
    dependencies=[Depends(exigir_autenticacao)],
)


@router_sistema.get("/health", response_model=HealthResponse)
def health(config: ConfigPlataforma = Depends(obter_config)) -> HealthResponse:
    return HealthResponse(
        status="ok",
        versao=config.versao,
        ambiente=config.env,
        dados_disponiveis=config.acervos_dir.is_dir(),
    )


@router_acervos.get("", response_model=list[ResumoAcervo])
def listar_acervos(config: ConfigPlataforma = Depends(obter_config)) -> list[ResumoAcervo]:
    return acervo_service.listar_acervos(config)


@router_acervos.get("/{acervo_id}", response_model=ResumoAcervo)
def obter_acervo(
    acervo_id: str,
    config: ConfigPlataforma = Depends(obter_config),
) -> ResumoAcervo:
    return acervo_service.obter_resumo_acervo(config, acervo_id)


@router_acervos.get("/{acervo_id}/status-modelos", response_model=StatusModelosResponse)
def status_modelos(
    acervo_id: str,
    config: ConfigPlataforma = Depends(obter_config),
) -> StatusModelosResponse:
    return acervo_service.obter_status_modelos(config, acervo_id)
