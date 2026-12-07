from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict


class CartaResumo(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id_doc: str
    pagina: int | None = None
    remetente: str
    destinatario: str
    data: str
    ano: int | None = None
    tipo_doc: str
    onomastico: str | None = None
    memo_resumo: str
    tem_ocr: bool


class CartasPaginadasResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    total: int
    pagina: int
    limite: int
    itens: list[CartaResumo]


class ContagemRotulo(BaseModel):
    model_config = ConfigDict(extra="forbid")

    rotulo: str
    quantidade: int


class SerieAnualItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    ano: int
    quantidade: int


class EstatisticasCartasResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    total_cartas: int
    total_com_ano: int
    total_com_ocr: int
    serie_anual: list[SerieAnualItem]
    por_tipo: list[ContagemRotulo]
    top_remetentes: list[ContagemRotulo]
    top_destinatarios: list[ContagemRotulo]


class InspecaoCartaOcrResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id_doc: str
    remetente: str
    destinatario: str
    data: str
    tipo_doc: str
    resumo: str
    texto_diplomatico: str
    texto_normalizado: str
    paginas_imagens: list[str]
    ocr_disponivel: bool
    fonte_ocr: Literal["alinhado", "normalizado", "nenhum"]
    idioma: str | None = None
    tipo_escrita: str | None = None
    pessoas_citadas: list[str]
    locais_citados: list[str]
    obras_citadas: list[str]
