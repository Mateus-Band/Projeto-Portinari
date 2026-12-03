import io
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from plataforma.api.app import criar_app


@pytest.fixture()
def acervo_obras_tmp(tmp_path: Path) -> Path:
    acervo = tmp_path / "acervos" / "portinari"
    (acervo / "obras" / "processados").mkdir(parents=True)
    (acervo / "obras" / "imagens").mkdir(parents=True)

    obras_csv = "\n".join(
        [
            "id,obraUrl,titulo,codigoFCO,numeroCR,dataTexto,imagemUrl,descricaoResumida,descricaoCompleta,localProducao,autoria,tipoObra,tecnica,suporte,numeroDN,altura,largura,assinatura,inscricaoFamilia,inscricaoExposicao,dimensoes,temas,pessoasRetratadas,imagemLocal,ano,decada",
            '14686,https://ex/1,Autorretrato,FCO-1,CR-4093,[1957],,"Tons de ocre","Descrição completa 1",Brodowski,Candido Portinari,Pintura,óleo,tela,994,29.5,21.0,,,,"29,5 x 21 cm","Retrato, Autorretrato",Candido Portinari,/tmp/secreto/14686_Autorretrato.jpeg,1957.0,1950',
            '14726,https://ex/2,Meninos no Campo,FCO-2,CR-967,1942,,"Composição azul","Descrição completa 2",Rio,Candido Portinari,Pintura,têmpera,madeira,120,40.0,30.0,,,,"40 x 30 cm","Paisagem, Infância",,14726_ausente.jpeg,1942.0,1940',
            '19099,https://ex/3,Esboço Sem Foto,FCO-3,CR-10,1951,,"Esboço",,"Rio",Candido Portinari,Desenho,grafite,papel,,,,,,,"15 x 10 cm",Estudo,,19099_sem_foto.jpeg,1951.0,1950',
        ]
    )
    (acervo / "obras" / "processados" / "obras.csv").write_text(
        obras_csv + "\n",
        encoding="utf-8-sig",
    )

    cores_csv = "\n".join(
        [
            ',Unnamed: 0,id,obraUrl,titulo,codigoFCO,numeroCR,dataTexto,imagemUrl,descricaoResumida,descricaoCompleta,localProducao,autoria,tipoObra,tecnica,suporte,numeroDN,altura,largura,assinatura,inscricaoFamilia,inscricaoExposicao,dimensoes,temas,pessoasRetratadas,imagemLocal,ano,decada,cor,cor_proporcao',
            '0,0,14686,https://ex/1,Autorretrato,FCO-1,CR-4093,[1957],,"Tons de ocre","Descrição completa 1",Brodowski,Candido Portinari,Pintura,óleo,tela,994,29.5,21.0,,,,"29,5 x 21 cm","Retrato, Autorretrato",Candido Portinari,/tmp/secreto/14686_Autorretrato.jpeg,1957.0,1950.0,"[[np.float64(0.6639), np.float64(0.5941), np.float64(0.4944)]]",1.0',
            '1,1,14726,https://ex/2,Meninos no Campo,FCO-2,CR-967,1942,,"Composição azul","Descrição completa 2",Rio,Candido Portinari,Pintura,têmpera,madeira,120,40.0,30.0,,,,"40 x 30 cm","Paisagem, Infância",,14726_ausente.jpeg,1942.0,1940.0,"[[np.float64(0.10), np.float64(0.20), np.float64(0.75)], [np.float64(0.80), np.float64(0.75), np.float64(0.60)]]",0.7',
            '2,2,19099,https://ex/3,Esboço Sem Foto,FCO-3,CR-10,1951,,"Esboço",,"Rio",Candido Portinari,Desenho,grafite,papel,,,,,,,"15 x 10 cm",Estudo,,19099_sem_foto.jpeg,1951.0,1950.0,Imagem nao existente,Imagem nao existente',
        ]
    )
    (acervo / "obras" / "processados" / "obras_cores.csv").write_text(
        cores_csv + "\n",
        encoding="utf-8-sig",
    )

    img = Image.new("RGB", (1600, 800), color=(170, 150, 125))
    exif = img.getexif()
    exif[270] = "Dados EXIF secretos"
    exif[271] = "CameraTeste"
    img.save(
        acervo / "obras" / "imagens" / "14686_Autorretrato.jpeg",
        format="JPEG",
        exif=exif.tobytes(),
    )

    manifesto = {
        "id": "portinari",
        "nome": "Cândido Portinari",
        "modulos": {
            "obras": {
                "ativo": True,
                "catalogo": "obras/processados/obras.csv",
                "cores": "obras/processados/obras_cores.csv",
                "imagens_dir": "obras/imagens",
            }
        },
    }
    (acervo / "manifesto.json").write_text(
        json.dumps(manifesto, ensure_ascii=False),
        encoding="utf-8",
    )
    return tmp_path


