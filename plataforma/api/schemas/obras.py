from __future__ import annotations

from pydantic import BaseModel, ConfigDict


class CorDominante(BaseModel):
    model_config = ConfigDict(extra="forbid")

    hex: str
    rgb: tuple[int, int, int]
    proporcao: float
    nome_faixa: str


class ObraResumo(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    titulo: str
    codigo_fco: str | None = None
    numero_cr: str | None = None
    ano: int | None = None
    decada: str | None = None
    tipo_obra: str | None = None
    tecnica: str | None = None
    suporte: str | None = None
    temas: list[str]
    cor_predominante: CorDominante | None = None
    tem_imagem: bool


class ObraDetalhe(ObraResumo):
    model_config = ConfigDict(extra="forbid")

    data_texto: str | None = None
    descricao_resumida: str | None = None
    descricao_completa: str | None = None
    local_producao: str | None = None
    autoria: str | None = None
    dimensoes: str | None = None
    altura: float | None = None
    largura: float | None = None
    pessoas_retratadas: list[str]
    cores: list[CorDominante]


class ObrasPaginadasResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    total: int
    pagina: int
    limite: int
    itens: list[ObraResumo]


class FaixaCromaticaResumo(BaseModel):
    model_config = ConfigDict(extra="forbid")

    faixa: str
    hex_representativo: str
    quantidade_obras: int
    proporcao_media: float


class PaletaDecadaItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    decada: str
    total_obras: int
    faixas: list[FaixaCromaticaResumo]


class PaletasObrasResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    total_obras_com_cor: int
    global_faixas: list[FaixaCromaticaResumo]
    por_decada: list[PaletaDecadaItem]
