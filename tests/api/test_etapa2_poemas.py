import io
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from plataforma.api.app import criar_app


@pytest.fixture()
def acervo_poemas_tmp(tmp_path: Path) -> Path:
    acervo = tmp_path / "acervos" / "portinari"
    (acervo / "poemas" / "processados").mkdir(parents=True)
    (acervo / "poemas" / "resultados").mkdir(parents=True)
    (acervo / "poemas" / "imagens_livro").mkdir(parents=True)

    (acervo / "poemas" / "processados" / "poemas.csv").write_text(
        "\n".join(
            [
                "id,pagina,estrofes,titulo,ano,tecnica,local,dimensoes,colecao,local_poema,dia_poema,mes_poema,ano_poema",
                'poema_001,19,"  lua sol mar / de manhã  ",Poema Um,1956,Nanquim,Brodowski,10x10,Col A,,,,1956',
                'poema_002,21,"  lua sol água / na estrada  ",Circo,1941,Guache,Rio,20x20,Col B,,,,',
                'poema_003,23,"  água terra olhos / do menino  ",,,,,,,"Paris",1,5,1950',
                'poema_004,25,"  terra sol casa / clara  ",Casa Clara,1956,Óleo,SP,30x30,Col C,,,,1956',
            ]
        )
        + "\n",
        encoding="utf-8",
    )

    (acervo / "poemas" / "processados" / "poemas_com_obras.csv").write_text(
        "\n".join(
            [
                "id,pagina,estrofes,titulo,ano,tecnica,local,dimensoes,colecao",
                'poema_001,19,"lua sol mar / de manhã",Poema Um,1956,Nanquim,Brodowski,10x10,Col A',
                'poema_002,21,"lua sol água / na estrada",Circo,1941,Guache,Rio,20x20,Col B',
            ]
        )
        + "\n",
        encoding="utf-8",
    )

    (acervo / "poemas" / "resultados" / "morf_pos.csv").write_text(
        "pos,n_todas,n_sem_stop,prop_todas,prop_sem_stop\n"
        "NOUN,10,10,0.5,0.8\n"
        "ADP,4,0,0.2,0.0\n",
        encoding="utf-8",
    )
    (acervo / "poemas" / "resultados" / "morf_tracos.csv").write_text(
        "traco,n_todas,n_sem_stop,prop_palavras\n"
        "Number=Sing,8,7,0.4\n"
        "Gender=Masc,6,5,0.3\n",
        encoding="utf-8",
    )
    (acervo / "poemas" / "resultados" / "resultados_teste.csv").write_text(
        "texto,label,Author,predicao,acerto,label_nome,predicao_nome\n"
        "t1,1,,1,1,Portinari,Portinari\n"
        "t2,1,,1,1,Portinari,Portinari\n"
        "t3,0,,0,1,Outro,Outro\n"
        "t4,0,,1,0,Outro,Portinari\n",
        encoding="utf-8",
    )
    (acervo / "poemas" / "resultados" / "val_resultados.csv").write_text(
        "texto,label,pred,acerto\n"
        "v1,1,1,1\n"
        "v2,0,0,1\n"
        "v3,1,0,0\n",
        encoding="utf-8",
    )

    img = Image.new("RGB", (1500, 900), color=(45, 75, 115))
    exif = img.getexif()
    exif[270] = "EXIF secreto livro"
    img.save(
        acervo / "poemas" / "imagens_livro" / "pagina_20_img_1.jpeg",
        format="JPEG",
        exif=exif.tobytes(),
    )

    manifesto = {
        "id": "portinari",
        "nome": "Cândido Portinari",
        "modulos": {
            "poemas": {
                "ativo": True,
                "corpus": "poemas/processados/poemas.csv",
                "obras_associadas": "poemas/processados/poemas_com_obras.csv",
                "imagens_livro_dir": "poemas/imagens_livro",
                "morf_pos": "poemas/resultados/morf_pos.csv",
                "morf_tracos": "poemas/resultados/morf_tracos.csv",
                "avaliacao_teste": "poemas/resultados/resultados_teste.csv",
                "avaliacao_validacao": "poemas/resultados/val_resultados.csv",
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


def test_listar_poemas_paginacao_filtros_e_teto(
    acervo_poemas_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_poemas_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "dev")
    client = TestClient(criar_app())

    resp = client.get("/api/v1/acervos/portinari/poemas?pagina=1&limite=2")
    assert resp.status_code == 200
    dados = resp.json()
    assert dados["total"] == 4
    assert len(dados["itens"]) == 2
    assert str(acervo_poemas_tmp) not in resp.text

    resp_busca = client.get("/api/v1/acervos/portinari/poemas?busca=olhos")
    assert resp_busca.status_code == 200
    assert resp_busca.json()["total"] == 1
    assert resp_busca.json()["itens"][0]["id"] == "poema_003"

    resp_ano = client.get("/api/v1/acervos/portinari/poemas?ano=1956")
    assert resp_ano.status_code == 200
    assert resp_ano.json()["total"] == 2

    resp_obra = client.get("/api/v1/acervos/portinari/poemas?com_obra=true")
    assert resp_obra.status_code == 200
    assert resp_obra.json()["total"] == 2

    resp_teto = client.get("/api/v1/acervos/portinari/poemas?limite=51")
    assert resp_teto.status_code == 422


def test_obter_poema_detalhe_e_404(
    acervo_poemas_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_poemas_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "dev")
    client = TestClient(criar_app())

    resp = client.get("/api/v1/acervos/portinari/poemas/poema_001")
    assert resp.status_code == 200
    detalhe = resp.json()
    assert detalhe["id"] == "poema_001"
    assert detalhe["tem_obra_associada"] is True
    assert detalhe["versos"] == ["lua sol mar", "de manhã"]
    assert str(acervo_poemas_tmp) not in resp.text

    assert client.get("/api/v1/acervos/portinari/poemas/poema_999").status_code == 404


def test_lexico_com_e_sem_stopwords(
    acervo_poemas_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_poemas_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "dev")
    client = TestClient(criar_app())

    resp_stop = client.get("/api/v1/acervos/portinari/poemas/lexico?sem_stopwords=true&top_n=10")
    assert resp_stop.status_code == 200
    lex_stop = resp_stop.json()
    assert lex_stop["n_poemas"] == 4
    assert lex_stop["sem_stopwords"] is True
    palavras_stop = {item["palavra"] for item in lex_stop["top_palavras"]}
    assert "sol" in palavras_stop
    assert "de" not in palavras_stop
    assert len(lex_stop["curva_zipf"]) > 0

    resp_todas = client.get("/api/v1/acervos/portinari/poemas/lexico?sem_stopwords=false&top_n=20")
    assert resp_todas.status_code == 200
    lex_todas = resp_todas.json()
    assert lex_todas["n_tokens_total"] > lex_stop["n_tokens_total"]
    palavras_todas = {item["palavra"] for item in lex_todas["top_palavras"]}
    assert "de" in palavras_todas

    assert client.get("/api/v1/acervos/portinari/poemas/lexico?top_n=51").status_code == 422


def test_morfologia_retorna_pos_e_tracos(
    acervo_poemas_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_poemas_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "dev")
    client = TestClient(criar_app())

    resp = client.get("/api/v1/acervos/portinari/poemas/morfologia?sem_stopwords=true&top_tracos=10")
    assert resp.status_code == 200
    dados = resp.json()
    assert dados["disponivel"] is True
    assert len(dados["classes_pos"]) == 2
    assert len(dados["tracos"]) == 2


def test_grafo_e_dijkstra_menor_caminho(
    acervo_poemas_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_poemas_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "dev")
    client = TestClient(criar_app())

    resp = client.get(
        "/api/v1/acervos/portinari/poemas/grafo?origem=mar&destino=terra&peso_min=1&max_nos=20"
    )
    assert resp.status_code == 200
    grafo = resp.json()
    assert grafo["caminho_dijkstra"][0] == "mar"
    assert grafo["caminho_dijkstra"][-1] == "terra"
    assert grafo["custo_dijkstra"] > 0
    assert len(grafo["nos"]) > 0
    assert all("grupo" in no and no["grupo"] is not None for no in grafo["nos"])
    assert len(grafo["arestas"]) > 0

    assert client.get("/api/v1/acervos/portinari/poemas/grafo?max_nos=51").status_code == 422
    assert (
        client.get(
            "/api/v1/acervos/portinari/poemas/grafo?origem=mar&destino=inexistente"
        ).status_code
        == 404
    )


def test_classificador_avaliacao_e_predizer_sem_pesos(
    acervo_poemas_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_poemas_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "dev")
    client = TestClient(criar_app())

    resp_teste = client.get("/api/v1/acervos/portinari/poemas/classificador/avaliacao?conjunto=teste")
    assert resp_teste.status_code == 200
    av = resp_teste.json()
    assert av["disponivel"] is True
    assert av["total_amostras"] == 4
    assert av["matriz_confusao"] == {"tp": 2, "tn": 1, "fp": 1, "fn": 0}
    assert av["acuracia"] == pytest.approx(0.75)

    resp_val = client.get(
        "/api/v1/acervos/portinari/poemas/classificador/avaliacao?conjunto=validacao"
    )
    assert resp_val.status_code == 200
    assert resp_val.json()["total_amostras"] == 3

    resp_pred = client.post(
        "/api/v1/acervos/portinari/poemas/classificador/predizer",
        json={"texto": "Noite de lua no povoado."},
    )
    assert resp_pred.status_code == 503
    assert str(acervo_poemas_tmp) not in resp_pred.text


def test_poemas_respeita_auth_em_producao(
    acervo_poemas_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_poemas_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "prod")
    monkeypatch.setenv("PORTINARI_API_TOKEN", "segredo")
    client = TestClient(criar_app())

    assert client.get("/api/v1/acervos/portinari/poemas").status_code == 401
    assert client.get("/api/v1/acervos/portinari/poemas/grafo").status_code == 401

    headers = {"Authorization": "Bearer segredo"}
    assert client.get("/api/v1/acervos/portinari/poemas", headers=headers).status_code == 200
    assert client.get("/api/v1/acervos/portinari/poemas/grafo", headers=headers).status_code == 200


def test_imagem_obra_poema_e_seguranca(
    acervo_poemas_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_poemas_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "dev")
    client = TestClient(criar_app())

    det_com = client.get("/api/v1/acervos/portinari/poemas/poema_001")
    assert det_com.status_code == 200
    assert det_com.json()["tem_imagem_obra"] is True

    det_sem = client.get("/api/v1/acervos/portinari/poemas/poema_003")
    assert det_sem.status_code == 200
    assert det_sem.json()["tem_imagem_obra"] is False

    resp_img = client.get("/api/v1/acervos/portinari/poemas/poema_001/imagem")
    assert resp_img.status_code == 200
    assert resp_img.headers["content-type"].startswith("image/jpeg")
    assert resp_img.headers.get("cache-control") == "private, no-store"
    assert b"EXIF secreto livro" not in resp_img.content
    with Image.open(io.BytesIO(resp_img.content)) as web_img:
        assert max(web_img.size) == 1200
        assert web_img.size == (1200, 720)
        assert len(web_img.getexif()) == 0

    resp_sem = client.get("/api/v1/acervos/portinari/poemas/poema_003/imagem")
    assert resp_sem.status_code == 404
    assert str(acervo_poemas_tmp) not in resp_sem.text

    assert client.get("/api/v1/acervos/portinari/poemas/poema_999/imagem").status_code == 404

    monkeypatch.setenv("PORTINARI_ENV", "prod")
    monkeypatch.setenv("PORTINARI_API_TOKEN", "segredo-img")
    client_prod = TestClient(criar_app())
    assert client_prod.get("/api/v1/acervos/portinari/poemas/poema_001/imagem").status_code == 401
    assert (
        client_prod.get(
            "/api/v1/acervos/portinari/poemas/poema_001/imagem",
            headers={"Authorization": "Bearer segredo-img"},
        ).status_code
        == 200
    )
