import importlib.util
import io
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from plataforma.api.app import criar_app


def _criar_imagem_bicolor(fmt: str = "PNG") -> bytes:
    img = Image.new("RGB", (120, 80), color=(25, 60, 185))
    for x in range(60, 120):
        for y in range(80):
            img.putpixel((x, y), (190, 145, 70))
    buf = io.BytesIO()
    img.save(buf, format=fmt)
    return buf.getvalue()


@pytest.fixture()
def acervo_estudio_tmp(tmp_path: Path) -> Path:
    acervo = tmp_path / "acervos" / "portinari"
    (acervo / "poemas" / "processados").mkdir(parents=True)
    (acervo / "obras" / "processados").mkdir(parents=True)

    (acervo / "poemas" / "processados" / "poemas.csv").write_text(
        "\n".join(
            [
                "id,pagina,estrofes,titulo,ano,tecnica,local,dimensoes,colecao,local_poema,dia_poema,mes_poema,ano_poema",
                'poema_001,19,"Lua sol mar / De manhã",Poema Um,1956,Nanquim,Brodowski,10x10,Col A,,,,1956',
                'poema_002,21,"Terra lua vento / Na estrada",Circo,1941,Guache,Rio,20x20,Col B,,,,',
                'poema_003,23,"Sol claro céu / Azul vivo",Azul,1950,Óleo,Rio,15x15,Col C,,,,1950',
            ]
        )
        + "\n",
        encoding="utf-8",
    )

    (acervo / "obras" / "processados" / "obras_cores.csv").write_text(
        "\n".join(
            [
                "id,titulo,decada,cor,cor_proporcao",
                '14686,Autorretrato,1950.0,"[[np.float64(0.66), np.float64(0.59), np.float64(0.49)]]",1.0',
                '14726,Meninos,1940.0,"[[np.float64(0.10), np.float64(0.20), np.float64(0.75)]]",1.0',
            ]
        )
        + "\n",
        encoding="utf-8-sig",
    )

    manifesto = {
        "id": "portinari",
        "nome": "Cândido Portinari",
        "modulos": {
            "poemas": {"ativo": True, "corpus": "poemas/processados/poemas.csv"},
            "obras": {"ativo": True, "cores": "obras/processados/obras_cores.csv"},
        },
    }
    (acervo / "manifesto.json").write_text(
        json.dumps(manifesto, ensure_ascii=False),
        encoding="utf-8",
    )
    return tmp_path


def test_extrair_paleta_metodos_validacao_e_sem_gravacao(
    acervo_estudio_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_estudio_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "dev")
    client = TestClient(criar_app())

    arquivos_antes = set(acervo_estudio_tmp.rglob("*"))
    png_bytes = _criar_imagem_bicolor("PNG")

    for metodo in ("kmeans", "meanshift", "hsv"):
        resp = client.post(
            "/api/v1/acervos/portinari/estudio/cores/extrair",
            data={"metodo": metodo, "n_cores": "4"},
            files={"arquivo": ("amostra.png", png_bytes, "image/png")},
        )
        assert resp.status_code == 200, resp.text
        dados = resp.json()
        assert dados["metodo"] == metodo
        assert dados["largura_original"] == 120
        assert dados["altura_original"] == 80
        assert dados["n_pixels_amostrados"] > 0
        assert len(dados["cores"]) >= 1
        soma_prop = sum(item["proporcao"] for item in dados["cores"])
        assert abs(soma_prop - 1.0) <= 0.02
        assert dados["cores"][0]["hex"].startswith("#")
        assert str(acervo_estudio_tmp) not in resp.text

    resp_falso = client.post(
        "/api/v1/acervos/portinari/estudio/cores/extrair",
        data={"metodo": "kmeans"},
        files={"arquivo": ("falso.jpg", b"nao-e-uma-imagem", "image/jpeg")},
    )
    assert resp_falso.status_code == 400

    resp_mime = client.post(
        "/api/v1/acervos/portinari/estudio/cores/extrair",
        data={"metodo": "kmeans"},
        files={"arquivo": ("nota.txt", b"texto", "text/plain")},
    )
    assert resp_mime.status_code == 400

    resp_vazio = client.post(
        "/api/v1/acervos/portinari/estudio/cores/extrair",
        data={"metodo": "kmeans"},
        files={"arquivo": ("vazio.png", b"", "image/png")},
    )
    assert resp_vazio.status_code == 400

    from plataforma.api.services import estudio_service

    monkeypatch.setattr(estudio_service, "MAX_UPLOAD_BYTES", 64)
    resp_grande = client.post(
        "/api/v1/acervos/portinari/estudio/cores/extrair",
        data={"metodo": "kmeans"},
        files={"arquivo": ("grande.png", png_bytes, "image/png")},
    )
    assert resp_grande.status_code == 413

    assert set(acervo_estudio_tmp.rglob("*")) == arquivos_antes


