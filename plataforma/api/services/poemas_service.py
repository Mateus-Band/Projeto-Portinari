from __future__ import annotations

import csv
import importlib.util
import re
import threading
import unicodedata
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal

import networkx as nx
from fastapi import HTTPException

from portinari import caminhos
from plataforma.api.config import ConfigPlataforma
from plataforma.api.schemas.poemas import (
    ArestaGrafo,
    AvaliacaoClassificadorResponse,
    ClassePosItem,
    GrafoResponse,
    LexicoResponse,
    MatrizConfusao,
    MorfologiaResponse,
    NoGrafo,
    PalavraFrequencia,
    PoemaDetalhe,
    PoemaResumo,
    PoemasPaginadosResponse,
    PredicaoBertimbauResponse,
    TracoMorfologicoItem,
)
from plataforma.api.services.acervo_service import (
    EXTENSOES_IMAGEM,
    carregar_manifesto,
    renderizar_imagem_web_jpeg,
    resolver_opcional,
)

PAGINA_LIVRO_RE = re.compile(r"^pagina_(\d+)_")
_CACHE_IMAGENS_OBRAS_TITULO: dict[tuple[str, int, int, str], dict[tuple[str, str], Path]] = {}

TOKEN_RE = re.compile(r"\b\w+\b", re.UNICODE)
_STOPWORDS_FALLBACK = {
    "a", "ao", "aos", "as", "com", "como", "da", "das", "de", "do", "dos",
    "e", "em", "na", "nas", "no", "nos", "o", "os", "ou", "para", "por",
    "que", "se", "sem", "um", "uma",
}
_CACHE_STOPWORDS: set[str] | None = None
_CACHE_CORPUS: dict[tuple[str, int, int, int, int], _CorpusPoemasIndexado] = {}
_LOCK_MODELO = threading.Lock()
_MODELO_CACHE: dict[str, Any] = {}


@dataclass(frozen=True)
class _PoemaRegistro:
    id: str
    pagina: int | None
    estrofes: str
    versos: list[str]
    titulo: str | None
    ano: str | None
    tecnica: str | None
    local: str | None
    dimensoes: str | None
    colecao: str | None
    local_poema: str | None
    dia_poema: str | None
    mes_poema: str | None
    ano_poema: str | None
    tem_obra_associada: bool
    trecho: str


@dataclass(frozen=True)
class _CorpusPoemasIndexado:
    poemas: list[_PoemaRegistro]
    por_id: dict[str, _PoemaRegistro]
    tf_todas: Counter[str]
    df_todas: Counter[str]
    cooc: dict[str, Counter[str]]


def _obter_stopwords() -> set[str]:
    global _CACHE_STOPWORDS
    if _CACHE_STOPWORDS is not None:
        return _CACHE_STOPWORDS

    arquivo = caminhos.FRENTES_DIR / "analise_poemas" / "src" / "stopwords_pt.txt"
    if arquivo.is_file():
        palavras = {
            linha.strip().lower()
            for linha in arquivo.read_text(encoding="utf-8").splitlines()
            if linha.strip() and not linha.lstrip().startswith("#")
        }
        _CACHE_STOPWORDS = palavras or _STOPWORDS_FALLBACK
    else:
        _CACHE_STOPWORDS = set(_STOPWORDS_FALLBACK)
    return _CACHE_STOPWORDS


def _limpar_texto(valor: str | None) -> str | None:
    if valor is None:
        return None
    texto = valor.strip()
    if not texto or texto.lower() == "nan":
        return None
    return texto


def _limpar_numero_texto(valor: str | None) -> str | None:
    texto = _limpar_texto(valor)
    if texto is None:
        return None
    if texto.endswith(".0") and texto[:-2].lstrip("-").isdigit():
        return texto[:-2]
    return texto


def _parse_int_opcional(valor: str | None) -> int | None:
    texto = _limpar_numero_texto(valor)
    if texto is None:
        return None
    try:
        return int(texto)
    except ValueError:
        return None


