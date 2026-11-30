import { BookOpen, FlaskConical, HardDrive, Pipette } from 'lucide-react'
import { usePlataforma } from '../context/PlataformaContext'

const CARTOES = [
  {
    titulo: 'Executar Pipeline de Poemas',
    icone: BookOpen,
    origem: 'frentes/analise_poemas/src/',
    descricao:
      'Roda tokenização, lematização e contagens morfossintáticas escolhendo modelo, nível de contexto e lista de stopwords.',
    acao: 'Configurar execução (Fase 4)',
  },
  {
    titulo: 'Extrair Paleta de Nova Pintura',
    icone: Pipette,
    origem: 'src/portinari/cores/',
    descricao:
      'Recebe uma imagem por upload, aplica K-means, Mean Shift ou binning HSV e devolve as cores dominantes com proporção.',
    acao: 'Enviar pintura (Fase 4)',
  },
  {
    titulo: 'Gerenciar Pesos e Cache',
    icone: HardDrive,
    origem: 'data/acervos/portinari/modelos/',
    descricao:
      'Confere quais pesos locais estão disponíveis (como BERTimbau ~435 MB) e controla caches regeneráveis.',
    acao: 'Verificar modelos (Fase 1 API)',
  },
]

export default function Estudio() {
  const { modo, setModo } = usePlataforma()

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

      <div className="grid gap-4 lg:grid-cols-3">
        {CARTOES.map(({ titulo, icone: Icone, origem, descricao, acao }) => (
          <section
            key={titulo}
            className="flex flex-col justify-between rounded-xl border border-borda bg-cartao/88 backdrop-blur-[2px] p-5"
          >
            <div>
              <div className="inline-flex rounded-lg bg-estudio-claro p-2.5 text-estudio">
                <Icone size={20} />
              </div>
              <h2 className="mt-3 text-base font-semibold text-tinta">{titulo}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-tinta-suave">{descricao}</p>
              <p className="mt-3 rounded bg-papel px-2.5 py-1 font-mono text-xs text-tinta-suave">
                {origem}
              </p>
            </div>
            <button
              type="button"
              disabled
              className="mt-5 w-full cursor-not-allowed rounded-lg border border-borda bg-papel px-3 py-2 text-xs font-semibold text-tinta-suave"
            >
              {acao}
            </button>
          </section>
        ))}
      </div>
    </div>
  )
}
