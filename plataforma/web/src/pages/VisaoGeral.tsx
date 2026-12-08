import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Lock } from 'lucide-react'
import { api } from '../api/client'
import type { ObraDetalhe, PaletasObrasResponse } from '../api/types'
import ImagemAutenticada from '../components/ImagemAutenticada'
import { rotuloFaixa } from '../components/obras/faixasCromaticas'
import {
  ehAcervoDemonstrativo,
  obterPerfilEditorial,
  type EstudoGenericoDestaque,
} from '../config/perfisAcervos'
import { usePlataforma } from '../context/PlataformaContext'

interface FrenteAcervo {
  numero: string
  titulo: string
  rota: string
  descricao: string
}

const FRENTES_ACERVO: FrenteAcervo[] = [
  {
    numero: '01',
    titulo: 'Poemas',
    rota: '/poemas',
    descricao:
      'Leitura integral dos poemas com análise lexical, classes gramaticais, grafos de coocorrência e obras associadas.',
  },
  {
    numero: '02',
    titulo: 'Cartas',
    rota: '/cartas',
    descricao:
      'Acervo epistolar por ano e tipologia, rede de remetentes e leitura lado a lado com fac-símiles digitais.',
  },
  {
    numero: '03',
    titulo: 'Obras e Cores',
    rota: '/obras',
    descricao:
      'Catálogo por década, técnica e faixa cromática dominante, acompanhado de extração de paleta.',
  },
  {
    numero: '04',
    titulo: 'Musicalização',
    rota: '/musicalizacao',
    descricao:
      'Frente dedicada à conversão dos padrões visuais de cor e forma em síntese sonora.',
  },
]

function formatarNumero(valor: number): string {
  return valor.toLocaleString('pt-BR')
}

function formatarIndice(indice: number): string {
  return String(indice + 1).padStart(2, '0')
}

function PranchaGeometricaGenerica({ estudo }: { estudo: EstudoGenericoDestaque }) {
  const [c0, c1, c2, c3] = estudo.cores.map((c) => c.hex)
  const fundo = c2 ?? '#d6cfc2'
  const primaria = c0 ?? '#1e3a5f'
  const secundaria = c1 ?? '#b08946'
  const acento = c3 ?? '#334155'

  return (
    <svg
      viewBox="0 0 400 300"
      role="img"
      aria-label={`${estudo.titulo} (${estudo.ano}), composição demonstrativa`}
      className="h-full w-full"
    >
      <rect x="0" y="0" width="400" height="300" fill={fundo} />

      {estudo.variante === 'campos' && (
        <>
          <rect x="0" y="0" width="276" height="190" fill={primaria} />
          <rect x="276" y="0" width="124" height="300" fill={acento} />
          <rect x="0" y="190" width="276" height="110" fill={secundaria} />
          <rect x="216" y="148" width="112" height="72" fill={fundo} />
        </>
      )}

      {estudo.variante === 'atelier' && (
        <>
          <rect x="28" y="28" width="212" height="244" fill={primaria} />
          <rect x="240" y="28" width="132" height="156" fill={secundaria} />
          <rect x="200" y="152" width="172" height="120" fill={acento} />
          <rect x="86" y="84" width="96" height="96" fill={fundo} />
        </>
      )}

      {estudo.variante === 'camadas' && (
        <>
          <rect x="0" y="96" width="400" height="84" fill={secundaria} />
          <rect x="0" y="180" width="400" height="120" fill={primaria} />
          <rect x="44" y="146" width="196" height="68" fill={acento} />
          <rect x="280" y="42" width="76" height="76" fill={primaria} />
        </>
      )}
    </svg>
  )
}

