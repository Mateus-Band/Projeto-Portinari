from __future__ import annotations

import os
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

from fastapi import HTTPException

from portinari import caminhos

SLUG_REGEX = re.compile(r"^[a-z0-9][a-z0-9_-]{0,63}$")


@dataclass(frozen=True)
class ConfigPlataforma:
    versao: str
    env: Literal["dev", "prod"]
    data_dir: Path
    auth_mode: Literal["none", "token"]
    api_token: str
    cors_origins: tuple[str, ...]

    @property
    def acervos_dir(self) -> Path:
        return self.data_dir / "acervos"


def obter_config() -> ConfigPlataforma:
    env_raw = os.getenv("PORTINARI_ENV", "").strip().lower()
    if env_raw in ("", "dev"):
        env: Literal["dev", "prod"] = "dev"
    elif env_raw == "prod":
        env = "prod"
    else:
        raise ValueError("PORTINARI_ENV inválido; utilize 'dev' ou 'prod'")

    data_env = os.getenv("PORTINARI_DATA_DIR", "").strip()
    data_dir = Path(data_env).expanduser().resolve() if data_env else caminhos.DADOS_DIR.resolve()

    auth_raw = os.getenv("PORTINARI_AUTH_MODE", "none").strip().lower()
    auth_mode: Literal["none", "token"] = (
        "token" if (env == "prod" or auth_raw == "token") else "none"
    )

    api_token = os.getenv("PORTINARI_API_TOKEN", "").strip()

    cors_env = os.getenv("PORTINARI_CORS_ORIGINS", "").strip()
    if cors_env:
        cors_origins = tuple(origem.strip() for origem in cors_env.split(",") if origem.strip())
    elif env == "dev":
        cors_origins = ("http://localhost:8001", "http://127.0.0.1:8001")
    else:
        cors_origins = ()

    if "*" in cors_origins:
        raise ValueError("PORTINARI_CORS_ORIGINS não permite curinga '*' com credenciais")

    return ConfigPlataforma(
        versao="0.1.0",
        env=env,
        data_dir=data_dir,
        auth_mode=auth_mode,
        api_token=api_token,
        cors_origins=cors_origins,
    )


def validar_slug_acervo(acervo_id: str) -> str:
    if not SLUG_REGEX.fullmatch(acervo_id):
        raise HTTPException(status_code=400, detail="Identificador de acervo inválido")
    return acervo_id


def resolver_caminho_seguro(base_dir: Path, relativo: str | Path) -> Path:
    rel_texto = str(relativo)
    if "\x00" in rel_texto:
        raise HTTPException(status_code=400, detail="Caminho relativo fora do diretório permitido")
    rel_path = Path(relativo)
    if rel_path.is_absolute():
        raise HTTPException(status_code=400, detail="Caminho relativo fora do diretório permitido")
    base = base_dir.resolve()
    alvo = (base / rel_path).resolve()
    if not alvo.is_relative_to(base):
        raise HTTPException(status_code=400, detail="Caminho relativo fora do diretório permitido")
    return alvo
