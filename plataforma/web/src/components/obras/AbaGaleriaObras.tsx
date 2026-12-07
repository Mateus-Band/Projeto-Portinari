import { useCallback, useEffect, useState } from 'react'
import { Check, Copy, ImageOff, Palette, Search, X } from 'lucide-react'
import { api } from '../../api/client'
import type { ObraDetalhe, ObraResumo, ObrasPaginadasResponse } from '../../api/types'
import { usePlataforma } from '../../context/PlataformaContext'
import { CarregandoPainel, ErroApiPainel, EstadoVazio } from '../EstadoApi'
import ImagemAutenticada from '../ImagemAutenticada'
import Paginacao from '../Paginacao'
import { FAIXAS_COR, rotuloFaixa } from './faixasCromaticas'

interface Props {
  filtroInicial?: { decada?: string; cor?: string }
}

const DECADAS = ['1920', '1930', '1940', '1950', '1960']

function CartaoObra({
  acervoId,
  obra,
  onAbrir,
}: {
  acervoId: string
  obra: ObraResumo
  onAbrir: (id: string) => void
}) {
  const carregar = useCallback(
    () => api.carregarImagemObra(acervoId, obra.id),
    [acervoId, obra.id]
  )

  return (
    <button
      type="button"
      onClick={() => onAbrir(obra.id)}
      className="group flex flex-col overflow-hidden rounded-xl border border-borda bg-cartao/92 text-left transition-all hover:border-tinta/35 hover:shadow-sm"
    >
      <div className="relative h-44 w-full overflow-hidden bg-papel">
        {obra.tem_imagem ? (
          <ImagemAutenticada
            carregar={carregar}
            alt={obra.titulo}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-xs text-tinta-suave">
            <ImageOff size={18} className="opacity-60" />
            <span>Sem digitalização local</span>
          </div>
        )}
        {obra.cor_predominante && (
          <span
            title={`Cor predominante: ${rotuloFaixa(obra.cor_predominante.nome_faixa)} (${obra.cor_predominante.hex})`}
            className="absolute right-2.5 top-2.5 h-5 w-5 rounded-full border-2 border-white shadow-sm"
            style={{ backgroundColor: obra.cor_predominante.hex }}
          />
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-3.5">
        <div>
          <h4 className="line-clamp-2 text-sm font-semibold leading-snug text-tinta">
            {obra.titulo}
          </h4>
          <p className="mt-1 text-[11px] text-tinta-suave">
            {[obra.ano ?? obra.decada, obra.tecnica].filter(Boolean).join(' · ')}
          </p>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-borda/60 pt-2 text-[11px] text-tinta-suave">
          <span>{obra.codigo_fco || `ID ${obra.id}`}</span>
          {obra.cor_predominante && (
            <span className="inline-flex items-center gap-1 font-medium text-tinta">
              <Palette size={11} />
              {rotuloFaixa(obra.cor_predominante.nome_faixa)}
            </span>
          )}
        </div>
      </div>
    </button>
  )
}

export default function AbaGaleriaObras({ filtroInicial }: Props) {
  const { acervo } = usePlataforma()

  const [buscaInput, setBuscaInput] = useState('')
  const [buscaEfetiva, setBuscaEfetiva] = useState('')
  const [decada, setDecada] = useState(filtroInicial?.decada ?? '')
  const [cor, setCor] = useState(filtroInicial?.cor ?? '')
  const [tecnica, setTecnica] = useState('')
  const [tema, setTema] = useState('')
  const [pagina, setPagina] = useState(1)

  const [dados, setDados] = useState<ObrasPaginadasResponse | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<unknown>(null)

  const [obraModalId, setObraModalId] = useState<string | null>(null)
  const [detalhe, setDetalhe] = useState<ObraDetalhe | null>(null)
  const [carregandoDetalhe, setCarregandoDetalhe] = useState(false)
  const [erroDetalhe, setErroDetalhe] = useState<unknown>(null)
  const [hexCopiado, setHexCopiado] = useState<string | null>(null)

  useEffect(() => {
    if (!filtroInicial) return
    if (filtroInicial.decada !== undefined) setDecada(filtroInicial.decada)
    if (filtroInicial.cor !== undefined) setCor(filtroInicial.cor)
    setPagina(1)
  }, [filtroInicial])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setBuscaEfetiva(buscaInput.trim())
      setPagina(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [buscaInput])

  const carregarObras = useCallback(async () => {
    setCarregando(true)
    setErro(null)
    try {
      const resp = await api.listarObras(acervo.id, {
        pagina,
        limite: 12,
        decada: decada || undefined,
        cor: cor || undefined,
        tecnica: tecnica.trim() || undefined,
        tema: tema.trim() || undefined,
        busca: buscaEfetiva || undefined,
      })
      setDados(resp)
    } catch (err) {
      setErro(err)
    } finally {
      setCarregando(false)
    }
  }, [acervo.id, pagina, decada, cor, tecnica, tema, buscaEfetiva])

  useEffect(() => {
    void carregarObras()
  }, [carregarObras])

  const abrirObra = async (id: string) => {
    setObraModalId(id)
    setCarregandoDetalhe(true)
    setErroDetalhe(null)
    setHexCopiado(null)
    try {
      const resp = await api.obterObra(acervo.id, id)
      setDetalhe(resp)
    } catch (err) {
      setErroDetalhe(err)
      setDetalhe(null)
    } finally {
      setCarregandoDetalhe(false)
    }
  }

  useEffect(() => {
    if (!obraModalId) return
    const aoEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setObraModalId(null)
        setDetalhe(null)
      }
    }
    window.addEventListener('keydown', aoEsc)
    return () => window.removeEventListener('keydown', aoEsc)
  }, [obraModalId])

  const carregarImagemModal = useCallback(
    () => api.carregarImagemObra(acervo.id, detalhe?.id ?? obraModalId ?? ''),
    [acervo.id, detalhe?.id, obraModalId]
  )

  const copiarHex = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex)
      setHexCopiado(hex)
      window.setTimeout(() => setHexCopiado(null), 1600)
    } catch {
      // Clipboard indisponível em contexto sem permissão
    }
  }

  const limpar = () => {
    setBuscaInput('')
    setBuscaEfetiva('')
    setDecada('')
    setCor('')
    setTecnica('')
    setTema('')
    setPagina(1)
  }

  const temFiltros = Boolean(buscaInput || decada || cor || tecnica || tema)

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-xl border border-borda bg-cartao/88 p-4 backdrop-blur-[2px]">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <label htmlFor="obras-busca" className="block text-xs font-medium text-tinta">
              Buscar obra, código FCO ou descrição
            </label>
            <div className="relative mt-1">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-tinta-suave"
              />
              <input
                id="obras-busca"
                type="search"
                value={buscaInput}
                onChange={(e) => setBuscaInput(e.target.value)}
                placeholder="Ex.: Autorretrato, Café, FCO-1..."
                className="w-full rounded-lg border border-borda bg-papel py-1.5 pl-8 pr-3 text-sm text-tinta"
              />
            </div>
          </div>

          <div>
            <label htmlFor="obras-decada" className="block text-xs font-medium text-tinta">
              Década
            </label>
            <select
              id="obras-decada"
              value={decada}
              onChange={(e) => {
                setDecada(e.target.value)
                setPagina(1)
              }}
              className="mt-1 w-full rounded-lg border border-borda bg-papel px-2.5 py-1.5 text-sm text-tinta"
            >
              <option value="">Todas</option>
              {DECADAS.map((d) => (
                <option key={d} value={d}>
                  Década de {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="obras-tecnica" className="block text-xs font-medium text-tinta">
              Técnica
            </label>
            <input
              id="obras-tecnica"
              type="text"
              value={tecnica}
              onChange={(e) => {
                setTecnica(e.target.value)
                setPagina(1)
              }}
              placeholder="Ex.: óleo, têmpera..."
              className="mt-1 w-full rounded-lg border border-borda bg-papel px-3 py-1.5 text-sm text-tinta"
            />
          </div>

          <div>
            <label htmlFor="obras-tema" className="block text-xs font-medium text-tinta">
              Tema
            </label>
            <input
              id="obras-tema"
              type="text"
              value={tema}
              onChange={(e) => {
                setTema(e.target.value)
                setPagina(1)
              }}
              placeholder="Ex.: Retrato, Infância..."
              className="mt-1 w-full rounded-lg border border-borda bg-papel px-3 py-1.5 text-sm text-tinta"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div role="group" aria-label="Filtrar por faixa de cor" className="flex flex-wrap items-center gap-1.5">
            {FAIXAS_COR.map((item) => {
              const ativa = cor === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={ativa}
                  onClick={() => {
                    setCor(ativa ? '' : item.id)
                    setPagina(1)
                  }}
                  className={[
                    'inline-flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
                    ativa
                      ? 'border-tinta bg-tinta text-white'
                      : 'border-borda bg-papel text-tinta hover:border-tinta/35',
                  ].join(' ')}
                >
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-full border border-black/15"
                    style={{ backgroundColor: item.hex }}
                  />
                  {item.rotulo}
                </button>
              )
            })}
          </div>

          {temFiltros && (
            <button
              type="button"
              onClick={limpar}
              className="rounded-lg border border-borda bg-cartao px-3 py-1.5 text-xs font-medium text-tinta-suave hover:bg-papel hover:text-tinta"
            >
              Limpar filtros
            </button>
          )}
        </div>
      </div>

      {carregando && !dados ? (
        <CarregandoPainel rotulo="Carregando catálogo de obras..." />
      ) : erro ? (
        <ErroApiPainel erro={erro} onTentarNovamente={() => void carregarObras()} />
      ) : !dados || dados.itens.length === 0 ? (
        <EstadoVazio
          titulo="Nenhuma obra encontrada"
          descricao="Experimente remover alguns filtros de cor, década ou técnica."
        />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {dados.itens.map((obra) => (
              <CartaoObra key={obra.id} acervoId={acervo.id} obra={obra} onAbrir={(id) => void abrirObra(id)} />
            ))}
          </div>

          <div className="rounded-xl border border-borda bg-cartao/88 px-4 py-3 backdrop-blur-[2px]">
            <Paginacao
              total={dados.total}
              pagina={dados.pagina}
              limite={dados.limite}
              carregando={carregando}
              onMudarPagina={setPagina}
            />
          </div>
        </div>
      )}

      {obraModalId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[1px]"
          onClick={() => {
            setObraModalId(null)
            setDetalhe(null)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={detalhe ? detalhe.titulo : `Obra ${obraModalId}`}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-borda bg-cartao shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-borda px-5 py-3.5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-tinta-suave">
                  Obra {detalhe?.id ?? obraModalId}{' '}
                  {detalhe?.codigo_fco ? `· ${detalhe.codigo_fco}` : ''}{' '}
                  {detalhe?.numero_cr ? `· ${detalhe.numero_cr}` : ''}
                </p>
                <h3 className="text-base font-semibold text-tinta">
                  {detalhe?.titulo ?? 'Carregando obra...'}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Fechar detalhes da obra"
                onClick={() => {
                  setObraModalId(null)
                  setDetalhe(null)
                }}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-tinta-suave hover:bg-papel hover:text-tinta"
              >
                <X size={18} />
              </button>
            </div>

            <div className="overflow-y-auto p-5">
              {carregandoDetalhe ? (
                <CarregandoPainel rotulo="Carregando ficha técnica da obra..." />
              ) : erroDetalhe ? (
                <ErroApiPainel erro={erroDetalhe} onTentarNovamente={() => void abrirObra(obraModalId)} />
              ) : detalhe ? (
                <div className="grid gap-6 md:grid-cols-[1fr_1.05fr]">
                  <div className="space-y-3">
                    <div className="overflow-hidden rounded-lg border border-borda bg-papel">
                      {detalhe.tem_imagem ? (
                        <ImagemAutenticada
                          carregar={carregarImagemModal}
                          alt={detalhe.titulo}
                          className="max-h-96 w-full bg-papel object-contain"
                        />
                      ) : (
                        <div className="flex h-64 flex-col items-center justify-center gap-2 text-xs text-tinta-suave">
                          <ImageOff size={22} className="opacity-60" />
                          Imagem indisponível localmente
                        </div>
                      )}
                    </div>

                    {detalhe.cores.length > 0 && (
                      <div className="space-y-2 rounded-lg border border-borda bg-papel/60 p-3">
                        <p className="text-xs font-semibold text-tinta">Paleta extraída</p>
                        <div className="flex h-4 overflow-hidden rounded-md border border-borda">
                          {detalhe.cores.map((c, idx) => (
                            <div
                              key={`${c.hex}-${idx}`}
                              style={{
                                width: `${Math.max(4, c.proporcao * 100)}%`,
                                backgroundColor: c.hex,
                              }}
                              title={`${c.hex} (${(c.proporcao * 100).toFixed(1)}%)`}
                            />
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {detalhe.cores.map((c, idx) => (
                            <button
                              key={`${c.hex}-btn-${idx}`}
                              type="button"
                              onClick={() => void copiarHex(c.hex)}
                              className="inline-flex items-center gap-1.5 rounded-md border border-borda bg-cartao px-2 py-1 text-[11px] font-medium text-tinta hover:bg-papel"
                            >
                              <span
                                className="h-3 w-3 rounded-sm border border-black/15"
                                style={{ backgroundColor: c.hex }}
                              />
                              <span className="font-mono">{c.hex}</span>
                              <span className="text-tinta-suave">
                                {rotuloFaixa(c.nome_faixa)} ({(c.proporcao * 100).toFixed(0)}%)
                              </span>
                              {hexCopiado === c.hex ? <Check size={11} /> : <Copy size={11} className="opacity-60" />}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-4 text-xs">
                    <dl className="grid grid-cols-[115px_1fr] gap-x-3 gap-y-1.5">
                      {detalhe.data_texto && (
                        <>
                          <dt className="font-semibold text-tinta-suave">Data:</dt>
                          <dd className="text-tinta">{detalhe.data_texto}</dd>
                        </>
                      )}
                      {detalhe.autoria && (
                        <>
                          <dt className="font-semibold text-tinta-suave">Autoria:</dt>
                          <dd className="text-tinta">{detalhe.autoria}</dd>
                        </>
                      )}
                      {detalhe.tipo_obra && (
                        <>
                          <dt className="font-semibold text-tinta-suave">Tipo:</dt>
                          <dd className="text-tinta">{detalhe.tipo_obra}</dd>
                        </>
                      )}
                      {detalhe.tecnica && (
                        <>
                          <dt className="font-semibold text-tinta-suave">Técnica:</dt>
                          <dd className="text-tinta">{detalhe.tecnica}</dd>
                        </>
                      )}
                      {detalhe.suporte && (
                        <>
                          <dt className="font-semibold text-tinta-suave">Suporte:</dt>
                          <dd className="text-tinta">{detalhe.suporte}</dd>
                        </>
                      )}
                      {detalhe.dimensoes && (
                        <>
                          <dt className="font-semibold text-tinta-suave">Dimensões:</dt>
                          <dd className="text-tinta">{detalhe.dimensoes}</dd>
                        </>
                      )}
                      {detalhe.local_producao && (
                        <>
                          <dt className="font-semibold text-tinta-suave">Produção:</dt>
                          <dd className="text-tinta">{detalhe.local_producao}</dd>
                        </>
                      )}
                    </dl>

                    {(detalhe.descricao_completa || detalhe.descricao_resumida) && (
                      <div className="rounded-lg border border-borda/80 bg-papel/60 p-3">
                        <p className="font-semibold text-tinta">Descrição curatorial</p>
                        <p className="mt-1 leading-relaxed text-tinta-suave">
                          {detalhe.descricao_completa || detalhe.descricao_resumida}
                        </p>
                      </div>
                    )}

                    {detalhe.temas.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="font-semibold text-tinta">Temas</p>
                        <div className="flex flex-wrap gap-1.5">
                          {detalhe.temas.map((t) => (
                            <span
                              key={t}
                              className="rounded-full border border-borda bg-papel px-2.5 py-0.5 text-[11px] text-tinta-suave"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {detalhe.pessoas_retratadas.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="font-semibold text-tinta">Pessoas retratadas</p>
                        <div className="flex flex-wrap gap-1.5">
                          {detalhe.pessoas_retratadas.map((p) => (
                            <span
                              key={p}
                              className="rounded-full border border-borda bg-papel px-2.5 py-0.5 text-[11px] text-tinta-suave"
                            >
                              {p}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
