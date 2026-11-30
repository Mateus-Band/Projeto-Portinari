import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import Topbar from './Topbar'

export default function Layout() {
  return (
    <div className="flex h-full bg-papel">
      <Sidebar />
      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          <img
            src={`${import.meta.env.BASE_URL}criancas-brincando-1960.jpg`}
            alt=""
            decoding="async"
            className="h-full w-full object-cover object-center opacity-[0.45] saturate-90"
          />
          <div className="absolute inset-0 bg-linear-to-br from-papel/80 via-papel/45 to-papel/20" />
        </div>

        <Topbar />

        <div className="relative z-10 flex flex-1 flex-col overflow-y-auto">
          <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-8 lg:px-10 lg:py-10">
            <Outlet />
          </main>
          <footer className="mx-auto w-full max-w-5xl px-6 pb-4 text-right text-[11px] text-tinta-suave/75 lg:px-10">
            Obra ao fundo: Crianças Brincando (1960), Cândido Portinari
          </footer>
        </div>
      </div>
    </div>
  )
}