def _extrair_versos(estrofes_brutas: str, estrofes_com_barra: str | None) -> list[str]:
    fonte = estrofes_com_barra if (estrofes_com_barra and "/" in estrofes_com_barra) else estrofes_brutas
    separador = "/" if "/" in fonte else "\n"
    versos = [parte.strip() for parte in fonte.split(separador) if parte.strip()]
    return versos if versos else ([estrofes_brutas.strip()] if estrofes_brutas.strip() else [])


def _gerar_trecho(texto: str, limite: int = 160) -> str:
    normalizado = " ".join(texto.replace("/", " ").split())
    if len(normalizado) <= limite:
        return normalizado
    return f"{normalizado[:limite].rstrip()}..."


def _carregar_corpus_poemas(
    config: ConfigPlataforma, acervo_id: str
) -> tuple[Path, dict[str, Any], _CorpusPoemasIndexado]:
    pasta_acervo, manifesto = carregar_manifesto(config, acervo_id)
    modulos = manifesto.get("modulos") if isinstance(manifesto.get("modulos"), dict) else {}
    poemas_cfg = modulos.get("poemas") if isinstance(modulos.get("poemas"), dict) else {}

    corpus_path = resolver_opcional(pasta_acervo, poemas_cfg.get("corpus"))
    if corpus_path is None or not corpus_path.is_file():
        raise HTTPException(status_code=404, detail="Corpus de poemas indisponível neste acervo")

    manifesto_stat = (pasta_acervo / "manifesto.json").stat()
    corpus_stat = corpus_path.stat()
    chave = (
        str(corpus_path),
        manifesto_stat.st_mtime_ns,
        manifesto_stat.st_size,
        corpus_stat.st_mtime_ns,
        corpus_stat.st_size,
    )
    if chave in _CACHE_CORPUS:
        return pasta_acervo, manifesto, _CACHE_CORPUS[chave]

    obras_path = resolver_opcional(pasta_acervo, poemas_cfg.get("obras_associadas"))
    obras_por_id: dict[str, str] = {}
    if obras_path is not None and obras_path.is_file():
        with obras_path.open("r", encoding="utf-8", errors="replace", newline="") as f_obras:
            for row in csv.DictReader(f_obras):
                pid = _limpar_texto(row.get("id"))
                if pid:
                    obras_por_id[pid] = row.get("estrofes") or ""

    poemas: list[_PoemaRegistro] = []
    por_id: dict[str, _PoemaRegistro] = {}
    tf_todas: Counter[str] = Counter()
    df_todas: Counter[str] = Counter()
    cooc: dict[str, Counter[str]] = defaultdict(Counter)

    with corpus_path.open("r", encoding="utf-8", errors="replace", newline="") as f_corpus:
        for row in csv.DictReader(f_corpus):
            pid = _limpar_texto(row.get("id"))
            if not pid:
                continue
            estrofes_raw = (row.get("estrofes") or "").strip()
            tem_obra = pid in obras_por_id
            versos = _extrair_versos(estrofes_raw, obras_por_id.get(pid))

            reg = _PoemaRegistro(
                id=pid,
                pagina=_parse_int_opcional(row.get("pagina")),
                estrofes=estrofes_raw,
                versos=versos,
                titulo=_limpar_texto(row.get("titulo")),
                ano=_limpar_numero_texto(row.get("ano")),
                tecnica=_limpar_texto(row.get("tecnica")),
                local=_limpar_texto(row.get("local")),
                dimensoes=_limpar_texto(row.get("dimensoes")),
                colecao=_limpar_texto(row.get("colecao")),
                local_poema=_limpar_texto(row.get("local_poema")),
                dia_poema=_limpar_numero_texto(row.get("dia_poema")),
                mes_poema=_limpar_numero_texto(row.get("mes_poema")),
                ano_poema=_limpar_numero_texto(row.get("ano_poema")),
                tem_obra_associada=tem_obra,
                trecho=_gerar_trecho(estrofes_raw),
            )
            poemas.append(reg)
            por_id[pid] = reg

            tokens = TOKEN_RE.findall(estrofes_raw.lower())
            tf_todas.update(tokens)
            unicas = sorted(set(tokens))
            df_todas.update(unicas)
            for i, a in enumerate(unicas):
                for b in unicas[i + 1 :]:
                    cooc[a][b] += 1
                    cooc[b][a] += 1

    indexado = _CorpusPoemasIndexado(
        poemas=poemas,
        por_id=por_id,
        tf_todas=tf_todas,
        df_todas=df_todas,
        cooc=dict(cooc),
    )
    _CACHE_CORPUS[chave] = indexado
    return pasta_acervo, manifesto, indexado


