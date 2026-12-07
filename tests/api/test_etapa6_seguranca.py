import inspect
import io
import json
from pathlib import Path

import pytest
from fastapi.routing import APIRoute
from fastapi.staticfiles import StaticFiles
from fastapi.testclient import TestClient
from PIL import Image
from pydantic import BaseModel

from plataforma.api.app import criar_app
from plataforma.api.config import obter_config, resolver_caminho_seguro
from plataforma.api.schemas import (
    acervos,
    cartas,
    estudio,
    musicalizacao,
    obras,
    poemas,
)
from plataforma.api.seguranca import exigir_autenticacao


def _iterar_rotas_acervo(rotas, prefixo: str = "", deps_herdadas: tuple = ()):
    for rota in rotas:
        if isinstance(rota, APIRoute):
            caminho = f"{prefixo}{rota.path}"
            deps_rota = tuple(deps_herdadas) + tuple(rota.dependencies)
            deps_calls = {dep.dependency for dep in deps_rota} | {
                dep.call for dep in rota.dependant.dependencies
            }
            yield caminho, deps_calls
        elif hasattr(rota, "original_router"):
            router = rota.original_router
            ctx = getattr(rota, "include_context", None)
            ctx_prefix = getattr(ctx, "prefix", "") if ctx else ""
            ctx_deps = tuple(getattr(ctx, "dependencies", ()) or ()) if ctx else ()
            novo_prefixo = f"{prefixo}{ctx_prefix}{router.prefix}"
            novas_deps = tuple(deps_herdadas) + ctx_deps + tuple(router.dependencies)
            yield from _iterar_rotas_acervo(router.routes, novo_prefixo, novas_deps)


def test_todas_rotas_acervos_exigem_auth_e_sem_staticfiles() -> None:
    app = criar_app()

    rotas_acervos = [
        (caminho, deps)
        for caminho, deps in _iterar_rotas_acervo(app.routes)
        if caminho.startswith("/api/v1/acervos")
    ]
    assert len(rotas_acervos) >= 22

    for caminho, deps in rotas_acervos:
        assert exigir_autenticacao in deps, f"Rota sem exigir_autenticacao: {caminho}"

    for rota in app.routes:
        app_montado = getattr(rota, "app", None)
        assert not isinstance(app_montado, StaticFiles)


def test_todos_schemas_pydantic_fechados() -> None:
    modulos = [acervos, poemas, cartas, obras, estudio, musicalizacao]
    modelos: list[type[BaseModel]] = []

    for mod in modulos:
        for _, obj in inspect.getmembers(mod, inspect.isclass):
            if issubclass(obj, BaseModel) and obj.__module__ == mod.__name__:
                modelos.append(obj)

    assert len(modelos) >= 25
    for modelo in modelos:
        assert modelo.model_config.get("extra") == "forbid", (
            f"Schema sem extra='forbid': {modelo.__module__}.{modelo.__name__}"
        )


def test_ambiente_prod_cabecalhos_e_handler_erro(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    acervo = tmp_path / "acervos" / "portinari"
    acervo.mkdir(parents=True)
    (acervo / "manifesto.json").write_text(
        json.dumps({"id": "portinari", "nome": "Portinari", "modulos": {}}),
        encoding="utf-8",
    )

    monkeypatch.setenv("PORTINARI_ENV", "prod")
    monkeypatch.setenv("PORTINARI_AUTH_MODE", "none")
    monkeypatch.setenv("PORTINARI_API_TOKEN", "token-prod-123")
    monkeypatch.delenv("PORTINARI_CORS_ORIGINS", raising=False)
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(tmp_path))

    cfg = obter_config()
    assert cfg.auth_mode == "token"
    assert cfg.cors_origins == ()

    app = criar_app(cfg)
    client = TestClient(app, raise_server_exceptions=False)

    assert client.get("/docs").status_code == 404
    assert client.get("/redoc").status_code == 404
    assert client.get("/openapi.json").status_code == 404

    resp_health = client.get("/api/v1/health")
    assert resp_health.status_code == 200
    assert resp_health.headers.get("x-content-type-options") == "nosniff"
    assert resp_health.headers.get("referrer-policy") == "no-referrer"
    assert resp_health.headers.get("x-frame-options") == "DENY"

    resp_401 = client.get("/api/v1/acervos")
    assert resp_401.status_code == 401
    assert resp_401.headers.get("cache-control") == "private, no-store"
    assert resp_401.headers.get("x-frame-options") == "DENY"

    headers_ok = {"Authorization": "Bearer token-prod-123"}
    resp_200 = client.get("/api/v1/acervos", headers=headers_ok)
    assert resp_200.status_code == 200
    assert resp_200.headers.get("cache-control") == "private, no-store"
    assert resp_200.headers.get("x-content-type-options") == "nosniff"
    assert resp_200.headers.get("referrer-policy") == "no-referrer"
    assert resp_200.headers.get("x-frame-options") == "DENY"

    resp_404 = client.get("/api/v1/acervos/inexistente", headers=headers_ok)
    assert resp_404.status_code == 404
    assert resp_404.headers.get("cache-control") == "private, no-store"

    from plataforma.api.services import acervo_service

    def _falha_simulada(*args, **kwargs):
        raise RuntimeError("/home/usuario/secreto/arquivo.csv falhou")

    monkeypatch.setattr(acervo_service, "listar_acervos", _falha_simulada)
    resp_500 = client.get("/api/v1/acervos", headers=headers_ok)
    assert resp_500.status_code == 500
    assert resp_500.json() == {"detail": "Erro interno no servidor"}
    assert "/home/usuario/secreto" not in resp_500.text
    assert resp_500.headers.get("cache-control") == "private, no-store"
    assert resp_500.headers.get("x-frame-options") == "DENY"


