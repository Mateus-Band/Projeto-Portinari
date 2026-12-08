import json
import shutil
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from plataforma.api.app import criar_app


@pytest.fixture()
def acervo_cartas_tmp(tmp_path: Path) -> Path:
    acervo = tmp_path / "acervos" / "portinari"
    (acervo / "correspondencias" / "processados").mkdir(parents=True)
    (acervo / "correspondencias" / "ocr").mkdir(parents=True)
    (acervo / "correspondencias" / "imagens").mkdir(parents=True)

    (acervo / "correspondencias" / "processados" / "correspondencias.csv").write_text(
        "\n".join(
            [
                "pagina,id_doc,remetente,destinatario,data,tipo_doc,onomastico,memo_resumo",
                '1,CO_0001,Iris Abbott,Candido Portinari,08/11/1940,Telegrama,null,"Convida para jantar com Tanguy."',
                '2,CO_0002,Mário de Andrade,Candido Portinari,/  /1946,Carta,Tarsila,"Comentários sobre exposição."',
                '3,CO_0003,Mário de Andrade,Candido Portinari,12/05/1946,Carta,null,"Segunda carta sobre o mural."',
                '4,CO_0004,Candido Portinari,Maria Portinari,/  /19--,Bilhete,null,"Bilhete sem ano definido."',
            ]
        )
        + "\n",
        encoding="utf-8",
    )

    ocr_registros = [
        {
            "id_documento": "CO_CO-1",
            "id_co_detectado": "CO-1",
            "num_paginas": 1,
            "arquivos": ["subdir/pag1.jpg"],
            "tipo_escrita": "datilografado",
            "idioma": "fr",
            "texto_diplomatico": "[Página 1]\nTEXTO DIPLOMATICO",
            "texto_normalizado": "Texto normalizado completo",
            "resumo_normalizado": "Resumo OCR",
            "pessoas_citadas": ["Tanguy"],
            "locais_citados": ["Nova York"],
            "obras_citadas": [],
        },
        {
            "id_documento": "CO_CO-2",
            "id_co_detectado": "CO-2",
            "num_paginas": 1,
            "arquivos": ["pag2.jpg"],
            "tipo_escrita": "manuscrito",
            "idioma": "pt",
            "texto_diplomatico": "Diplomatico 2",
            "texto_normalizado": "Normalizado 2",
            "resumo_normalizado": "Resumo 2",
            "pessoas_citadas": [],
            "locais_citados": [],
            "obras_citadas": [],
        },
    ]
    (acervo / "correspondencias" / "ocr" / "OCR_normalizado.jsonl").write_text(
        "\n".join(json.dumps(item, ensure_ascii=False) for item in ocr_registros) + "\n",
        encoding="utf-8",
    )

    img = Image.new("RGB", (80, 60), color=(20, 40, 80))
    img.save(acervo / "correspondencias" / "imagens" / "pag1.jpg", format="JPEG")

    manifesto = {
        "id": "portinari",
        "nome": "Cândido Portinari",
        "modulos": {
            "correspondencias": {
                "ativo": True,
                "metadados": "correspondencias/processados/correspondencias.csv",
                "ocr_normalizado": "correspondencias/ocr/OCR_normalizado.jsonl",
                "ocr_alinhado": "correspondencias/ocr/OCR_alinhado.jsonl",
                "imagens_dir": "correspondencias/imagens",
            }
        },
    }
    (acervo / "manifesto.json").write_text(
        json.dumps(manifesto, ensure_ascii=False),
        encoding="utf-8",
    )
    return tmp_path