def listar_poemas(
    config: ConfigPlataforma,
    acervo_id: str,
    pagina: int,
    limite: int,
    busca: str | None = None,
    ano: str | None = None,
    com_obra: bool | None = None,
) -> PoemasPaginadosResponse:
    _, _, indexado = _carregar_corpus_poemas(config, acervo_id)

    termo = busca.strip().lower() if busca else None
    ano_filtro = ano.strip() if ano else None

    filtrados: list[_PoemaRegistro] = []
    for item in indexado.poemas:
        if com_obra is not None and item.tem_obra_associada != com_obra:
            continue
        if ano_filtro and item.ano != ano_filtro and item.ano_poema != ano_filtro:
            continue
        if termo:
            alvo = f"{item.titulo or ''} {item.estrofes}".lower()
            if termo not in alvo:
                continue
        filtrados.append(item)

    total = len(filtrados)
    inicio = (pagina - 1) * limite
    recorte = filtrados[inicio : inicio + limite]

    return PoemasPaginadosResponse(
        total=total,
        pagina=pagina,
        limite=limite,
        itens=[
            PoemaResumo(
                id=p.id,
                pagina=p.pagina,
                titulo=p.titulo,
                ano=p.ano,
                ano_poema=p.ano_poema,
                local_poema=p.local_poema,
                tem_obra_associada=p.tem_obra_associada,
                trecho=p.trecho,
            )
            for p in recorte
        ],
    )


def _normalizar_titulo_busca(valor: str | None) -> str:
    sem_acentos = (
        unicodedata.normalize("NFKD", valor or "")
        .encode("ascii", "ignore")
        .decode("ascii")
    )
    return " ".join(sem_acentos.lower().strip().split())


def _limpar_ano_chave(valor: str | None) -> str:
    texto = _limpar_numero_texto(valor)
    return texto or ""


def _mapear_imagens_livro(pasta_livro: Path | None) -> dict[int, Path]:
    if pasta_livro is None or not pasta_livro.is_dir():
        return {}
    mapa: dict[int, Path] = {}
    for item in sorted(pasta_livro.iterdir(), key=lambda p: p.name):
        if item.suffix.lower() not in EXTENSOES_IMAGEM:
            continue
        match = PAGINA_LIVRO_RE.match(item.name)
        if not match:
            continue
        pagina_num = int(match.group(1))
        seguro = resolver_opcional(pasta_livro, item.name)
        if seguro is not None and seguro.is_file():
            mapa.setdefault(pagina_num, seguro)
    return mapa


