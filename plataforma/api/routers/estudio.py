from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, File, Form, UploadFile

from plataforma.api.config import ConfigPlataforma, obter_config
from plataforma.api.schemas.estudio import (
    ExecutarPoemasEstudioRequest,
    ExecutarPoemasEstudioResponse,
    ExtracaoPaletaResponse,
)
from plataforma.api.seguranca import exigir_autenticacao
from plataforma.api.services import estudio_service

router_estudio = APIRouter(
    prefix="/api/v1/acervos/{acervo_id}/estudio",
    tags=["Modo Estúdio"],
    dependencies=[Depends(exigir_autenticacao)],
)


@router_estudio.post("/cores/extrair", response_model=ExtracaoPaletaResponse)
async def extrair_cores_upload(
    acervo_id: str,
    arquivo: UploadFile = File(...),
    metodo: Literal["kmeans", "meanshift", "hsv"] = Form("kmeans"),
    n_cores: int = Form(5, ge=2, le=8),
    config: ConfigPlataforma = Depends(obter_config),
) -> ExtracaoPaletaResponse:
    conteudo = await arquivo.read(estudio_service.MAX_UPLOAD_BYTES + 1)
    return estudio_service.extrair_paleta_bytes(
        config=config,
        acervo_id=acervo_id,
        conteudo=conteudo,
        content_type=arquivo.content_type,
        metodo=metodo,
        n_cores=n_cores,
    )


@router_estudio.post("/poemas/executar", response_model=ExecutarPoemasEstudioResponse)
def executar_poemas_estudio(
    acervo_id: str,
    payload: ExecutarPoemasEstudioRequest,
    config: ConfigPlataforma = Depends(obter_config),
) -> ExecutarPoemasEstudioResponse:
    return estudio_service.executar_pipeline_poemas(
        config=config,
        acervo_id=acervo_id,
        params=payload,
    )
