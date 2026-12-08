"""Exporta uma vitrine estática sanitizada do acervo Portinari para publicação web."""

from __future__ import annotations

import json
import os
import shutil
from pathlib import Path
from typing import Any

from fastapi import HTTPException
from pydantic import BaseModel

from portinari import caminhos

from plataforma.api.config import ConfigPlataforma, obter_config
from plataforma.api.schemas.acervos import HealthResponse
from plataforma.api.schemas.cartas import CartaResumo, InspecaoCartaOcrResponse
from plataforma.api.schemas.obras import ObraDetalhe, ObraResumo
from plataforma.api.schemas.poemas import PoemaDetalhe, PoemaResumo
from plataforma.api.services import (
    acervo_service,
    cartas_service,
    cores_service,
    musicalizacao_service,
    poemas_service,
)

ACERVO_ID = "portinari"
LIMITE_BYTES_ARQUIVO = 5 * 1024 * 1024
OBRAS_HOME_PRIORITARIAS = ("16371", "16726", "14686", "16287")
ATALHOS_CARTAS_OCR = ("CO_0001", "CO_0002", "CO_0003")


def _destino_padrao() -> Path:
    return caminhos.RAIZ / "plataforma" / "web" / "public" / "vitrine"


def _serializar_dados(dados: Any) -> Any:
    if isinstance(dados, BaseModel):
        return dados.model_dump(mode="json")
    if isinstance(dados, list):
        return [_serializar_dados(item) for item in dados]
    if isinstance(dados, dict):
        return {str(k): _serializar_dados(v) for k, v in dados.items()}
    return dados


def _gravar_json(caminho: Path, payload: Any, marcadores_proibidos: tuple[str, ...]) -> None:
    texto = json.dumps(_serializar_dados(payload), ensure_ascii=False, separators=(",", ":"))
    for marcador in marcadores_proibidos:
        if marcador and marcador in texto:
            raise ValueError(f"Caminho físico sensível detectado ao serializar {caminho.name}")
    caminho.write_text(texto, encoding="utf-8")


def _preparar_diretorio_destino(destino_acervo: Path) -> tuple[Path, Path]:
    if destino_acervo.exists():
        shutil.rmtree(destino_acervo)
    obras_img_dir = destino_acervo / "imagens" / "obras"
    poemas_img_dir = destino_acervo / "imagens" / "poemas"
    obras_img_dir.mkdir(parents=True, exist_ok=True)
    poemas_img_dir.mkdir(parents=True, exist_ok=True)
    return obras_img_dir, poemas_img_dir


def _coletar_poemas_vitrine(
    config: ConfigPlataforma,
    poemas_img_dir: Path,
    max_lado_imagem: int,
    limite_com_imagem: int = 10,
    limite_sem_obra: int = 2,
) -> dict[str, Any]:
    resumos_sel: list[PoemaResumo] = []
    detalhes: dict[str, PoemaDetalhe] = {}
    selecionados_ids: set[str] = set()
    total_acervo = 0

    def _paginar(com_obra: bool | None) -> list[PoemaResumo]:
        nonlocal total_acervo
        acumulado: list[PoemaResumo] = []
        pagina = 1
        while True:
            resp = poemas_service.listar_poemas(
                config, ACERVO_ID, pagina=pagina, limite=50, com_obra=com_obra
            )
            if total_acervo == 0:
                total_acervo = resp.total
            acumulado.extend(resp.itens)
            if pagina * 50 >= resp.total or not resp.itens:
                break
            pagina += 1
        return acumulado

    com_obra_candidatos = _paginar(True)
    contagem_com_img = 0
    for resumo in com_obra_candidatos:
        if contagem_com_img >= limite_com_imagem:
            break
        det = poemas_service.obter_poema(config, ACERVO_ID, resumo.id)
        if not det.tem_imagem_obra:
            continue
        try:
            jpeg_bytes = poemas_service.obter_imagem_obra_poema(
                config, ACERVO_ID, resumo.id, max_lado=max_lado_imagem
            )
        except HTTPException:
            continue
        (poemas_img_dir / f"{resumo.id}.jpg").write_bytes(jpeg_bytes)
        resumos_sel.append(resumo)
        detalhes[resumo.id] = det
        selecionados_ids.add(resumo.id)
        contagem_com_img += 1

    if limite_sem_obra > 0:
        sem_obra_candidatos = _paginar(False)
        contagem_sem_obra = 0
        for resumo in sem_obra_candidatos:
            if contagem_sem_obra >= limite_sem_obra:
                break
            if resumo.id in selecionados_ids or resumo.tem_obra_associada:
                continue
            det = poemas_service.obter_poema(config, ACERVO_ID, resumo.id)
            resumos_sel.append(resumo)
            detalhes[resumo.id] = det
            selecionados_ids.add(resumo.id)
            contagem_sem_obra += 1

    return {
        "total_acervo": total_acervo,
        "resumos": resumos_sel,
        "detalhes": detalhes,
    }


