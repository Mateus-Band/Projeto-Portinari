from __future__ import annotations

import csv
import json
import re
from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal

import networkx as nx
from fastapi import HTTPException

from plataforma.api.config import ConfigPlataforma, resolver_caminho_seguro
from plataforma.api.schemas.cartas import (
    CartaResumo,
    CartasPaginadasResponse,
    ContagemRotulo,
    EstatisticasCartasResponse,
    InspecaoCartaOcrResponse,
    SerieAnualItem,
)
from plataforma.api.schemas.poemas import ArestaGrafo, GrafoResponse, NoGrafo
from plataforma.api.services.acervo_service import (
    EXTENSOES_IMAGEM,
    carregar_manifesto,
    renderizar_imagem_web_jpeg,
    resolver_opcional,
)

ANO_REGEX = re.compile(r"(1[89]\d{2}|20\d{2})")
DOC_CANONICO_REGEX = re.compile(r"^(?:CO[_-])?(?:CO[_-])?(\d+)$", re.IGNORECASE)
_CACHE_CARTAS: dict[tuple[Any, ...], _AcervoCartasIndexado] = {}
_CACHE_IMAGENS_CARTAS: dict[str, dict[str, Path]] = {}


@dataclass(frozen=True)
class _OcrRegistro:
    id_documento: str
    id_co_detectado: str | None
    arquivos: list[str]
    texto_diplomatico: str
    texto_normalizado: str
    resumo_normalizado: str
    idioma: str | None
    tipo_escrita: str | None
    pessoas_citadas: list[str]
    locais_citados: list[str]
    obras_citadas: list[str]
    fonte: Literal["alinhado", "normalizado"]
    data_ocr: str | None


@dataclass(frozen=True)
class _CartaRegistro:
    id_doc: str
    pagina: int | None
    remetente: str
    destinatario: str
    data: str
    ano: int | None
    tipo_doc: str
    onomastico: str | None
    memo_resumo: str


@dataclass(frozen=True)
class _AcervoCartasIndexado:
    cartas: list[_CartaRegistro]
    cartas_por_chave: dict[str, _CartaRegistro]
    ocr_por_chave: dict[str, _OcrRegistro]


def _limpar_texto(valor: Any) -> str | None:
    if valor is None:
        return None
    texto = str(valor).strip()
    if not texto or texto.lower() in {"nan", "none", "null"}:
        return None
    return texto


def _parse_int_opcional(valor: Any) -> int | None:
    texto = _limpar_texto(valor)
    if texto is None:
        return None
    if texto.endswith(".0") and texto[:-2].lstrip("-").isdigit():
        texto = texto[:-2]
    try:
        return int(texto)
    except ValueError:
        return None


def _extrair_ano(data_texto: str) -> int | None:
    match = ANO_REGEX.search(data_texto)
    return int(match.group(1)) if match else None


def _chave_canonica_doc(valor: str) -> str:
    texto = valor.strip()
    match = DOC_CANONICO_REGEX.fullmatch(texto)
    if match:
        return f"CO_{int(match.group(1)):04d}"
    return texto.upper()


def _chaves_doc(valor: str | None) -> list[str]:
    texto = _limpar_texto(valor)
    if texto is None:
        return []
    upper = texto.upper()
    canon = _chave_canonica_doc(texto)
    return [upper] if upper == canon else [upper, canon]


def _sanitizar_arquivos(arquivos: Any) -> list[str]:
    if not isinstance(arquivos, list):
        return []
    limpos: list[str] = []
    for item in arquivos:
        if not isinstance(item, str):
            continue
        nome = Path(item.replace("\\", "/")).name.strip()
        if nome and nome not in {".", ".."}:
            limpos.append(nome)
    return limpos


def _lista_textos(valor: Any) -> list[str]:
    if not isinstance(valor, list):
        return []
    return [str(item).strip() for item in valor if _limpar_texto(item)]


