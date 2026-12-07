from __future__ import annotations

from pathlib import Path

from plataforma.api.config import ConfigPlataforma, resolver_caminho_seguro
from plataforma.api.schemas.musicalizacao import (
    ModuloMusicalizacao,
    StatusMusicalizacaoResponse,
)
from plataforma.api.services.acervo_service import carregar_manifesto, resolver_opcional


def _tem_arquivos(pasta: Path | None) -> bool:
    if pasta is None or not pasta.is_dir():
        return False
    return any(item.is_file() for item in pasta.iterdir())


def obter_status_musicalizacao(
    config: ConfigPlataforma, acervo_id: str
) -> StatusMusicalizacaoResponse:
    pasta_acervo, manifesto = carregar_manifesto(config, acervo_id)
    modulos = manifesto.get("modulos") if isinstance(manifesto.get("modulos"), dict) else {}
    poemas_cfg = modulos.get("poemas") if isinstance(modulos.get("poemas"), dict) else {}
    obras_cfg = modulos.get("obras") if isinstance(modulos.get("obras"), dict) else {}
    mus_cfg = (
        modulos.get("musicalizacao") if isinstance(modulos.get("musicalizacao"), dict) else {}
    )

    corpus_path = resolver_opcional(pasta_acervo, poemas_cfg.get("corpus"))
    cores_path = resolver_opcional(pasta_acervo, obras_cfg.get("cores"))
    catalogo_path = resolver_opcional(pasta_acervo, obras_cfg.get("catalogo"))

    poemas_pronto = bool(corpus_path and corpus_path.is_file())
    paletas_pronto = bool(
        (cores_path and cores_path.is_file()) or (catalogo_path and catalogo_path.is_file())
    )

    dir_config = mus_cfg.get("dir") if isinstance(mus_cfg.get("dir"), str) else None
    pasta_mus = (
        resolver_opcional(pasta_acervo, dir_config)
        if dir_config
        else resolver_caminho_seguro(pasta_acervo, "musicalizacao")
    )
    mus_disponivel = _tem_arquivos(pasta_mus)

    status_geral = (
        "ativo"
        if mus_disponivel
        else ("parcial" if (poemas_pronto or paletas_pronto) else "planejado")
    )
    # Mantem "planejado" enquanto modulo dedicado nao estiver ativo com artefatos proprios
    if not mus_disponivel:
        status_geral = "planejado"

    modulos_lista = [
        ModuloMusicalizacao(
            id="sonificacao",
            nome="Sonificação de Poemas e Paletas",
            status="ativo" if mus_disponivel else "planejado",
            descricao="Conversão de cores dominantes, métrica poética e estruturas de coocorrência em motivos musicais e paisagens sonoras.",
            formatos_saida=["json", "midi"],
        ),
        ModuloMusicalizacao(
            id="mapeamento",
            nome="Mapeamento Cromático e Rítmico",
            status="ativo" if mus_disponivel else "planejado",
            descricao="Associação entre faixas HSV das pinturas, cadência dos versos e síntese de áudio exportável.",
            formatos_saida=["wav", "midi"],
        ),
    ]

    return StatusMusicalizacaoResponse(
        acervo_id=acervo_id,
        disponivel=mus_disponivel,
        status=status_geral,
        fontes_prontas={
            "poemas": poemas_pronto,
            "paletas_obras": paletas_pronto,
        },
        modulos_planejados=modulos_lista,
        mensagem=(
            "Módulo de musicalização ativo com artefatos locais."
            if mus_disponivel
            else "Contrato inicial pronto; síntese sonora e partituras seguem em desenvolvimento."
        ),
    )
