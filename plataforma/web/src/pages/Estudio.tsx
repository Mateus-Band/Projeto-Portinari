import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { CheckCircle2, FlaskConical, HardDrive, Play, RefreshCw, XCircle } from 'lucide-react'
import { api } from '../api/client'
import type {
  ExecutarPoemasEstudioResponse,
  HealthResponse,
  ParametrosPoemasEstudio,
  StatusModelosResponse,
} from '../api/types'
import Abas, { type AbaDef } from '../components/Abas'
import { AvisoModoVitrine, CarregandoPainel, ErroApiPainel } from '../components/EstadoApi'
import AbaExtratorPaleta from '../components/obras/AbaExtratorPaleta'
import { PainelGraficoLazy } from '../components/visualizacoes/CarregadoresLazy'
import { usePlataforma } from '../context/PlataformaContext'

const ABAS: AbaDef[] = [
  { id: 'diagnostico', rotulo: 'Diagnóstico e Modelos' },
  { id: 'poemas', rotulo: 'Pipeline de Poemas' },
  { id: 'cores', rotulo: 'Extrator de Paleta' },
]

export default function Estudio() {
  const { modo, setModo, acervo, modoVitrine, recarregarConexao } = usePlataforma()
  const corAcento = modo === 'estudio' ? 'text-estudio' : 'text-explorador'
  const corBarra = modo === 'estudio' ? '#c2590a' : '#1a6fb5'

  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [statusModelos, setStatusModelos] = useState<StatusModelosResponse | null>(null)
  const [carregandoDiag, setCarregandoDiag] = useState(true)
  const [erroDiag, setErroDiag] = useState<unknown>(null)

  const [modelo, setModelo] = useState<ParametrosPoemasEstudio['modelo']>('lexico')
  const [contexto, setContexto] = useState<ParametrosPoemasEstudio['contexto']>('verso')
  const [limitePoemas, setLimitePoemas] = useState(50)
  const [semStopwords, setSemStopwords] = useState(true)
  const [normalizarMaiusculas, setNormalizarMaiusculas] = useState(true)
  const [textoLivre, setTextoLivre] = useState('')
  const [executandoPoemas, setExecutandoPoemas] = useState(false)
  const [resultadoPoemas, setResultadoPoemas] =
    useState<ExecutarPoemasEstudioResponse | null>(null)
  const [erroPoemas, setErroPoemas] = useState<unknown>(null)

  const carregarDiagnostico = useCallback(async () => {
    setCarregandoDiag(true)
    setErroDiag(null)
    try {
      const [resHealth, resModelos] = await Promise.all([
        api.health(),
        api.obterStatusModelos(acervo.id),
      ])
      setHealth(resHealth)
      setStatusModelos(resModelos)
    } catch (err) {
      setErroDiag(err)
    } finally {
      setCarregandoDiag(false)
    }
  }, [acervo.id])

  useEffect(() => {
    void carregarDiagnostico()
  }, [carregarDiagnostico])

  const revalidarTudo = async () => {
    await Promise.all([recarregarConexao(), carregarDiagnostico()])
  }

  const executarPoemas = async () => {
    setExecutandoPoemas(true)
    setErroPoemas(null)
    try {
      const resp = await api.executarPipelinePoemas(acervo.id, {
        modelo,
        contexto,
        sem_stopwords: semStopwords,
        normalizar_maiusculas: normalizarMaiusculas,
        limite_poemas: limitePoemas,
        texto: textoLivre.trim() ? textoLivre.trim() : undefined,
      })
      setResultadoPoemas(resp)
    } catch (err) {
      setErroPoemas(err)
      setResultadoPoemas(null)
    } finally {
      setExecutandoPoemas(false)
    }
  }

  const aoSubmeterPoemas = async (e: FormEvent) => {
    e.preventDefault()
    await executarPoemas()
  }

  const indicadoresAcervo = statusModelos
    ? [
        { rotulo: 'Pesos BERTimbau locais', ativo: statusModelos.bertimbau_pesos },
        { rotulo: 'OCR alinhado aos metadados', ativo: statusModelos.ocr_alinhado },
        { rotulo: 'Digitalizações de cartas', ativo: statusModelos.imagens_cartas },
        { rotulo: 'Imagens do catálogo de obras', ativo: statusModelos.imagens_obras },
      ]
    : []

  return (
    <div className="space-y-6">
      {modo === 'explorador' && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-estudio/40 bg-estudio-claro p-4">
          <div className="flex items-start gap-3">
            <FlaskConical size={20} className="mt-0.5 shrink-0 text-estudio" />
            <div>
              <p className="text-sm font-semibold text-tinta">Você está no Modo Explorador</p>
              <p className="text-xs text-tinta-suave">
                Ative o Modo Estúdio para liberar controles de parâmetros e execuções em toda a plataforma.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setModo('estudio')}
            className="rounded-lg bg-estudio px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-amber-800"
          >
            Ativar Modo Estúdio
          </button>
        </div>
      )}

      <Abas abas={ABAS}>
        {(aba) => (
          <>
            {aba === 'diagnostico' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-borda bg-cartao/88 px-5 py-4 backdrop-blur-[2px]">
                  <div className="flex items-center gap-2.5">
                    <HardDrive size={18} className={corAcento} />
                    <div>
                      <h2 className="text-base font-semibold text-tinta">
                        Saúde do servidor e recursos do acervo
                      </h2>
                      <p className="text-xs text-tinta-suave">
                        Acervo ativo: {acervo.nome} ({acervo.id})
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={carregandoDiag}
                    onClick={() => void revalidarTudo()}
                    className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-borda bg-papel px-3.5 py-2 text-xs font-semibold text-tinta hover:bg-stone-200/60 disabled:opacity-60"
                  >
                    <RefreshCw size={14} className={carregandoDiag ? 'animate-spin' : ''} />
                    Revalidar ambiente
                  </button>
                </div>

                {carregandoDiag && !statusModelos ? (
                  <CarregandoPainel rotulo="Verificando saúde da API e módulos disponíveis..." />
                ) : erroDiag ? (
                  <ErroApiPainel erro={erroDiag} onTentarNovamente={() => void revalidarTudo()} />
                ) : (
                  <div className="space-y-5">
                    {modoVitrine && (
                      <AvisoModoVitrine
                        titulo="Modo vitrine estática ativo"
                        descricao="Este diagnóstico reflete a amostra pública exportada no build estático; para execuções sob demanda e status ao vivo, conecte a API FastAPI."
                      />
                    )}
                    {health && (
                      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                        {[
                          { rotulo: 'Status', valor: health.status.toUpperCase() },
                          { rotulo: 'Versão da API', valor: health.versao },
                          { rotulo: 'Ambiente', valor: modoVitrine ? 'Vitrine estática' : health.ambiente },
                          {
                            rotulo: 'Dados locais',
                            valor: health.dados_disponiveis ? 'Disponíveis' : 'Ausentes',
                          },
                        ].map((card) => (
                          <div
                            key={card.rotulo}
                            className="rounded-xl border border-borda bg-cartao/88 p-4 backdrop-blur-[2px]"
                          >
                            <p className={`text-lg font-semibold ${corAcento}`}>{card.valor}</p>
                            <p className="mt-0.5 text-xs font-medium text-tinta-suave">
                              {card.rotulo}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {indicadoresAcervo.length > 0 && (
                      <section className="rounded-xl border border-borda bg-cartao/88 p-5 backdrop-blur-[2px]">
                        <h3 className="text-sm font-semibold text-tinta">
                          Inventário de pacotes opcionais e mídias
                        </h3>
                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                          {indicadoresAcervo.map((item) => (
                            <div
                              key={item.rotulo}
                              className="flex items-center justify-between rounded-lg border border-borda/80 bg-papel/65 px-3.5 py-2.5 text-xs"
                            >
                              <span className="font-medium text-tinta">{item.rotulo}</span>
                              {item.ativo ? (
                                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                                  <CheckCircle2 size={14} />
                                  Disponível
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 font-medium text-tinta-suave">
                                  <XCircle size={14} />
                                  Ausente
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    {statusModelos && (
                      <section className="rounded-xl border border-borda bg-cartao/88 p-5 backdrop-blur-[2px]">
                        <h3 className="text-sm font-semibold text-tinta">Módulos analíticos</h3>
                        <ul className="mt-3 divide-y divide-borda/70">
                          {statusModelos.modulos.map((mod) => (
                            <li
                              key={mod.nome}
                              className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs first:pt-0 last:pb-0"
                            >
                              <div>
                                <p className="font-semibold text-tinta">{mod.nome}</p>
                                <p className="text-tinta-suave">{mod.detalhe}</p>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="rounded-full border border-borda bg-papel px-2.5 py-0.5 text-[11px] capitalize text-tinta-suave">
                                  {mod.modo}
                                </span>
                                <span
                                  className={[
                                    'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                                    mod.disponivel
                                      ? 'bg-emerald-50 text-emerald-800'
                                      : 'bg-amber-50 text-amber-800',
                                  ].join(' ')}
                                >
                                  {mod.disponivel ? 'Ativo' : 'Indisponível'}
                                </span>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}
                  </div>
                )}
              </div>
            )}

            {aba === 'poemas' && (
              <div className="space-y-5">
                <form
                  onSubmit={aoSubmeterPoemas}
                  className="space-y-4 rounded-xl border border-borda bg-cartao/88 p-5 backdrop-blur-[2px]"
                >
                  <div>
                    <h2 className="text-base font-semibold text-tinta">
                      Execução parametrizada de PLN sobre poemas
                    </h2>
                    <p className="mt-0.5 text-xs text-tinta-suave">
                      Tokenize poemas do acervo ou um texto livre diretamente em CPU, escolhendo nível de contexto e stopwords.
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label htmlFor="estudio-modelo" className="block text-xs font-medium text-tinta">
                        Modelo
                      </label>
                      <select
                        id="estudio-modelo"
                        value={modelo}
                        onChange={(e) =>
                          setModelo(e.target.value as ParametrosPoemasEstudio['modelo'])
                        }
                        className="mt-1 w-full rounded-lg border border-borda bg-papel px-3 py-2 text-sm text-tinta"
                      >
                        <option value="lexico">Léxico (CPU local)</option>
                        <option value="spacy">spaCy (opcional)</option>
                        <option value="stanza">Stanza (opcional)</option>
                        <option value="udpipe2">UDPipe 2 (remoto bloqueado)</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="estudio-contexto" className="block text-xs font-medium text-tinta">
                        Contexto
                      </label>
                      <select
                        id="estudio-contexto"
                        value={contexto}
                        onChange={(e) =>
                          setContexto(e.target.value as ParametrosPoemasEstudio['contexto'])
                        }
                        className="mt-1 w-full rounded-lg border border-borda bg-papel px-3 py-2 text-sm text-tinta"
                      >
                        <option value="poema">Poema inteiro</option>
                        <option value="verso">Verso isolado</option>
                        <option value="token">Token isolado</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="estudio-limite" className="block text-xs font-medium text-tinta">
                        Limite de poemas (1–50)
                      </label>
                      <input
                        id="estudio-limite"
                        type="number"
                        min={1}
                        max={50}
                        value={limitePoemas}
                        onChange={(e) =>
                          setLimitePoemas(Math.max(1, Math.min(50, Number(e.target.value) || 1)))
                        }
                        className="mt-1 w-full rounded-lg border border-borda bg-papel px-3 py-2 text-sm text-tinta"
                      />
                    </div>

                    <div className="flex flex-col justify-end gap-2 text-xs font-medium text-tinta">
                      <label htmlFor="estudio-stop" className="flex cursor-pointer items-center gap-2">
                        <input
                          id="estudio-stop"
                          type="checkbox"
                          checked={semStopwords}
                          onChange={(e) => setSemStopwords(e.target.checked)}
                          className="h-4 w-4"
                        />
                        Remover stopwords
                      </label>
                      <label htmlFor="estudio-norm" className="flex cursor-pointer items-center gap-2">
                        <input
                          id="estudio-norm"
                          type="checkbox"
                          checked={normalizarMaiusculas}
                          onChange={(e) => setNormalizarMaiusculas(e.target.checked)}
                          className="h-4 w-4"
                        />
                        Normalizar maiúsculas
                      </label>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="estudio-texto" className="block text-xs font-medium text-tinta">
                      Texto livre opcional (deixe vazio para analisar o corpus do acervo)
                    </label>
                    <textarea
                      id="estudio-texto"
                      rows={3}
                      maxLength={4000}
                      value={textoLivre}
                      onChange={(e) => setTextoLivre(e.target.value)}
                      placeholder="Ex.: Lua clara sobre o campo / Meninos correm na estrada"
                      className="mt-1 w-full rounded-lg border border-borda bg-papel p-3 text-sm text-tinta"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={executandoPoemas || modoVitrine}
                      className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-estudio px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Play size={14} />
                      {executandoPoemas ? 'Executando...' : 'Executar pipeline'}
                    </button>
                  </div>
                </form>

                {modoVitrine && (
                  <AvisoModoVitrine
                    titulo="Execução disponível apenas com API conectada"
                    descricao="Na vitrine estática os parâmetros do pipeline ficam visíveis para referência; para processar poemas ou textos no servidor, inicie a API FastAPI."
                  />
                )}

                {erroPoemas !== null && (
                  <ErroApiPainel
                    erro={erroPoemas}
                    onTentarNovamente={() => void executarPoemas()}
                  />
                )}

                {resultadoPoemas && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                      {[
                        {
                          rotulo: 'Poemas analisados',
                          valor: resultadoPoemas.n_poemas_analisados.toLocaleString('pt-BR'),
                          sub: `${resultadoPoemas.n_unidades} unidades (${resultadoPoemas.contexto})`,
                        },
                        {
                          rotulo: 'Tokens contabilizados',
                          valor: resultadoPoemas.n_tokens.toLocaleString('pt-BR'),
                          sub: resultadoPoemas.sem_stopwords ? 'Sem stopwords' : 'Com stopwords',
                        },
                        {
                          rotulo: 'Vocabulário (tipos)',
                          valor: resultadoPoemas.n_tipos.toLocaleString('pt-BR'),
                          sub: `TTR: ${(resultadoPoemas.ttr * 100).toFixed(1)}%`,
                        },
                        {
                          rotulo: 'Hapax legomena',
                          valor: resultadoPoemas.hapax.toLocaleString('pt-BR'),
                          sub: `Modelo ${resultadoPoemas.modelo}`,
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
                      titulo="Termos mais frequentes nesta execução"
                      subtitulo={`Recorte de até ${resultadoPoemas.top_palavras.length} palavras ordenadas por ocorrência`}
                      series={[
                        {
                          nome: 'Frequência',
                          tipo: 'bar-horizontal',
                          cor: corBarra,
                          x: resultadoPoemas.top_palavras.map((p) => p.palavra),
                          y: resultadoPoemas.top_palavras.map((p) => p.freq),
                        },
                      ]}
                    />
                  </div>
                )}
              </div>
            )}

            {aba === 'cores' && <AbaExtratorPaleta />}
          </>
        )}
      </Abas>
    </div>
  )
}
