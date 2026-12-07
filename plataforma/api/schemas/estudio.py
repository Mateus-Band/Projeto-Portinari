from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from plataforma.api.schemas.obras import CorDominante
from plataforma.api.schemas.poemas import PalavraFrequencia


class ExtracaoPaletaResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    metodo: Literal["kmeans", "meanshift", "hsv"]
    cores: list[CorDominante]
    largura_original: int
    altura_original: int
    n_pixels_amostrados: int


class ExecutarPoemasEstudioRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    modelo: Literal["lexico", "spacy", "stanza", "udpipe2"] = "lexico"
    contexto: Literal["poema", "verso", "token"] = "poema"
    sem_stopwords: bool = True
    normalizar_maiusculas: bool = True
    texto: str | None = Field(None, min_length=1, max_length=4000)
    limite_poemas: int = Field(50, ge=1, le=50)


class ExecutarPoemasEstudioResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["concluido"]
    modelo: str
    contexto: Literal["poema", "verso", "token"]
    sem_stopwords: bool
    normalizar_maiusculas: bool
    n_poemas_analisados: int
    n_unidades: int
    n_tokens: int
    n_tipos: int
    ttr: float
    hapax: int
    top_palavras: list[PalavraFrequencia]
