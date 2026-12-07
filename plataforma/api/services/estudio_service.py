from __future__ import annotations

import importlib.util
import io
import os
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Literal

import numpy as np
from fastapi import HTTPException
from PIL import Image, ImageOps, UnidentifiedImageError
from sklearn.cluster import KMeans, MeanShift

from portinari import caminhos
from plataforma.api.config import ConfigPlataforma
from plataforma.api.schemas.estudio import (
    ExecutarPoemasEstudioRequest,
    ExecutarPoemasEstudioResponse,
    ExtracaoPaletaResponse,
)
from plataforma.api.schemas.obras import CorDominante
from plataforma.api.schemas.poemas import PalavraFrequencia
from plataforma.api.services.acervo_service import carregar_manifesto
from plataforma.api.services.cores_service import _classificar_cor
from plataforma.api.services.poemas_service import (
    TOKEN_RE,
    _carregar_corpus_poemas,
    _obter_stopwords,
)

MAX_UPLOAD_BYTES = 10 * 1024 * 1024
MAX_PIXELS_IMAGEM = 40_000_000
MIMES_PERMITIDOS = {"image/jpeg", "image/png", "image/webp"}


def _montar_cor_dominante(rgb_tuple: tuple[int, int, int], proporcao: float) -> CorDominante:
    r, g, b = (max(0, min(255, v)) for v in rgb_tuple)
    return CorDominante(
        hex=f"#{r:02x}{g:02x}{b:02x}",
        rgb=(r, g, b),
        proporcao=round(max(0.0, min(1.0, proporcao)), 4),
        nome_faixa=_classificar_cor(r, g, b),
    )


def _extrair_kmeans(pixels: np.ndarray, n_cores: int) -> list[CorDominante]:
    unicos = np.unique(pixels, axis=0)
    k = max(1, min(n_cores, len(unicos)))
    if k == 1:
        r, g, b = (int(unicos[0][0]), int(unicos[0][1]), int(unicos[0][2]))
        return [_montar_cor_dominante((r, g, b), 1.0)]

    km = KMeans(n_clusters=k, random_state=42, n_init="auto").fit(pixels)
    contagens = np.bincount(km.labels_, minlength=k)
    total = float(len(pixels))
    pares = sorted(
        zip(km.cluster_centers_, contagens),
        key=lambda item: (-int(item[1]), -float(item[0][0])),
    )
    return [
        _montar_cor_dominante(
            (round(float(c[0])), round(float(c[1])), round(float(c[2]))),
            float(cnt) / total,
        )
        for c, cnt in pares
        if int(cnt) > 0
    ]


def _extrair_meanshift(pixels: np.ndarray, n_cores: int) -> list[CorDominante]:
    unicos = np.unique(pixels, axis=0)
    if len(unicos) == 1:
        r, g, b = (int(unicos[0][0]), int(unicos[0][1]), int(unicos[0][2]))
        return [_montar_cor_dominante((r, g, b), 1.0)]

    norm = pixels.astype(np.float64) / 255.0
    centros: np.ndarray | None = None
    rotulos: np.ndarray | None = None

    for bandwidth in (0.22, 0.35):
        try:
            ms = MeanShift(bandwidth=bandwidth, bin_seeding=True).fit(norm)
            if len(ms.cluster_centers_) > 0:
                centros = ms.cluster_centers_
                rotulos = ms.labels_
                break
        except ValueError:
            continue

    if centros is None or rotulos is None:
        media = np.mean(pixels, axis=0)
        return [
            _montar_cor_dominante(
                (round(float(media[0])), round(float(media[1])), round(float(media[2]))),
                1.0,
            )
        ]

    contagens = np.bincount(rotulos, minlength=len(centros))
    pares = sorted(
        zip(centros, contagens),
        key=lambda item: (-int(item[1]), -float(item[0][0])),
    )[:n_cores]
    total_selecionado = float(sum(int(cnt) for _, cnt in pares)) or 1.0

    return [
        _montar_cor_dominante(
            (
                round(float(c[0]) * 255.0),
                round(float(c[1]) * 255.0),
                round(float(c[2]) * 255.0),
            ),
            float(cnt) / total_selecionado,
        )
        for c, cnt in pares
        if int(cnt) > 0
    ]


