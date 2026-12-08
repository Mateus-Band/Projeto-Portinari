from __future__ import annotations

import csv
import importlib.util
import io
import json
from pathlib import Path
from typing import Any

from fastapi import HTTPException
from PIL import Image, ImageOps

from plataforma.api.config import (
    SLUG_REGEX,
    ConfigPlataforma,
    resolver_caminho_seguro,
    validar_slug_acervo,
)
from plataforma.api.schemas.acervos import (
    ResumoAcervo,
    StatusModelosResponse,
    StatusModulo,
)

EXTENSOES_IMAGEM = {".jpg", ".jpeg", ".png", ".webp", ".tif", ".tiff"}
_CACHE_RESUMOS: dict[tuple[str, int, int], ResumoAcervo] = {}
_CACHE_IMAGENS_WEB: dict[tuple[str, int, int, int], bytes] = {}
_MAX_CACHE_IMAGENS = 128


def renderizar_imagem_web_jpeg(alvo: Path, max_lado: int = 1200) -> bytes:
    """Redimensiona imagem para versão web sem EXIF com cache em memória limitado."""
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
            status_code=500, detail="Falha ao processar a imagem solicitada"
        ) from exc

    if len(_CACHE_IMAGENS_WEB) >= _MAX_CACHE_IMAGENS:
        _CACHE_IMAGENS_WEB.clear()
    _CACHE_IMAGENS_WEB[chave_img] = dados
    return dados


def resolver_opcional(base_dir: Path, relativo: str | None) -> Path | None:
    if not relativo or not isinstance(relativo, str):
        return None
    try:
        return resolver_caminho_seguro(base_dir, relativo)
    except HTTPException:
        return None


_resolver_opcional = resolver_opcional


def _contar_linhas_csv(caminho: Path | None) -> int:
    if caminho is None or not caminho.is_file():
        return 0
    with caminho.open("r", encoding="utf-8", errors="replace", newline="") as arquivo:
        total = sum(1 for _ in csv.reader(arquivo))
    return max(0, total - 1)


def _contar_linhas_jsonl(caminho: Path | None) -> int:
    if caminho is None or not caminho.is_file():
        return 0
    with caminho.open("r", encoding="utf-8", errors="replace") as arquivo:
        return sum(1 for linha in arquivo if linha.strip())


def _tem_arquivos_imagem(pasta: Path | None) -> bool:
    if pasta is None or not pasta.is_dir():
        return False
    base = pasta.resolve()
    return any(
        item.is_file()
        and item.suffix.lower() in EXTENSOES_IMAGEM
        and item.resolve().is_relative_to(base)
        for item in base.rglob("*")
    )


