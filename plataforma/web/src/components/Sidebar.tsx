import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import {
  BookOpen,
  ChevronsUpDown,
  Database,
  LayoutDashboard,
  Mail,
  Music,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Sliders,
  X,
  type LucideIcon,
} from 'lucide-react'
import { usePlataforma } from '../context/PlataformaContext'

interface ItemMenu {
  to: string
  rotulo: string
  icone: LucideIcon
  badge?: string
}

const CLASSE_TOOLTIP =
  'pointer-events-none invisible absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-md border border-marinho-borda bg-marinho px-2.5 py-1.5 text-xs font-medium text-white opacity-0 shadow-md transition-opacity duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100'

export default function Sidebar() {
  const {
    acervo,
    apiOnline,
    modo,
    sidebarAberta,
    setSidebarAberta,
    sidebarRecolhida,
    alternarSidebarRecolhida,
  } = usePlataforma()

  const [emDesktop, setEmDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  )

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const atualizar = () => setEmDesktop(mq.matches)
    atualizar()
    mq.addEventListener('change', atualizar)
    return () => mq.removeEventListener('change', atualizar)
  }, [])

  const recolhida = sidebarRecolhida && emDesktop
  const fmt = (n: number) => n.toLocaleString('pt-BR')

  const principais: ItemMenu[] = [
    { to: '/', rotulo: 'Visão Geral', icone: LayoutDashboard },
    { to: '/poemas', rotulo: 'Poemas', icone: BookOpen, badge: fmt(acervo.poemas) },
    { to: '/cartas', rotulo: 'Cartas e OCR', icone: Mail, badge: fmt(acervo.correspondencias) },
    { to: '/obras', rotulo: 'Obras e Cores', icone: Palette, badge: fmt(acervo.obras) },
    { to: '/musicalizacao', rotulo: 'Musicalização', icone: Music, badge: 'em breve' },
  ]

  const classeLink = ({ isActive }: { isActive: boolean }) =>
    [
      'flex min-h-11 items-center rounded-lg text-sm font-medium transition-colors lg:min-h-10',
      recolhida ? 'justify-center px-0' : 'gap-3 px-3 py-2',
      isActive
        ? modo === 'estudio'
          ? 'bg-estudio text-white shadow-2xs'
          : 'bg-explorador text-white shadow-2xs'
        : 'text-slate-300 hover:bg-white/8 hover:text-white',
    ].join(' ')

  return (
    <>
      {sidebarAberta && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setSidebarAberta(false)}
          aria-hidden="true"
        />
      )}
      <aside
        aria-label="Menu principal"
        className={[
          'superficie-marinho fixed inset-y-0 left-0 z-40 flex flex-col border-r border-marinho-borda bg-marinho text-marinho-texto',
          'overflow-visible transition-[width,transform] duration-200 ease-out',
          'lg:static lg:translate-x-0',
          recolhida ? 'w-64 lg:w-[68px]' : 'w-64',
          sidebarAberta ? 'translate-x-0' : '-translate-x-full',
        ].join(' ')}
      >
        {recolhida ? (
          <div className="flex flex-col items-center gap-2 border-b border-marinho-borda px-2 pt-3 pb-3">
            <img
              src={`${import.meta.env.BASE_URL}portinari-icone.png`}
              alt="Projeto Portinari"
              className="h-9 w-9 object-contain brightness-0 invert opacity-95"
            />
            <button
              type="button"
              onClick={alternarSidebarRecolhida}
              aria-label="Expandir menu lateral"
              title="Expandir menu lateral (Ctrl+B)"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-marinho-suave transition-colors hover:bg-white/10 hover:text-white"
            >
              <PanelLeftOpen size={18} />
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between px-4 pt-4">
              <img
                src={`${import.meta.env.BASE_URL}portinari-logo.png`}
                alt="Projeto Portinari"
                className="h-12 w-auto object-contain brightness-0 invert opacity-95"
              />
              <button
                type="button"
                onClick={alternarSidebarRecolhida}
                aria-label="Recolher menu lateral"
                title="Recolher menu lateral (Ctrl+B)"
                className="hidden h-9 w-9 items-center justify-center rounded-lg text-marinho-suave transition-colors hover:bg-white/10 hover:text-white lg:inline-flex"
              >
                <PanelLeftClose size={18} />
              </button>
              <button
                type="button"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-marinho-suave hover:bg-white/10 hover:text-white lg:hidden"
                onClick={() => setSidebarAberta(false)}
                aria-label="Fechar menu"
              >
                <X size={18} />
              </button>
            </div>
            <p className="px-4 pb-3 text-xs text-marinho-suave">Plataforma de Humanidades Digitais</p>
          </>
        )}

        {recolhida ? (
          <div
            tabIndex={0}
            aria-label={`Acervo: ${acervo.nome} (${acervo.periodo})`}
            className="group relative mx-auto my-2 flex h-10 w-10 items-center justify-center rounded-lg border border-marinho-borda bg-marinho-card text-xs font-bold text-white"
          >
            CP
            <span role="tooltip" className={CLASSE_TOOLTIP}>
              {acervo.nome} ({acervo.periodo})
            </span>
          </div>
        ) : (
          <div className="px-3 pb-3">
            <p className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-wide text-marinho-suave">
              Acervo
            </p>
            <div className="flex items-center justify-between rounded-lg border border-marinho-borda bg-marinho-card px-3 py-2">
              <div>
                <p className="text-sm font-semibold text-white">{acervo.nome}</p>
                <p className="text-xs text-marinho-suave">{acervo.periodo}</p>
              </div>
              <ChevronsUpDown size={16} className="text-marinho-suave" />
            </div>
            <button
              type="button"
              disabled
              className="mt-2 flex w-full cursor-not-allowed items-center gap-2 rounded-lg border border-dashed border-marinho-borda px-3 py-2 text-xs text-marinho-suave/80"
            >
              <Plus size={14} />
              Novo acervo (multi-autor em breve)
            </button>
          </div>
        )}

        <nav
          className={
            recolhida
              ? 'flex-1 space-y-1.5 overflow-visible px-2 py-2'
              : 'flex-1 space-y-1 overflow-y-auto px-3 py-2'
          }
        >
          {principais.map(({ to, rotulo, icone: Icone, badge }) => (
            <div key={to} className="group relative">
              <NavLink
                to={to}
                end={to === '/'}
                className={classeLink}
                aria-label={recolhida ? rotulo : undefined}
                onClick={() => setSidebarAberta(false)}
              >
                {({ isActive }) => (
                  <>
                    <Icone size={18} />
                    {!recolhida && (
                      <>
                        <span className="flex-1">{rotulo}</span>
                        {badge && (
                          <span
                            className={[
                              'rounded-full px-2 py-0.5 text-[11px]',
                              isActive ? 'bg-white/20 text-white' : 'bg-white/8 text-marinho-suave',
                            ].join(' ')}
                          >
                            {badge}
                          </span>
                        )}
                      </>
                    )}
                  </>
                )}
              </NavLink>
              {recolhida && (
                <span role="tooltip" className={CLASSE_TOOLTIP}>
                  {badge ? `${rotulo} · ${badge}` : rotulo}
                </span>
              )}
            </div>
          ))}

          {recolhida ? (
            <div className="my-2 border-t border-marinho-borda" aria-hidden="true" />
          ) : (
            <p className="px-1 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wide text-marinho-suave">
              Execução técnica
            </p>
          )}

          <div className="group relative">
            <NavLink
              to="/estudio"
              className={classeLink}
              aria-label={recolhida ? 'Estúdio de Análise' : undefined}
              onClick={() => setSidebarAberta(false)}
            >
              {({ isActive }) => (
                <>
                  <Sliders size={18} />
                  {recolhida ? (
                    modo === 'estudio' &&
                    !isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute right-2 top-2 h-2 w-2 rounded-full bg-amber-400"
                      />
                    )
                  ) : (
                    <>
                      <span className="flex-1">Estúdio de Análise</span>
                      {modo === 'estudio' && (
                        <span
                          className={[
                            'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                            isActive ? 'bg-white/20 text-white' : 'bg-estudio text-white',
                          ].join(' ')}
                        >
                          ativo
                        </span>
                      )}
                    </>
                  )}
                </>
              )}
            </NavLink>
            {recolhida && (
              <span role="tooltip" className={CLASSE_TOOLTIP}>
                {modo === 'estudio' ? 'Estúdio de Análise · ativo' : 'Estúdio de Análise'}
              </span>
            )}
          </div>
        </nav>

        {recolhida ? (
          <div
            tabIndex={0}
            aria-label={
              apiOnline
                ? 'API local conectada (:8000) · data/acervos/'
                : 'Prévia local (API :8000 offline) · data/acervos/'
            }
            className="group relative flex justify-center border-t border-marinho-borda py-3 text-marinho-suave"
          >
            <Database size={16} />
            <span
              aria-hidden="true"
              className={[
                'absolute right-4 top-2.5 h-2 w-2 rounded-full',
                apiOnline ? 'bg-emerald-400' : 'bg-amber-400',
              ].join(' ')}
            />
            <span role="tooltip" className={CLASSE_TOOLTIP}>
              {apiOnline
                ? 'API local conectada (:8000) · data/acervos/'
                : 'Prévia local (API :8000 offline) · data/acervos/'}
            </span>
          </div>
        ) : (
          <div className="border-t border-marinho-borda px-4 py-3 text-xs text-marinho-suave">
            <p className="flex items-center gap-2 font-medium text-slate-200">
              <Database size={14} />
              Ambiente local, estágio 1
            </p>
            <p className="mt-1.5 flex items-center gap-2">
              <span
                aria-hidden="true"
                className={[
                  'h-2 w-2 shrink-0 rounded-full',
                  apiOnline ? 'bg-emerald-400' : 'bg-amber-400',
                ].join(' ')}
              />
              <span>
                {apiOnline ? 'API local conectada (:8000)' : 'Prévia local (API :8000 offline)'}
              </span>
            </p>
          </div>
        )}
      </aside>
    </>
  )
}
