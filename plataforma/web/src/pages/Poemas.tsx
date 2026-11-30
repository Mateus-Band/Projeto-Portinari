import { BarChart3, Network, Sparkles } from 'lucide-react'
import Abas, { type AbaDef } from '../components/Abas'
import PlaceholderSection from '../components/PlaceholderSection'
import { usePlataforma } from '../context/PlataformaContext'

const ABAS: AbaDef[] = [
  { id: 'lexico', rotulo: 'Léxico e Morfologia' },
  { id: 'grafo', rotulo: 'Grafo de Coocorrência e Dijkstra' },
  { id: 'classificador', rotulo: 'Classificador BERTimbau' },
]

export default function Poemas() {
  const { modo } = usePlataforma()

  return (
    <div className="space-y-4">
      {modo === 'estudio' && (
        <div className="rounded-xl border border-estudio/30 bg-estudio-claro/40 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-estudio">
            Parâmetros demonstrativos do Estúdio (frentes/analise_poemas)
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="est-modelo" className="block text-xs font-medium text-tinta">
                Modelo
              </label>
              <select
                id="est-modelo"
                disabled
                defaultValue="spacy"
                className="mt-1 w-full rounded-lg border border-borda bg-cartao px-3 py-1.5 text-sm text-tinta-suave"
              >
                <option value="spacy">spaCy (pt_core_news_lg)</option>
                <option value="stanza">Stanza</option>
                <option value="udpipe2">UDPipe 2</option>
              </select>
            </div>
            <div>
              <label htmlFor="est-contexto" className="block text-xs font-medium text-tinta">
                Contexto
              </label>
              <select
                id="est-contexto"
                disabled
                defaultValue="poema"
                className="mt-1 w-full rounded-lg border border-borda bg-cartao px-3 py-1.5 text-sm text-tinta-suave"
              >
                <option value="poema">Poema inteiro</option>
                <option value="verso">Verso isolado</option>
                <option value="token">Token isolado</option>
              </select>
            </div>
            <label
              htmlFor="est-stopwords"
              className="flex items-center gap-2 pt-5 text-sm font-medium text-tinta-suave"
            >
              <input id="est-stopwords" type="checkbox" disabled defaultChecked className="h-4 w-4" />
              Remover stopwords
            </label>
          </div>
        </div>
      )}

      <Abas abas={ABAS}>
        {(aba) => (
          <>
            {aba === 'lexico' && (
              <PlaceholderSection
                titulo="Léxico, Curva de Zipf e Morfologia UPOS"
                icone={BarChart3}
                descricao="Gráficos interativos de frequência de formas e lemas, proporção de hapax e distribuição de traços morfológicos nos 111 poemas."
                fonte="data/acervos/portinari/poemas/processados/poemas.csv"
                explorador="Filtrar por classe gramatical, buscar lemas e inspecionar poemas."
                estudio="Escolher modelo, contexto e filtro de stopwords para recalcular tabelas."
                altura="min-h-80"
              />
            )}
            {aba === 'grafo' && (
              <PlaceholderSection
                titulo="Grafo de Coocorrência e Caminho Mínimo (Dijkstra)"
                icone={Network}
                descricao="Rede interativa em Canvas HTML5 com comunidades temáticas, centralidade e busca do menor caminho entre duas palavras do vocabulário."
                fonte="data/acervos/portinari/poemas/processados/poemas_palavras.csv"
                explorador="Navegar pelos clusters lexicais e traçar caminhos entre palavras."
                estudio="Ajustar limiar de peso das arestas e gerar novo JSON para a rede."
                altura="min-h-80"
              />
            )}
            {aba === 'classificador' && (
              <PlaceholderSection
                titulo="Classificador Estilométrico (BERTimbau)"
                icone={Sparkles}
                descricao="Matriz de confusão (97,6% de acurácia) comparando versos de Portinari ao corpus português de referência."
                fonte="data/acervos/portinari/modelos/bertimbau_portinari/"
                explorador="Consultar resultados validados na amostra de teste e validação."
                estudio="Colar trecho inédito para classificar ao vivo quando os pesos locais estiverem ativos."
                altura="min-h-80"
              />
            )}
          </>
        )}
      </Abas>
    </div>
  )
}