def _extrair_hsv(pixels: np.ndarray, n_cores: int) -> list[CorDominante]:
    quantizados = (pixels // 8) * 8 + 4
    buckets, contagens = np.unique(quantizados, axis=0, return_counts=True)

    soma_rgb_faixa: dict[str, list[float]] = defaultdict(lambda: [0.0, 0.0, 0.0])
    contagem_faixa: Counter[str] = Counter()

    for (r_raw, g_raw, b_raw), cnt_raw in zip(buckets, contagens):
        r, g, b = int(r_raw), int(g_raw), int(b_raw)
        cnt = int(cnt_raw)
        faixa = _classificar_cor(r, g, b)
        contagem_faixa[faixa] += cnt
        soma_rgb_faixa[faixa][0] += r * cnt
        soma_rgb_faixa[faixa][1] += g * cnt
        soma_rgb_faixa[faixa][2] += b * cnt

    top = sorted(contagem_faixa.items(), key=lambda kv: (-kv[1], kv[0]))[:n_cores]
    total_selecionado = float(sum(cnt for _, cnt in top)) or 1.0

    resultado: list[CorDominante] = []
    for faixa, cnt in top:
        sr, sg, sb = soma_rgb_faixa[faixa]
        r_med = round(sr / float(cnt))
        g_med = round(sg / float(cnt))
        b_med = round(sb / float(cnt))
        resultado.append(
            _montar_cor_dominante((r_med, g_med, b_med), float(cnt) / total_selecionado)
        )
    return resultado


def extrair_paleta_bytes(
    config: ConfigPlataforma,
    acervo_id: str,
    conteudo: bytes,
    content_type: str | None,
    metodo: Literal["kmeans", "meanshift", "hsv"],
    n_cores: int = 5,
) -> ExtracaoPaletaResponse:
    carregar_manifesto(config, acervo_id)

    if not conteudo:
        raise HTTPException(status_code=400, detail="Arquivo de imagem vazio")
    if len(conteudo) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail="Imagem excede o tamanho máximo permitido para análise",
        )

    mime_norm = (content_type or "").split(";")[0].strip().lower()
    if mime_norm and mime_norm not in MIMES_PERMITIDOS and mime_norm != "application/octet-stream":
        raise HTTPException(
            status_code=400,
            detail="Formato de imagem não suportado; envie JPEG, PNG ou WEBP",
        )

    try:
        with Image.open(io.BytesIO(conteudo)) as img:
            largura_raw, altura_raw = img.size
            if largura_raw * altura_raw > MAX_PIXELS_IMAGEM:
                raise HTTPException(
                    status_code=413,
                    detail="Resolução da imagem excede o limite permitido",
                )
            if img.format == "JPEG":
                img.draft("RGB", (320, 320))
            corrigida = ImageOps.exif_transpose(img)
            if corrigida.mode != "RGB":
                corrigida = corrigida.convert("RGB")
            largura_original, altura_original = corrigida.size
            corrigida.thumbnail((160, 160), Image.Resampling.LANCZOS)
            amostra = corrigida
            pixels = np.asarray(amostra, dtype=np.uint8).reshape(-1, 3)
    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise HTTPException(
            status_code=400, detail="Arquivo enviado não é uma imagem válida"
        ) from exc

    if len(pixels) == 0:
        raise HTTPException(status_code=400, detail="Imagem sem pixels válidos")

    if metodo == "kmeans":
        cores = _extrair_kmeans(pixels, n_cores)
    elif metodo == "meanshift":
        cores = _extrair_meanshift(pixels, n_cores)
    else:
        cores = _extrair_hsv(pixels, n_cores)

    return ExtracaoPaletaResponse(
        metodo=metodo,
        cores=cores,
        largura_original=largura_original,
        altura_original=altura_original,
        n_pixels_amostrados=int(len(pixels)),
    )


def _extrair_versos_texto(texto: str) -> list[str]:
    separador = "/" if "/" in texto else "\n"
    partes = [parte.strip() for parte in texto.split(separador) if parte.strip()]
    return partes if partes else ([texto.strip()] if texto.strip() else [])


def _carregar_textos_poemas(
    config: ConfigPlataforma, acervo_id: str, params: ExecutarPoemasEstudioRequest
) -> list[str]:
    if params.texto is not None:
        return [params.texto]
    _, _, indexado = _carregar_corpus_poemas(config, acervo_id)
    return [poema.estrofes for poema in indexado.poemas[: params.limite_poemas]]


def _tokenizar_unidade(
    texto: str, normalizar_maiusculas: bool, stopwords: set[str] | None
) -> list[str]:
    tokens_brutos = TOKEN_RE.findall(texto)
    filtrados: list[str] = []
    for token in tokens_brutos:
        token_min = token.lower()
        if stopwords is not None and token_min in stopwords:
            continue
        filtrados.append(token_min if normalizar_maiusculas else token)
    return filtrados


def _dividir_unidades(textos: list[str], contexto: str) -> list[str]:
    if contexto == "verso":
        unidades: list[str] = []
        for texto in textos:
            unidades.extend(_extrair_versos_texto(texto))
        return unidades
    return [texto for texto in textos if texto.strip()]


