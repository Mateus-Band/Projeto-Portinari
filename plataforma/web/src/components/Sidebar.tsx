import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import {
  BookOpen,
  Database,
  KeyRound,
  LayoutDashboard,
  Mail,
  Music,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Sliders,
  X,
  type LucideIcon,
} from 'lucide-react'
import { obterPerfilEditorial } from '../config/perfisAcervos'
import { usePlataforma } from '../context/PlataformaContext'
import DialogoToken from './DialogoToken'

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
    acervos,
    acervo,
    selecionarAcervo,
    apiOnline,
    modoVitrine,
    erroAuth,
    tokenAtivo,
    setDialogoTokenAberto,
    recarregarConexao,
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
  const perfilAtivo = obterPerfilEditorial(acervo)
  const usaMarcaPortinari = perfilAtivo.usaMarcaPortinari
  const siglaAcervo = perfilAtivo.sigla
  const fmt = (n: number) => n.toLocaleString('pt-BR')

  const principais: ItemMenu[] = [
    { to: '/', rotulo: 'Visão Geral', icone: LayoutDashboard },
    { to: '/poemas', rotulo: 'Poemas', icone: BookOpen, badge: fmt(acervo.poemas) },
    { to: '/cartas', rotulo: 'Cartas e OCR', icone: Mail, badge: fmt(acervo.correspondencias) },
    { to: '/obras', rotulo: 'Obras e Cores', icone: Palette, badge: fmt(acervo.obras) },
    { to: '/musicalizacao', rotulo: 'Musicalização', icone: Music, badge: 'em breve' },
  ]

  const corPontoApi = erroAuth
    ? 'bg-amber-400'
    : apiOnline
      ? 'bg-emerald-400'
      : modoVitrine
        ? 'bg-sky-400'
        : 'bg-amber-400'
  const rotuloApi = erroAuth
    ? 'Autenticação necessária (401)'
    : apiOnline
      ? 'API conectada'
      : modoVitrine
        ? 'Vitrine estática (amostra pública)'
        : 'Prévia local (API :8000 offline)'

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
            {usaMarcaPortinari ? (
              <img
                src={`${import.meta.env.BASE_URL}portinari-icone.png`}
                alt="Projeto Portinari"
                className="h-9 w-9 object-contain brightness-0 invert opacity-95"
              />
            ) : (
              <div
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-marinho-borda bg-marinho-card text-xs font-semibold tracking-wider text-white"
              >
                {siglaAcervo}
              </div>
            )}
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
              {usaMarcaPortinari ? (
                <img
                  src={`${import.meta.env.BASE_URL}portinari-logo.png`}
                  alt="Projeto Portinari"
                  className="h-12 w-auto object-contain brightness-0 invert opacity-95"
                />
              ) : (
                <div className="flex h-12 items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 items-center justify-center rounded-md border border-marinho-borda bg-marinho-card text-xs font-semibold tracking-wider text-white"
                  >
                    {siglaAcervo}
                  </span>
                  <span className="titulo-editorial text-lg font-normal leading-none text-white">
                    Acervos Culturais
                  </span>
                </div>
              )}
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
            role="group"
            aria-label="Selecionar acervo"
            className="flex flex-col items-center gap-1.5 border-b border-marinho-borda/60 py-2.5"
          >
            {acervos.map((item) => {
              const ativo = item.id === acervo.id
              const perfilItem = obterPerfilEditorial(item)
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selecionarAcervo(item.id)}
                  aria-pressed={ativo}
                  aria-label={`Selecionar acervo ${item.nome} (${item.periodo})`}
                  className={[
                    'group relative flex h-10 w-10 flex-col items-center justify-center rounded-lg border text-xs font-bold transition-colors',
                    ativo
                      ? 'border-white/40 bg-marinho-card text-white'
                      : 'border-marinho-borda/80 bg-transparent text-marinho-suave hover:border-marinho-borda hover:bg-white/6 hover:text-white',
                  ].join(' ')}
                >
                  <span className="leading-none">{perfilItem.sigla}</span>
                  <span
                    aria-hidden="true"
                    className="mt-1 h-1 w-4 rounded-full"
                    style={{ backgroundColor: perfilItem.amostraPaleta[0] }}
                  />
                  <span role="tooltip" className={CLASSE_TOOLTIP}>
                    {item.nome} ({item.periodo})
                  </span>
                </button>
              )
            })}
          </div>
        ) : (
          <div className="px-3 pb-3">
            <p className="px-1 pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-marinho-suave">
              Acervos
            </p>
            <div role="group" aria-label="Selecionar acervo" className="space-y-1.5">
              {acervos.map((item) => {
                const ativo = item.id === acervo.id
                const perfilItem = obterPerfilEditorial(item)
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      selecionarAcervo(item.id)
                      setSidebarAberta(false)
                    }}
                    aria-pressed={ativo}
                    className={[
                      'flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors',
                      ativo
                        ? 'border-white/30 bg-marinho-card text-white'
                        : 'border-marinho-borda/70 bg-transparent text-slate-300 hover:border-marinho-borda hover:bg-white/6 hover:text-white',
                    ].join(' ')}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold leading-snug">{item.nome}</p>
                      <p className="text-[11px] text-marinho-suave">{item.periodo}</p>
                    </div>
                    <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-white/25"
                        style={{ backgroundColor: perfilItem.amostraPaleta[0] }}
                      />
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-white/25"
                        style={{ backgroundColor: perfilItem.amostraPaleta[1] }}
                      />
                    </span>
                  </button>
                )
              })}
            </div>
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
          <div className="flex flex-col items-center gap-1 border-t border-marinho-borda py-2.5 text-marinho-suave">
            <div tabIndex={0} aria-label={rotuloApi} className="group relative flex p-2">
              <Database size={16} />
              <span
                aria-hidden="true"
                className={`absolute right-1.5 top-1.5 h-2 w-2 rounded-full ${corPontoApi}`}
              />
              <span role="tooltip" className={CLASSE_TOOLTIP}>
                {rotuloApi}
              </span>
            </div>
            {(!modoVitrine || erroAuth) && (
              <button
                type="button"
                onClick={() => setDialogoTokenAberto(true)}
                aria-label="Configurar token de acesso"
                title="Token Bearer da API"
                className={[
                  'inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors hover:bg-white/10 hover:text-white',
                  erroAuth ? 'text-amber-300' : tokenAtivo ? 'text-emerald-300' : 'text-marinho-suave',
                ].join(' ')}
              >
                <KeyRound size={15} />
              </button>
            )}
          </div>
        ) : (
          <div className="border-t border-marinho-borda px-4 py-3 text-xs text-marinho-suave">
            <p className="flex items-center gap-2 font-medium text-slate-200">
              <Database size={14} />
              {apiOnline ? 'Ambiente conectado' : modoVitrine ? 'Modo vitrine' : 'Ambiente local'}
            </p>
            <p className="mt-1.5 flex items-center gap-2">
              <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${corPontoApi}`} />
              <span>{rotuloApi}</span>
            </p>
            <div className="mt-2.5 flex items-center gap-2">
              {(!modoVitrine || erroAuth) && (
                <button
                  type="button"
                  onClick={() => setDialogoTokenAberto(true)}
                  className={[
                    'inline-flex min-h-8 items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors',
                    erroAuth
                      ? 'border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                      : tokenAtivo
                        ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                        : 'border-marinho-borda bg-marinho-card text-marinho-suave hover:text-white',
                  ].join(' ')}
                >
                  <KeyRound size={12} />
                  {tokenAtivo ? 'Token ativo' : 'Token'}
                </button>
              )}
              {(!apiOnline || erroAuth) && (
                <button
                  type="button"
                  onClick={() => void recarregarConexao()}
                  className="inline-flex min-h-8 items-center gap-1 rounded-md border border-marinho-borda bg-marinho-card px-2.5 py-1 text-[11px] font-medium text-marinho-suave hover:text-white"
                >
                  <RefreshCw size={12} />
                  Reconectar
                </button>
              )}
            </div>
          </div>
        )}
      </aside>
      <DialogoToken />
    </>
  )
}