export default function VisaoGeral() {
  const { modo, acervo, apiOnline, modoVitrine, erroAuth, setDialogoTokenAberto } = usePlataforma()

  const [indiceObra, setIndiceObra] = useState(0)
  const [detalhesPorObra, setDetalhesPorObra] = useState<Record<string, ObraDetalhe>>({})
  const [paletas, setPaletas] = useState<PaletasObrasResponse | null>(null)

  const emEstudio = modo === 'estudio'
  const ehDemo = ehAcervoDemonstrativo(acervo.id)
  const perfil = useMemo(() => obterPerfilEditorial(acervo), [acervo])

  const obrasApi = perfil.prancha.tipo === 'api-obras' ? perfil.prancha.obras : []
  const estudosDemo =
    perfil.prancha.tipo === 'demonstracao-generica' ? perfil.prancha.estudos : []

  const totalItensPrancha =
    perfil.prancha.tipo === 'api-obras' ? obrasApi.length : estudosDemo.length
  const indiceSeguro = totalItensPrancha > 0 ? indiceObra % totalItensPrancha : 0

  const obraCurada = obrasApi[indiceSeguro]
  const estudoAtivo = estudosDemo[indiceSeguro]

  const dadosAtivos = apiOnline || modoVitrine
  const mostrandoAcervoVivo =
    perfil.prancha.tipo === 'api-obras' &&
    !ehDemo &&
    dadosAtivos &&
    !erroAuth &&
    acervo.id === 'portinari'
  const detalheAtivo =
    mostrandoAcervoVivo && obraCurada ? detalhesPorObra[obraCurada.id] : undefined

  useEffect(() => {
    setIndiceObra(0)
    setDetalhesPorObra({})
    setPaletas(null)
  }, [acervo.id])

  useEffect(() => {
    if (!mostrandoAcervoVivo || !obraCurada || detalhesPorObra[obraCurada.id]) return
    let cancelado = false

    api
      .obterObra(acervo.id, obraCurada.id)
      .then((detalhe) => {
        if (!cancelado) {
          setDetalhesPorObra((atual) => ({ ...atual, [obraCurada.id]: detalhe }))
        }
      })
      .catch(() => {
        // Mantém metadados curatoriais e imagem de contingência quando a API falhar.
      })

    return () => {
      cancelado = true
    }
  }, [acervo.id, detalhesPorObra, mostrandoAcervoVivo, obraCurada])

  useEffect(() => {
    if (ehDemo || perfil.prancha.tipo !== 'api-obras' || !dadosAtivos || erroAuth) return
    let cancelado = false

    api
      .obterPaletasObras(acervo.id)
      .then((resposta) => {
        if (!cancelado) setPaletas(resposta)
      })
      .catch(() => {
        // Mantém referência cromática editorial se a rota ainda não responder.
      })

    return () => {
      cancelado = true
    }
  }, [acervo.id, dadosAtivos, ehDemo, erroAuth, perfil.prancha.tipo])

  const obraAlvoId = obraCurada?.id ?? ''
  const carregarImagemHero = useCallback(
    () => api.carregarImagemObra(acervo.id, obraAlvoId),
    [acervo.id, obraAlvoId]
  )

  const avancarObra = () => {
    if (totalItensPrancha <= 1) return
    setIndiceObra((atual) => (atual + 1) % totalItensPrancha)
  }

  const voltarObra = () => {
    if (totalItensPrancha <= 1) return
    setIndiceObra((atual) => (atual - 1 + totalItensPrancha) % totalItensPrancha)
  }

  const paletasDecadas = useMemo(() => {
    return perfil.decadas.map(({ decada, segmentos }) => {
      const registro = paletas?.por_decada.find((item) => item.decada === decada)
      if (!registro || registro.faixas.length === 0) {
        return {
          decada,
          totalObras: null as number | null,
          segmentos,
        }
      }

      const principais = [...registro.faixas]
        .sort((a, b) => b.quantidade_obras - a.quantidade_obras)
        .slice(0, 5)
      const soma = principais.reduce((acc, f) => acc + f.quantidade_obras, 0) || 1

      return {
        decada,
        totalObras: registro.total_obras,
        segmentos: principais.map((faixa) => ({
          chave: faixa.faixa,
          corHex: faixa.hex_representativo,
          peso: (faixa.quantidade_obras / soma) * 100,
          rotulo: `${rotuloFaixa(faixa.faixa)} · ${faixa.quantidade_obras} obras`,
        })),
      }
    })
  }, [paletas, perfil.decadas])

  const ehPranchaGenerica = perfil.prancha.tipo === 'demonstracao-generica'
  const coresApiObra = detalheAtivo?.cores ?? []
  const coresBarra = ehPranchaGenerica
    ? (estudoAtivo?.cores ?? []).map((cor) => ({
        chave: cor.hex,
        hex: cor.hex,
        proporcao: cor.proporcao,
        rotulo: cor.rotulo,
      }))
    : mostrandoAcervoVivo
      ? coresApiObra.slice(0, 6).map((cor) => ({
          chave: `${obraAlvoId}-${cor.hex}`,
          hex: cor.hex,
          proporcao: cor.proporcao,
          rotulo: rotuloFaixa(cor.nome_faixa),
        }))
      : []
  const somaCoresBarra = coresBarra.reduce((acc, cor) => acc + cor.proporcao, 0) || 1

  const mostrarImagemAutenticada = mostrandoAcervoVivo && detalheAtivo?.tem_imagem !== false

  const tituloPrancha = ehPranchaGenerica
    ? estudoAtivo?.titulo ?? acervo.nome
    : mostrandoAcervoVivo && obraCurada
      ? detalheAtivo?.titulo ?? obraCurada.titulo
      : 'Crianças Brincando'
  const anoPrancha = ehPranchaGenerica
    ? estudoAtivo?.ano ?? null
    : mostrandoAcervoVivo && obraCurada
      ? detalheAtivo?.ano ?? obraCurada.ano
      : 1960
  const tecnicaPrancha = ehPranchaGenerica
    ? estudoAtivo?.tecnica ?? ''
    : mostrandoAcervoVivo && obraCurada
      ? detalheAtivo?.tecnica ?? obraCurada.tecnica
      : 'Óleo sobre tela'

  const mostrarPaginadorPrancha =
    (ehPranchaGenerica && estudosDemo.length > 1) || mostrandoAcervoVivo

  const classeBotaoPrimario = emEstudio
    ? 'bg-estudio text-white hover:bg-estudio/90'
    : 'bg-explorador text-white hover:bg-explorador/90'
  const classeHoverIndice = emEstudio ? 'group-hover:text-estudio' : 'group-hover:text-explorador'

  return (
    <div className="space-y-12 pb-8 sm:space-y-16">
      {erroAuth && !ehDemo && (
        <section
          aria-label="Autenticação necessária"
          className="flex flex-wrap items-center justify-between gap-4 border border-borda border-l-2 border-l-estudio bg-cartao/95 px-4 py-3 text-sm"
        >
          <div className="flex items-center gap-3 text-tinta">
            <Lock size={15} className="shrink-0 text-estudio" />
            <p className="text-xs sm:text-sm text-tinta-suave">
              Acesso protegido ativo. Informe o token da sessão para carregar obras e dados ao vivo.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDialogoTokenAberto(true)}
            className="border border-estudio/40 bg-estudio-claro px-3 py-1.5 text-xs font-medium text-estudio transition-colors hover:bg-estudio hover:text-white"
          >
            Informar token
          </button>
        </section>
      )}

      <section className="entrada-editorial grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:gap-12">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-tinta-suave">
            Acervo {acervo.nome} · {acervo.periodo}
            {perfil.chapeuExtra ? ` · ${perfil.chapeuExtra}` : ''}
          </p>

          <h1 className="titulo-editorial mt-4 text-3xl font-normal leading-[1.14] text-tinta sm:text-4xl lg:text-[2.65rem]">
            {perfil.tituloHero}
          </h1>

          <p className="mt-5 max-w-xl text-sm leading-relaxed text-tinta-suave sm:text-[15px]">
            {emEstudio ? perfil.subtituloEstudio : perfil.subtituloExplorador}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-6">
            <Link
              to="/obras"
              className={`inline-flex items-center gap-2 rounded-md px-5 py-2.5 text-sm font-medium transition-opacity ${classeBotaoPrimario}`}
            >
              <span>Explorar obras</span>
              <ArrowRight size={15} />
            </Link>

            <Link
              to={emEstudio ? '/estudio' : '/poemas'}
              className="text-sm font-medium text-tinta underline-offset-4 hover:underline"
            >
              {emEstudio ? 'Abrir Modo Estúdio' : 'Ler poemas'}
            </Link>
          </div>
        </div>

        <figure className="border border-borda bg-cartao p-3 sm:p-4">
          <div className="relative aspect-[4/3] w-full overflow-hidden bg-papel">
            {ehPranchaGenerica && estudoAtivo ? (
              <PranchaGeometricaGenerica estudo={estudoAtivo} />
            ) : mostrarImagemAutenticada ? (
              <ImagemAutenticada
                carregar={carregarImagemHero}
                alt={`${tituloPrancha}, ${acervo.nome}`}
                fallbackRotulo={tituloPrancha}
                className="h-full w-full object-cover"
              />
            ) : (
              <img
                src={`${import.meta.env.BASE_URL}criancas-brincando-1960.jpg`}
                alt="Crianças Brincando (1960), Candido Portinari"
                className="h-full w-full object-cover"
              />
            )}
          </div>

          {coresBarra.length > 0 && (
            <div
              className="mt-3 flex h-2 w-full overflow-hidden bg-papel"
              aria-label="Paleta extraída da obra em destaque"
            >
              {coresBarra.map((cor) => (
                <span
                  key={cor.chave}
                  className="h-full"
                  style={{
                    width: `${(cor.proporcao / somaCoresBarra) * 100}%`,
                    backgroundColor: cor.hex,
                  }}
                  title={`${cor.rotulo} · ${cor.hex} (${Math.round(cor.proporcao * 100)}%)`}
                />
              ))}
            </div>
          )}

          <figcaption className="mt-3 flex items-end justify-between gap-4 border-t border-borda/75 pt-3">
            <div className="min-w-0">
              <p className="titulo-editorial truncate text-sm font-normal text-tinta sm:text-[15px]">
                {tituloPrancha}
              </p>
              <p className="mt-0.5 truncate text-xs tabular-nums text-tinta-suave">
                {anoPrancha ? `${anoPrancha} · ` : ''}
                {tecnicaPrancha}
              </p>
            </div>

            {mostrarPaginadorPrancha ? (
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={voltarObra}
                  aria-label="Obra anterior em destaque"
                  className="rounded border border-borda/90 p-1.5 text-tinta-suave transition-colors hover:border-tinta/40 hover:text-tinta"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="min-w-11 text-center text-[11px] tabular-nums text-tinta-suave">
                  {formatarIndice(indiceSeguro)} / {formatarIndice(totalItensPrancha - 1)}
                </span>
                <button
                  type="button"
                  onClick={avancarObra}
                  aria-label="Próxima obra em destaque"
                  className="rounded border border-borda/90 p-1.5 text-tinta-suave transition-colors hover:border-tinta/40 hover:text-tinta"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            ) : (
              <Link
                to="/obras"
                className="shrink-0 text-[11px] font-medium text-tinta-suave underline-offset-4 hover:text-tinta hover:underline"
              >
                Abrir catálogo
              </Link>
            )}
          </figcaption>
        </figure>
      </section>

      <section
        aria-label="Dimensões do acervo"
        className="entrada-editorial grid gap-6 border-y border-borda/90 py-6 sm:grid-cols-3 sm:divide-x sm:divide-borda/80"
        style={{ animationDelay: '70ms' }}
      >
        <div className="sm:pr-6">
          <p className="titulo-editorial text-3xl font-normal leading-none tabular-nums text-tinta sm:text-[2.1rem]">
            {formatarNumero(acervo.poemas)}
          </p>
          <p className="mt-2 text-xs font-medium uppercase tracking-[0.12em] text-tinta">Poemas</p>
          <p className="mt-1 text-xs text-tinta-suave">Versos e telas em diálogo</p>
        </div>

        <div className="sm:px-6">
          <p className="titulo-editorial text-3xl font-normal leading-none tabular-nums text-tinta sm:text-[2.1rem]">
            {formatarNumero(acervo.correspondencias)}
          </p>
          <p className="mt-2 text-xs font-medium uppercase tracking-[0.12em] text-tinta">
            Correspondências
          </p>
          <p className="mt-1 text-xs tabular-nums text-tinta-suave">
            {formatarNumero(acervo.paginasOcr)} páginas preservadas
          </p>
        </div>

        <div className="sm:pl-6">
          <p className="titulo-editorial text-3xl font-normal leading-none tabular-nums text-tinta sm:text-[2.1rem]">
            {formatarNumero(acervo.obras)}
          </p>
          <p className="mt-2 text-xs font-medium uppercase tracking-[0.12em] text-tinta">
            Obras catalogadas
          </p>
          <p className="mt-1 text-xs text-tinta-suave">Paletas e recortes por década</p>
        </div>
      </section>

      <section
        className="entrada-editorial grid gap-10 lg:grid-cols-[0.85fr_1.55fr] lg:gap-14"
        style={{ animationDelay: '130ms' }}
      >
        <div className="space-y-5">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-tinta-suave">
              {perfil.curadoria.chapeu}
            </p>
            <h2 className="titulo-editorial mt-2 text-2xl font-normal leading-snug text-tinta sm:text-[1.75rem]">
              {perfil.curadoria.titulo}
            </h2>
          </div>

          <div className="space-y-2.5 border-t border-borda/80 pt-4">
            <div className="flex items-baseline justify-between gap-3 text-xs">
              <span className="font-medium text-tinta">{perfil.rotuloFaixaDecadas}</span>
              <Link
                to="/obras"
                className="text-tinta-suave underline-offset-4 hover:text-tinta hover:underline"
              >
                Abrir análise
              </Link>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {paletasDecadas.map(({ decada, totalObras, segmentos }) => (
                <Link
                  key={decada}
                  to="/obras"
                  title={
                    totalObras !== null
                      ? `${decada}s · ${formatarNumero(totalObras)} obras · abrir Obras e Cores`
                      : `${decada}s · abrir Obras e Cores`
                  }
                  className="group block rounded-[2px]"
                >
                  <div className="flex h-14 w-full flex-col overflow-hidden border border-borda/80 bg-cartao transition-opacity group-hover:opacity-85">
                    {segmentos.map((segmento) => (
                      <span
                        key={`${decada}-${segmento.chave}`}
                        className="w-full"
                        style={{
                          height: `${segmento.peso}%`,
                          backgroundColor: segmento.corHex,
                        }}
                        title={`${decada}s · ${segmento.rotulo}`}
                      />
                    ))}
                  </div>
                  <p className="mt-1.5 text-[11px] tabular-nums text-tinta-suave transition-colors group-hover:text-tinta">
                    {decada}s
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-4 text-sm leading-[1.78] text-tinta-suave sm:text-[15px]">
          <p>{perfil.curadoria.paragrafos[0]}</p>
          <p>{perfil.curadoria.paragrafos[1]}</p>
        </div>
      </section>

      <section
        className="entrada-editorial"
        aria-label="Percursos do acervo"
        style={{ animationDelay: '180ms' }}
      >
        <div className="flex items-baseline justify-between gap-4 border-b border-borda pb-3">
          <h2 className="titulo-editorial text-xl font-normal text-tinta">Percursos do acervo</h2>
          <span className="text-xs text-tinta-suave">Quatro frentes de pesquisa</span>
        </div>

        <div className="divide-y divide-borda border-b border-borda">
          {FRENTES_ACERVO.map((frente) => (
            <Link
              key={frente.numero}
              to={frente.rota}
              className="group -mx-2 grid grid-cols-[2.25rem_1fr_auto] items-baseline gap-x-4 gap-y-1.5 rounded-md px-2 py-5 transition-colors hover:bg-cartao/60 sm:grid-cols-[3rem_13rem_1fr_auto]"
            >
              <span className="text-xs font-medium tabular-nums text-tinta-suave">
                {frente.numero}
              </span>
              <h3
                className={`titulo-editorial text-lg font-normal text-tinta transition-colors ${classeHoverIndice}`}
              >
                {frente.titulo}
              </h3>
              <p className="col-start-2 text-sm leading-relaxed text-tinta-suave sm:col-start-auto">
                {frente.descricao}
              </p>
              <ArrowUpRight
                size={16}
                aria-hidden="true"
                className={`col-start-3 row-start-1 self-center text-tinta-suave transition-colors sm:col-start-auto sm:row-start-auto ${classeHoverIndice}`}
              />
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
