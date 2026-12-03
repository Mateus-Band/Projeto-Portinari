import { Link } from 'react-router-dom'
import { ArrowUpRight, BookOpen, Mail, Music, Palette } from 'lucide-react'
import { usePlataforma } from '../context/PlataformaContext'

const METRICAS = [
  { valor: '111', rotulo: 'Poemas', detalhe: '9.681 tokens · 57 pares poema-obra' },
  { valor: '4.147', rotulo: 'Correspondências', detalhe: '3.809 com OCR extraído' },
  { valor: '1.826', rotulo: 'Obras', detalhe: 'K-means, Mean Shift e HSV' },
]

const DOMINIOS = [
  {
    to: '/poemas',
    titulo: 'Poemas e Estilometria',
    icone: BookOpen,
    resumo: 'Léxico UPOS com spaCy, grafo de coocorrência com Dijkstra e classificador autoral BERTimbau.',
    acaoExplorador: 'Explorar vocabulário e grafos',
    acaoEstudio: 'Configurar parâmetros de PLN',
  },
  {
    to: '/cartas',
    titulo: 'Cartas e OCR',
    icone: Mail,
    resumo: 'Série temporal, rede epistolar e leitura lado a lado entre manuscrito, transcrição OCR e catálogo.',
    acaoExplorador: 'Consultar cartas e transcrições',
    acaoEstudio: 'Auditar divergências de OCR',
  },
  {
    to: '/obras',
    titulo: 'Obras e Cores',
    icone: Palette,
    resumo: 'Galeria filtrável por cor e década, evolução cromática e extrator de paleta sob demanda.',
    acaoExplorador: 'Navegar pelas 1.826 pinturas',
    acaoEstudio: 'Extrair paleta de nova imagem',
  },
  {
    to: '/musicalizacao',
    titulo: 'Musicalização',
    icone: Music,
    resumo: 'Tradução sonora de poemas, cores e ritmos do acervo em composições e paisagens musicais.',
    acaoExplorador: 'Em desenvolvimento · ver prévia',
    acaoEstudio: 'Em desenvolvimento · configurar áudio',
  },
]

const MODULOS_LOCAIS = [
  { nome: 'spaCy · CPU', cor: 'bg-emerald-500' },
  { nome: 'NetworkX · CPU', cor: 'bg-emerald-500' },
  { nome: 'OpenCV · CPU', cor: 'bg-emerald-500' },
  { nome: 'BERTimbau · opcional (~435 MB)', cor: 'bg-amber-500' },
  { nome: 'OCR Qwen · JSONL', cor: 'bg-stone-400' },
] as const

export default function VisaoGeral() {
  const { modo } = usePlataforma()
  const emEstudio = modo === 'estudio'
  const corAcento = emEstudio ? 'text-estudio' : 'text-explorador'

  return (
    <div className="space-y-8">
      <section>
        <h2 className="text-2xl font-semibold tracking-tight text-tinta">
          Acervo artístico, poético e epistolar
        </h2>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-tinta-suave">
          {emEstudio
            ? 'Configuração de análises linguísticas, grafos lexicais e extração cromática sem edição de código.'
            : 'Consulta integrada aos poemas, às correspondências digitalizadas e às paletas cromáticas de Cândido Portinari.'}
        </p>

        <div className="mt-6 grid grid-cols-2 gap-6 border-y border-borda py-5 sm:grid-cols-3">
          {METRICAS.map((m) => (
            <div key={m.rotulo}>
              <p className={`text-2xl font-semibold ${corAcento}`}>{m.valor}</p>
              <p className="mt-0.5 text-xs font-semibold text-tinta">{m.rotulo}</p>
              <p className="mt-0.5 text-[11px] text-tinta-suave">{m.detalhe}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        {DOMINIOS.map(({ to, titulo, icone: Icone, resumo, acaoExplorador, acaoEstudio }) => (
          <Link
            key={to}
            to={to}
            className="group flex flex-col justify-between rounded-xl border border-borda bg-cartao/88 backdrop-blur-[2px] p-5 transition-colors hover:border-tinta/30 hover:bg-cartao/95"
          >
            <div>
              <div className="flex items-center justify-between">
                <Icone size={18} className={corAcento} />
                <ArrowUpRight
                  size={16}
                  className="text-tinta-suave transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-tinta"
                />
              </div>
              <h3 className="mt-3 text-base font-semibold text-tinta">{titulo}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-tinta-suave">{resumo}</p>
            </div>
            <p className={`mt-4 text-xs font-medium ${corAcento}`}>
              {emEstudio ? acaoEstudio : acaoExplorador}
            </p>
          </Link>
        ))}
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-borda/80 bg-cartao/82 backdrop-blur-[2px] px-4 py-3 text-xs text-tinta-suave">
        <span className="font-semibold text-tinta">Módulos locais</span>
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          {MODULOS_LOCAIS.map((mod) => (
            <li key={mod.nome} className="inline-flex items-center gap-1.5">
              <span className={`h-1.5 w-1.5 rounded-full ${mod.cor}`} />
              {mod.nome}
            </li>
          ))}
        </ul>
        {emEstudio && (
          <Link to="/estudio" className="font-semibold text-estudio hover:underline">
            Abrir Estúdio →
          </Link>
        )}
      </section>
    </div>
  )
}
