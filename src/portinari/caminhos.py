"""Caminhos e diretórios padronizados para o Projeto Portinari.

Permite que scripts e notebooks acessem arquivos e pastas usando caminhos relativos
à raiz do repositório, independente de onde sejam executados ou do sistema operacional.

NOTA: Todas as bases de dados e imagens residem no Google Drive privado do projeto
e devem ser sincronizadas ou descompactadas na pasta local 'data/' (ignorada pelo git).
"""

from pathlib import Path

# Raiz do projeto (3 níveis acima deste arquivo: src/portinari/caminhos.py -> raiz)
RAIZ = Path(__file__).resolve().parents[2]

# Diretório local de dados (sincronizado do Google Drive e ignorado pelo git)
# Procura pela pasta 'data/', com fallback para legados 'dados/' ou 'Data/'
if (RAIZ / "data").exists():
    DADOS_DIR = RAIZ / "data"
elif (RAIZ / "dados").exists():
    DADOS_DIR = RAIZ / "dados"
elif (RAIZ / "Data").exists():
    DADOS_DIR = RAIZ / "Data"
else:
    DADOS_DIR = RAIZ / "data"


def _resolver(novo: Path, *legados: Path) -> Path:
    """Retorna `novo` se existir ou nenhum legado existir; senão, o primeiro legado existente."""
    if novo.exists():
        return novo
    for legado in legados:
        if legado.exists():
            return legado
    return novo


ACERVOS_DIR = DADOS_DIR / "acervos"
REFERENCIAS_DIR = DADOS_DIR / "referencias"


def obter_acervo_dir(slug: str = "portinari") -> Path:
    """Retorna o diretório raiz de um acervo dentro de `data/acervos/`."""
    return ACERVOS_DIR / slug


PORTINARI_ACERVO_DIR = obter_acervo_dir("portinari")

DADOS_BRUTOS_DIR = _resolver(PORTINARI_ACERVO_DIR / "obras" / "brutos", DADOS_DIR / "brutos")
DADOS_PROCESSADOS_DIR = _resolver(
    PORTINARI_ACERVO_DIR / "obras" / "processados", DADOS_DIR / "processados"
)
DADOS_POEMAS_DIR = _resolver(PORTINARI_ACERVO_DIR / "poemas" / "processados", DADOS_DIR / "poemas")
DADOS_CORRESPONDENCIAS_DIR = _resolver(
    PORTINARI_ACERVO_DIR / "correspondencias" / "processados", DADOS_DIR / "processados"
)
DADOS_OCR_DIR = _resolver(PORTINARI_ACERVO_DIR / "correspondencias" / "ocr", DADOS_DIR / "ocr")
DADOS_PRIVADOS_DIR = DADOS_DIR / "privados"

MODELOS_DIR = _resolver(PORTINARI_ACERVO_DIR / "modelos", RAIZ / "bertimbau-portinari")
BERTIMBAU_PORTINARI_DIR = _resolver(
    MODELOS_DIR / "bertimbau_portinari", RAIZ / "bertimbau-portinari"
)

ASSETS_DIR = RAIZ / "assets"
FRENTES_DIR = RAIZ / "frentes"
ARQUIVO_DIR = RAIZ / "arquivo"
APRESENTACOES_DIR = RAIZ / "apresentacoes"
PLATAFORMA_DIR = RAIZ / "plataforma"

# Frentes ativas
COLETA_DIR = FRENTES_DIR / "coleta"
CORES_DIR = FRENTES_DIR / "cores"
POEMAS_DIR = FRENTES_DIR / "poemas"
DUPLICATAS_DIR = FRENTES_DIR / "duplicatas"
CORRESPONDENCIAS_DIR = FRENTES_DIR / "correspondencias"
OCR_DIR = FRENTES_DIR / "ocr"

# Arquivos de metadados das obras
OBRAS_BRUTO_JSON = _resolver(
    PORTINARI_ACERVO_DIR / "obras" / "brutos" / "obras.json", DADOS_DIR / "brutos" / "obras.json"
)
OBRAS_CSV = _resolver(
    PORTINARI_ACERVO_DIR / "obras" / "processados" / "obras.csv",
    DADOS_DIR / "processados" / "obras.csv",
)
OBRAS_LIMPO_JSON = _resolver(
    PORTINARI_ACERVO_DIR / "obras" / "processados" / "obras_limpo.json",
    DADOS_DIR / "processados" / "obras_limpo.json",
)
OBRAS_CORES_CSV = _resolver(
    PORTINARI_ACERVO_DIR / "obras" / "processados" / "obras_cores.csv",
    DADOS_DIR / "processados" / "obras_cores.csv",
)

# Arquivos de correspondências e OCR
CORRESPONDENCIAS_CSV = _resolver(
    PORTINARI_ACERVO_DIR / "correspondencias" / "processados" / "correspondencias.csv",
    DADOS_DIR / "processados" / "correspondencias.csv",
)
OCR_NORMALIZADO_JSONL = _resolver(
    PORTINARI_ACERVO_DIR / "correspondencias" / "ocr" / "OCR_normalizado.jsonl",
    DADOS_DIR / "ocr" / "OCR_normalizado.jsonl",
)
OCR_ALINHADO_JSONL = _resolver(
    PORTINARI_ACERVO_DIR / "correspondencias" / "ocr" / "OCR_alinhado.jsonl",
    DADOS_DIR / "ocr" / "OCR_alinhado.jsonl",
)

# Arquivos de poemas e referências
POEMAS_CSV = _resolver(
    PORTINARI_ACERVO_DIR / "poemas" / "processados" / "poemas.csv",
    DADOS_DIR / "poemas" / "poemas.csv",
)
POEMAS_COM_OBRAS_CSV = _resolver(
    PORTINARI_ACERVO_DIR / "poemas" / "processados" / "poemas_com_obras.csv",
    DADOS_DIR / "poemas" / "poemas_com_obras.csv",
)
POEMAS_PRINCIPAIS_CSV = _resolver(
    PORTINARI_ACERVO_DIR / "poemas" / "processados" / "poemas_principais.csv",
    DADOS_DIR / "poemas" / "poemas_principais.csv",
)
POEMAS_PALAVRAS_CSV = _resolver(
    PORTINARI_ACERVO_DIR / "poemas" / "processados" / "poemas_palavras.csv",
    DADOS_DIR / "poemas" / "poemas_palavras.csv",
)
PORTUGUESE_POEMS_CSV = _resolver(
    REFERENCIAS_DIR / "portuguese-poems.csv", DADOS_DIR / "poemas" / "portuguese-poems.csv"
)

# Imagens e documentos locais das obras (não versionados no git)
IMAGENS_DIR = _resolver(
    PORTINARI_ACERVO_DIR / "obras" / "imagens",
    DADOS_DIR / "imagens",
    RAIZ / "dados-brutos" / "Imagens-Obras",
    RAIZ / "Data" / "imagens",
)
DOCUMENTOS_DIR = _resolver(
    PORTINARI_ACERVO_DIR / "correspondencias" / "imagens",
    DADOS_DIR / "documentos",
    RAIZ / "dados-brutos" / "Correspondencias",
    RAIZ / "Data",
)