def carregar_manifesto(config: ConfigPlataforma, acervo_id: str) -> tuple[Path, dict[str, Any]]:
    validar_slug_acervo(acervo_id)
    if not config.acervos_dir.is_dir():
        raise HTTPException(status_code=404, detail="Acervo não encontrado")

    pasta_acervo = resolver_caminho_seguro(config.acervos_dir, acervo_id)
    manifesto_path = pasta_acervo / "manifesto.json"
    if not manifesto_path.is_file():
        raise HTTPException(status_code=404, detail="Acervo não encontrado")

    try:
        dados = json.loads(manifesto_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise HTTPException(status_code=500, detail="Manifesto do acervo inválido") from exc

    if not isinstance(dados, dict):
        raise HTTPException(status_code=500, detail="Manifesto do acervo inválido")
    return pasta_acervo, dados


_carregar_manifesto = carregar_manifesto


def listar_acervos(config: ConfigPlataforma) -> list[ResumoAcervo]:
    if not config.acervos_dir.is_dir():
        return []

    itens: list[ResumoAcervo] = []
    for entrada in sorted(config.acervos_dir.iterdir(), key=lambda p: p.name):
        if (
            entrada.is_dir()
            and SLUG_REGEX.fullmatch(entrada.name)
            and (entrada / "manifesto.json").is_file()
        ):
            itens.append(obter_resumo_acervo(config, entrada.name))
    return itens


def obter_resumo_acervo(config: ConfigPlataforma, acervo_id: str) -> ResumoAcervo:
    pasta_acervo, manifesto = _carregar_manifesto(config, acervo_id)
    manifesto_path = pasta_acervo / "manifesto.json"
    stat = manifesto_path.stat()
    chave_cache = (str(manifesto_path), stat.st_mtime_ns, stat.st_size)

    if chave_cache in _CACHE_RESUMOS:
        return _CACHE_RESUMOS[chave_cache]

    modulos = manifesto.get("modulos") if isinstance(manifesto.get("modulos"), dict) else {}
    poemas_cfg = modulos.get("poemas") if isinstance(modulos.get("poemas"), dict) else {}
    corr_cfg = (
        modulos.get("correspondencias")
        if isinstance(modulos.get("correspondencias"), dict)
        else {}
    )
    obras_cfg = modulos.get("obras") if isinstance(modulos.get("obras"), dict) else {}

    poemas_csv = _resolver_opcional(pasta_acervo, poemas_cfg.get("corpus"))
    corr_csv = _resolver_opcional(pasta_acervo, corr_cfg.get("metadados"))
    ocr_alinhado = _resolver_opcional(pasta_acervo, corr_cfg.get("ocr_alinhado"))
    ocr_norm = _resolver_opcional(pasta_acervo, corr_cfg.get("ocr_normalizado"))
    obras_csv = _resolver_opcional(pasta_acervo, obras_cfg.get("catalogo"))

    ocr_ativo = ocr_alinhado if (ocr_alinhado and ocr_alinhado.is_file()) else ocr_norm

    periodo_padrao = "1903 - 1962" if acervo_id == "portinari" else "Não informado"
    resumo = ResumoAcervo(
        id=str(manifesto.get("id") or acervo_id),
        nome=str(manifesto.get("nome") or acervo_id),
        periodo=str(manifesto.get("periodo") or periodo_padrao),
        descricao=manifesto.get("descricao"),
        poemas=_contar_linhas_csv(poemas_csv),
        correspondencias=_contar_linhas_csv(corr_csv),
        paginasOcr=_contar_linhas_jsonl(ocr_ativo),
        obras=_contar_linhas_csv(obras_csv),
    )
    _CACHE_RESUMOS[chave_cache] = resumo
    return resumo


def obter_status_modelos(config: ConfigPlataforma, acervo_id: str) -> StatusModelosResponse:
    pasta_acervo, manifesto = _carregar_manifesto(config, acervo_id)
    modulos = manifesto.get("modulos") if isinstance(manifesto.get("modulos"), dict) else {}
    modelos_cfg = modulos.get("modelos") if isinstance(modulos.get("modelos"), dict) else {}
    corr_cfg = (
        modulos.get("correspondencias")
        if isinstance(modulos.get("correspondencias"), dict)
        else {}
    )
    obras_cfg = modulos.get("obras") if isinstance(modulos.get("obras"), dict) else {}

    dir_bertimbau = _resolver_opcional(pasta_acervo, modelos_cfg.get("classificador_autoral"))
    bertimbau_pesos = bool(
        dir_bertimbau
        and dir_bertimbau.is_dir()
        and (
            (dir_bertimbau / "model.safetensors").is_file()
            or (dir_bertimbau / "pytorch_model.bin").is_file()
        )
    )

    ocr_alinhado_path = _resolver_opcional(pasta_acervo, corr_cfg.get("ocr_alinhado"))
    ocr_norm_path = _resolver_opcional(pasta_acervo, corr_cfg.get("ocr_normalizado"))
    ocr_alinhado = bool(ocr_alinhado_path and ocr_alinhado_path.is_file())
    ocr_norm_disponivel = bool(ocr_norm_path and ocr_norm_path.is_file())

    imagens_cartas = _tem_arquivos_imagem(
        _resolver_opcional(pasta_acervo, corr_cfg.get("imagens_dir"))
    )
    imagens_obras = _tem_arquivos_imagem(
        _resolver_opcional(pasta_acervo, obras_cfg.get("imagens_dir"))
    )

    tem_spacy = importlib.util.find_spec("spacy") is not None
    tem_networkx = importlib.util.find_spec("networkx") is not None
    tem_visao = (
        importlib.util.find_spec("cv2") is not None
        and importlib.util.find_spec("sklearn") is not None
    )

    lista_modulos = [
        StatusModulo(
            nome="Morfossintaxe (spaCy)",
            disponivel=tem_spacy,
            modo="ativo" if tem_spacy else "opcional",
            detalhe="Pronto em CPU" if tem_spacy else "Dependência opcional para Modo Estúdio",
        ),
        StatusModulo(
            nome="Grafos e Dijkstra (NetworkX)",
            disponivel=tem_networkx,
            modo="ativo" if tem_networkx else "opcional",
            detalhe="Pronto em CPU" if tem_networkx else "NetworkX não encontrado",
        ),
        StatusModulo(
            nome="Extração Cromática (OpenCV)",
            disponivel=tem_visao,
            modo="ativo" if tem_visao else "opcional",
            detalhe="Pronto em CPU" if tem_visao else "OpenCV ou scikit-learn ausente",
        ),
        StatusModulo(
            nome="Classificador BERTimbau",
            disponivel=bertimbau_pesos,
            modo="opcional",
            detalhe=(
                "Pesos locais disponíveis (~435 MB)"
                if bertimbau_pesos
                else "Pesos opcionais (~435 MB); usando fallback pré-computado"
            ),
        ),
        StatusModulo(
            nome="OCR Multimodal (Qwen)",
            disponivel=ocr_alinhado or ocr_norm_disponivel,
            modo="leitura",
            detalhe=(
                "Leitura via OCR alinhado local"
                if ocr_alinhado
                else (
                    "Leitura via OCR normalizado local"
                    if ocr_norm_disponivel
                    else "Nenhum arquivo JSONL de OCR encontrado"
                )
            ),
        ),
    ]

    return StatusModelosResponse(
        acervo_id=acervo_id,
        bertimbau_pesos=bertimbau_pesos,
        ocr_alinhado=ocr_alinhado,
        imagens_cartas=imagens_cartas,
        imagens_obras=imagens_obras,
        modulos=lista_modulos,
    )