def _coletar_cartas_vitrine(config: ConfigPlataforma) -> dict[str, Any]:
    lista = cartas_service.listar_cartas(config, ACERVO_ID, pagina=1, limite=24)
    itens: list[CartaResumo] = list(lista.itens)
    ocr_mapa: dict[str, InspecaoCartaOcrResponse] = {}

    alvos_ocr: list[str] = list(ATALHOS_CARTAS_OCR)
    extras = [c.id_doc for c in itens if c.tem_ocr and c.id_doc not in alvos_ocr]
    alvos_ocr.extend(extras[:5])

    for id_doc in alvos_ocr:
        try:
            inspecao = cartas_service.obter_ocr_carta(config, ACERVO_ID, id_doc)
        except HTTPException:
            continue
        ocr_sanitizado = inspecao.model_copy(update={"paginas_imagens": []})
        ocr_mapa[inspecao.id_doc] = ocr_sanitizado

    return {
        "total_acervo": lista.total,
        "itens": itens,
        "ocr": ocr_mapa,
    }


def _para_resumo_obra(det: ObraDetalhe) -> ObraResumo:
    return ObraResumo(
        id=det.id,
        titulo=det.titulo,
        codigo_fco=det.codigo_fco,
        numero_cr=det.numero_cr,
        ano=det.ano,
        decada=det.decada,
        tipo_obra=det.tipo_obra,
        tecnica=det.tecnica,
        suporte=det.suporte,
        temas=list(det.temas),
        cor_predominante=det.cor_predominante,
        tem_imagem=det.tem_imagem,
    )


