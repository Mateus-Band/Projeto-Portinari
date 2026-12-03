from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict


class HealthResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["ok"]
    versao: str
    ambiente: Literal["dev", "prod"]
    dados_disponiveis: bool


class ResumoAcervo(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    nome: str
    periodo: str
    descricao: str | None = None
    poemas: int
    correspondencias: int
    paginasOcr: int
    obras: int


class StatusModulo(BaseModel):
    model_config = ConfigDict(extra="forbid")

    nome: str
    disponivel: bool
    modo: Literal["ativo", "opcional", "leitura"]
    detalhe: str


class StatusModelosResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    acervo_id: str
    bertimbau_pesos: bool
    ocr_alinhado: bool
    imagens_cartas: bool
    imagens_obras: bool
    modulos: list[StatusModulo]