def _ler_jsonl_ocr(
    caminho: Path | None,
    fonte: Literal["alinhado", "normalizado"],
    destino: dict[str, _OcrRegistro],
) -> None:
    if caminho is None or not caminho.is_file():
        return
    with caminho.open("r", encoding="utf-8-sig", errors="replace") as arquivo:
        for linha in arquivo:
            if not linha.strip():
                continue
            try:
                dado = json.loads(linha)
            except json.JSONDecodeError:
                continue
            if not isinstance(dado, dict):
                continue

            id_doc = _limpar_texto(dado.get("id_documento")) or ""
            id_detectado = _limpar_texto(dado.get("id_co_detectado"))
            campos = dado.get("campos") if isinstance(dado.get("campos"), dict) else {}

            registro = _OcrRegistro(
                id_documento=id_doc,
                id_co_detectado=id_detectado,
                arquivos=_sanitizar_arquivos(dado.get("arquivos")),
                texto_diplomatico=_limpar_texto(dado.get("texto_diplomatico")) or "",
                texto_normalizado=_limpar_texto(dado.get("texto_normalizado")) or "",
                resumo_normalizado=_limpar_texto(dado.get("resumo_normalizado")) or "",
                idioma=_limpar_texto(dado.get("idioma")),
                tipo_escrita=_limpar_texto(dado.get("tipo_escrita")),
                pessoas_citadas=_lista_textos(dado.get("pessoas_citadas")),
                locais_citados=_lista_textos(dado.get("locais_citados")),
                obras_citadas=_lista_textos(dado.get("obras_citadas")),
                fonte=fonte,
                data_ocr=_limpar_texto(campos.get("data")),
            )

            chaves = _chaves_doc(id_detectado) + _chaves_doc(id_doc)
            if id_doc.upper().startswith("CO_") and len(id_doc) > 3:
                chaves.extend(_chaves_doc(id_doc[3:]))

            vistos: set[str] = set()
            for chave in chaves:
                if chave not in vistos:
                    vistos.add(chave)
                    destino[chave] = registro


def _buscar_ocr(indexado: _AcervoCartasIndexado, id_doc: str) -> _OcrRegistro | None:
    for chave in _chaves_doc(id_doc):
        if chave in indexado.ocr_por_chave:
            return indexado.ocr_por_chave[chave]
    return None


def _carregar_cartas(
    config: ConfigPlataforma, acervo_id: str
) -> tuple[Path, dict[str, Any], _AcervoCartasIndexado]:
    pasta_acervo, manifesto = carregar_manifesto(config, acervo_id)
    modulos = manifesto.get("modulos") if isinstance(manifesto.get("modulos"), dict) else {}
    corr_cfg = (
        modulos.get("correspondencias")
        if isinstance(modulos.get("correspondencias"), dict)
        else {}
    )

    csv_path = resolver_opcional(pasta_acervo, corr_cfg.get("metadados"))
    if csv_path is None or not csv_path.is_file():
        raise HTTPException(
            status_code=404, detail="Metadados de correspondências indisponíveis neste acervo"
        )

    ocr_norm_path = resolver_opcional(pasta_acervo, corr_cfg.get("ocr_normalizado"))
    ocr_alinhado_path = resolver_opcional(pasta_acervo, corr_cfg.get("ocr_alinhado"))

    def _stat_chave(caminho: Path | None) -> tuple[str, int, int]:
        if caminho is None or not caminho.is_file():
            return ("", 0, 0)
        st = caminho.stat()
        return (str(caminho), st.st_mtime_ns, st.st_size)

    m_stat = (pasta_acervo / "manifesto.json").stat()
    chave_cache = (
        str(pasta_acervo),
        m_stat.st_mtime_ns,
        m_stat.st_size,
        _stat_chave(csv_path),
        _stat_chave(ocr_norm_path),
        _stat_chave(ocr_alinhado_path),
    )
    if chave_cache in _CACHE_CARTAS:
        return pasta_acervo, corr_cfg, _CACHE_CARTAS[chave_cache]

    ocr_por_chave: dict[str, _OcrRegistro] = {}
    _ler_jsonl_ocr(ocr_norm_path, "normalizado", ocr_por_chave)
    _ler_jsonl_ocr(ocr_alinhado_path, "alinhado", ocr_por_chave)

    cartas: list[_CartaRegistro] = []
    cartas_por_chave: dict[str, _CartaRegistro] = {}
    with csv_path.open("r", encoding="utf-8-sig", errors="replace", newline="") as arquivo:
        for linha in csv.DictReader(arquivo):
            id_doc = _limpar_texto(linha.get("id_doc"))
            if not id_doc:
                continue
            data_texto = _limpar_texto(linha.get("data")) or ""
            carta = _CartaRegistro(
                id_doc=id_doc,
                pagina=_parse_int_opcional(linha.get("pagina")),
                remetente=_limpar_texto(linha.get("remetente")) or "",
                destinatario=_limpar_texto(linha.get("destinatario")) or "",
                data=data_texto,
                ano=_extrair_ano(data_texto),
                tipo_doc=_limpar_texto(linha.get("tipo_doc")) or "",
                onomastico=_limpar_texto(linha.get("onomastico")),
                memo_resumo=_limpar_texto(linha.get("memo_resumo")) or "",
            )
            cartas.append(carta)
            for chave in _chaves_doc(id_doc):
                cartas_por_chave.setdefault(chave, carta)

    indexado = _AcervoCartasIndexado(
        cartas=cartas,
        cartas_por_chave=cartas_por_chave,
        ocr_por_chave=ocr_por_chave,
    )
    _CACHE_CARTAS[chave_cache] = indexado
    return pasta_acervo, corr_cfg, indexado


