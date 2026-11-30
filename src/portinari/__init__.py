"""Pacote central compartilhado do Projeto Portinari."""

from portinari import caminhos
from portinari.dados import (
    carregar_correspondencias,
    carregar_manifesto_acervo,
    carregar_obras,
    carregar_obras_cores,
    carregar_obras_limpo,
    carregar_ocr_correspondencias,
    carregar_poemas,
)

__all__ = [
    "caminhos",
    "carregar_manifesto_acervo",
    "carregar_obras",
    "carregar_obras_limpo",
    "carregar_obras_cores",
    "carregar_poemas",
    "carregar_correspondencias",
    "carregar_ocr_correspondencias",
]