def test_listar_cartas_paginacao_filtros_e_teto(
    acervo_cartas_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_cartas_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "dev")
    client = TestClient(criar_app())

    resp = client.get("/api/v1/acervos/portinari/cartas?pagina=1&limite=2")
    assert resp.status_code == 200
    dados = resp.json()
    assert dados["total"] == 4
    assert len(dados["itens"]) == 2
    assert dados["itens"][0]["id_doc"] == "CO_0001"
    assert dados["itens"][0]["tem_ocr"] is True
    assert dados["itens"][1]["ano"] == 1946
    assert str(acervo_cartas_tmp) not in resp.text

    assert client.get("/api/v1/acervos/portinari/cartas?limite=51").status_code == 422

    resp_rem = client.get("/api/v1/acervos/portinari/cartas?remetente=Mário")
    assert resp_rem.status_code == 200
    assert resp_rem.json()["total"] == 2

    resp_dest = client.get("/api/v1/acervos/portinari/cartas?destinatario=Maria")
    assert resp_dest.status_code == 200
    assert resp_dest.json()["total"] == 1
    assert resp_dest.json()["itens"][0]["ano"] is None
    assert resp_dest.json()["itens"][0]["tem_ocr"] is False

    resp_tipo = client.get("/api/v1/acervos/portinari/cartas?tipo=Telegrama")
    assert resp_tipo.status_code == 200
    assert resp_tipo.json()["total"] == 1

    resp_anos = client.get("/api/v1/acervos/portinari/cartas?ano_inicio=1945&ano_fim=1950")
    assert resp_anos.status_code == 200
    assert resp_anos.json()["total"] == 2

    resp_busca = client.get("/api/v1/acervos/portinari/cartas?busca=mural")
    assert resp_busca.status_code == 200
    assert resp_busca.json()["total"] == 1
    assert resp_busca.json()["itens"][0]["id_doc"] == "CO_0003"


def test_estatisticas_e_rede_epistolar(
    acervo_cartas_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_cartas_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "dev")
    client = TestClient(criar_app())

    resp_est = client.get("/api/v1/acervos/portinari/cartas/estatisticas")
    assert resp_est.status_code == 200
    est = resp_est.json()
    assert est["total_cartas"] == 4
    assert est["total_com_ano"] == 3
    assert est["total_com_ocr"] == 2
    assert est["serie_anual"] == [
        {"ano": 1940, "quantidade": 1},
        {"ano": 1946, "quantidade": 2},
    ]
    assert est["top_remetentes"][0]["rotulo"] == "Mário de Andrade"
    assert est["top_remetentes"][0]["quantidade"] == 2
    assert {item["rotulo"]: item["quantidade"] for item in est["por_tipo"]} == {
        "Carta": 2,
        "Telegrama": 1,
        "Bilhete": 1,
    }

    resp_rede = client.get("/api/v1/acervos/portinari/cartas/rede?peso_min=1&max_nos=10")
    assert resp_rede.status_code == 200
    rede = resp_rede.json()
    nos_ids = {no["id"] for no in rede["nos"]}
    assert "Candido Portinari" in nos_ids
    assert "Mário de Andrade" in nos_ids
    arestas_mario = [
        a
        for a in rede["arestas"]
        if {a["source"], a["target"]} == {"Candido Portinari", "Mário de Andrade"}
    ]
    assert len(arestas_mario) == 1
    assert arestas_mario[0]["peso"] == 2

    assert client.get("/api/v1/acervos/portinari/cartas/rede?max_nos=51").status_code == 422


def test_ocr_carta_casamento_id_e_fallback_alinhado(
    acervo_cartas_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_cartas_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "dev")
    client = TestClient(criar_app())

    resp = client.get("/api/v1/acervos/portinari/cartas/CO_0001/ocr")
    assert resp.status_code == 200
    ocr = resp.json()
    assert ocr["id_doc"] == "CO_0001"
    assert ocr["ocr_disponivel"] is True
    assert ocr["fonte_ocr"] == "normalizado"
    assert ocr["texto_diplomatico"] == "[Página 1]\nTEXTO DIPLOMATICO"
    assert ocr["texto_normalizado"] == "Texto normalizado completo"
    assert ocr["paginas_imagens"] == ["pag1.jpg"]
    assert ocr["pessoas_citadas"] == ["Tanguy"]
    assert "subdir/" not in resp.text

    resp_sem = client.get("/api/v1/acervos/portinari/cartas/CO_0004/ocr")
    assert resp_sem.status_code == 200
    sem = resp_sem.json()
    assert sem["ocr_disponivel"] is False
    assert sem["fonte_ocr"] == "nenhum"
    assert sem["paginas_imagens"] == []
    assert sem["resumo"] == "Bilhete sem ano definido."

    assert client.get("/api/v1/acervos/portinari/cartas/CO_9999/ocr").status_code == 404

    alinhado_path = (
        acervo_cartas_tmp / "acervos" / "portinari" / "correspondencias" / "ocr" / "OCR_alinhado.jsonl"
    )
    alinhado_path.write_text(
        json.dumps(
            {
                "id_documento": "CO_CO-1",
                "id_co_detectado": "CO-1",
                "arquivos": ["pag1.jpg"],
                "texto_diplomatico": "Diplomatico revisado",
                "texto_normalizado": "Texto alinhado revisado",
                "pessoas_citadas": ["Tanguy"],
                "locais_citados": [],
                "obras_citadas": [],
            },
            ensure_ascii=False,
        )
        + "\n",
        encoding="utf-8",
    )

    resp_alinhado = client.get("/api/v1/acervos/portinari/cartas/CO_0001/ocr")
    assert resp_alinhado.status_code == 200
    assert resp_alinhado.json()["fonte_ocr"] == "alinhado"
    assert resp_alinhado.json()["texto_normalizado"] == "Texto alinhado revisado"