def _mapear_imagens_obras(pasta_acervo: Path, manifesto: dict[str, Any]) -> dict[tuple[str, str], Path]:
    modulos = manifesto.get("modulos") if isinstance(manifesto.get("modulos"), dict) else {}
    obras_cfg = modulos.get("obras") if isinstance(modulos.get("obras"), dict) else {}

    catalogo_path = resolver_opcional(pasta_acervo, obras_cfg.get("catalogo"))
    imagens_dir = resolver_opcional(pasta_acervo, obras_cfg.get("imagens_dir"))
    if catalogo_path is None or not catalogo_path.is_file() or imagens_dir is None or not imagens_dir.is_dir():
        return {}

    stat = catalogo_path.stat()
    chave_cache = (str(catalogo_path), stat.st_mtime_ns, stat.st_size, str(imagens_dir))
    if chave_cache in _CACHE_IMAGENS_OBRAS_TITULO:
        return _CACHE_IMAGENS_OBRAS_TITULO[chave_cache]

    mapa: dict[tuple[str, str], Path] = {}
    with catalogo_path.open("r", encoding="utf-8-sig", errors="replace", newline="") as arquivo:
        for row in csv.DictReader(arquivo):
            titulo_norm = _normalizar_titulo_busca(row.get("titulo"))
            raw_img = _limpar_texto(row.get("imagemLocal"))
            if not titulo_norm or not raw_img:
                continue
            nome_img = Path(raw_img.replace("\\", "/")).name.strip()
            alvo = resolver_opcional(imagens_dir, nome_img)
            if alvo is None or not alvo.is_file():
                continue
            ano_str = _limpar_ano_chave(row.get("ano"))
            mapa.setdefault((titulo_norm, ano_str), alvo)
            mapa.setdefault((titulo_norm, ""), alvo)

    _CACHE_IMAGENS_OBRAS_TITULO[chave_cache] = mapa
    return mapa


def _resolver_imagem_obra_poema(
    pasta_acervo: Path,
    manifesto: dict[str, Any],
    poema: _PoemaRegistro,
) -> Path | None:
    if not poema.tem_obra_associada:
        return None

    modulos = manifesto.get("modulos") if isinstance(manifesto.get("modulos"), dict) else {}
    poemas_cfg = modulos.get("poemas") if isinstance(modulos.get("poemas"), dict) else {}
    pasta_livro = resolver_opcional(pasta_acervo, poemas_cfg.get("imagens_livro_dir"))
    mapa_livro = _mapear_imagens_livro(pasta_livro)

    if poema.pagina is not None and mapa_livro:
        candidatos = (
            [poema.pagina + 1, poema.pagina]
            if poema.pagina % 2 == 1
            else [poema.pagina, poema.pagina - 1]
        )
        for pag in candidatos:
            if pag in mapa_livro:
                return mapa_livro[pag]

    titulo_norm = _normalizar_titulo_busca(poema.titulo)
    if not titulo_norm:
        return None

    mapa_obras = _mapear_imagens_obras(pasta_acervo, manifesto)
    ano_chave = _limpar_ano_chave(poema.ano)
    return mapa_obras.get((titulo_norm, ano_chave)) or mapa_obras.get((titulo_norm, ""))


def obter_poema(config: ConfigPlataforma, acervo_id: str, poema_id: str) -> PoemaDetalhe:
    pasta_acervo, manifesto, indexado = _carregar_corpus_poemas(config, acervo_id)
    poema = indexado.por_id.get(poema_id)
    if poema is None:
        raise HTTPException(status_code=404, detail="Poema não encontrado")

    tem_imagem_obra = _resolver_imagem_obra_poema(pasta_acervo, manifesto, poema) is not None

    return PoemaDetalhe(
        id=poema.id,
        pagina=poema.pagina,
        estrofes=poema.estrofes,
        versos=poema.versos,
        titulo=poema.titulo,
        ano=poema.ano,
        tecnica=poema.tecnica,
        local=poema.local,
        dimensoes=poema.dimensoes,
        colecao=poema.colecao,
        local_poema=poema.local_poema,
        dia_poema=poema.dia_poema,
        mes_poema=poema.mes_poema,
        ano_poema=poema.ano_poema,
        tem_obra_associada=poema.tem_obra_associada,
        tem_imagem_obra=tem_imagem_obra,
    )