def _coletar_obras_vitrine(
    config: ConfigPlataforma,
    obras_img_dir: Path,
    max_lado_imagem: int,
    limite_obras: int = 20,
) -> dict[str, Any]:
    selecionadas_resumos: list[ObraResumo] = []
    detalhes: dict[str, ObraDetalhe] = {}
    ids_selecionados: set[str] = set()

    def _tentar_adicionar(obra_id: str, resumo_opt: ObraResumo | None = None) -> bool:
        if obra_id in ids_selecionados:
            return False
        try:
            det = cores_service.obter_obra(config, ACERVO_ID, obra_id)
            if not det.tem_imagem:
                return False
            jpeg_bytes = cores_service.obter_imagem_obra_web(
                config, ACERVO_ID, obra_id, max_lado=max_lado_imagem
            )
        except HTTPException:
            return False

        (obras_img_dir / f"{obra_id}.jpg").write_bytes(jpeg_bytes)
        resumo = resumo_opt if resumo_opt is not None else _para_resumo_obra(det)
        selecionadas_resumos.append(resumo)
        detalhes[obra_id] = det
        ids_selecionados.add(obra_id)
        return True

    for oid in OBRAS_HOME_PRIORITARIAS:
        if len(selecionadas_resumos) >= limite_obras:
            break
        _tentar_adicionar(oid)

    primeira_pagina = cores_service.listar_obras(config, ACERVO_ID, pagina=1, limite=50)
    total_acervo = primeira_pagina.total
    candidatas: list[ObraResumo] = list(primeira_pagina.itens)

    pagina = 2
    while len(candidatas) < 250 and (pagina - 1) * 50 < total_acervo:
        resp = cores_service.listar_obras(config, ACERVO_ID, pagina=pagina, limite=50)
        if not resp.itens:
            break
        candidatas.extend(resp.itens)
        pagina += 1

    decadas_vistas = {det.decada for det in detalhes.values() if det.decada}
    cores_vistas = {
        det.cor_predominante.nome_faixa
        for det in detalhes.values()
        if det.cor_predominante and det.cor_predominante.nome_faixa
    }

    # Primeira passada: prioriza diversidade por década e faixa cromática.
    for obra in candidatas:
        if len(selecionadas_resumos) >= limite_obras:
            break
        if not obra.tem_imagem or obra.id in ids_selecionados:
            continue
        faixa = obra.cor_predominante.nome_faixa if obra.cor_predominante else None
        nova_decada = bool(obra.decada and obra.decada not in decadas_vistas)
        nova_cor = bool(faixa and faixa not in cores_vistas)
        if not (nova_decada or nova_cor):
            continue
        if _tentar_adicionar(obra.id, obra):
            if obra.decada:
                decadas_vistas.add(obra.decada)
            if faixa:
                cores_vistas.add(faixa)

    # Segunda passada: completa até o limite alvo.
    for obra in candidatas:
        if len(selecionadas_resumos) >= limite_obras:
            break
        if not obra.tem_imagem or obra.id in ids_selecionados:
            continue
        _tentar_adicionar(obra.id, obra)

    return {
        "total_acervo": total_acervo,
        "resumos": selecionadas_resumos,
        "detalhes": detalhes,
    }


def _validar_arquivos_gerados(destino_acervo: Path) -> tuple[int, int]:
    arquivos = [p for p in destino_acervo.rglob("*") if p.is_file()]
    total_bytes = 0
    for arq in arquivos:
        if arq.suffix.lower() in {".csv", ".jsonl", ".db", ".sqlite"} or arq.name == "manifesto.json":
            raise ValueError(f"Arquivo não permitido encontrado na vitrine: {arq}")
        tamanho = arq.stat().st_size
        if tamanho > LIMITE_BYTES_ARQUIVO:
            raise ValueError(f"Arquivo acima de 5 MB na vitrine: {arq} ({tamanho} bytes)")
        total_bytes += tamanho
    return len(arquivos), total_bytes


