from __future__ import annotations

import colorsys
import csv
import io
import re
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from fastapi import HTTPException
from PIL import Image, ImageOps

from plataforma.api.config import ConfigPlataforma, resolver_caminho_seguro
from plataforma.api.schemas.obras import (
    CorDominante,
    FaixaCromaticaResumo,
    ObraDetalhe,
    ObraResumo,
    ObrasPaginadasResponse,
    PaletaDecadaItem,
    PaletasObrasResponse,
)
from plataforma.api.services.acervo_service import carregar_manifesto, resolver_opcional

_SENTINELAS_COR = {
    "",
    "[]",
    "nan",
    "none",
    "null",
    "local indefinido",
    "imagem nao existente",
    "imagem não existente",
}
_BLOCO_COR_RE = re.compile(r"\[([^\[\]]+)\]")
_NP_PREFIX_RE = re.compile(r"\b(?:np|numpy)\.[a-zA-Z0-9_]+\(")
_FLOAT_RE = re.compile(r"-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?")

_CACHE_OBRAS: dict[tuple[Any, ...], _CatalogoObrasIndexado] = {}
_CACHE_IMAGENS_WEB: dict[tuple[str, int, int, int], bytes] = {}
_MAX_CACHE_IMAGENS = 128


@dataclass(frozen=True)
class _ObraRegistro:
    id: str
    titulo: str
    codigo_fco: str | None
    numero_cr: str | None
    data_texto: str | None
    ano: int | None
    decada: str | None
    descricao_resumida: str | None
    descricao_completa: str | None
    local_producao: str | None
    autoria: str | None
    tipo_obra: str | None
    tecnica: str | None
    suporte: str | None
    dimensoes: str | None
    altura: float | None
    largura: float | None
    temas: list[str]
    pessoas_retratadas: list[str]
    cores: list[CorDominante]
    imagem_local_nome: str | None
    tem_imagem: bool


@dataclass(frozen=True)
class _CatalogoObrasIndexado:
    obras: list[_ObraRegistro]
    por_id: dict[str, _ObraRegistro]


def _limpar_texto(valor: Any) -> str | None:
    if valor is None:
        return None
    texto = str(valor).strip()
    if not texto or texto.lower() in {"nan", "none", "null"}:
        return None
    return texto


def _parse_int_texto(valor: Any) -> int | None:
    texto = _limpar_texto(valor)
    if texto is None:
        return None
    try:
        return int(round(float(texto)))
    except ValueError:
        return None


def _parse_float_opcional(valor: Any) -> float | None:
    texto = _limpar_texto(valor)
    if texto is None:
        return None
    try:
        return float(texto.replace(",", "."))
    except ValueError:
        return None


def _normalizar_decada(valor: Any) -> str | None:
    texto = _limpar_texto(valor)
    if texto is None:
        return None
    if texto.endswith(".0") and texto[:-2].isdigit():
        return texto[:-2]
    return texto


def _separar_lista(valor: Any) -> list[str]:
    texto = _limpar_texto(valor)
    if texto is None:
        return []
    return [parte.strip() for parte in texto.split(",") if parte.strip()]


def _extrair_nome_arquivo(valor: Any) -> str | None:
    texto = _limpar_texto(valor)
    if texto is None:
        return None
    nome = Path(texto.replace("\\", "/")).name.strip()
    if not nome or nome in {".", ".."}:
        return None
    return nome


def _classificar_cor(r: int, g: int, b: int) -> str:
    h, s, v = colorsys.rgb_to_hsv(r / 255.0, g / 255.0, b / 255.0)
    h_deg = h * 360.0

    if v < 0.16:
        return "preto"
    if s < 0.14:
        if v >= 0.84:
            return "branco"
        if v >= 0.25:
            return "cinza"
        return "preto"

    if 20.0 <= h_deg < 52.0:
        if s < 0.42 and v >= 0.45:
            return "bege_ocre"
        if v < 0.58 and s >= 0.25:
            return "marrom"
        if h_deg < 42.0:
            return "laranja"
        return "amarelo"

    if h_deg < 20.0 or h_deg >= 345.0:
        if v < 0.50 and h_deg < 25.0:
            return "marrom"
        return "vermelho"

    if 52.0 <= h_deg < 72.0:
        if s < 0.35 and v >= 0.55:
            return "bege_ocre"
        return "amarelo"

    if 72.0 <= h_deg < 165.0:
        return "verde"
    if 165.0 <= h_deg < 260.0:
        return "azul"
    if 260.0 <= h_deg < 330.0:
        return "violeta"
    return "vermelho"