def obter_imagem_obra_poema(
    config: ConfigPlataforma,
    acervo_id: str,
    poema_id: str,
    max_lado: int = 1200,
) -> bytes:
    pasta_acervo, manifesto, indexado = _carregar_corpus_poemas(config, acervo_id)
    poema = indexado.por_id.get(poema_id)
    if poema is None:
        raise HTTPException(status_code=404, detail="Poema não encontrado")

    alvo = _resolver_imagem_obra_poema(pasta_acervo, manifesto, poema)
    if alvo is None or not alvo.is_file():
        raise HTTPException(
            status_code=404,
            detail="Imagem da obra associada não disponível no acervo local",
        )

    return renderizar_imagem_web_jpeg(alvo, max_lado=max_lado)


def obter_lexico(
    config: ConfigPlataforma,
    acervo_id: str,
    sem_stopwords: bool,
    top_n: int,
) -> LexicoResponse:
    _, _, indexado = _carregar_corpus_poemas(config, acervo_id)
    stopwords = _obter_stopwords() if sem_stopwords else set()

    itens_filtrados = [
        (palavra, freq, indexado.df_todas[palavra])
        for palavra, freq in indexado.tf_todas.items()
        if palavra not in stopwords
    ]
    itens_filtrados.sort(key=lambda t: (-t[1], -t[2], t[0]))

    n_tokens_total = sum(t[1] for t in itens_filtrados)
    n_tipos = len(itens_filtrados)
    ttr_global = round(n_tipos / n_tokens_total, 6) if n_tokens_total > 0 else 0.0
    hapax = sum(1 for t in itens_filtrados if t[1] == 1)
    prop_hapax = round(hapax / n_tipos, 6) if n_tipos > 0 else 0.0

    lista_ranqueada = [
        PalavraFrequencia(palavra=palavra, freq=freq, df=df, rank=idx + 1)
        for idx, (palavra, freq, df) in enumerate(itens_filtrados[: max(top_n, 50)])
    ]

    return LexicoResponse(
        n_poemas=len(indexado.poemas),
        n_tokens_total=n_tokens_total,
        n_tipos=n_tipos,
        ttr_global=ttr_global,
        hapax=hapax,
        prop_hapax_vocabulario=prop_hapax,
        sem_stopwords=sem_stopwords,
        top_palavras=lista_ranqueada[:top_n],
        curva_zipf=lista_ranqueada[:50],
    )


def _resolver_arquivo_poemas_ou_fallback(
    config: ConfigPlataforma,
    pasta_acervo: Path,
    manifesto: dict[str, Any],
    acervo_id: str,
    chave_manifesto: str,
    fallback_path: Path,
) -> Path | None:
    modulos = manifesto.get("modulos") if isinstance(manifesto.get("modulos"), dict) else {}
    poemas_cfg = modulos.get("poemas") if isinstance(modulos.get("poemas"), dict) else {}

    declarado = resolver_opcional(pasta_acervo, poemas_cfg.get(chave_manifesto))
    if declarado is not None and declarado.is_file():
        return declarado

    if acervo_id == "portinari" and config.data_dir == caminhos.DADOS_DIR.resolve():
        if fallback_path.is_file():
            return fallback_path
    return None