def test_imagem_carta_seguranca_traversal_e_404(
    acervo_cartas_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_cartas_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "dev")
    client = TestClient(criar_app())

    resp_ok = client.get("/api/v1/acervos/portinari/cartas/CO_0001/imagem/pag1.jpg")
    assert resp_ok.status_code == 200
    assert resp_ok.headers["content-type"].startswith("image/jpeg")
    assert resp_ok.headers.get("cache-control") == "private, no-store"

    resp_traversal = client.get(
        "/api/v1/acervos/portinari/cartas/CO_0001/imagem/%2e%2e%2fmanifesto.json"
    )
    assert resp_traversal.status_code == 400

    resp_subdir = client.get("/api/v1/acervos/portinari/cartas/CO_0001/imagem/sub/pag1.jpg")
    assert resp_subdir.status_code == 400

    resp_ext = client.get("/api/v1/acervos/portinari/cartas/CO_0001/imagem/manifesto.json")
    assert resp_ext.status_code == 400

    resp_outro = client.get("/api/v1/acervos/portinari/cartas/CO_0001/imagem/pag2.jpg")
    assert resp_outro.status_code == 404

    shutil.rmtree(acervo_cartas_tmp / "acervos" / "portinari" / "correspondencias" / "imagens")
    resp_sem_pasta = client.get("/api/v1/acervos/portinari/cartas/CO_0001/imagem/pag1.jpg")
    assert resp_sem_pasta.status_code == 404
    assert str(acervo_cartas_tmp) not in resp_sem_pasta.text


def test_cartas_auth_token_obrigatorio(
    acervo_cartas_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_cartas_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "dev")
    monkeypatch.setenv("PORTINARI_AUTH_MODE", "token")
    monkeypatch.setenv("PORTINARI_API_TOKEN", "segredo-etapa3")
    client = TestClient(criar_app())

    rotas = [
        "/api/v1/acervos/portinari/cartas",
        "/api/v1/acervos/portinari/cartas/estatisticas",
        "/api/v1/acervos/portinari/cartas/rede",
        "/api/v1/acervos/portinari/cartas/CO_0001/ocr",
        "/api/v1/acervos/portinari/cartas/CO_0001/imagem/pag1.jpg",
    ]
    for rota in rotas:
        assert client.get(rota).status_code == 401
        assert client.get(rota, headers={"Authorization": "Bearer errado"}).status_code == 403
        assert (
            client.get(rota, headers={"Authorization": "Bearer segredo-etapa3"}).status_code == 200
        )


def test_imagem_carta_em_subpasta_e_status_modelos(
    acervo_cartas_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    imagens_dir = acervo_cartas_tmp / "acervos" / "portinari" / "correspondencias" / "imagens"
    subpasta = imagens_dir / "Documentos_digitados" / "digitado"
    subpasta.mkdir(parents=True)
    shutil.move(str(imagens_dir / "pag1.jpg"), str(subpasta / "pag1.jpg"))

    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_cartas_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "dev")
    monkeypatch.setenv("PORTINARI_AUTH_MODE", "none")
    client = TestClient(criar_app())

    resp_status = client.get("/api/v1/acervos/portinari/status-modelos")
    assert resp_status.status_code == 200
    assert resp_status.json()["imagens_cartas"] is True

    resp_img = client.get("/api/v1/acervos/portinari/cartas/CO_0001/imagem/pag1.jpg")
    assert resp_img.status_code == 200
    assert resp_img.headers["content-type"].startswith("image/jpeg")
    assert resp_img.headers.get("cache-control") == "private, no-store"
    assert resp_img.content.startswith(b"\xff\xd8")

    resp_traversal = client.get(
        "/api/v1/acervos/portinari/cartas/CO_0001/imagem/%2e%2e%2fmanifesto.json"
    )
    assert resp_traversal.status_code == 400

    resp_subcaminho = client.get(
        "/api/v1/acervos/portinari/cartas/CO_0001/imagem/Documentos_digitados/digitado/pag1.jpg"
    )
    assert resp_subcaminho.status_code == 400