def listar_cartas(
    config: ConfigPlataforma,
    acervo_id: str,
    pagina: int,
    limite: int,
    remetente: str | None = None,
    destinatario: str | None = None,
    tipo: str | None = None,
    ano_inicio: int | None = None,
    ano_fim: int | None = None,
    busca: str | None = None,
) -> CartasPaginadasResponse:
    _, _, indexado = _carregar_cartas(config, acervo_id)

    rem_norm = remetente.strip().lower() if remetente and remetente.strip() else None
    dest_norm = destinatario.strip().lower() if destinatario and destinatario.strip() else None
    tipo_norm = tipo.strip().lower() if tipo and tipo.strip() else None
    busca_norm = busca.strip().lower() if busca and busca.strip() else None

    filtradas: list[_CartaRegistro] = []
    for carta in indexado.cartas:
        if rem_norm and rem_norm not in carta.remetente.lower():
            continue
        if dest_norm and dest_norm not in carta.destinatario.lower():
            continue
        if tipo_norm and tipo_norm not in carta.tipo_doc.lower():
            continue
        if ano_inicio is not None and (carta.ano is None or carta.ano < ano_inicio):
            continue
        if ano_fim is not None and (carta.ano is None or carta.ano > ano_fim):
            continue
        if busca_norm:
            alvos = " ".join(
                [
                    carta.id_doc,
                    carta.remetente,
                    carta.destinatario,
                    carta.onomastico or "",
                    carta.memo_resumo,
                ]
            ).lower()
            if busca_norm not in alvos:
                continue
        filtradas.append(carta)

    total = len(filtradas)
    inicio = (pagina - 1) * limite
    fatia = filtradas[inicio : inicio + limite]

    itens = [
        CartaResumo(
            id_doc=c.id_doc,
            pagina=c.pagina,
            remetente=c.remetente,
            destinatario=c.destinatario,
            data=c.data,
            ano=c.ano,
            tipo_doc=c.tipo_doc,
            onomastico=c.onomastico,
            memo_resumo=c.memo_resumo,
            tem_ocr=_buscar_ocr(indexado, c.id_doc) is not None,
        )
        for c in fatia
    ]
    return CartasPaginadasResponse(total=total, pagina=pagina, limite=limite, itens=itens)


def _ordenar_contagem(contador: Counter[str], limite: int = 15) -> list[ContagemRotulo]:
    pares = sorted(contador.items(), key=lambda kv: (-kv[1], kv[0]))[:limite]
    return [ContagemRotulo(rotulo=rotulo, quantidade=qtd) for rotulo, qtd in pares]


