import { useCallback, useEffect, useState } from 'react'
import { FileSearch, FileText, Search } from 'lucide-react'
import { api } from '../../api/client'
import type { CartasPaginadasResponse, EstatisticasCartasResponse } from '../../api/types'
import { usePlataforma } from '../../context/PlataformaContext'
import { CarregandoPainel, ErroApiPainel, EstadoVazio } from '../EstadoApi'
import Paginacao from '../Paginacao'
import { PainelGraficoLazy } from '../visualizacoes/CarregadoresLazy'

interface Props {
  filtroInicial?: { remetente?: string }
  onAbrirOcr: (idDoc: string) => void
}

export default function AbaTimelineCartas({ filtroInicial, onAbrirOcr }: Props) {
  const { acervo, modo } = usePlataforma()
  const corPrincipal = modo === 'estudio' ? '#c2590a' : '#1a6fb5'
  const corAcento = modo === 'estudio' ? 'text-estudio' : 'text-explorador'

  const [estatisticas, setEstatisticas] = useState<EstatisticasCartasResponse | null>(null)
  const [carregandoEst, setCarregandoEst] = useState(true)
  const [erroEst, setErroEst] = useState<unknown>(null)
  const [rankingModo, setRankingModo] = useState<'remetentes' | 'destinatarios'>('remetentes')

  const [buscaInput, setBuscaInput] = useState('')
  const [buscaEfetiva, setBuscaEfetiva] = useState('')
  const [remetente, setRemetente] = useState(filtroInicial?.remetente ?? '')
  const [destinatario, setDestinatario] = useState('')
  const [tipo, setTipo] = useState('')
  const [anoInicio, setAnoInicio] = useState('')
  const [anoFim, setAnoFim] = useState('')
  const [pagina, setPagina] = useState(1)

  const [lista, setLista] = useState<CartasPaginadasResponse | null>(null)
  const [carregandoLista, setCarregandoLista] = useState(true)
  const [erroLista, setErroLista] = useState<unknown>(null)

  useEffect(() => {
    if (filtroInicial?.remetente !== undefined) {
      setRemetente(filtroInicial.remetente)
      setPagina(1)
    }
  }, [filtroInicial?.remetente])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setBuscaEfetiva(buscaInput.trim())
      setPagina(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [buscaInput])

  const carregarEstatisticas = useCallback(async () => {
    setCarregandoEst(true)
    setErroEst(null)
    try {
      const resp = await api.obterEstatisticasCartas(acervo.id)
      setEstatisticas(resp)
    } catch (err) {
      setErroEst(err)
    } finally {
      setCarregandoEst(false)
    }
  }, [acervo.id])

  useEffect(() => {
    void carregarEstatisticas()
  }, [carregarEstatisticas])

  const carregarCartas = useCallback(async () => {
    setCarregandoLista(true)
    setErroLista(null)
    const iniNum = anoInicio.trim() ? Number(anoInicio.trim()) : undefined
    const fimNum = anoFim.trim() ? Number(anoFim.trim()) : undefined

    try {
      const resp = await api.listarCartas(acervo.id, {
        pagina,
        limite: 15,
        busca: buscaEfetiva || undefined,
        remetente: remetente.trim() || undefined,
        destinatario: destinatario.trim() || undefined,
        tipo: tipo.trim() || undefined,
        ano_inicio: Number.isFinite(iniNum) ? iniNum : undefined,
        ano_fim: Number.isFinite(fimNum) ? fimNum : undefined,
      })
      setLista(resp)
    } catch (err) {
      setErroLista(err)
    } finally {
      setCarregandoLista(false)
    }
  }, [acervo.id, pagina, buscaEfetiva, remetente, destinatario, tipo, anoInicio, anoFim])

  useEffect(() => {
    void carregarCartas()
  }, [carregarCartas])

  const limparFiltros = () => {
    setBuscaInput('')
    setBuscaEfetiva('')
    setRemetente('')
    setDestinatario('')
    setTipo('')
    setAnoInicio('')
    setAnoFim('')
    setPagina(1)
  }

  const temFiltros = Boolean(buscaInput || remetente || destinatario || tipo || anoInicio || anoFim)

  const rankingLista =
    rankingModo === 'remetentes'
      ? estatisticas?.top_remetentes ?? []
      : estatisticas?.top_destinatarios ?? []

  return (
    <div className="space-y-6">
      {carregandoEst && !estatisticas ? (
        <CarregandoPainel rotulo="Carregando estatísticas epistolares..." />
      ) : erroEst ? (
        <ErroApiPainel erro={erroEst} onTentarNovamente={() => void carregarEstatisticas()} />
      ) : estatisticas ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              {
                rotulo: 'Correspondências',
                valor: estatisticas.total_cartas.toLocaleString('pt-BR'),
                sub: 'Catálogo oficial',
              },
              {
                rotulo: 'Com data identificada',
                valor: estatisticas.total_com_ano.toLocaleString('pt-BR'),
                sub: `${Math.round((estatisticas.total_com_ano / Math.max(1, estatisticas.total_cartas)) * 100)}% datadas`,
              },
              {
                rotulo: 'Casadas com OCR',
                valor: estatisticas.total_com_ocr.toLocaleString('pt-BR'),
                sub: 'Transcrição disponível',
              },
              {
                rotulo: 'Tipos documentais',
                valor: estatisticas.por_tipo.length.toLocaleString('pt-BR'),
                sub: estatisticas.por_tipo[0]?.rotulo ?? 'Categorias',
              },
            ].map((kpi) => (
              <div
                key={kpi.rotulo}
                className="rounded-xl border border-borda bg-cartao/88 p-4 backdrop-blur-[2px]"
              >
                <p className={`text-xl font-semibold ${corAcento}`}>{kpi.valor}</p>
                <p className="mt-0.5 text-xs font-semibold text-tinta">{kpi.rotulo}</p>
                <p className="mt-0.5 text-[11px] text-tinta-suave">{kpi.sub}</p>
              </div>
            ))}
          </div>

          <PainelGraficoLazy
            titulo="Série temporal das correspondências"
            subtitulo="Clique em uma barra para filtrar o catálogo por aquele ano"
            altura={230}
            series={[
              {
                nome: 'Cartas por ano',
                tipo: 'bar',
                cor: corPrincipal,
                x: estatisticas.serie_anual.map((item) => item.ano),
                y: estatisticas.serie_anual.map((item) => item.quantidade),
              },
            ]}
            onSelecionarItem={(anoSel) => {
              setAnoInicio(anoSel)
              setAnoFim(anoSel)
              setPagina(1)
            }}
          />

          <div className="grid gap-4 lg:grid-cols-2">
            <PainelGraficoLazy
              titulo="Distribuição por tipo documental"
              subtitulo="Clique em um tipo para filtrar"
              series={[
                {
                  nome: 'Tipos',
                  tipo: 'bar-horizontal',
                  cor: '#172230',
                  x: estatisticas.por_tipo.slice(0, 10).map((t) => t.rotulo),
                  y: estatisticas.por_tipo.slice(0, 10).map((t) => t.quantidade),
                },
              ]}
              onSelecionarItem={(tipoSel) => {
                setTipo(tipoSel)
                setPagina(1)
              }}
            />

            <div className="space-y-2">
              <div className="flex justify-end">
                <div
                  role="group"
                  aria-label="Alternar ranking epistolar"
                  className="inline-flex rounded-lg border border-borda bg-cartao p-1"
                >
                  {(['remetentes', 'destinatarios'] as const).map((op) => {
                    const ativo = rankingModo === op
                    return (
                      <button
                        key={op}
                        type="button"
                        aria-pressed={ativo}
                        onClick={() => setRankingModo(op)}
                        className={[
                          'min-h-8 rounded-md px-3 py-1 text-xs font-semibold transition-colors',
                          ativo ? 'bg-marinho text-white' : 'text-tinta-suave hover:text-tinta',
                        ].join(' ')}
                      >
                        {op === 'remetentes' ? 'Remetentes' : 'Destinatários'}
                      </button>
                    )
                  })}
                </div>
              </div>

              <PainelGraficoLazy
                titulo={rankingModo === 'remetentes' ? 'Principais remetentes' : 'Principais destinatários'}
                subtitulo="Clique em um nome para filtrar a tabela"
                series={[
                  {
                    nome: rankingModo === 'remetentes' ? 'Remetentes' : 'Destinatários',
                    tipo: 'bar-horizontal',
                    cor: corPrincipal,
                    x: rankingLista.slice(0, 10).map((r) => r.rotulo),
                    y: rankingLista.slice(0, 10).map((r) => r.quantidade),
                  },
                ]}
                onSelecionarItem={(nomeSel) => {
                  if (rankingModo === 'remetentes') {
                    setRemetente(nomeSel)
                  } else {
                    setDestinatario(nomeSel)
                  }
                  setPagina(1)
                }}
              />
            </div>
          </div>
        </div>
      ) : null}

      <section className="space-y-4 rounded-xl border border-borda bg-cartao/88 p-4 backdrop-blur-[2px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-tinta">Explorador de correspondências</h3>
          {temFiltros && (
            <button
              type="button"
              onClick={limparFiltros}
              className="rounded-lg border border-borda bg-papel px-3 py-1.5 text-xs font-medium text-tinta-suave hover:text-tinta"
            >
              Limpar filtros
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <label htmlFor="cartas-busca" className="block text-xs font-medium text-tinta">
              Busca (ID, resumo, onomástico)
            </label>
            <div className="relative mt-1">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-tinta-suave"
              />
              <input
                id="cartas-busca"
                type="search"
                value={buscaInput}
                onChange={(e) => setBuscaInput(e.target.value)}
                placeholder="Ex.: mural, Tanguy, CO_0001..."
                className="w-full rounded-lg border border-borda bg-papel py-1.5 pl-8 pr-3 text-sm text-tinta"
              />
            </div>
          </div>

          <div>
            <label htmlFor="cartas-remetente" className="block text-xs font-medium text-tinta">
              Remetente
            </label>
            <input
              id="cartas-remetente"
              type="text"
              value={remetente}
              onChange={(e) => {
                setRemetente(e.target.value)
                setPagina(1)
              }}
              placeholder="Filtrar remetente"
              className="mt-1 w-full rounded-lg border border-borda bg-papel px-3 py-1.5 text-sm text-tinta"
            />
          </div>

          <div>
            <label htmlFor="cartas-destinatario" className="block text-xs font-medium text-tinta">
              Destinatário
            </label>
            <input
              id="cartas-destinatario"
              type="text"
              value={destinatario}
              onChange={(e) => {
                setDestinatario(e.target.value)
                setPagina(1)
              }}
              placeholder="Filtrar destinatário"
              className="mt-1 w-full rounded-lg border border-borda bg-papel px-3 py-1.5 text-sm text-tinta"
            />
          </div>

          <div>
            <label htmlFor="cartas-tipo" className="block text-xs font-medium text-tinta">
              Tipo
            </label>
            <select
              id="cartas-tipo"
              value={tipo}
              onChange={(e) => {
                setTipo(e.target.value)
                setPagina(1)
              }}
              className="mt-1 w-full rounded-lg border border-borda bg-papel px-2.5 py-1.5 text-sm text-tinta"
            >
              <option value="">Todos</option>
              {(estatisticas?.por_tipo ?? []).map((t) => (
                <option key={t.rotulo} value={t.rotulo}>
                  {t.rotulo} ({t.quantidade})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="cartas-ano-ini" className="block text-xs font-medium text-tinta">
                De
              </label>
              <input
                id="cartas-ano-ini"
                type="number"
                min={1900}
                max={1970}
                value={anoInicio}
                onChange={(e) => {
                  setAnoInicio(e.target.value)
                  setPagina(1)
                }}
                placeholder="1930"
                className="mt-1 w-full rounded-lg border border-borda bg-papel px-2 py-1.5 text-sm text-tinta"
              />
            </div>
            <div>
              <label htmlFor="cartas-ano-fim" className="block text-xs font-medium text-tinta">
                Até
              </label>
              <input
                id="cartas-ano-fim"
                type="number"
                min={1900}
                max={1970}
                value={anoFim}
                onChange={(e) => {
                  setAnoFim(e.target.value)
                  setPagina(1)
                }}
                placeholder="1962"
                className="mt-1 w-full rounded-lg border border-borda bg-papel px-2 py-1.5 text-sm text-tinta"
              />
            </div>
          </div>
        </div>

        {carregandoLista && !lista ? (
          <CarregandoPainel rotulo="Consultando correspondências..." />
        ) : erroLista ? (
          <ErroApiPainel erro={erroLista} onTentarNovamente={() => void carregarCartas()} />
        ) : !lista || lista.itens.length === 0 ? (
          <EstadoVazio
            titulo="Nenhuma correspondência encontrada"
            descricao="Ajuste os filtros de período, tipo documental ou correspondentes."
          />
        ) : (
          <div className="space-y-3">
            <ul className="divide-y divide-borda/75">
              {lista.itens.map((c) => (
                <li key={c.id_doc} className="py-3 first:pt-1 last:pb-1">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className={`font-semibold ${corAcento}`}>{c.id_doc}</span>
                        <span className="font-medium text-tinta">
                          {c.remetente || 'Remetente não informado'} →{' '}
                          {c.destinatario || 'Destinatário não informado'}
                        </span>
                        {c.tipo_doc && (
                          <span className="rounded-full border border-borda bg-papel px-2 py-0.5 text-[11px] text-tinta-suave">
                            {c.tipo_doc}
                          </span>
                        )}
                        {c.tem_ocr && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                            <FileText size={10} />
                            OCR
                          </span>
                        )}
                        {c.data && <span className="text-[11px] text-tinta-suave">{c.data}</span>}
                      </div>
                      {c.memo_resumo && (
                        <p className="text-xs leading-relaxed text-tinta-suave">{c.memo_resumo}</p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onAbrirOcr(c.id_doc)}
                      className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-borda bg-papel px-3 py-1.5 text-xs font-semibold text-tinta transition-colors hover:bg-stone-200/60"
                    >
                      <FileSearch size={14} />
                      Inspecionar OCR
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <Paginacao
              total={lista.total}
              pagina={lista.pagina}
              limite={lista.limite}
              carregando={carregandoLista}
              onMudarPagina={setPagina}
            />
          </div>
        )}
      </section>
    </div>
  )
}
