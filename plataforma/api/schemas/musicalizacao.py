from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict


class ModuloMusicalizacao(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    nome: str
    status: Literal["planejado", "ativo"]
    descricao: str
    formatos_saida: list[str]


class StatusMusicalizacaoResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    acervo_id: str
    disponivel: bool
    status: Literal["planejado", "parcial", "ativo"]
    fontes_prontas: dict[str, bool]
    modulos_planejados: list[ModuloMusicalizacao]
    mensagem: str
