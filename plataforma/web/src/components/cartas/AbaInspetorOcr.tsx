import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  FileSearch,
  FileText,
  Image,
  Maximize2,
  Search,
  X,
} from 'lucide-react'
import { api } from '../../api/client'
import type { InspecaoCartaOcr } from '../../api/types'
import { usePlataforma } from '../../context/PlataformaContext'
import { CarregandoPainel, ErroApiPainel, EstadoVazio } from '../EstadoApi'
import ImagemAutenticada from '../ImagemAutenticada'

const ATALHOS_DOC = ['CO_0001', 'CO_0002', 'CO_0003']

export default function AbaInspetorOcr({ idDocInicial = 'CO_0001' }: { idDocInicial?: string }) {
  const { acervo, modo, modoVitrine } = usePlataforma()
  const corAcento = modo === 'estudio' ? 'text-estudio' : 'text-explorador'

  const [docInput, setDocInput] = useState(idDocInicial)
  const [docAtual, setDocAtual] = useState(idDocInicial)
  const [dados, setDados] = useState<InspecaoCartaOcr | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<unknown>(null)

  const [indicePagina, setIndicePagina] = useState(0)
  const [modoTexto, setModoTexto] = useState<'normalizado' | 'diplomatico' | 'comparar'>('normalizado')
  const [ampliada, setAmpliada] = useState(false)

  useEffect(() => {
    if (idDocInicial) {
      setDocInput(idDocInicial)
      setDocAtual(idDocInicial)
    }
  }, [idDocInicial])

  const carregarDocumento = useCallback(
    async (idDoc: string) => {
      if (!idDoc.trim()) return
      setCarregando(true)
      setErro(null)
      setIndicePagina(0)
      setAmpliada(false)
      try {
        const resp = await api.obterOcrCarta(acervo.id, idDoc.trim())
        setDados(resp)
      } catch (err) {
        setErro(err)
        setDados(null)
      } finally {
        setCarregando(false)
      }
    },
    [acervo.id]
  )

  useEffect(() => {
    void carregarDocumento(docAtual)
  }, [carregarDocumento, docAtual])

  useEffect(() => {
    if (!ampliada) return
    const aoEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAmpliada(false)
    }
    window.addEventListener('keydown', aoEsc)
    return () => window.removeEventListener('keydown', aoEsc)
  }, [ampliada])

  const paginas = dados?.paginas_imagens ?? []
  const arquivoAtual = paginas[indicePagina] ?? ''

  const carregarImagemAtual = useCallback(
    () => api.carregarImagemCarta(acervo.id, dados?.id_doc ?? docAtual, arquivoAtual),
    [acervo.id, dados?.id_doc, docAtual, arquivoAtual]
  )

  const aoBuscar = (e: FormEvent) => {
    e.preventDefault()
    if (docInput.trim()) {
      setDocAtual(docInput.trim())
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-borda bg-cartao/88 p-4 backdrop-blur-[2px]">
        <form onSubmit={aoBuscar} className="flex flex-wrap items-end gap-2">
          <div>
            <label htmlFor="ocr-id-doc" className="block text-xs font-medium text-tinta">
              Código do documento (`id_doc`)
            </label>
            <div className="relative mt-1">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-tinta-suave"
              />
              <input
                id="ocr-id-doc"
                type="text"
                value={docInput}
                onChange={(e) => setDocInput(e.target.value)}
                placeholder="Ex.: CO_0001"
                className="w-48 rounded-lg border border-borda bg-papel py-1.5 pl-8 pr-3 text-sm text-tinta"
              />
            </div>
          </div>
          <button
            type="submit"
            className="min-h-9 rounded-lg bg-marinho px-4 py-1.5 text-xs font-semibold text-white hover:bg-marinho-card"
          >
            Carregar
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-tinta-suave">Atalhos:</span>
          {ATALHOS_DOC.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setDocInput(id)
                setDocAtual(id)
              }}
              className={[
                'rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
                docAtual === id
                  ? 'border-tinta bg-tinta text-white'
                  : 'border-borda bg-papel text-tinta-suave hover:text-tinta',
              ].join(' ')}
            >
              {id}
            </button>
          ))}
        </div>
      </div>

      {carregando ? (
        <CarregandoPainel rotulo={`Carregando documento ${docAtual}...`} />
      ) : erro ? (
        <ErroApiPainel erro={erro} onTentarNovamente={() => void carregarDocumento(docAtual)} />
      ) : dados ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-borda bg-cartao/88 px-4 py-3 text-xs backdrop-blur-[2px]">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`font-semibold ${corAcento}`}>{dados.id_doc}</span>
              <span className="font-medium text-tinta">
                {dados.remetente || 'Remetente não informado'} →{' '}
                {dados.destinatario || 'Destinatário não informado'}
              </span>
              {dados.data && <span className="text-tinta-suave">· {dados.data}</span>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={[
                  'rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                  dados.ocr_disponivel
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'bg-amber-50 text-amber-800',
                ].join(' ')}
              >
                Fonte OCR: {dados.fonte_ocr ?? 'nenhum'}
              </span>
              {dados.idioma && (
                <span className="rounded-full border border-borda bg-papel px-2 py-0.5 text-[11px] text-tinta-suave">
                  Idioma: {dados.idioma}
                </span>
              )}
              {dados.tipo_escrita && (
                <span className="rounded-full border border-borda bg-papel px-2 py-0.5 text-[11px] text-tinta-suave">
                  {dados.tipo_escrita}
                </span>
              )}
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {/* Coluna 1: Imagem Original */}
            <section className="flex flex-col space-y-3 rounded-xl border border-borda bg-cartao/88 p-4 backdrop-blur-[2px]">
              <div className="flex items-center justify-between gap-2 border-b border-borda pb-2">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-tinta">
                  <Image size={16} className={corAcento} />
                  1. Imagem Original
                </h3>
                {paginas.length > 0 && arquivoAtual && (
                  <button
                    type="button"
                    onClick={() => setAmpliada(true)}
                    className="inline-flex items-center gap-1 rounded-md border border-borda bg-papel px-2 py-1 text-[11px] font-medium text-tinta hover:bg-stone-200/60"
                  >
                    <Maximize2 size={12} />
                    Ampliar
                  </button>
                )}
              </div>

              {paginas.length === 0 ? (
                <EstadoVazio
                  titulo={
                    modoVitrine
                      ? 'Fac-símiles restritos à API autenticada'
                      : 'Sem páginas listadas no OCR'
                  }
                  descricao={
                    modoVitrine
                      ? 'A vitrine pública exibe metadados e transcrições de amostra sem as imagens das cartas.'
                      : 'Este documento não possui arquivos digitalizados associados no manifesto de OCR.'
                  }
                />
              ) : (
                <div className="space-y-3">
                  <div className="overflow-hidden rounded-lg border border-borda bg-papel/80">
                    <ImagemAutenticada
                      carregar={carregarImagemAtual}
                      alt={`Página ${indicePagina + 1} de ${dados.id_doc}`}
                      className="max-h-96 w-full bg-papel object-contain"
                    />
                  </div>
                  {paginas.length > 1 && (
                    <div className="flex items-center justify-between text-xs text-tinta-suave">
                      <button
                        type="button"
                        disabled={indicePagina === 0}
                        onClick={() => setIndicePagina((i) => Math.max(0, i - 1))}
                        className="inline-flex min-h-8 items-center gap-1 rounded border border-borda bg-papel px-2.5 disabled:opacity-45"
                      >
                        <ChevronLeft size={14} />
                        Anterior
                      </button>
                      <span>
                        Página {indicePagina + 1} de {paginas.length}
                      </span>
                      <button
                        type="button"
                        disabled={indicePagina >= paginas.length - 1}
                        onClick={() => setIndicePagina((i) => Math.min(paginas.length - 1, i + 1))}
                        className="inline-flex min-h-8 items-center gap-1 rounded border border-borda bg-papel px-2.5 disabled:opacity-45"
                      >
                        Próxima
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Coluna 2: Transcrição OCR */}
            <section className="flex flex-col space-y-3 rounded-xl border border-borda bg-cartao/88 p-4 backdrop-blur-[2px]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borda pb-2">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-tinta">
                  <FileText size={16} className={corAcento} />
                  2. Transcrição OCR
                </h3>
                <div
                  role="group"
                  aria-label="Modo de leitura do OCR"
                  className="inline-flex rounded-md border border-borda bg-papel p-0.5 text-[11px]"
                >
                  {(['normalizado', 'diplomatico', 'comparar'] as const).map((op) => (
                    <button
                      key={op}
                      type="button"
                      aria-pressed={modoTexto === op}
                      onClick={() => setModoTexto(op)}
                      className={[
                        'rounded px-2 py-1 font-medium capitalize transition-colors',
                        modoTexto === op ? 'bg-marinho text-white' : 'text-tinta-suave hover:text-tinta',
                      ].join(' ')}
                    >
                      {op === 'diplomatico' ? 'Diplomático' : op}
                    </button>
                  ))}
                </div>
              </div>

              {!dados.ocr_disponivel ? (
                <EstadoVazio
                  titulo="OCR ainda não disponível"
                  descricao="Esta correspondência consta no catálogo oficial, mas ainda não foi casada com o JSONL de OCR."
                />
              ) : modoTexto === 'comparar' ? (
                <div className="grid max-h-[26rem] gap-3 overflow-y-auto">
                  <div className="rounded-lg border border-borda/80 bg-papel/65 p-3">
                    <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-tinta-suave">
                      Texto Normalizado
                    </p>
                    <p className="whitespace-pre-wrap text-xs leading-relaxed text-tinta">
                      {dados.texto_normalizado || 'Sem texto normalizado.'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-borda/80 bg-papel/65 p-3">
                    <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-tinta-suave">
                      Texto Diplomático
                    </p>
                    <p className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-tinta">
                      {dados.texto_diplomatico || 'Sem texto diplomático.'}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="max-h-[26rem] overflow-y-auto rounded-lg border border-borda/80 bg-papel/65 p-3.5">
                  <p
                    className={[
                      'whitespace-pre-wrap leading-relaxed text-tinta',
                      modoTexto === 'diplomatico' ? 'font-mono text-xs' : 'text-xs',
                    ].join(' ')}
                  >
                    {modoTexto === 'normalizado'
                      ? dados.texto_normalizado || 'Sem texto normalizado.'
                      : dados.texto_diplomatico || 'Sem texto diplomático.'}
                  </p>
                </div>
              )}
            </section>

            {/* Coluna 3: Metadados Oficiais */}
            <section className="flex flex-col space-y-3 rounded-xl border border-borda bg-cartao/88 p-4 backdrop-blur-[2px]">
              <div className="border-b border-borda pb-2">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-tinta">
                  <FileSearch size={16} className={corAcento} />
                  3. Metadados Oficiais
                </h3>
              </div>

              <dl className="grid grid-cols-[100px_1fr] gap-x-2 gap-y-2 text-xs">
                <dt className="font-semibold text-tinta-suave">Código:</dt>
                <dd className="font-semibold text-tinta">{dados.id_doc}</dd>
                <dt className="font-semibold text-tinta-suave">Tipo:</dt>
                <dd className="text-tinta">{dados.tipo_doc || 'Não informado'}</dd>
                <dt className="font-semibold text-tinta-suave">Data:</dt>
                <dd className="text-tinta">{dados.data || 'Não informada'}</dd>
                <dt className="font-semibold text-tinta-suave">Remetente:</dt>
                <dd className="text-tinta">{dados.remetente || 'Não informado'}</dd>
                <dt className="font-semibold text-tinta-suave">Destinatário:</dt>
                <dd className="text-tinta">{dados.destinatario || 'Não informado'}</dd>
              </dl>

              {dados.resumo && (
                <div className="rounded-lg border border-borda/80 bg-papel/60 p-3 text-xs">
                  <p className="font-semibold text-tinta">Resumo curatorial</p>
                  <p className="mt-1 leading-relaxed text-tinta-suave">{dados.resumo}</p>
                </div>
              )}

              {[
                { titulo: 'Pessoas citadas', itens: dados.pessoas_citadas ?? [] },
                { titulo: 'Locais citados', itens: dados.locais_citados ?? [] },
                { titulo: 'Obras citadas', itens: dados.obras_citadas ?? [] },
              ]
                .filter((grupo) => grupo.itens.length > 0)
                .map((grupo) => (
                  <div key={grupo.titulo} className="space-y-1.5 text-xs">
                    <p className="font-semibold text-tinta">{grupo.titulo}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {grupo.itens.map((item) => (
                        <span
                          key={item}
                          className="rounded-full border border-borda bg-papel px-2.5 py-0.5 text-[11px] text-tinta-suave"
                        >
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
            </section>
          </div>
        </>
      ) : null}

      {ampliada && dados && arquivoAtual && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[1px]"
          onClick={() => setAmpliada(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Digitalização ${dados.id_doc}`}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-borda bg-cartao shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-borda px-4 py-3">
              <h4 className="text-sm font-semibold text-tinta">
                {dados.id_doc} · Página {indicePagina + 1} de {paginas.length}
              </h4>
              <button
                type="button"
                aria-label="Fechar ampliação"
                onClick={() => setAmpliada(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-tinta-suave hover:bg-papel hover:text-tinta"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-auto bg-papel p-4">
              <ImagemAutenticada
                carregar={carregarImagemAtual}
                alt={`Página ${indicePagina + 1} de ${dados.id_doc}`}
                className="max-h-[76vh] max-w-full object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