def test_executar_poemas_estudio_lexico_e_bloqueios(
    acervo_estudio_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_estudio_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "dev")
    client = TestClient(criar_app())

    resp_ok = client.post(
        "/api/v1/acervos/portinari/estudio/poemas/executar",
        json={
            "modelo": "lexico",
            "contexto": "verso",
            "sem_stopwords": True,
            "normalizar_maiusculas": True,
        },
    )
    assert resp_ok.status_code == 200, resp_ok.text
    dados = resp_ok.json()
    assert dados["status"] == "concluido"
    assert dados["modelo"] == "lexico"
    assert dados["contexto"] == "verso"
    assert dados["n_poemas_analisados"] == 3
    assert dados["n_unidades"] == 6
    assert dados["n_tokens"] > 0
    assert dados["n_tipos"] > 0
    assert 0.0 < dados["ttr"] <= 1.0
    assert len(dados["top_palavras"]) >= 1
    assert str(acervo_estudio_tmp) not in resp_ok.text

    resp_texto = client.post(
        "/api/v1/acervos/portinari/estudio/poemas/executar",
        json={
            "modelo": "lexico",
            "contexto": "verso",
            "texto": "Casa branca / Casa clara",
        },
    )
    assert resp_texto.status_code == 200
    assert resp_texto.json()["n_poemas_analisados"] == 1
    assert resp_texto.json()["n_unidades"] == 2

    orig_find_spec = importlib.util.find_spec
    monkeypatch.setattr(
        importlib.util,
        "find_spec",
        lambda name, package=None: None if name == "spacy" else orig_find_spec(name, package),
    )
    resp_spacy = client.post(
        "/api/v1/acervos/portinari/estudio/poemas/executar",
        json={"modelo": "spacy"},
    )
    assert resp_spacy.status_code == 503
    assert str(acervo_estudio_tmp) not in resp_spacy.text

    resp_udpipe = client.post(
        "/api/v1/acervos/portinari/estudio/poemas/executar",
        json={"modelo": "udpipe2"},
    )
    assert resp_udpipe.status_code == 503
    assert "acervo privado" in resp_udpipe.text.lower()

    resp_extra = client.post(
        "/api/v1/acervos/portinari/estudio/poemas/executar",
        json={"modelo": "lexico", "campo_desconhecido": True},
    )
    assert resp_extra.status_code == 422


def test_musicalizacao_status_e_auth(
    acervo_estudio_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_estudio_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "dev")
    client = TestClient(criar_app())

    resp = client.get("/api/v1/acervos/portinari/musicalizacao/status")
    assert resp.status_code == 200, resp.text
    dados = resp.json()
    assert dados["acervo_id"] == "portinari"
    assert dados["disponivel"] is False
    assert dados["status"] == "planejado"
    assert dados["fontes_prontas"] == {"poemas": True, "paletas_obras": True}
    assert {m["id"] for m in dados["modulos_planejados"]} == {"sonificacao", "mapeamento"}
    assert str(acervo_estudio_tmp) not in resp.text

    monkeypatch.setenv("PORTINARI_AUTH_MODE", "token")
    monkeypatch.setenv("PORTINARI_API_TOKEN", "segredo-etapa5")
    client_auth = TestClient(criar_app())
    headers_ok = {"Authorization": "Bearer segredo-etapa5"}
    headers_err = {"Authorization": "Bearer errado"}
    png_bytes = _criar_imagem_bicolor("PNG")

    assert client_auth.get("/api/v1/acervos/portinari/musicalizacao/status").status_code == 401
    assert (
        client_auth.get(
            "/api/v1/acervos/portinari/musicalizacao/status", headers=headers_err
        ).status_code
        == 403
    )
    assert (
        client_auth.get(
            "/api/v1/acervos/portinari/musicalizacao/status", headers=headers_ok
        ).status_code
        == 200
    )

    assert (
        client_auth.post(
            "/api/v1/acervos/portinari/estudio/poemas/executar",
            json={"modelo": "lexico"},
        ).status_code
        == 401
    )
    assert (
        client_auth.post(
            "/api/v1/acervos/portinari/estudio/poemas/executar",
            json={"modelo": "lexico"},
            headers=headers_ok,
        ).status_code
        == 200
    )

    assert (
        client_auth.post(
            "/api/v1/acervos/portinari/estudio/cores/extrair",
            data={"metodo": "kmeans"},
            files={"arquivo": ("amostra.png", png_bytes, "image/png")},
        ).status_code
        == 401
    )
    assert (
        client_auth.post(
            "/api/v1/acervos/portinari/estudio/cores/extrair",
            data={"metodo": "kmeans"},
            files={"arquivo": ("amostra.png", png_bytes, "image/png")},
            headers=headers_ok,
        ).status_code
        == 200
    )
