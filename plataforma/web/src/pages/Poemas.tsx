import { useState, type FormEvent } from 'react'
import { Play } from 'lucide-react'
import { api } from '../api/client'
import type { ExecutarPoemasEstudioResponse, ParametrosPoemasEstudio } from '../api/types'
import Abas, { type AbaDef } from '../components/Abas'
import { AvisoModoVitrine, ErroApiPainel } from '../components/EstadoApi'
import AbaCatalogoPoemas from '../components/poemas/AbaCatalogoPoemas'
import AbaClassificadorBertimbau from '../components/poemas/AbaClassificadorBertimbau'
import AbaLexicoMorfologia from '../components/poemas/AbaLexicoMorfologia'
import {
  PainelGrafoApiLazy,
  PainelGrafoCanvasLazy,
} from '../components/visualizacoes/CarregadoresLazy'
import { usePlataforma } from '../context/PlataformaContext'

const ABAS: AbaDef[] = [
  { id: 'grafo', rotulo: 'Grafo e Dijkstra' },
  { id: 'catalogo', rotulo: 'Catálogo e Leitura' },
  { id: 'lexico', rotulo: 'Léxico e Morfologia' },
  { id: 'classificador', rotulo: 'Classificador BERTimbau' },
]

export default function Poemas() {
  const { modo, acervo, apiOnline, modoVitrine, erroAuth } = usePlataforma()

  const [modoGrafo, setModoGrafo] = useState<'arvore12' | 'api'>(() =>
    (apiOnline || modoVitrine) && !erroAuth ? 'api' : 'arvore12'
  )

  const [modelo, setModelo] = useState<ParametrosPoemasEstudio['modelo']>('lexico')
  const [contexto, setContexto] = useState<ParametrosPoemasEstudio['contexto']>('poema')
  const [semStopwords, setSemStopwords] = useState(true)
  const [normalizarMaiusculas, setNormalizarMaiusculas] = useState(true)
  const [limitePoemas, setLimitePoemas] = useState(50)
  const [textoLivre, setTextoLivre] = useState('')

  const [executando, setExecutando] = useState(false)
  const [resultadoEstudio, setResultadoEstudio] =
    useState<ExecutarPoemasEstudioResponse | null>(null)
  const [erroEstudio, setErroEstudio] = useState<unknown>(null)

  const executarEstudio = async () => {
    setExecutando(true)
    setErroEstudio(null)
    try {
      const resp = await api.executarPipelinePoemas(acervo.id, {
        modelo,
        contexto,
        sem_stopwords: semStopwords,
        normalizar_maiusculas: normalizarMaiusculas,
        limite_poemas: limitePoemas,
        texto: textoLivre.trim() ? textoLivre.trim() : undefined,
      })
      setResultadoEstudio(resp)
    } catch (err) {
      setErroEstudio(err)
      setResultadoEstudio(null)
    } finally {
      setExecutando(false)
    }
  }

  const aoExecutarEstudio = async (e: FormEvent) => {
    e.preventDefault()
    await executarEstudio()
  }

  return (
    <div className="space-y-4">
      {modo === 'estudio' && (
        <section className="space-y-4 rounded-xl border border-estudio/35 bg-estudio-claro/45 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-estudio">
              Parâmetros do Estúdio · Execução de PLN
            </p>
            <span className="text-[11px] text-tinta-suave">
              `udpipe2` remoto permanece bloqueado por proteção do acervo privado
            </span>
          </div>

          <form onSubmit={aoExecutarEstudio} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="est-modelo" className="block text-xs font-medium text-tinta">
                  Modelo
                </label>
                <select
                  id="est-modelo"
                  value={modelo}
                  onChange={(e) => setModelo(e.target.value as ParametrosPoemasEstudio['modelo'])}
                  className="mt-1 w-full rounded-lg border border-borda bg-cartao px-3 py-1.5 text-sm text-tinta"
                >
                  <option value="lexico">Léxico (CPU local)</option>
                  <option value="spacy">spaCy (opcional)</option>
                  <option value="stanza">Stanza (opcional)</option>
                  <option value="udpipe2">UDPipe 2 (remoto bloqueado)</option>
                </select>
              </div>

              <div>
                <label htmlFor="est-contexto" className="block text-xs font-medium text-tinta">
                  Contexto
                </label>
                <select
                  id="est-contexto"
                  value={contexto}
                  onChange={(e) =>
                    setContexto(e.target.value as ParametrosPoemasEstudio['contexto'])
                  }
                  className="mt-1 w-full rounded-lg border border-borda bg-cartao px-3 py-1.5 text-sm text-tinta"
                >
                  <option value="poema">Poema inteiro</option>
                  <option value="verso">Verso isolado</option>
                  <option value="token">Token isolado</option>
                </select>
              </div>

              <div>
                <label htmlFor="est-limite" className="block text-xs font-medium text-tinta">
                  Poemas ({limitePoemas})
                </label>
                <input
                  id="est-limite"
                  type="number"
                  min={1}
                  max={50}
                  value={limitePoemas}
                  onChange={(e) =>
                    setLimitePoemas(Math.max(1, Math.min(50, Number(e.target.value) || 1)))
                  }
                  className="mt-1 w-full rounded-lg border border-borda bg-cartao px-3 py-1.5 text-sm text-tinta"
                />
              </div>

              <div className="flex flex-col justify-end gap-1.5 text-xs font-medium text-tinta">
                <label htmlFor="est-stopwords" className="flex cursor-pointer items-center gap-2">
                  <input
                    id="est-stopwords"
                    type="checkbox"
                    checked={semStopwords}
                    onChange={(e) => setSemStopwords(e.target.checked)}
                    className="h-4 w-4"
                  />
                  Remover stopwords
                </label>
                <label htmlFor="est-minusculas" className="flex cursor-pointer items-center gap-2">
                  <input
                    id="est-minusculas"
                    type="checkbox"
                    checked={normalizarMaiusculas}
                    onChange={(e) => setNormalizarMaiusculas(e.target.checked)}
                    className="h-4 w-4"
                  />
                  Normalizar maiúsculas
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-60 flex-1">
                <label htmlFor="est-texto" className="block text-xs font-medium text-tinta">
                  Texto livre opcional (vazio executa sobre o corpus)
                </label>
                <input
                  id="est-texto"
                  type="text"
                  maxLength={4000}
                  value={textoLivre}
                  onChange={(e) => setTextoLivre(e.target.value)}
                  placeholder="Ex.: Lua clara sobre o campo / Menino canta..."
                  className="mt-1 w-full rounded-lg border border-borda bg-cartao px-3 py-1.5 text-sm text-tinta"
                />
              </div>

              <button
                type="submit"
                disabled={executando || modoVitrine}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-estudio px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Play size={14} />
                {executando ? 'Executando...' : 'Executar análise'}
              </button>
            </div>
          </form>

          {modoVitrine && (
            <AvisoModoVitrine
              titulo="Execução disponível com API FastAPI conectada"
              descricao="Na vitrine estática os parâmetros do formulário ficam visíveis para referência, mas executar tokenização ou modelos no corpus exige o servidor Python local."
            />
          )}

          {erroEstudio !== null && (
            <ErroApiPainel erro={erroEstudio} onTentarNovamente={() => void executarEstudio()} />
          )}

          {resultadoEstudio && (
            <div className="space-y-3 rounded-lg border border-borda bg-cartao p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-tinta">
                  Execução concluída ({resultadoEstudio.modelo} · {resultadoEstudio.contexto})
                </span>
                <span className="text-tinta-suave">
                  {resultadoEstudio.n_poemas_analisados} poemas · {resultadoEstudio.n_unidades} unidades ·{' '}
                  {resultadoEstudio.n_tokens} tokens · {resultadoEstudio.n_tipos} tipos · TTR{' '}
                  {(resultadoEstudio.ttr * 100).toFixed(1)}% · Hapax {resultadoEstudio.hapax}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {resultadoEstudio.top_palavras.slice(0, 12).map((item) => (
                  <span
                    key={item.palavra}
                    className="rounded-full border border-borda bg-papel px-2.5 py-0.5 text-[11px] font-medium text-tinta"
                  >
                    {item.palavra} ({item.freq})
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <Abas abas={ABAS}>
        {(aba) => (
          <>
            {aba === 'grafo' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    role="group"
                    aria-label="Modo do grafo de poemas"
                    className="inline-flex rounded-lg border border-borda bg-cartao p-1"
                  >
                    <button
                      type="button"
                      aria-pressed={modoGrafo === 'api'}
                      onClick={() => setModoGrafo('api')}
                      className={[
                        'min-h-9 rounded-md px-3 py-1 text-xs font-semibold transition-colors',
                        modoGrafo === 'api'
                          ? 'bg-marinho text-white'
                          : 'text-tinta-suave hover:text-tinta',
                      ].join(' ')}
                    >
                      Rede completa + Dijkstra (API)
                    </button>
                    <button
                      type="button"
                      aria-pressed={modoGrafo === 'arvore12'}
                      onClick={() => setModoGrafo('arvore12')}
                      className={[
                        'min-h-9 rounded-md px-3 py-1 text-xs font-semibold transition-colors',
                        modoGrafo === 'arvore12'
                          ? 'bg-marinho text-white'
                          : 'text-tinta-suave hover:text-tinta',
                      ].join(' ')}
                    >
                      Árvore das 12 palavras (prévia)
                    </button>
                  </div>
                </div>

                {modoGrafo === 'api' ? <PainelGrafoApiLazy /> : <PainelGrafoCanvasLazy />}
              </div>
            )}
            {aba === 'catalogo' && <AbaCatalogoPoemas />}
            {aba === 'lexico' && <AbaLexicoMorfologia />}
            {aba === 'classificador' && <AbaClassificadorBertimbau />}
          </>
        )}
      </Abas>
    </div>
  )
}