def obter_morfologia(
    config: ConfigPlataforma,
    acervo_id: str,
    sem_stopwords: bool,
    top_tracos: int,
) -> MorfologiaResponse:
    pasta_acervo, manifesto = carregar_manifesto(config, acervo_id)

    pos_path = _resolver_arquivo_poemas_ou_fallback(
        config,
        pasta_acervo,
        manifesto,
        acervo_id,
        "morf_pos",
        caminhos.POEMAS_DIR / "descritiva" / "resultados" / "morf_pos.csv",
    )
    tracos_path = _resolver_arquivo_poemas_ou_fallback(
        config,
        pasta_acervo,
        manifesto,
        acervo_id,
        "morf_tracos",
        caminhos.POEMAS_DIR / "descritiva" / "resultados" / "morf_tracos.csv",
    )

    if pos_path is None and tracos_path is None:
        return MorfologiaResponse(
            disponivel=False,
            sem_stopwords=sem_stopwords,
            classes_pos=[],
            tracos=[],
        )

    classes_pos: list[ClassePosItem] = []
    if pos_path is not None:
        with pos_path.open("r", encoding="utf-8", errors="replace", newline="") as f_pos:
            for row in csv.DictReader(f_pos):
                classes_pos.append(
                    ClassePosItem(
                        pos=str(row.get("pos", "")),
                        n_todas=int(float(row.get("n_todas", 0))),
                        n_sem_stop=int(float(row.get("n_sem_stop", 0))),
                        prop_todas=float(row.get("prop_todas", 0.0)),
                        prop_sem_stop=float(row.get("prop_sem_stop", 0.0)),
                    )
                )
        classes_pos.sort(
            key=lambda item: -(item.n_sem_stop if sem_stopwords else item.n_todas)
        )

    tracos: list[TracoMorfologicoItem] = []
    if tracos_path is not None:
        with tracos_path.open("r", encoding="utf-8", errors="replace", newline="") as f_tracos:
            for row in csv.DictReader(f_tracos):
                tracos.append(
                    TracoMorfologicoItem(
                        traco=str(row.get("traco", "")),
                        n_todas=int(float(row.get("n_todas", 0))),
                        n_sem_stop=int(float(row.get("n_sem_stop", 0))),
                        prop_palavras=float(row.get("prop_palavras", 0.0)),
                    )
                )
        tracos.sort(
            key=lambda item: -(item.n_sem_stop if sem_stopwords else item.n_todas)
        )
        tracos = tracos[:top_tracos]

    return MorfologiaResponse(
        disponivel=True,
        sem_stopwords=sem_stopwords,
        classes_pos=classes_pos,
        tracos=tracos,
    )


def _construir_grafo(
    indexado: _CorpusPoemasIndexado, vocabulario: set[str], peso_minimo: int
) -> nx.Graph:
    grafo = nx.Graph()
    for palavra in vocabulario:
        grafo.add_node(palavra, peso=indexado.df_todas[palavra])

    for u in vocabulario:
        for v, peso in indexado.cooc.get(u, {}).items():
            if u < v and v in vocabulario and peso >= peso_minimo:
                grafo.add_edge(u, v, peso=peso, distance=1.0 / float(peso))
    return grafo


