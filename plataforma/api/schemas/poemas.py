from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class PoemaResumo(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    pagina: int | None = None
    titulo: str | None = None
    ano: str | None = None
    ano_poema: str | None = None
    local_poema: str | None = None
    tem_obra_associada: bool
    trecho: str


class PoemaDetalhe(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    pagina: int | None = None
    estrofes: str
    versos: list[str]
    titulo: str | None = None
    ano: str | None = None
    tecnica: str | None = None
    local: str | None = None
    dimensoes: str | None = None
    colecao: str | None = None
    local_poema: str | None = None
    dia_poema: str | None = None
    mes_poema: str | None = None
    ano_poema: str | None = None
    tem_obra_associada: bool
    tem_imagem_obra: bool = False


class PoemasPaginadosResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    total: int
    pagina: int
    limite: int
    itens: list[PoemaResumo]


class PalavraFrequencia(BaseModel):
    model_config = ConfigDict(extra="forbid")

    palavra: str
    freq: int
    df: int
    rank: int


class LexicoResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    n_poemas: int
    n_tokens_total: int
    n_tipos: int
    ttr_global: float
    hapax: int
    prop_hapax_vocabulario: float
    sem_stopwords: bool
    top_palavras: list[PalavraFrequencia]
    curva_zipf: list[PalavraFrequencia]


class ClassePosItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    pos: str
    n_todas: int
    n_sem_stop: int
    prop_todas: float
    prop_sem_stop: float


class TracoMorfologicoItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    traco: str
    n_todas: int
    n_sem_stop: int
    prop_palavras: float


class MorfologiaResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    disponivel: bool
    sem_stopwords: bool
    classes_pos: list[ClassePosItem]
    tracos: list[TracoMorfologicoItem]


class NoGrafo(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    rotulo: str
    peso: int | None = None
    grupo: int | str | None = None


class ArestaGrafo(BaseModel):
    model_config = ConfigDict(extra="forbid")

    source: str
    target: str
    peso: int


class GrafoResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    nos: list[NoGrafo]
    arestas: list[ArestaGrafo]
    caminho_dijkstra: list[str] | None = None
    custo_dijkstra: float | None = None


class MatrizConfusao(BaseModel):
    model_config = ConfigDict(extra="forbid")

    tp: int
    tn: int
    fp: int
    fn: int


class AvaliacaoClassificadorResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    conjunto: Literal["teste", "validacao"]
    disponivel: bool
    total_amostras: int
    acuracia: float
    precisao: float
    revocacao: float
    f1: float
    matriz_confusao: MatrizConfusao


class PredicaoBertimbauRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    texto: str = Field(min_length=3, max_length=4000)


class PredicaoBertimbauResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    texto: str
    autor_portinari: bool
    probabilidade_portinari: float
    disponivel: bool
    mensagem: str | None = None
