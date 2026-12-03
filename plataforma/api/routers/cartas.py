from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from fastapi.responses import FileResponse

from plataforma.api.config import ConfigPlataforma, obter_config
from plataforma.api.schemas.cartas import (
    CartasPaginadasResponse,
    EstatisticasCartasResponse,
    InspecaoCartaOcrResponse,
)
from plataforma.api.schemas.poemas import GrafoResponse
from plataforma.api.seguranca import exigir_autenticacao
from plataforma.api.services import cartas_service

router_cartas = APIRouter(
    prefix="/api/v1/acervos/{acervo_id}/cartas",
    tags=["Cartas e OCR"],
    dependencies=[Depends(exigir_autenticacao)],
)


@router_cartas.get("", response_model=CartasPaginadasResponse)
def listar_cartas(
    acervo_id: str,
    pagina: int = Query(1, ge=1),
    limite: int = Query(20, ge=1, le=50),
    remetente: str | None = Query(None, max_length=120),
    destinatario: str | None = Query(None, max_length=120),
    tipo: str | None = Query(None, max_length=60),
    ano_inicio: int | None = Query(None, ge=1800, le=2100),
    ano_fim: int | None = Query(None, ge=1800, le=2100),
    busca: str | None = Query(None, max_length=120),
    config: ConfigPlataforma = Depends(obter_config),
) -> CartasPaginadasResponse:
    return cartas_service.listar_cartas(
        config=config,
        acervo_id=acervo_id,
        pagina=pagina,
        limite=limite,
        remetente=remetente,
        destinatario=destinatario,
        tipo=tipo,
        ano_inicio=ano_inicio,
        ano_fim=ano_fim,
        busca=busca,
    )


@router_cartas.get("/estatisticas", response_model=EstatisticasCartasResponse)
def estatisticas_cartas(
    acervo_id: str,
    config: ConfigPlataforma = Depends(obter_config),
) -> EstatisticasCartasResponse:
    return cartas_service.obter_estatisticas(config=config, acervo_id=acervo_id)


@router_cartas.get("/rede", response_model=GrafoResponse)
def rede_epistolar(
    acervo_id: str,
    peso_min: int = Query(1, ge=1, le=50),
    max_nos: int = Query(25, ge=2, le=50),
    config: ConfigPlataforma = Depends(obter_config),
) -> GrafoResponse:
    return cartas_service.obter_rede_epistolar(
        config=config,
        acervo_id=acervo_id,
        peso_min=peso_min,
        max_nos=max_nos,
    )


@router_cartas.get("/{id_doc}/ocr", response_model=InspecaoCartaOcrResponse)
def inspecionar_ocr_carta(
    acervo_id: str,
    id_doc: str,
    config: ConfigPlataforma = Depends(obter_config),
) -> InspecaoCartaOcrResponse:
    return cartas_service.obter_ocr_carta(
        config=config,
        acervo_id=acervo_id,
        id_doc=id_doc,
    )


@router_cartas.get("/{id_doc}/imagem/{arquivo:path}")
def obter_imagem_carta(
    acervo_id: str,
    id_doc: str,
    arquivo: str,
    config: ConfigPlataforma = Depends(obter_config),
) -> FileResponse:
    caminho, media_type = cartas_service.obter_imagem_carta(
        config=config,
        acervo_id=acervo_id,
        id_doc=id_doc,
        arquivo=arquivo,
    )
    return FileResponse(
        path=caminho,
        media_type=media_type,
        headers={"Cache-Control": "private, no-store"},
    )