def test_listar_obras_paginacao_filtros_e_sem_imagem_local(
    acervo_obras_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_obras_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "dev")
    client = TestClient(criar_app())

    resp = client.get("/api/v1/acervos/portinari/obras?pagina=1&limite=2")
    assert resp.status_code == 200
    dados = resp.json()
    assert dados["total"] == 3
    assert len(dados["itens"]) == 2
    assert "imagemLocal" not in resp.text
    assert "/tmp/secreto" not in resp.text
    assert str(acervo_obras_tmp) not in resp.text

    assert client.get("/api/v1/acervos/portinari/obras?limite=51").status_code == 422

    resp_decada = client.get("/api/v1/acervos/portinari/obras?decada=1940")
    assert resp_decada.status_code == 200
    assert resp_decada.json()["total"] == 1
    assert resp_decada.json()["itens"][0]["id"] == "14726"

    resp_tecnica = client.get("/api/v1/acervos/portinari/obras?tecnica=óleo")
    assert resp_tecnica.status_code == 200
    assert resp_tecnica.json()["total"] == 1
    assert resp_tecnica.json()["itens"][0]["id"] == "14686"

    resp_tema = client.get("/api/v1/acervos/portinari/obras?tema=Paisagem")
    assert resp_tema.status_code == 200
    assert resp_tema.json()["total"] == 1

    resp_cor = client.get("/api/v1/acervos/portinari/obras?cor=azul")
    assert resp_cor.status_code == 200
    assert resp_cor.json()["total"] == 1
    assert resp_cor.json()["itens"][0]["id"] == "14726"

    resp_busca = client.get("/api/v1/acervos/portinari/obras?busca=FCO-1")
    assert resp_busca.status_code == 200
    assert resp_busca.json()["total"] == 1


def test_paletas_obras_global_e_por_decada(
    acervo_obras_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_obras_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "dev")
    client = TestClient(criar_app())

    resp = client.get("/api/v1/acervos/portinari/obras/paletas")
    assert resp.status_code == 200
    paletas = resp.json()
    assert paletas["total_obras_com_cor"] == 2
    assert len(paletas["global_faixas"]) >= 1
    assert [item["decada"] for item in paletas["por_decada"]] == ["1940", "1950"]


def test_detalhe_obra_e_cores(
    acervo_obras_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_obras_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "dev")
    client = TestClient(criar_app())

    resp = client.get("/api/v1/acervos/portinari/obras/14686")
    assert resp.status_code == 200
    obra = resp.json()
    assert obra["id"] == "14686"
    assert obra["ano"] == 1957
    assert obra["decada"] == "1950"
    assert obra["tem_imagem"] is True
    assert len(obra["cores"]) == 1
    assert obra["cores"][0]["hex"].startswith("#")
    assert "imagemLocal" not in obra
    assert "/tmp/secreto" not in resp.text

    assert client.get("/api/v1/acervos/portinari/obras/999999").status_code == 404


def test_imagem_obra_web_redimensionada_sem_exif_e_auth(
    acervo_obras_tmp: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PORTINARI_DATA_DIR", str(acervo_obras_tmp))
    monkeypatch.setenv("PORTINARI_ENV", "dev")
    client = TestClient(criar_app())

    resp = client.get("/api/v1/acervos/portinari/obras/14686/imagem")
    assert resp.status_code == 200
    assert resp.headers["content-type"].startswith("image/jpeg")
    assert resp.headers.get("cache-control") == "private, no-store"
    assert b"Dados EXIF secretos" not in resp.content

    with Image.open(io.BytesIO(resp.content)) as img:
        assert max(img.size) == 1200
        assert img.size == (1200, 600)
        assert len(img.getexif()) == 0

    resp_404 = client.get("/api/v1/acervos/portinari/obras/14726/imagem")
    assert resp_404.status_code == 404
    assert str(acervo_obras_tmp) not in resp_404.text

    monkeypatch.setenv("PORTINARI_AUTH_MODE", "token")
    monkeypatch.setenv("PORTINARI_API_TOKEN", "segredo-etapa4")
    client_auth = TestClient(criar_app())

    for rota in [
        "/api/v1/acervos/portinari/obras",
        "/api/v1/acervos/portinari/obras/paletas",
        "/api/v1/acervos/portinari/obras/14686",
        "/api/v1/acervos/portinari/obras/14686/imagem",
    ]:
        assert client_auth.get(rota).status_code == 401
        assert (
            client_auth.get(rota, headers={"Authorization": "Bearer segredo-etapa4"}).status_code
            == 200
        )