def _parsear_cores(raw_cor: Any, raw_prop: Any) -> list[CorDominante]:
    cor_str = _limpar_texto(raw_cor)
    if not cor_str or cor_str.lower() in _SENTINELAS_COR:
        return []

    triplas_rgb: list[tuple[int, int, int]] = []
    for bloco in _BLOCO_COR_RE.findall(cor_str):
        sem_prefixo = _NP_PREFIX_RE.sub("(", bloco)
        nums = _FLOAT_RE.findall(sem_prefixo)
        if len(nums) < 3:
            continue
        vals = [float(nums[0]), float(nums[1]), float(nums[2])]
        escala_unitaria = all(0.0 <= v <= 1.0 for v in vals)
        rgb = tuple(
            max(0, min(255, round(v * 255.0) if escala_unitaria else round(v)))
            for v in vals
        )
        triplas_rgb.append((rgb[0], rgb[1], rgb[2]))

    if not triplas_rgb:
        return []

    k = len(triplas_rgb)
    prop_str = _limpar_texto(raw_prop)
    proporcoes: list[float] | None = None

    if prop_str and prop_str.lower() not in _SENTINELAS_COR:
        nums_prop = _FLOAT_RE.findall(_NP_PREFIX_RE.sub("(", prop_str))
        if len(nums_prop) == k:
            proporcoes = [max(0.0, min(1.0, float(x))) for x in nums_prop]
        elif len(nums_prop) >= 1:
            p0 = max(0.0, min(1.0, float(nums_prop[0])))
            if k == 1:
                proporcoes = [p0]
            else:
                restante = max(0.0, 1.0 - p0) / float(k - 1)
                proporcoes = [p0] + [restante] * (k - 1)

    if proporcoes is None:
        proporcoes = [1.0 / float(k)] * k

    cores: list[CorDominante] = []
    for (r, g, b), prop in zip(triplas_rgb, proporcoes):
        cores.append(
            CorDominante(
                hex=f"#{r:02x}{g:02x}{b:02x}",
                rgb=(r, g, b),
                proporcao=round(prop, 4),
                nome_faixa=_classificar_cor(r, g, b),
            )
        )
    return cores


def _ler_linhas_csv(caminho: Path | None) -> list[dict[str, str]]:
    if caminho is None or not caminho.is_file():
        return []
    with caminho.open("r", encoding="utf-8-sig", errors="replace", newline="") as arquivo:
        return list(csv.DictReader(arquivo))


def _construir_obra_registro(
    row: dict[str, Any],
    imagens_dir: Path | None,
) -> _ObraRegistro | None:
    obra_id = _limpar_texto(row.get("id"))
    if not obra_id:
        return None

    imagem_nome = _extrair_nome_arquivo(row.get("imagemLocal"))
    tem_imagem = bool(
        imagem_nome
        and imagens_dir is not None
        and imagens_dir.is_dir()
        and (imagens_dir / imagem_nome).is_file()
    )

    return _ObraRegistro(
        id=obra_id,
        titulo=_limpar_texto(row.get("titulo")) or f"Obra {obra_id}",
        codigo_fco=_limpar_texto(row.get("codigoFCO")),
        numero_cr=_limpar_texto(row.get("numeroCR")),
        data_texto=_limpar_texto(row.get("dataTexto")),
        ano=_parse_int_texto(row.get("ano")),
        decada=_normalizar_decada(row.get("decada")),
        descricao_resumida=_limpar_texto(row.get("descricaoResumida")),
        descricao_completa=_limpar_texto(row.get("descricaoCompleta")),
        local_producao=_limpar_texto(row.get("localProducao")),
        autoria=_limpar_texto(row.get("autoria")),
        tipo_obra=_limpar_texto(row.get("tipoObra")),
        tecnica=_limpar_texto(row.get("tecnica")),
        suporte=_limpar_texto(row.get("suporte")),
        dimensoes=_limpar_texto(row.get("dimensoes")),
        altura=_parse_float_opcional(row.get("altura")),
        largura=_parse_float_opcional(row.get("largura")),
        temas=_separar_lista(row.get("temas")),
        pessoas_retratadas=_separar_lista(row.get("pessoasRetratadas")),
        cores=_parsear_cores(row.get("cor"), row.get("cor_proporcao")),
        imagem_local_nome=imagem_nome,
        tem_imagem=tem_imagem,
    )