def obter_grafo(
    config: ConfigPlataforma,
    acervo_id: str,
    origem: str | None,
    destino: str | None,
    raiz: str | None,
    peso_min: int,
    max_nos: int,
) -> GrafoResponse:
    _, _, indexado = _carregar_corpus_poemas(config, acervo_id)
    stopwords = _obter_stopwords()

    origem_norm = origem.strip().lower() if origem else None
    destino_norm = destino.strip().lower() if destino else None
    raiz_norm = raiz.strip().lower() if raiz else None

    for termo in (origem_norm, destino_norm, raiz_norm):
        if termo is not None and termo not in indexado.df_todas:
            raise HTTPException(
                status_code=404,
                detail="Termo não encontrado no vocabulário do acervo",
            )

    vocab_base = {w for w in indexado.df_todas if w not in stopwords}
    for termo in (origem_norm, destino_norm, raiz_norm):
        if termo is not None:
            vocab_base.add(termo)

    grafo_filtrado = _construir_grafo(indexado, vocab_base, peso_min)

    caminho_dijkstra: list[str] | None = None
    custo_dijkstra: float | None = None
    grafo_caminho_ref = grafo_filtrado

    if origem_norm is not None and destino_norm is not None:
        try:
            caminho_dijkstra = nx.shortest_path(
                grafo_filtrado, source=origem_norm, target=destino_norm, weight="distance"
            )
            custo_dijkstra = float(
                nx.shortest_path_length(
                    grafo_filtrado, source=origem_norm, target=destino_norm, weight="distance"
                )
            )
        except nx.NetworkXNoPath:
            grafo_completo = _construir_grafo(indexado, vocab_base, 1)
            try:
                caminho_dijkstra = nx.shortest_path(
                    grafo_completo, source=origem_norm, target=destino_norm, weight="distance"
                )
                custo_dijkstra = float(
                    nx.shortest_path_length(
                        grafo_completo, source=origem_norm, target=destino_norm, weight="distance"
                    )
                )
                grafo_caminho_ref = grafo_completo
            except nx.NetworkXNoPath as exc:
                raise HTTPException(
                    status_code=404,
                    detail="Sem caminho de coocorrência entre os termos informados",
                ) from exc

    selecionados: list[str] = []
    vistos: set[str] = set()

    def _adicionar(palavra: str) -> None:
        if palavra not in vistos and len(selecionados) < max_nos:
            vistos.add(palavra)
            selecionados.append(palavra)

    if caminho_dijkstra:
        for termo in caminho_dijkstra:
            _adicionar(termo)

    if raiz_norm is not None:
        _adicionar(raiz_norm)
        vizinhos = sorted(
            indexado.cooc.get(raiz_norm, {}).items(),
            key=lambda kv: (-kv[1], -indexado.df_todas[kv[0]], kv[0]),
        )
        for vizinho, peso in vizinhos:
            if vizinho in vocab_base and peso >= peso_min:
                _adicionar(vizinho)

    top_palavras = sorted(
        vocab_base,
        key=lambda w: (-indexado.df_todas[w], -indexado.tf_todas[w], w),
    )
    for w in top_palavras:
        if len(selecionados) >= max_nos:
            break
        _adicionar(w)

    subgrafo = grafo_filtrado.subgraph(selecionados).copy()
    if caminho_dijkstra and len(caminho_dijkstra) > 1:
        for i in range(len(caminho_dijkstra) - 1):
            u, v = caminho_dijkstra[i], caminho_dijkstra[i + 1]
            if u in vistos and v in vistos and not subgrafo.has_edge(u, v):
                dados_aresta = grafo_caminho_ref.get_edge_data(u, v)
                if dados_aresta:
                    subgrafo.add_edge(u, v, **dados_aresta)

    grupos: dict[str, int] = {}
    if subgrafo.number_of_edges() > 0:
        comunidades = list(nx.algorithms.community.greedy_modularity_communities(subgrafo, weight=None))
        for idx_com, membros in enumerate(comunidades):
            for no in membros:
                grupos[str(no)] = idx_com
    for idx_no, no in enumerate(subgrafo.nodes()):
        grupos.setdefault(str(no), idx_no)

    nos_resp = [
        NoGrafo(
            id=no,
            rotulo=no,
            peso=indexado.df_todas[no],
            grupo=grupos[no],
        )
        for no in selecionados
    ]
    arestas_resp = [
        ArestaGrafo(
            source=str(u),
            target=str(v),
            peso=int(attrs.get("peso", 1)),
        )
        for u, v, attrs in subgrafo.edges(data=True)
    ]

    return GrafoResponse(
        nos=nos_resp,
        arestas=arestas_resp,
        caminho_dijkstra=caminho_dijkstra,
        custo_dijkstra=round(custo_dijkstra, 6) if custo_dijkstra is not None else None,
    )


