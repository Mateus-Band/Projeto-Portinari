import { Outlet, useLocation } from 'react-router-dom'
import { usePlataforma } from '../context/PlataformaContext'
import Sidebar from './Sidebar'
import Topbar from './Topbar'

export default function Layout() {
  const { pathname } = useLocation()
  const { acervo } = usePlataforma()
  const emHome = pathname === '/'
  const ehPortinari = acervo.id === 'portinari'
  const larguraConteudo = emHome ? 'max-w-6xl' : 'max-w-5xl'

  return (
    <div className="flex h-full bg-papel">
      <a
        href="#conteudo-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-marinho focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Pular para o conteúdo principal
      </a>
      <Sidebar />
      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        {ehPortinari && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
            <img
              src={`${import.meta.env.BASE_URL}criancas-brincando-1960.jpg`}
              alt=""
              decoding="async"
              className={`h-full w-full object-cover object-center saturate-90 ${
                emHome ? 'opacity-[0.12]' : 'opacity-[0.30]'
              }`}
            />
            <div
              className={`absolute inset-0 bg-linear-to-br ${
                emHome ? 'from-papel/94 via-papel/85 to-papel/72' : 'from-papel/80 via-papel/45 to-papel/20'
              }`}
            />
          </div>
        )}

        <Topbar />

        <div className="relative z-10 flex flex-1 flex-col overflow-y-auto">
          <main id="conteudo-principal" className={`mx-auto w-full ${larguraConteudo} flex-1 px-6 py-8 lg:px-10 lg:py-10`}>
            <Outlet />
          </main>
          {ehPortinari && !emHome && (
            <footer className={`mx-auto w-full ${larguraConteudo} px-6 pb-4 text-right text-[11px] text-tinta-suave/75 lg:px-10`}>
              Obra ao fundo: Crianças Brincando (1960), Candido Portinari
            </footer>
          )}
        </div>
      </div>
    </div>
  )
}