def _carregar_obras(
    config: ConfigPlataforma, acervo_id: str
) -> tuple[Path, dict[str, Any], _CatalogoObrasIndexado]:
    pasta_acervo, manifesto = carregar_manifesto(config, acervo_id)
    modulos = manifesto.get("modulos") if isinstance(manifesto.get("modulos"), dict) else {}
    obras_cfg = modulos.get("obras") if isinstance(modulos.get("obras"), dict) else {}

    catalogo_path = resolver_opcional(pasta_acervo, obras_cfg.get("catalogo"))
    cores_path = resolver_opcional(pasta_acervo, obras_cfg.get("cores"))
    imagens_dir = resolver_opcional(pasta_acervo, obras_cfg.get("imagens_dir"))

    tem_catalogo = bool(catalogo_path and catalogo_path.is_file())
    tem_cores = bool(cores_path and cores_path.is_file())
    if not tem_catalogo and not tem_cores:
        raise HTTPException(
            status_code=404, detail="Catálogo de obras indisponível neste acervo"
        )

    def _stat_chave(caminho: Path | None) -> tuple[str, int, int]:
        if caminho is None or not caminho.is_file():
            return ("", 0, 0)
        st = caminho.stat()
        return (str(caminho), st.st_mtime_ns, st.st_size)

    m_stat = (pasta_acervo / "manifesto.json").stat()
    dir_mtime = imagens_dir.stat().st_mtime_ns if (imagens_dir and imagens_dir.is_dir()) else 0
    chave_cache = (
        str(pasta_acervo),
        m_stat.st_mtime_ns,
        m_stat.st_size,
        _stat_chave(catalogo_path),
        _stat_chave(cores_path),
        dir_mtime,
    )
    if chave_cache in _CACHE_OBRAS:
        return pasta_acervo, obras_cfg, _CACHE_OBRAS[chave_cache]

    linhas_por_id: dict[str, dict[str, Any]] = {}
    ordem_ids: list[str] = []

    for row in _ler_linhas_csv(catalogo_path):
        obra_id = _limpar_texto(row.get("id"))
        if not obra_id:
            continue
        linhas_por_id[obra_id] = dict(row)
        ordem_ids.append(obra_id)

    for row in _ler_linhas_csv(cores_path):
        obra_id = _limpar_texto(row.get("id"))
        if not obra_id:
            continue
        if obra_id in linhas_por_id:
            for chave, val in row.items():
                if chave and (_limpar_texto(val) is not None or chave in {"cor", "cor_proporcao"}):
                    linhas_por_id[obra_id][chave] = val
        else:
            linhas_por_id[obra_id] = dict(row)
            ordem_ids.append(obra_id)

    obras: list[_ObraRegistro] = []
    por_id: dict[str, _ObraRegistro] = {}
    for obra_id in ordem_ids:
        registro = _construir_obra_registro(linhas_por_id[obra_id], imagens_dir)
        if registro is not None:
            obras.append(registro)
            por_id[registro.id] = registro

    indexado = _CatalogoObrasIndexado(obras=obras, por_id=por_id)
    _CACHE_OBRAS[chave_cache] = indexado
    return pasta_acervo, obras_cfg, indexado


