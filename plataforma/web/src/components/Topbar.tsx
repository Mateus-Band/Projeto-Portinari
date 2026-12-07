import { useLocation } from 'react-router-dom'
import { Compass, FlaskConical, Menu } from 'lucide-react'
import { usePlataforma, type Modo } from '../context/PlataformaContext'

const TITULOS: Record<string, string> = {
  '/': 'Visão Geral',
  '/poemas': 'Poemas',
  '/cartas': 'Cartas e OCR',
  '/obras': 'Obras e Cores',
  '/musicalizacao': 'Musicalização',
  '/estudio': 'Estúdio de Análise',
}

const MODOS: { id: Modo; rotulo: string; descricao: string }[] = [
  { id: 'explorador', rotulo: 'Modo Explorador', descricao: 'Consulta, filtros e leitura curatorial' },
  { id: 'estudio', rotulo: 'Modo Estúdio', descricao: 'Parâmetros e execução sem código' },
]

export default function Topbar() {
  const { modo, setModo, acervo, setSidebarAberta } = usePlataforma()
  const { pathname } = useLocation()
  const descricaoAtual = MODOS.find((m) => m.id === modo)?.descricao

  return (
    <header className="superficie-marinho relative z-20 bg-marinho-topo text-marinho-texto shadow-2xs">
      <div className="flex flex-wrap items-center gap-3 px-4 py-3 lg:px-8">
        <button
          type="button"
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-marinho-suave hover:bg-white/10 hover:text-white lg:hidden"
          onClick={() => setSidebarAberta(true)}
          aria-label="Abrir menu"
        >
          <Menu size={20} />
        </button>

        <div className="mr-auto">
          <p className="text-xs text-marinho-suave">{acervo.nome}</p>
          <h1 className="titulo-editorial text-xl font-semibold leading-tight text-white">
            {TITULOS[pathname] ?? 'Plataforma'}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <p className="hidden text-xs text-marinho-suave md:block">{descricaoAtual}</p>
          <div
            role="tablist"
            aria-label="Modo da plataforma"
            className="flex rounded-full border border-marinho-borda bg-marinho p-1"
          >
            {MODOS.map(({ id, rotulo }) => {
              const ativo = modo === id
              const Icone = id === 'explorador' ? Compass : FlaskConical
              const cor = id === 'explorador' ? 'bg-explorador' : 'bg-estudio'
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={ativo}
                  onClick={() => setModo(id)}
                  className={[
                    'flex min-h-9 items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
                    ativo ? `${cor} text-white shadow-2xs` : 'text-marinho-suave hover:text-white',
                  ].join(' ')}
                >
                  <Icone size={16} />
                  {rotulo}
                </button>
              )
            })}
          </div>
        </div>
      </div>
      <div className={modo === 'estudio' ? 'h-[3px] bg-estudio' : 'h-[3px] bg-explorador'} />
    </header>
  )
}
