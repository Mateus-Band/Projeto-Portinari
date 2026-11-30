import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from '../api/client'
import type { ResumoAcervo, StatusModelosResponse } from '../api/types'

export type Modo = 'explorador' | 'estudio'
export type Acervo = ResumoAcervo

export const ACERVO_PORTINARI: Acervo = {
  id: 'portinari',
  nome: 'Cândido Portinari',
  periodo: '1903 - 1962',
  poemas: 111,
  correspondencias: 4147,
  paginasOcr: 3809,
  obras: 1826,
}

interface PlataformaState {
  modo: Modo
  setModo: (modo: Modo) => void
  acervo: Acervo
  apiOnline: boolean
  statusModelos: StatusModelosResponse | null
  sidebarAberta: boolean
  setSidebarAberta: (aberta: boolean) => void
  sidebarRecolhida: boolean
  setSidebarRecolhida: (recolhida: boolean) => void
  alternarSidebarRecolhida: () => void
}

const PlataformaContext = createContext<PlataformaState | null>(null)

const CHAVE_MODO = 'plataforma.modo'
const CHAVE_SIDEBAR_RECOLHIDA = 'plataforma.sidebarRecolhida'

function modoInicial(): Modo {
  const salvo = localStorage.getItem(CHAVE_MODO)
  return salvo === 'estudio' ? 'estudio' : 'explorador'
}

function sidebarRecolhidaInicial(): boolean {
  return localStorage.getItem(CHAVE_SIDEBAR_RECOLHIDA) === 'true'
}

export function PlataformaProvider({ children }: { children: ReactNode }) {
  const [modo, setModo] = useState<Modo>(modoInicial)
  const [acervo, setAcervo] = useState<Acervo>(ACERVO_PORTINARI)
  const [apiOnline, setApiOnline] = useState(false)
  const [statusModelos, setStatusModelos] = useState<StatusModelosResponse | null>(null)
  const [sidebarAberta, setSidebarAberta] = useState(false)
  const [sidebarRecolhida, setSidebarRecolhida] = useState<boolean>(sidebarRecolhidaInicial)

  const alternarSidebarRecolhida = useCallback(() => {
    setSidebarRecolhida((atual) => !atual)
  }, [])

  useEffect(() => {
    localStorage.setItem(CHAVE_MODO, modo)
  }, [modo])

  useEffect(() => {
    localStorage.setItem(CHAVE_SIDEBAR_RECOLHIDA, String(sidebarRecolhida))
  }, [sidebarRecolhida])

  useEffect(() => {
    const aoPressionarTecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        setSidebarRecolhida((atual) => !atual)
      }
    }
    window.addEventListener('keydown', aoPressionarTecla)
    return () => window.removeEventListener('keydown', aoPressionarTecla)
  }, [])

  useEffect(() => {
    let ativo = true

    Promise.allSettled([api.obterAcervo('portinari'), api.obterStatusModelos('portinari')]).then(
      ([resAcervo, resModelos]) => {
        if (!ativo) return
        if (resAcervo.status === 'fulfilled') {
          setAcervo(resAcervo.value)
          setApiOnline(true)
        }
        if (resModelos.status === 'fulfilled') {
          setStatusModelos(resModelos.value)
        }
      }
    )

    return () => {
      ativo = false
    }
  }, [])

  return (
    <PlataformaContext.Provider
      value={{
        modo,
        setModo,
        acervo,
        apiOnline,
        statusModelos,
        sidebarAberta,
        setSidebarAberta,
        sidebarRecolhida,
        setSidebarRecolhida,
        alternarSidebarRecolhida,
      }}
    >
      {children}
    </PlataformaContext.Provider>
  )
}

export function usePlataforma(): PlataformaState {
  const ctx = useContext(PlataformaContext)
  if (!ctx) throw new Error('usePlataforma precisa estar dentro de PlataformaProvider')
  return ctx
}
