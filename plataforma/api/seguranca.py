from __future__ import annotations

import secrets

from fastapi import Depends, HTTPException, Security
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from plataforma.api.config import ConfigPlataforma, obter_config

bearer_scheme = HTTPBearer(auto_error=False)


def exigir_autenticacao(
    credenciais: HTTPAuthorizationCredentials | None = Security(bearer_scheme),
    config: ConfigPlataforma = Depends(obter_config),
) -> None:
    if config.auth_mode == "none":
        return None

    if not config.api_token:
        raise HTTPException(status_code=503, detail="Autenticação habilitada sem token configurado")

    if credenciais is None or credenciais.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=401,
            detail="Credencial Bearer obrigatória",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not secrets.compare_digest(credenciais.credentials, config.api_token):
        raise HTTPException(status_code=403, detail="Token de acesso inválido")