def _para_resumo(obra: _ObraRegistro) -> ObraResumo:
    return ObraResumo(
        id=obra.id,
        titulo=obra.titulo,
        codigo_fco=obra.codigo_fco,
        numero_cr=obra.numero_cr,
        ano=obra.ano,
        decada=obra.decada,
        tipo_obra=obra.tipo_obra,
        tecnica=obra.tecnica,
        suporte=obra.suporte,
        temas=obra.temas,
        cor_predominante=obra.cores[0] if obra.cores else None,
        tem_imagem=obra.tem_imagem,
    )


def listar_obras(
    config: ConfigPlataforma,
    acervo_id: str,
    pagina: int,
    limite: int,
    decada: str | None = None,
    tecnica: str | None = None,
    tema: str | None = None,
    cor: str | None = None,
    busca: str | None = None,
) -> ObrasPaginadasResponse:
    _, _, indexado = _carregar_obras(config, acervo_id)

    decada_norm = _normalizar_decada(decada)
    tecnica_norm = tecnica.strip().lower() if tecnica and tecnica.strip() else None
    tema_norm = tema.strip().lower() if tema and tema.strip() else None
    cor_norm = cor.strip().lower() if cor and cor.strip() else None
    busca_norm = busca.strip().lower() if busca and busca.strip() else None

    filtradas: list[_ObraRegistro] = []
    for obra in indexado.obras:
        if decada_norm and obra.decada != decada_norm:
            continue
        if tecnica_norm and tecnica_norm not in (obra.tecnica or "").lower():
            continue
        if tema_norm and not any(tema_norm in t.lower() for t in obra.temas):
            continue
        if cor_norm and not any(cor_norm == c.nome_faixa.lower() for c in obra.cores):
            continue
        if busca_norm:
            alvo = " ".join(
                [
                    obra.id,
                    obra.titulo,
                    obra.codigo_fco or "",
                    " ".join(obra.temas),
                    obra.descricao_resumida or "",
                ]
            ).lower()
            if busca_norm not in alvo:
                continue
        filtradas.append(obra)

    total = len(filtradas)
    inicio = (pagina - 1) * limite
    fatia = filtradas[inicio : inicio + limite]

    return ObrasPaginadasResponse(
        total=total,
        pagina=pagina,
        limite=limite,
        itens=[_para_resumo(obra) for obra in fatia],
    )


def _agregar_faixas(obras: list[_ObraRegistro]) -> list[FaixaCromaticaResumo]:
    grupos: dict[str, list[CorDominante]] = defaultdict(list)
    for obra in obras:
        if not obra.cores:
            continue
        predominante = obra.cores[0]
        grupos[predominante.nome_faixa].append(predominante)

    resumos: list[FaixaCromaticaResumo] = []
    for faixa, cores in grupos.items():
        n = len(cores)
        r_med = round(sum(c.rgb[0] for c in cores) / n)
        g_med = round(sum(c.rgb[1] for c in cores) / n)
        b_med = round(sum(c.rgb[2] for c in cores) / n)
        prop_med = round(sum(c.proporcao for c in cores) / n, 4)
        resumos.append(
            FaixaCromaticaResumo(
                faixa=faixa,
                hex_representativo=f"#{r_med:02x}{g_med:02x}{b_med:02x}",
                quantidade_obras=n,
                proporcao_media=prop_med,
            )
        )
    resumos.sort(key=lambda item: (-item.quantidade_obras, item.faixa))
    return resumos