def obter_estatisticas(
    config: ConfigPlataforma, acervo_id: str
) -> EstatisticasCartasResponse:
    _, _, indexado = _carregar_cartas(config, acervo_id)

    anos: Counter[int] = Counter()
    tipos: Counter[str] = Counter()
    remetentes: Counter[str] = Counter()
    destinatarios: Counter[str] = Counter()
    total_com_ocr = 0

    for carta in indexado.cartas:
        if carta.ano is not None:
            anos[carta.ano] += 1
        if carta.tipo_doc:
            tipos[carta.tipo_doc] += 1
        if carta.remetente:
            remetentes[carta.remetente] += 1
        if carta.destinatario:
            destinatarios[carta.destinatario] += 1
        if _buscar_ocr(indexado, carta.id_doc) is not None:
            total_com_ocr += 1

    serie_anual = [
        SerieAnualItem(ano=ano, quantidade=anos[ano]) for ano in sorted(anos)
    ]

    return EstatisticasCartasResponse(
        total_cartas=len(indexado.cartas),
        total_com_ano=sum(anos.values()),
        total_com_ocr=total_com_ocr,
        serie_anual=serie_anual,
        por_tipo=_ordenar_contagem(tipos),
        top_remetentes=_ordenar_contagem(remetentes),
        top_destinatarios=_ordenar_contagem(destinatarios),
    )


def obter_rede_epistolar(
    config: ConfigPlataforma,
    acervo_id: str,
    peso_min: int,
    max_nos: int,
) -> GrafoResponse:
    _, _, indexado = _carregar_cartas(config, acervo_id)

    arestas_peso: Counter[tuple[str, str]] = Counter()
    for carta in indexado.cartas:
        rem = carta.remetente.strip()
        dest = carta.destinatario.strip()
        if not rem or not dest or rem.casefold() == dest.casefold():
            continue
        par = (rem, dest) if rem <= dest else (dest, rem)
        arestas_peso[par] += 1

    grafo = nx.Graph()
    grau_ponderado: Counter[str] = Counter()
    for (u, v), peso in arestas_peso.items():
        if peso >= peso_min:
            grafo.add_edge(u, v, peso=peso)
            grau_ponderado[u] += peso
            grau_ponderado[v] += peso

    selecionados = [
        no
        for no, _ in sorted(grau_ponderado.items(), key=lambda kv: (-kv[1], kv[0]))[:max_nos]
    ]
    subgrafo = grafo.subgraph(selecionados).copy()

    grupos: dict[str, int] = {}
    if subgrafo.number_of_edges() > 0:
        comunidades = list(
            nx.algorithms.community.greedy_modularity_communities(subgrafo, weight="peso")
        )
        for idx_com, membros in enumerate(comunidades):
            for membro in membros:
                grupos[str(membro)] = idx_com
    for idx_no, no in enumerate(subgrafo.nodes()):
        grupos.setdefault(str(no), idx_no)

    nos_resp = [
        NoGrafo(
            id=no,
            rotulo=no,
            peso=grau_ponderado[no],
            grupo=grupos[no],
        )
        for no in selecionados
    ]
    arestas_resp = [
        ArestaGrafo(source=str(u), target=str(v), peso=int(attrs.get("peso", 1)))
        for u, v, attrs in subgrafo.edges(data=True)
    ]
    return GrafoResponse(nos=nos_resp, arestas=arestas_resp)


def _localizar_carta_e_ocr(
    indexado: _AcervoCartasIndexado, id_doc: str
) -> tuple[_CartaRegistro | None, _OcrRegistro | None]:
    carta = None
    for chave in _chaves_doc(id_doc):
        if chave in indexado.cartas_por_chave:
            carta = indexado.cartas_por_chave[chave]
            break
    ocr = _buscar_ocr(indexado, carta.id_doc if carta else id_doc)
    if carta is None and ocr is None:
        raise HTTPException(status_code=404, detail="Correspondência não encontrada")
    return carta, ocr


