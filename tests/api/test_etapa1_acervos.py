import json
from pathlib import Path

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from plataforma.api.app import criar_app
from plataforma.api.config import resolver_caminho_seguro


@pytest.fixture()
def acervo_tmp(tmp_path: Path) -> Path:
    acervo = tmp_path / "acervos" / "portinari"
    (acervo / "poemas" / "processados").mkdir(parents=True)
    (acervo / "correspondencias" / "processados").mkdir(parents=True)
    (acervo / "correspondencias" / "ocr").mkdir(parents=True)
    (acervo / "obras" / "processados").mkdir(parents=True)
    (acervo / "obras" / "imagens").mkdir(parents=True)

    (acervo / "poemas" / "processados" / "poemas.csv").write_text(
        "id,titulo\np1,Poema Um\np2,Poema Dois\n",
        encoding="utf-8",
    )
    (acervo / "correspondencias" / "processados" / "correspondencias.csv").write_text(
        "id_doc,remetente,destinatario\nc1,A,B\nc2,B,A\nc3,A,C\n",
        encoding="utf-8",
    )
    (acervo / "correspondencias" / "ocr" / "OCR_normalizado.jsonl").write_text(
        '{"id_documento":"c1"}\n{"id_documento":"c2"}\n',
        encoding="utf-8",
    )
    (acervo / "obras" / "processados" / "obras.csv").write_text(
        "id,titulo\no1,Café\no2,Meninos\n",
        encoding="utf-8",
    )
    (acervo / "obras" / "imagens" / "o1.jpeg").write_bytes(b"fake-jpeg")

    manifesto = {
        "id": "portinari",
        "nome": "Cândido Portinari",
        "descricao": "Acervo teste",
        "modulos": {
            "obras": {
                "ativo": True,
                "catalogo": "obras/processados/obras.csv",
                "imagens_dir": "obras/imagens",
            },
            "poemas": {
                "ativo": True,
                "corpus": "poemas/processados/poemas.csv",
            },
            "correspondencias": {
                "ativo": True,
                "metadados": "correspondencias/processados/correspondencias.csv",
                "ocr_normalizado": "correspondencias/ocr/OCR_normalizado.jsonl",
                "ocr_alinhado": "correspondencias/ocr/OCR_alinhado.jsonl",
                "imagens_dir": "correspondencias/imagens",
            },
            "modelos": {
                "classificador_autoral": "modelos/bertimbau_portinari",
            },
        },
    }
    (acervo / "manifesto.json").write_text(
        json.dumps(manifesto, ensure_ascii=False),
        encoding="utf-8",
    )
    return tmp_path


def test_health_nao_expoe_caminhos_de_disco(
    acervo_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "dev")
    monkeypatch.delenv("PORTINARI_AUTH_MODE", raising=False)

    client = TestClient(criar_app())
    resp = client.get("/api/v1/health")

    assert resp.status_code == 200
    assert resp.json() == {
        "status": "ok",
        "versao": "0.1.0",
        "ambiente": "dev",
        "dados_disponiveis": True,
    }
    assert "data_root" not in resp.json()
    assert str(acervo_tmp) not in resp.text


def test_listar_e_obter_acervo_contagens_exatas(
    acervo_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "dev")

    client = TestClient(criar_app())

    resp_lista = client.get("/api/v1/acervos")
    assert resp_lista.status_code == 200
    lista = resp_lista.json()
    assert len(lista) == 1
    assert lista[0]["id"] == "portinari"

    resp_item = client.get("/api/v1/acervos/portinari")
    assert resp_item.status_code == 200
    dados = resp_item.json()
    assert dados["poemas"] == 2
    assert dados["correspondencias"] == 3
    assert dados["paginasOcr"] == 2
    assert dados["obras"] == 2
    assert "private" in resp_item.headers.get("cache-control", "")
    assert "no-store" in resp_item.headers.get("cache-control", "")
    assert str(acervo_tmp) not in resp_item.text

    resp_missing = client.get("/api/v1/acervos/inexistente")
    assert resp_missing.status_code == 404


def test_bloqueio_path_traversal_slug_e_manifesto(
    acervo_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "dev")

    base_acervo = acervo_tmp / "acervos" / "portinari"
    with pytest.raises(HTTPException) as exc:
        resolver_caminho_seguro(base_acervo, "../../fora.csv")
    assert exc.value.status_code == 400

    # Manifesto apontando para fora do diretório do acervo não vaza nem lê arquivo externo
    arquivo_externo = acervo_tmp / "fora.csv"
    arquivo_externo.write_text("id,titulo\nx,Segredo\ny,Segredo2\nz,Segredo3\n", encoding="utf-8")
    manifesto_path = base_acervo / "manifesto.json"
    manifesto = json.loads(manifesto_path.read_text(encoding="utf-8"))
    manifesto["modulos"]["poemas"]["corpus"] = "../../fora.csv"
    manifesto_path.write_text(json.dumps(manifesto), encoding="utf-8")

    client = TestClient(criar_app())
    assert client.get("/api/v1/acervos/..%2Fsegredo").status_code in (400, 404)
    assert client.get("/api/v1/acervos/INVALIDO!").status_code in (400, 404)

    resp = client.get("/api/v1/acervos/portinari")
    assert resp.status_code == 200
    assert resp.json()["poemas"] == 0
    assert str(acervo_tmp) not in resp.text


def test_status_modelos_detecta_arquivos_opcionais(
    acervo_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "dev")

    client = TestClient(criar_app())
    resp = client.get("/api/v1/acervos/portinari/status-modelos")
    assert resp.status_code == 200
    dados = resp.json()
    assert dados["imagens_obras"] is True
    assert dados["imagens_cartas"] is False
    assert dados["bertimbau_pesos"] is False
    assert dados["ocr_alinhado"] is False
    assert len(dados["modulos"]) == 5
    assert str(acervo_tmp) not in resp.text

    pasta_modelo = acervo_tmp / "acervos" / "portinari" / "modelos" / "bertimbau_portinari"
    pasta_modelo.mkdir(parents=True, exist_ok=True)
    (pasta_modelo / "model.safetensors").write_bytes(b"weights")

    resp_depois = client.get("/api/v1/acervos/portinari/status-modelos")
    assert resp_depois.status_code == 200
    assert resp_depois.json()["bertimbau_pesos"] is True


def test_modo_producao_exige_token_e_oculta_docs(
    acervo_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "prod")
    monkeypatch.setenv("PORTINARI_API_TOKEN", "token-puc-123")
    monkeypatch.delenv("PORTINARI_AUTH_MODE", raising=False)

    client = TestClient(criar_app())

    assert client.get("/docs").status_code == 404
    assert client.get("/redoc").status_code == 404

    resp_health = client.get("/api/v1/health")
    assert resp_health.status_code == 200
    assert resp_health.json()["ambiente"] == "prod"

    assert client.get("/api/v1/acervos").status_code == 401
    assert (
        client.get(
            "/api/v1/acervos",
            headers={"Authorization": "Bearer errado"},
        ).status_code
        == 403
    )
    assert (
        client.get(
            "/api/v1/acervos",
            headers={"Authorization": "Bearer token-puc-123"},
        ).status_code
        == 200
    )
