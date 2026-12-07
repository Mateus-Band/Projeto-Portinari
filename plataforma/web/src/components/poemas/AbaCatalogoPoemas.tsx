import { useCallback, useEffect, useState } from 'react'
import { BookOpen, Maximize2, Palette, Search, X } from 'lucide-react'
import { api } from '../../api/client'
import type { PoemaDetalhe, PoemasPaginadosResponse } from '../../api/types'
import { usePlataforma } from '../../context/PlataformaContext'
import { CarregandoPainel, ErroApiPainel, EstadoVazio } from '../EstadoApi'
import ImagemAutenticada from '../ImagemAutenticada'
import Paginacao from '../Paginacao'

export default function AbaCatalogoPoemas() {
  const { acervo, modo } = usePlataforma()
  const corAcento = modo === 'estudio' ? 'text-estudio' : 'text-explorador'

  const [buscaInput, setBuscaInput] = useState('')
  const [buscaEfetiva, setBuscaEfetiva] = useState('')
  const [ano, setAno] = useState('')
  const [comObra, setComObra] = useState(false)
  const [pagina, setPagina] = useState(1)

  const [dados, setDados] = useState<PoemasPaginadosResponse | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<unknown>(null)

  const [selecionadoId, setSelecionadoId] = useState<string | null>(null)
  const [detalhe, setDetalhe] = useState<PoemaDetalhe | null>(null)
  const [carregandoDetalhe, setCarregandoDetalhe] = useState(false)
  const [erroDetalhe, setErroDetalhe] = useState<unknown>(null)
  const [imagemAmpliada, setImagemAmpliada] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setBuscaEfetiva(buscaInput.trim())
      setPagina(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [buscaInput])

  const carregarLista = useCallback(async () => {
    setCarregando(true)
    setErro(null)
    try {
      const resp = await api.listarPoemas(acervo.id, {
        pagina,
        limite: 12,
        busca: buscaEfetiva || undefined,
        ano: ano.trim() || undefined,
        com_obra: comObra ? true : undefined,
      })
      setDados(resp)
    } catch (err) {
      setErro(err)
    } finally {
      setCarregando(false)
    }
  }, [acervo.id, pagina, buscaEfetiva, ano, comObra])

  useEffect(() => {
    void carregarLista()
  }, [carregarLista])

  const abrirPoema = async (id: string) => {
    setSelecionadoId(id)
    setImagemAmpliada(false)
    setCarregandoDetalhe(true)
    setErroDetalhe(null)
    try {
      const resp = await api.obterPoema(acervo.id, id)
      setDetalhe(resp)
    } catch (err) {
      setErroDetalhe(err)
      setDetalhe(null)
    } finally {
      setCarregandoDetalhe(false)
    }
  }

  const carregarImagemObra = useCallback(
    () => api.carregarImagemPoema(acervo.id, detalhe?.id ?? ''),
    [acervo.id, detalhe?.id]
  )

  useEffect(() => {
    if (!imagemAmpliada) return
    const aoPressionarEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setImagemAmpliada(false)
    }
    window.addEventListener('keydown', aoPressionarEsc)
    return () => window.removeEventListener('keydown', aoPressionarEsc)
  }, [imagemAmpliada])

  const limparFiltros = () => {
    setBuscaInput('')
    setBuscaEfetiva('')
    setAno('')
    setComObra(false)
    setPagina(1)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-borda bg-cartao/88 p-4 backdrop-blur-[2px]">
        <div className="min-w-52 flex-1">
          <label htmlFor="poema-busca" className="block text-xs font-medium text-tinta">
            Buscar nos versos ou títulos
          </label>
          <div className="relative mt-1">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-tinta-suave"
            />
            <input
              id="poema-busca"
              type="search"
              value={buscaInput}
              onChange={(e) => setBuscaInput(e.target.value)}
              placeholder="Ex.: lua, Brodowski, menino..."
              className="w-full rounded-lg border border-borda bg-papel py-2 pl-9 pr-3 text-sm text-tinta"
            />
          </div>
        </div>

        <div className="w-32">
          <label htmlFor="poema-ano" className="block text-xs font-medium text-tinta">
            Ano
          </label>
          <input
            id="poema-ano"
            type="text"
            inputMode="numeric"
            value={ano}
            onChange={(e) => {
              setAno(e.target.value)
              setPagina(1)
            }}
            placeholder="Ex.: 1956"
            className="mt-1 w-full rounded-lg border border-borda bg-papel px-3 py-2 text-sm text-tinta"
          />
        </div>

        <label
          htmlFor="poema-com-obra"
          className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-borda bg-papel px-3 py-2 text-xs font-medium text-tinta"
        >
          <input
            id="poema-com-obra"
            type="checkbox"
            checked={comObra}
            onChange={(e) => {
              setComObra(e.target.checked)
              setPagina(1)
            }}
            className="h-4 w-4"
          />
          Com obra associada
        </label>

        {(buscaInput || ano || comObra) && (
          <button
            type="button"
            onClick={limparFiltros}
            className="min-h-10 rounded-lg border border-borda bg-cartao px-3 py-2 text-xs font-medium text-tinta-suave hover:bg-papel hover:text-tinta"
          >
            Limpar
          </button>
        )}
      </div>

      {carregando && !dados ? (
        <CarregandoPainel rotulo="Carregando catálogo de poemas..." />
      ) : erro ? (
        <ErroApiPainel erro={erro} onTentarNovamente={() => void carregarLista()} />
      ) : !dados || dados.itens.length === 0 ? (
        <EstadoVazio
          titulo="Nenhum poema encontrado"
          descricao="Tente ajustar os termos de busca ou remover os filtros de ano e obra associada."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="space-y-3 rounded-xl border border-borda bg-cartao/88 p-4 backdrop-blur-[2px]">
            <ul className="divide-y divide-borda/75">
              {dados.itens.map((item) => {
                const ativo = item.id === selecionadoId
                return (
                  <li key={item.id} className="py-2 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      onClick={() => void abrirPoema(item.id)}
                      className={[
                        'w-full rounded-lg border p-3 text-left transition-colors',
                        ativo
                          ? 'border-tinta/40 bg-papel'
                          : 'border-transparent hover:border-borda hover:bg-papel/60',
                      ].join(' ')}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className={`text-xs font-semibold ${corAcento}`}>
                          {item.titulo || item.id}
                        </span>
                        <div className="flex items-center gap-2 text-[11px] text-tinta-suave">
                          {item.tem_obra_associada && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-borda bg-cartao px-2 py-0.5 font-medium text-tinta">
                              <Palette size={11} />
                              Obra
                            </span>
                          )}
                          {(item.ano_poema || item.ano) && <span>{item.ano_poema || item.ano}</span>}
                          {item.pagina && <span>p. {item.pagina}</span>}
                        </div>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-tinta-suave">{item.trecho}</p>
                    </button>
                  </li>
                )
              })}
            </ul>

            <Paginacao
              total={dados.total}
              pagina={dados.pagina}
              limite={dados.limite}
              carregando={carregando}
              onMudarPagina={setPagina}
            />
          </div>

          <aside
            aria-label="Leitura integral do poema"
            className="rounded-xl border border-borda bg-cartao/92 p-5 backdrop-blur-[2px]"
          >
            {!selecionadoId ? (
              <div className="flex min-h-64 flex-col items-center justify-center text-center text-xs text-tinta-suave">
                <BookOpen size={22} className="mb-2 opacity-70" />
                Selecione um poema na lista ao lado para ler os versos integrais e os metadados.
              </div>
            ) : carregandoDetalhe ? (
              <CarregandoPainel rotulo="Carregando texto integral..." />
            ) : erroDetalhe ? (
              <ErroApiPainel erro={erroDetalhe} onTentarNovamente={() => void abrirPoema(selecionadoId)} />
            ) : detalhe ? (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2 border-b border-borda pb-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-tinta-suave">
                      {detalhe.id} {detalhe.pagina ? `· Página ${detalhe.pagina}` : ''}
                    </p>
                    <h3 className="mt-0.5 text-base font-semibold text-tinta">
                      {detalhe.titulo || 'Poema sem título associado'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    aria-label="Fechar leitura do poema"
                    onClick={() => {
                      setSelecionadoId(null)
                      setDetalhe(null)
                      setImagemAmpliada(false)
                    }}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-tinta-suave hover:bg-papel hover:text-tinta"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="space-y-1.5 rounded-lg border border-borda/75 bg-papel/65 p-4 text-sm leading-relaxed text-tinta">
                  {detalhe.versos.map((verso, idx) => (
                    <p key={idx}>{verso}</p>
                  ))}
                </div>

                {(detalhe.local_poema || detalhe.ano_poema) && (
                  <p className="text-xs text-tinta-suave">
                    Registro no livro:{' '}
                    {[
                      detalhe.local_poema,
                      [detalhe.dia_poema, detalhe.mes_poema, detalhe.ano_poema]
                        .filter(Boolean)
                        .join('/'),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}

                {detalhe.tem_obra_associada && (
                  <div className="space-y-3 rounded-lg border border-borda bg-papel/50 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 font-semibold text-tinta">
                        <Palette size={13} className={corAcento} />
                        Obra pictórica associada
                      </p>
                      {detalhe.tem_imagem_obra !== false && (
                        <button
                          type="button"
                          onClick={() => setImagemAmpliada(true)}
                          className="inline-flex min-h-8 items-center gap-1 rounded-md border border-borda bg-cartao px-2.5 py-1 text-[11px] font-medium text-tinta hover:bg-papel"
                        >
                          <Maximize2 size={12} />
                          Ampliar
                        </button>
                      )}
                    </div>

                    {detalhe.tem_imagem_obra !== false ? (
                      <div className="overflow-hidden rounded-lg border border-borda bg-cartao">
                        <ImagemAutenticada
                          carregar={carregarImagemObra}
                          alt={`Obra associada ao poema: ${detalhe.titulo || detalhe.id}`}
                          className="max-h-80 w-full bg-papel/70 object-contain"
                        />
                      </div>
                    ) : (
                      <p className="rounded-md border border-dashed border-borda bg-cartao/70 px-3 py-2 text-[11px] text-tinta-suave">
                        Imagem digitalizada desta obra indisponível no acervo local.
                      </p>
                    )}

                    <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-tinta-suave">
                      {detalhe.ano && (
                        <>
                          <dt className="font-medium text-tinta">Ano:</dt>
                          <dd>{detalhe.ano}</dd>
                        </>
                      )}
                      {detalhe.tecnica && (
                        <>
                          <dt className="font-medium text-tinta">Técnica:</dt>
                          <dd>{detalhe.tecnica}</dd>
                        </>
                      )}
                      {detalhe.dimensoes && (
                        <>
                          <dt className="font-medium text-tinta">Dimensões:</dt>
                          <dd>{detalhe.dimensoes}</dd>
                        </>
                      )}
                      {detalhe.local && (
                        <>
                          <dt className="font-medium text-tinta">Local da obra:</dt>
                          <dd>{detalhe.local}</dd>
                        </>
                      )}
                      {detalhe.colecao && (
                        <>
                          <dt className="font-medium text-tinta">Coleção:</dt>
                          <dd className="truncate" title={detalhe.colecao}>
                            {detalhe.colecao}
                          </dd>
                        </>
                      )}
                    </dl>
                  </div>
                )}
              </div>
            ) : null}
          </aside>
        </div>
      )}

      {imagemAmpliada && detalhe && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[1px]"
          onClick={() => setImagemAmpliada(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Obra: ${detalhe.titulo || detalhe.id}`}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-borda bg-cartao shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-borda px-4 py-3">
              <div>
                <h4 className="text-sm font-semibold text-tinta">
                  {detalhe.titulo || detalhe.id}
                </h4>
                <p className="text-xs text-tinta-suave">
                  {[detalhe.ano, detalhe.tecnica, detalhe.dimensoes].filter(Boolean).join(' · ')}
                </p>
              </div>
              <button
                type="button"
                aria-label="Fechar ampliação"
                onClick={() => setImagemAmpliada(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-tinta-suave hover:bg-papel hover:text-tinta"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-auto bg-papel p-4">
              <ImagemAutenticada
                carregar={carregarImagemObra}
                alt={`Obra associada ao poema: ${detalhe.titulo || detalhe.id}`}
                className="max-h-[75vh] max-w-full object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