def obter_paletas(config: ConfigPlataforma, acervo_id: str) -> PaletasObrasResponse:
    _, _, indexado = _carregar_obras(config, acervo_id)
    obras_com_cor = [obra for obra in indexado.obras if obra.cores]

    por_decada_map: dict[str, list[_ObraRegistro]] = defaultdict(list)
    for obra in obras_com_cor:
        chave_decada = obra.decada or "sem_data"
        por_decada_map[chave_decada].append(obra)

    def _chave_ordenacao_decada(decada: str) -> tuple[int, str]:
        return (0, decada.zfill(6)) if decada.isdigit() else (1, decada)

    itens_decada = [
        PaletaDecadaItem(
            decada=decada,
            total_obras=len(lista),
            faixas=_agregar_faixas(lista),
        )
        for decada, lista in sorted(
            por_decada_map.items(), key=lambda kv: _chave_ordenacao_decada(kv[0])
        )
    ]

    return PaletasObrasResponse(
        total_obras_com_cor=len(obras_com_cor),
        global_faixas=_agregar_faixas(obras_com_cor),
        por_decada=itens_decada,
    )


def obter_obra(config: ConfigPlataforma, acervo_id: str, obra_id: str) -> ObraDetalhe:
    _, _, indexado = _carregar_obras(config, acervo_id)
    obra = indexado.por_id.get(obra_id.strip())
    if obra is None:
        raise HTTPException(status_code=404, detail="Obra não encontrada")

    return ObraDetalhe(
        id=obra.id,
        titulo=obra.titulo,
        codigo_fco=obra.codigo_fco,
        numero_cr=obra.numero_cr,
        ano=obra.ano,
        decada=obra.decada,
        tipo_obra=obra.tipo_obra,
        tecnica=obra.tecnica,
        suporte=obra.suporte,
        temas=obra.temas,
        cor_predominante=obra.cores[0] if obra.cores else None,
        tem_imagem=obra.tem_imagem,
        data_texto=obra.data_texto,
        descricao_resumida=obra.descricao_resumida,
        descricao_completa=obra.descricao_completa,
        local_producao=obra.local_producao,
        autoria=obra.autoria,
        dimensoes=obra.dimensoes,
        altura=obra.altura,
        largura=obra.largura,
        pessoas_retratadas=obra.pessoas_retratadas,
        cores=obra.cores,
    )


def obter_imagem_obra_web(
    config: ConfigPlataforma,
    acervo_id: str,
    obra_id: str,
    max_lado: int = 1200,
) -> bytes:
    pasta_acervo, obras_cfg, indexado = _carregar_obras(config, acervo_id)
    obra = indexado.por_id.get(obra_id.strip())
    if obra is None:
        raise HTTPException(status_code=404, detail="Obra não encontrada")

    if not obra.imagem_local_nome:
        raise HTTPException(status_code=404, detail="Obra sem imagem cadastrada")

    imagens_dir = resolver_opcional(pasta_acervo, obras_cfg.get("imagens_dir"))
    if imagens_dir is None or not imagens_dir.is_dir():
        raise HTTPException(
            status_code=404,
            detail="Imagens de obras não sincronizadas no acervo local",
        )

    alvo = resolver_caminho_seguro(imagens_dir, obra.imagem_local_nome)
    if not alvo.is_file():
        raise HTTPException(status_code=404, detail="Imagem da obra não encontrada")

    stat = alvo.stat()
    chave_img = (str(alvo), stat.st_mtime_ns, stat.st_size, max_lado)
    if chave_img in _CACHE_IMAGENS_WEB:
        return _CACHE_IMAGENS_WEB[chave_img]

    try:
        with Image.open(alvo) as img:
            corrigida = ImageOps.exif_transpose(img)
            if corrigida.mode != "RGB":
                corrigida = corrigida.convert("RGB")
            corrigida.thumbnail((max_lado, max_lado), Image.Resampling.LANCZOS)
            buffer = io.BytesIO()
            corrigida.save(buffer, format="JPEG", quality=85, optimize=True)
            dados = buffer.getvalue()
    except OSError as exc:
        raise HTTPException(
            status_code=500, detail="Falha ao processar a imagem da obra"
        ) from exc

    if len(_CACHE_IMAGENS_WEB) >= _MAX_CACHE_IMAGENS:
        _CACHE_IMAGENS_WEB.clear()
    _CACHE_IMAGENS_WEB[chave_img] = dados
    return dados