def exportar_vitrine_portinari(
    config: ConfigPlataforma | None = None,
    destino_base: Path | None = None,
    max_lado_imagem: int = 640,
) -> dict[str, Any]:
    """Gera JSONs sanitizados e miniaturas web da vitrine do acervo Portinari."""
    cfg = config or obter_config()
    base = destino_base or _destino_padrao()
    destino_acervo = base / ACERVO_ID
    obras_img_dir, poemas_img_dir = _preparar_diretorio_destino(destino_acervo)

    marcadores_proibidos = (str(cfg.data_dir), str(cfg.data_dir.resolve()), "/home/")

    resumo = acervo_service.obter_resumo_acervo(cfg, ACERVO_ID)
    status_bruto = acervo_service.obter_status_modelos(cfg, ACERVO_ID)
    status_vitrine = status_bruto.model_copy(
        update={
            "bertimbau_pesos": False,
            "imagens_cartas": False,
        }
    )
    musicalizacao = musicalizacao_service.obter_status_musicalizacao(cfg, ACERVO_ID)
    health = HealthResponse(
        status="ok",
        versao=cfg.versao,
        ambiente=cfg.env,
        dados_disponiveis=True,
    )

    _gravar_json(
        destino_acervo / "indice.json",
        {
            "health": health,
            "acervos": [resumo],
            "resumo": resumo,
            "status_modelos": status_vitrine,
            "musicalizacao": musicalizacao,
        },
        marcadores_proibidos,
    )

    _gravar_json(
        destino_acervo / "poemas-lexico-sem-stop.json",
        poemas_service.obter_lexico(cfg, ACERVO_ID, sem_stopwords=True, top_n=50),
        marcadores_proibidos,
    )
    _gravar_json(
        destino_acervo / "poemas-lexico-com-stop.json",
        poemas_service.obter_lexico(cfg, ACERVO_ID, sem_stopwords=False, top_n=50),
        marcadores_proibidos,
    )
    _gravar_json(
        destino_acervo / "poemas-morfologia-sem-stop.json",
        poemas_service.obter_morfologia(cfg, ACERVO_ID, sem_stopwords=True, top_tracos=25),
        marcadores_proibidos,
    )
    _gravar_json(
        destino_acervo / "poemas-morfologia-com-stop.json",
        poemas_service.obter_morfologia(cfg, ACERVO_ID, sem_stopwords=False, top_tracos=25),
        marcadores_proibidos,
    )
    _gravar_json(
        destino_acervo / "poemas-grafo.json",
        poemas_service.obter_grafo(
            cfg, ACERVO_ID, origem=None, destino=None, raiz=None, peso_min=1, max_nos=60
        ),
        marcadores_proibidos,
    )
    _gravar_json(
        destino_acervo / "poemas-avaliacao-teste.json",
        poemas_service.obter_avaliacao_classificador(cfg, ACERVO_ID, "teste"),
        marcadores_proibidos,
    )
    _gravar_json(
        destino_acervo / "poemas-avaliacao-validacao.json",
        poemas_service.obter_avaliacao_classificador(cfg, ACERVO_ID, "validacao"),
        marcadores_proibidos,
    )

    poemas_vitrine = _coletar_poemas_vitrine(cfg, poemas_img_dir, max_lado_imagem=max_lado_imagem)
    _gravar_json(destino_acervo / "poemas-vitrine.json", poemas_vitrine, marcadores_proibidos)

    _gravar_json(
        destino_acervo / "cartas-estatisticas.json",
        cartas_service.obter_estatisticas(cfg, ACERVO_ID),
        marcadores_proibidos,
    )
    _gravar_json(
        destino_acervo / "cartas-rede.json",
        cartas_service.obter_rede_epistolar(cfg, ACERVO_ID, peso_min=1, max_nos=60),
        marcadores_proibidos,
    )
    cartas_vitrine = _coletar_cartas_vitrine(cfg)
    _gravar_json(destino_acervo / "cartas-vitrine.json", cartas_vitrine, marcadores_proibidos)

    _gravar_json(
        destino_acervo / "obras-paletas.json",
        cores_service.obter_paletas(cfg, ACERVO_ID),
        marcadores_proibidos,
    )
    obras_vitrine = _coletar_obras_vitrine(cfg, obras_img_dir, max_lado_imagem=max_lado_imagem)
    _gravar_json(destino_acervo / "obras-vitrine.json", obras_vitrine, marcadores_proibidos)

    total_arquivos, total_bytes = _validar_arquivos_gerados(destino_acervo)
    return {
        "destino": str(destino_acervo),
        "arquivos_gerados": total_arquivos,
        "total_bytes": total_bytes,
        "poemas_amostra": len(poemas_vitrine["resumos"]),
        "cartas_amostra": len(cartas_vitrine["itens"]),
        "cartas_ocr_amostra": len(cartas_vitrine["ocr"]),
        "obras_amostra": len(obras_vitrine["resumos"]),
    }


def main() -> None:
    os.environ.setdefault("PORTINARI_ENV", "dev")
    os.environ.setdefault("PORTINARI_AUTH_MODE", "none")
    resultado = exportar_vitrine_portinari()
    total_kb = resultado["total_bytes"] / 1024
    print(
        f"Vitrine exportada em {resultado['destino']}: "
        f"{resultado['arquivos_gerados']} arquivos ({total_kb:.1f} KB) | "
        f"poemas={resultado['poemas_amostra']}, "
        f"obras={resultado['obras_amostra']}, "
        f"cartas={resultado['cartas_amostra']} (ocr={resultado['cartas_ocr_amostra']})"
    )


if __name__ == "__main__":
    main()