def obter_avaliacao_classificador(
    config: ConfigPlataforma,
    acervo_id: str,
    conjunto: Literal["teste", "validacao"],
) -> AvaliacaoClassificadorResponse:
    pasta_acervo, manifesto = carregar_manifesto(config, acervo_id)

    if conjunto == "teste":
        chave_manifesto = "avaliacao_teste"
        fallback = caminhos.POEMAS_DIR / "classificador_llm" / "resultados_teste.csv"
        pred_col = "predicao"
    else:
        chave_manifesto = "avaliacao_validacao"
        fallback = caminhos.POEMAS_DIR / "classificador_llm" / "val_resultados.csv"
        pred_col = "pred"

    csv_path = _resolver_arquivo_poemas_ou_fallback(
        config, pasta_acervo, manifesto, acervo_id, chave_manifesto, fallback
    )
    if csv_path is None:
        return AvaliacaoClassificadorResponse(
            conjunto=conjunto,
            disponivel=False,
            total_amostras=0,
            acuracia=0.0,
            precisao=0.0,
            revocacao=0.0,
            f1=0.0,
            matriz_confusao=MatrizConfusao(tp=0, tn=0, fp=0, fn=0),
        )

    tp = tn = fp = fn = 0
    with csv_path.open("r", encoding="utf-8", errors="replace", newline="") as f_csv:
        for row in csv.DictReader(f_csv):
            y_true = int(float(row.get("label", 0)))
            y_pred = int(float(row.get(pred_col, 0)))
            if y_true == 1 and y_pred == 1:
                tp += 1
            elif y_true == 0 and y_pred == 0:
                tn += 1
            elif y_true == 0 and y_pred == 1:
                fp += 1
            elif y_true == 1 and y_pred == 0:
                fn += 1

    total = tp + tn + fp + fn
    acuracia = (tp + tn) / total if total > 0 else 0.0
    precisao = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    revocacao = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1 = (2 * precisao * revocacao / (precisao + revocacao)) if (precisao + revocacao) > 0 else 0.0

    return AvaliacaoClassificadorResponse(
        conjunto=conjunto,
        disponivel=True,
        total_amostras=total,
        acuracia=round(acuracia, 6),
        precisao=round(precisao, 6),
        revocacao=round(revocacao, 6),
        f1=round(f1, 6),
        matriz_confusao=MatrizConfusao(tp=tp, tn=tn, fp=fp, fn=fn),
    )


def predizer_bertimbau(
    config: ConfigPlataforma,
    acervo_id: str,
    texto: str,
) -> PredicaoBertimbauResponse:
    pasta_acervo, manifesto = carregar_manifesto(config, acervo_id)
    modulos = manifesto.get("modulos") if isinstance(manifesto.get("modulos"), dict) else {}
    modelos_cfg = modulos.get("modelos") if isinstance(modulos.get("modelos"), dict) else {}

    dir_bertimbau = resolver_opcional(pasta_acervo, modelos_cfg.get("classificador_autoral"))
    tem_pesos = bool(
        dir_bertimbau
        and dir_bertimbau.is_dir()
        and (
            (dir_bertimbau / "model.safetensors").is_file()
            or (dir_bertimbau / "pytorch_model.bin").is_file()
        )
    )
    tem_deps = (
        importlib.util.find_spec("transformers") is not None
        and importlib.util.find_spec("torch") is not None
    )

    if not tem_pesos or not tem_deps or dir_bertimbau is None:
        raise HTTPException(
            status_code=503,
            detail="Pesos locais do classificador BERTimbau indisponíveis; consulte /classificador/avaliacao para os resultados pré-computados.",
        )

    chave_modelo = str(dir_bertimbau)
    with _LOCK_MODELO:
        clf = _MODELO_CACHE.get(chave_modelo)
        if clf is None:
            from transformers import pipeline

            clf = pipeline(
                "text-classification",
                model=str(dir_bertimbau),
                tokenizer=str(dir_bertimbau),
                truncation=True,
                model_kwargs={"local_files_only": True},
            )
            _MODELO_CACHE[chave_modelo] = clf

    resultado = clf(texto)[0]
    rotulo = str(resultado.get("label", "")).upper()
    score = float(resultado.get("score", 0.0))
    eh_portinari = rotulo in {"LABEL_1", "1", "PORTINARI"}
    prob_portinari = score if eh_portinari else (1.0 - score)

    return PredicaoBertimbauResponse(
        texto=texto,
        autor_portinari=prob_portinari >= 0.5,
        probabilidade_portinari=round(prob_portinari, 6),
        disponivel=True,
        mensagem="Predição executada com modelo local BERTimbau.",
    )