def test_hardening_config_nul_byte_cartas_idor_exif_e_udpipe(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_ENV", "production")
    with pytest.raises(ValueError):
        obter_config()

    monkeypatch.setenv("PORTINARI_ENV", "dev")
    monkeypatch.setenv("PORTINARI_CORS_ORIGINS", "*")
    with pytest.raises(ValueError):
        obter_config()

    monkeypatch.delenv("PORTINARI_CORS_ORIGINS", raising=False)

    with pytest.raises(Exception) as exc:
        resolver_caminho_seguro(tmp_path, "a\x00b.jpg")
    assert getattr(exc.value, "status_code", None) == 400

    acervo = tmp_path / "acervos" / "portinari"
    (acervo / "correspondencias" / "processados").mkdir(parents=True)
    (acervo / "correspondencias" / "ocr").mkdir(parents=True)
    (acervo / "correspondencias" / "imagens").mkdir(parents=True)

    (acervo / "correspondencias" / "processados" / "correspondencias.csv").write_text(
        "pagina,id_doc,remetente,destinatario,data,tipo_doc,onomastico,memo_resumo\n"
        "1,CO_0001,Iris,Portinari,08/11/1940,Telegrama,null,Resumo 1\n"
        "2,CO_0004,Portinari,Maria,/  /1945,Bilhete,null,Sem OCR\n",
        encoding="utf-8",
    )
    (acervo / "correspondencias" / "ocr" / "OCR_normalizado.jsonl").write_text(
        json.dumps(
            {
                "id_documento": "CO_CO-1",
                "id_co_detectado": "CO-1",
                "arquivos": ["grande.jpg"],
                "texto_diplomatico": "D",
                "texto_normalizado": "N",
            }
        )
        + "\n",
        encoding="utf-8",
    )

    img = Image.new("RGB", (1800, 900), color=(30, 50, 90))
    exif = img.getexif()
    exif[270] = "EXIF confidencial carta"
    img.save(
        acervo / "correspondencias" / "imagens" / "grande.jpg",
        format="JPEG",
        exif=exif.tobytes(),
    )

    (acervo / "manifesto.json").write_text(
        json.dumps(
            {
                "id": "portinari",
                "nome": "Portinari",
                "modulos": {
                    "correspondencias": {
                        "metadados": "correspondencias/processados/correspondencias.csv",
                        "ocr_normalizado": "correspondencias/ocr/OCR_normalizado.jsonl",
                        "imagens_dir": "correspondencias/imagens",
                    }
                },
            }
        ),
        encoding="utf-8",
    )

    monkeypatch.setenv("PORTINARI_DATA_DIR", str(tmp_path))
    client = TestClient(criar_app())

    resp_img = client.get("/api/v1/acervos/portinari/cartas/CO_0001/imagem/grande.jpg")
    assert resp_img.status_code == 200
    assert b"EXIF confidencial carta" not in resp_img.content
    with Image.open(io.BytesIO(resp_img.content)) as web_img:
        assert max(web_img.size) == 1200
        assert len(web_img.getexif()) == 0

    resp_idor = client.get("/api/v1/acervos/portinari/cartas/CO_0004/imagem/grande.jpg")
    assert resp_idor.status_code == 404

    resp_nul = client.get("/api/v1/acervos/portinari/cartas/CO_0001/imagem/a%00.jpg")
    assert resp_nul.status_code == 400

    monkeypatch.setenv("PORTINARI_PERMITIR_UDPIPE2_REMOTO", "true")
    resp_udpipe_corpus = client.post(
        "/api/v1/acervos/portinari/estudio/poemas/executar",
        json={"modelo": "udpipe2"},
    )
    assert resp_udpipe_corpus.status_code == 503


def test_web_public_e_dist_sem_datasets_do_acervo() -> None:
    for pasta in (Path("plataforma/web/public"), Path("plataforma/web/dist")):
        if not pasta.is_dir():
            continue
        proibidos = [
            p
            for p in pasta.rglob("*")
            if p.is_file()
            and (
                p.suffix.lower() in {".csv", ".jsonl", ".db", ".sqlite"}
                or p.name == "manifesto.json"
            )
        ]
        assert proibidos == []