def obter_ocr_carta(
    config: ConfigPlataforma, acervo_id: str, id_doc: str
) -> InspecaoCartaOcrResponse:
    _, _, indexado = _carregar_cartas(config, acervo_id)
    carta, ocr = _localizar_carta_e_ocr(indexado, id_doc)

    if carta is not None:
        doc_id_resp = carta.id_doc
        remetente = carta.remetente
        destinatario = carta.destinatario
        data = carta.data
        tipo_doc = carta.tipo_doc
        resumo = carta.memo_resumo or (ocr.resumo_normalizado if ocr else "")
    else:
        assert ocr is not None
        doc_id_resp = ocr.id_documento
        remetente = ""
        destinatario = ""
        data = ocr.data_ocr or ""
        tipo_doc = ""
        resumo = ocr.resumo_normalizado

    if ocr is not None:
        return InspecaoCartaOcrResponse(
            id_doc=doc_id_resp,
            remetente=remetente,
            destinatario=destinatario,
            data=data,
            tipo_doc=tipo_doc,
            resumo=resumo,
            texto_diplomatico=ocr.texto_diplomatico,
            texto_normalizado=ocr.texto_normalizado,
            paginas_imagens=list(ocr.arquivos),
            ocr_disponivel=True,
            fonte_ocr=ocr.fonte,
            idioma=ocr.idioma,
            tipo_escrita=ocr.tipo_escrita,
            pessoas_citadas=list(ocr.pessoas_citadas),
            locais_citados=list(ocr.locais_citados),
            obras_citadas=list(ocr.obras_citadas),
        )

    return InspecaoCartaOcrResponse(
        id_doc=doc_id_resp,
        remetente=remetente,
        destinatario=destinatario,
        data=data,
        tipo_doc=tipo_doc,
        resumo=resumo,
        texto_diplomatico="",
        texto_normalizado="",
        paginas_imagens=[],
        ocr_disponivel=False,
        fonte_ocr="nenhum",
        idioma=None,
        tipo_escrita=None,
        pessoas_citadas=[],
        locais_citados=[],
        obras_citadas=[],
    )


def _indexar_imagens_cartas(imagens_dir: Path) -> dict[str, Path]:
    base = imagens_dir.resolve()
    indice: dict[str, Path] = {}
    for item in sorted(base.rglob("*")):
        if not item.is_file() or item.suffix.lower() not in EXTENSOES_IMAGEM:
            continue
        resolvido = item.resolve()
        if resolvido.is_relative_to(base):
            indice.setdefault(item.name, resolvido)
    _CACHE_IMAGENS_CARTAS[str(base)] = indice
    return indice


def _localizar_imagem_carta(imagens_dir: Path, arquivo: str) -> Path | None:
    alvo = resolver_caminho_seguro(imagens_dir, arquivo)
    if alvo.is_file():
        return alvo

    base = imagens_dir.resolve()
    indice = _CACHE_IMAGENS_CARTAS.get(str(base))
    if indice is not None:
        candidato = indice.get(arquivo)
        if (
            candidato is not None
            and candidato.is_file()
            and candidato.resolve().is_relative_to(base)
        ):
            return candidato

    indice = _indexar_imagens_cartas(base)
    candidato = indice.get(arquivo)
    if (
        candidato is not None
        and candidato.is_file()
        and candidato.resolve().is_relative_to(base)
    ):
        return candidato
    return None


def obter_imagem_carta(
    config: ConfigPlataforma,
    acervo_id: str,
    id_doc: str,
    arquivo: str,
    max_lado: int = 1200,
) -> bytes:
    if (
        not arquivo
        or "\x00" in arquivo
        or "/" in arquivo
        or "\\" in arquivo
        or ".." in arquivo
        or Path(arquivo).name != arquivo
        or Path(arquivo).suffix.lower() not in EXTENSOES_IMAGEM
    ):
        raise HTTPException(status_code=400, detail="Nome de arquivo de imagem inválido")

    pasta_acervo, corr_cfg, indexado = _carregar_cartas(config, acervo_id)
    _, ocr = _localizar_carta_e_ocr(indexado, id_doc)

    if ocr is None or arquivo not in ocr.arquivos:
        raise HTTPException(
            status_code=404, detail="Imagem não associada a esta correspondência"
        )

    imagens_dir = resolver_opcional(pasta_acervo, corr_cfg.get("imagens_dir"))
    if imagens_dir is None or not imagens_dir.is_dir():
        raise HTTPException(
            status_code=404,
            detail="Imagens de correspondências não sincronizadas no acervo local",
        )

    alvo = _localizar_imagem_carta(imagens_dir, arquivo)
    if alvo is None:
        raise HTTPException(status_code=404, detail="Imagem da correspondência não encontrada")

    return renderizar_imagem_web_jpeg(alvo, max_lado=max_lado)