def _contabilizar_tokens_unidades(
    listas_tokens: list[list[str]], contexto: str
) -> tuple[int, Counter[str], Counter[str]]:
    tf: Counter[str] = Counter()
    df: Counter[str] = Counter()
    n_tokens_unidades = 0

    for tokens_unidade in listas_tokens:
        tf.update(tokens_unidade)
        if contexto == "token":
            for tok in tokens_unidade:
                df[tok] += 1
            n_tokens_unidades += len(tokens_unidade)
        else:
            df.update(set(tokens_unidade))

    n_unidades = n_tokens_unidades if contexto == "token" else len(listas_tokens)
    return n_unidades, tf, df


def _executar_com_modelo_opcional(
    modelo_nome: str, textos: list[str], params: ExecutarPoemasEstudioRequest
) -> tuple[int, Counter[str], Counter[str]]:
    src_analise = caminhos.FRENTES_DIR / "analise_poemas"
    if src_analise.is_dir() and str(src_analise) not in sys.path:
        sys.path.insert(0, str(src_analise))

    try:
        from src.modelos import criar_modelo

        modelo = criar_modelo(modelo_nome)
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Modelo opcional '{modelo_nome}' indisponível ou sem pesos locais configurados",
        ) from exc

    stopwords = _obter_stopwords() if params.sem_stopwords else None
    unidades = _dividir_unidades(textos, params.contexto)
    listas_tokens: list[list[str]] = []

    try:
        lotes = modelo.analisar(unidades)
        for palavras in lotes:
            tokens_unidade: list[str] = []
            for p in palavras:
                forma = p.texto.strip()
                if not forma or not TOKEN_RE.search(forma):
                    continue
                forma_min = forma.lower()
                if stopwords is not None and forma_min in stopwords:
                    continue
                tokens_unidade.append(forma_min if params.normalizar_maiusculas else forma)
            listas_tokens.append(tokens_unidade)
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Falha ao executar o modelo opcional '{modelo_nome}' neste ambiente",
        ) from exc

    return _contabilizar_tokens_unidades(listas_tokens, params.contexto)


def executar_pipeline_poemas(
    config: ConfigPlataforma,
    acervo_id: str,
    params: ExecutarPoemasEstudioRequest,
) -> ExecutarPoemasEstudioResponse:
    carregar_manifesto(config, acervo_id)

    if params.modelo == "udpipe2":
        permitido = os.getenv("PORTINARI_PERMITIR_UDPIPE2_REMOTO", "").strip().lower() == "true"
        if not permitido:
            raise HTTPException(
                status_code=503,
                detail="UDPipe2 remoto desabilitado para proteção do acervo privado; utilize o modo local.",
            )
        if params.texto is None:
            raise HTTPException(
                status_code=503,
                detail="Envio do corpus privado ao UDPipe2 remoto bloqueado; informe apenas texto livre.",
            )

    if params.modelo in ("spacy", "stanza"):
        if importlib.util.find_spec(params.modelo) is None:
            raise HTTPException(
                status_code=503,
                detail=f"Dependência opcional '{params.modelo}' não instalada neste ambiente",
            )

    textos = _carregar_textos_poemas(config, acervo_id, params)

    if params.modelo == "lexico":
        stopwords = _obter_stopwords() if params.sem_stopwords else None
        unidades = _dividir_unidades(textos, params.contexto)
        listas_tokens = [
            _tokenizar_unidade(
                unidade,
                normalizar_maiusculas=params.normalizar_maiusculas,
                stopwords=stopwords,
            )
            for unidade in unidades
        ]
        n_unidades, tf, df = _contabilizar_tokens_unidades(listas_tokens, params.contexto)
    else:
        n_unidades, tf, df = _executar_com_modelo_opcional(params.modelo, textos, params)

    n_tokens = sum(tf.values())
    n_tipos = len(tf)
    ttr = round(float(n_tipos) / float(n_tokens), 6) if n_tokens > 0 else 0.0
    hapax = sum(1 for freq in tf.values() if freq == 1)

    ordenado = sorted(tf.items(), key=lambda kv: (-kv[1], -df[kv[0]], kv[0]))[:25]
    top_palavras = [
        PalavraFrequencia(palavra=pal, freq=freq, df=df[pal], rank=idx)
        for idx, (pal, freq) in enumerate(ordenado, start=1)
    ]

    return ExecutarPoemasEstudioResponse(
        status="concluido",
        modelo=params.modelo,
        contexto=params.contexto,
        sem_stopwords=params.sem_stopwords,
        normalizar_maiusculas=params.normalizar_maiusculas,
        n_poemas_analisados=len(textos),
        n_unidades=n_unidades,
        n_tokens=n_tokens,
        n_tipos=n_tipos,
        ttr=ttr,
        hapax=hapax,
        top_palavras=top_palavras,
    )
