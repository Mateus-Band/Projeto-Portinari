import json
from pathlib import Path

from PIL import Image

from plataforma.api.config import ConfigPlataforma
from plataforma.scripts.exportar_vitrine_estatica import exportar_vitrine_portinari


def _montar_acervo_sintetico(tmp_path: Path) -> ConfigPlataforma:
    acervo = tmp_path / "acervos" / "portinari"
    (acervo / "poemas" / "processados").mkdir(parents=True)
    (acervo / "poemas" / "imagens_livro").mkdir(parents=True)
    (acervo / "correspondencias" / "processados").mkdir(parents=True)
    (acervo / "correspondencias" / "ocr").mkdir(parents=True)
    (acervo / "correspondencias" / "imagens").mkdir(parents=True)
    (acervo / "obras" / "processados").mkdir(parents=True)
    (acervo / "obras" / "imagens").mkdir(parents=True)

    (acervo / "poemas" / "processados" / "poemas.csv").write_text(
        "\n".join(
            [
                "id,pagina,estrofes,estrofes_com_barra,tem_obra_associada",
                'poema_001,10,"Lua sobre o campo/Vento na casa",Lua sobre o campo / Vento na casa,True',
                'poema_002,11,"Noite clara de sol e mar",Noite clara de sol e mar,False',
            ]
        )
        + "\n",
        encoding="utf-8",
    )
    (acervo / "poemas" / "processados" / "poemas_com_obras.csv").write_text(
        "\n".join(
            [
                "id,pagina,titulo,ano,tecnica,local,dimensoes,colecao,local_poema,dia_poema,mes_poema,ano_poema",
                "poema_001,10,Campo Azul,1940,Óleo sobre tela,Rio,60x80,Acervo Teste,Brodowski,1,2,1940",
            ]
        )
        + "\n",
        encoding="utf-8",
    )

    img_livro = Image.new("RGB", (1400, 900), color=(25, 65, 110))
    exif_poema = img_livro.getexif()
    exif_poema[270] = "EXIF secreto poema"
    img_livro.save(
        acervo / "poemas" / "imagens_livro" / "pagina_010_campo.png",
        format="PNG",
        exif=exif_poema.tobytes(),
    )

    (acervo / "correspondencias" / "processados" / "correspondencias.csv").write_text(
        "\n".join(
            [
                "pagina,id_doc,remetente,destinatario,data,tipo_doc,onomastico,memo_resumo",
                '1,CO_0001,Iris Abbott,Candido Portinari,08/11/1940,Telegrama,null,"Convite em Nova York."',
            ]
        )
        + "\n",
        encoding="utf-8",
    )
    (acervo / "correspondencias" / "ocr" / "OCR_normalizado.jsonl").write_text(
        json.dumps(
            {
                "id_documento": "CO_CO-1",
                "id_co_detectado": "CO-1",
                "arquivos": ["carta_privada.jpg"],
                "texto_diplomatico": "TEXTO DIPLOMATICO",
                "texto_normalizado": "Texto normalizado",
                "resumo_normalizado": "Resumo",
            },
            ensure_ascii=False,
        )
        + "\n",
        encoding="utf-8",
    )
    img_carta = Image.new("RGB", (1000, 700), color=(80, 70, 60))
    exif_carta = img_carta.getexif()
    exif_carta[270] = "EXIF secreto carta"
    img_carta.save(
        acervo / "correspondencias" / "imagens" / "carta_privada.jpg",
        format="JPEG",
        exif=exif_carta.tobytes(),
    )

    (acervo / "obras" / "processados" / "obras_cores.csv").write_text(
        "\n".join(
            [
                "id,titulo,codigoFCO,numeroCR,ano,decada,dataTexto,tipoObra,tecnica,suporte,descricaoResumida,descricaoCompleta,localProducao,autoria,dimensoes,altura,largura,temas,pessoasRetratadas,cor,cor_proporcao,imagemLocal",
                '16371,Café,FCO-1,CR-1,1935,1930,1935,Pintura,Óleo,Tela,Descrição,Descrição completa,Rio,Portinari,130x195,130,195,trabalho,,"[(120, 53, 15)]",[0.65],16371_cafe.jpg',
            ]
        )
        + "\n",
        encoding="utf-8",
    )
    img_obra = Image.new("RGB", (1600, 1200), color=(120, 53, 15))
    exif_obra = img_obra.getexif()
    exif_obra[270] = "EXIF secreto obra"
    img_obra.save(
        acervo / "obras" / "imagens" / "16371_cafe.jpg",
        format="JPEG",
        exif=exif_obra.tobytes(),
    )

    (acervo / "manifesto.json").write_text(
        json.dumps(
            {
                "id": "portinari",
                "nome": "Cândido Portinari",
                "modulos": {
                    "poemas": {
                        "ativo": True,
                        "corpus": "poemas/processados/poemas.csv",
                        "obras_associadas": "poemas/processados/poemas_com_obras.csv",
                        "imagens_livro_dir": "poemas/imagens_livro",
                    },
                    "correspondencias": {
                        "ativo": True,
                        "metadados": "correspondencias/processados/correspondencias.csv",
                        "ocr_normalizado": "correspondencias/ocr/OCR_normalizado.jsonl",
                        "imagens_dir": "correspondencias/imagens",
                    },
                    "obras": {
                        "ativo": True,
                        "cores": "obras/processados/obras_cores.csv",
                        "imagens_dir": "obras/imagens",
                    },
                },
            },
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )

    return ConfigPlataforma(
        versao="0.1.0",
        env="dev",
        data_dir=tmp_path,
        auth_mode="none",
        api_token="",
        cors_origins=("http://localhost:8001",),
    )


def test_exportar_vitrine_sanitiza_e_remove_exif(tmp_path: Path) -> None:
    cfg = _montar_acervo_sintetico(tmp_path)
    destino_base = tmp_path / "saida_vitrine"

    resumo = exportar_vitrine_portinari(
        config=cfg,
        destino_base=destino_base,
        max_lado_imagem=320,
    )

    raiz = Path(resumo["destino"])
    esperados = [
        "indice.json",
        "poemas-lexico-sem-stop.json",
        "poemas-lexico-com-stop.json",
        "poemas-morfologia-sem-stop.json",
        "poemas-morfologia-com-stop.json",
        "poemas-grafo.json",
        "poemas-avaliacao-teste.json",
        "poemas-avaliacao-validacao.json",
        "poemas-vitrine.json",
        "cartas-estatisticas.json",
        "cartas-rede.json",
        "cartas-vitrine.json",
        "obras-paletas.json",
        "obras-vitrine.json",
    ]
    for nome in esperados:
        arq = raiz / nome
        assert arq.is_file(), f"Faltou arquivo {nome}"
        conteudo = arq.read_text(encoding="utf-8")
        assert str(tmp_path) not in conteudo

    proibidos = [
        p
        for p in raiz.rglob("*")
        if p.is_file()
        and (
            p.suffix.lower() in {".csv", ".jsonl", ".db", ".sqlite"}
            or p.name == "manifesto.json"
        )
    ]
    assert proibidos == []

    cartas_vitrine = json.loads((raiz / "cartas-vitrine.json").read_text(encoding="utf-8"))
    assert cartas_vitrine["ocr"]["CO_0001"]["paginas_imagens"] == []
    assert not (raiz / "imagens" / "cartas").exists()

    img_obra_out = raiz / "imagens" / "obras" / "16371.jpg"
    img_poema_out = raiz / "imagens" / "poemas" / "poema_001.jpg"
    assert img_obra_out.is_file()
    assert img_poema_out.is_file()

    for img_path in (img_obra_out, img_poema_out):
        with Image.open(img_path) as im:
            assert max(im.size) <= 320
            assert len(im.getexif()) == 0
