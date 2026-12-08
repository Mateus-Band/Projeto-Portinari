import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  api,
  definirTokenSessao,
  ErroApi,
  obterTokenSessao,
  resetarFonteDados,
  usandoVitrineEstatica,
} from '../api/client'
import type { ResumoAcervo, StatusModelosResponse } from '../api/types'
import { ACERVO_ARTISTA_2, ehAcervoDemonstrativo, obterPerfilEditorial } from '../config/perfisAcervos'

export type Modo = 'explorador' | 'estudio'
export type Acervo = ResumoAcervo

export const ACERVO_PORTINARI: Acervo = {
  id: 'portinari',
  nome: 'Candido Portinari',
  periodo: '1903 - 1962',
  poemas: 111,
  correspondencias: 4147,
  paginasOcr: 3809,
  obras: 1826,
}

interface PlataformaState {
  modo: Modo
  setModo: (modo: Modo) => void
  acervos: Acervo[]
  acervo: Acervo
  selecionarAcervo: (id: string) => void
  apiOnline: boolean
  modoVitrine: boolean
  erroAuth: boolean
  carregandoConexao: boolean
  statusModelos: StatusModelosResponse | null
  tokenAtivo: boolean
  dialogoTokenAberto: boolean
  setDialogoTokenAberto: (aberto: boolean) => void
  atualizarTokenSessao: (token: string | null) => Promise<void>
  recarregarConexao: () => Promise<void>
  sidebarAberta: boolean
  setSidebarAberta: (aberta: boolean) => void
  sidebarRecolhida: boolean
  setSidebarRecolhida: (recolhida: boolean) => void
  alternarSidebarRecolhida: () => void
}

const ACERVOS_INICIAIS: Acervo[] = [ACERVO_PORTINARI, ACERVO_ARTISTA_2]

function mesclarAcervosComDemo(lista: Acervo[]): Acervo[] {
  if (lista.some((item) => item.id === ACERVO_ARTISTA_2.id)) {
    return lista
  }
  return [...lista, ACERVO_ARTISTA_2]
}

const PlataformaContext = createContext<PlataformaState | null>(null)

const CHAVE_MODO = 'plataforma.modo'
const CHAVE_SIDEBAR_RECOLHIDA = 'plataforma.sidebarRecolhida'
const CHAVE_ACERVO = 'plataforma.acervoId'

function modoInicial(): Modo {
  const salvo = localStorage.getItem(CHAVE_MODO)
  return salvo === 'estudio' ? 'estudio' : 'explorador'
}

function sidebarRecolhidaInicial(): boolean {
  return localStorage.getItem(CHAVE_SIDEBAR_RECOLHIDA) === 'true'
}

function acervoIdInicial(): string {
  return localStorage.getItem(CHAVE_ACERVO)?.trim() || ACERVO_PORTINARI.id
}

function acervoInicial(): Acervo {
  const salvoId = acervoIdInicial()
  return ACERVOS_INICIAIS.find((item) => item.id === salvoId) ?? ACERVO_PORTINARI
}

export function PlataformaProvider({ children }: { children: ReactNode }) {
  const [modo, setModo] = useState<Modo>(modoInicial)
  const [acervos, setAcervos] = useState<Acervo[]>(ACERVOS_INICIAIS)
  const [acervo, setAcervo] = useState<Acervo>(acervoInicial)
  const [apiOnline, setApiOnline] = useState(false)
  const [modoVitrine, setModoVitrine] = useState(false)
  const [erroAuth, setErroAuth] = useState(false)
  const [carregandoConexao, setCarregandoConexao] = useState(true)
  const [statusModelos, setStatusModelos] = useState<StatusModelosResponse | null>(null)
  const [tokenAtivo, setTokenAtivo] = useState<boolean>(() => Boolean(obterTokenSessao()))
  const [dialogoTokenAberto, setDialogoTokenAberto] = useState(false)
  const [sidebarAberta, setSidebarAberta] = useState(false)
  const [sidebarRecolhida, setSidebarRecolhida] = useState<boolean>(sidebarRecolhidaInicial)

  const acervoAlvoRef = useRef<string>(acervoIdInicial())
  const requisicaoSeqRef = useRef(0)

  const alternarSidebarRecolhida = useCallback(() => {
    setSidebarRecolhida((atual) => !atual)
  }, [])

  useEffect(() => {
    localStorage.setItem(CHAVE_MODO, modo)
  }, [modo])

  useEffect(() => {
    document.documentElement.dataset.temaAcervo = obterPerfilEditorial(acervo).temaId
  }, [acervo])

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

  const recarregarConexao = useCallback(async () => {
    resetarFonteDados()
    const seq = ++requisicaoSeqRef.current
    const alvoId = acervoAlvoRef.current
    setCarregandoConexao(true)

    try {
      const lista = await api.listarAcervos()
      if (seq !== requisicaoSeqRef.current) return

      const listaEfetiva = mesclarAcervosComDemo(lista.length > 0 ? lista : [ACERVO_PORTINARI])
      setAcervos(listaEfetiva)
      const selecionado = listaEfetiva.find((item) => item.id === alvoId) ?? listaEfetiva[0]
      setAcervo(selecionado)
      acervoAlvoRef.current = selecionado.id
      localStorage.setItem(CHAVE_ACERVO, selecionado.id)

      const emVitrine = usandoVitrineEstatica()
      setModoVitrine(emVitrine)
      setApiOnline(!emVitrine)
      setErroAuth(false)

      if (ehAcervoDemonstrativo(selecionado.id)) {
        setStatusModelos(null)
      } else {
        try {
          const modelos = await api.obterStatusModelos(selecionado.id)
          if (seq !== requisicaoSeqRef.current) return
          setStatusModelos(modelos)
        } catch {
          if (seq !== requisicaoSeqRef.current) return
          setStatusModelos(null)
        }
      }
    } catch (erro) {
      if (seq !== requisicaoSeqRef.current) return
      setModoVitrine(false)
      if (erro instanceof ErroApi && (erro.status === 401 || erro.status === 403)) {
        setApiOnline(true)
        setErroAuth(true)
        setStatusModelos(null)
      } else {
        setApiOnline(false)
        setErroAuth(false)
      }
    } finally {
      if (seq === requisicaoSeqRef.current) {
        setCarregandoConexao(false)
      }
    }
  }, [])

  const selecionarAcervo = useCallback(
    (id: string) => {
      acervoAlvoRef.current = id
      localStorage.setItem(CHAVE_ACERVO, id)
      const existente = acervos.find((item) => item.id === id)
      if (existente) {
        setAcervo(existente)
      }
      if (ehAcervoDemonstrativo(id)) {
        setStatusModelos(null)
        return
      }
      void recarregarConexao()
    },
    [acervos, recarregarConexao]
  )

  const atualizarTokenSessao = useCallback(
    async (token: string | null) => {
      definirTokenSessao(token)
      setTokenAtivo(Boolean(obterTokenSessao()))
      await recarregarConexao()
    },
    [recarregarConexao]
  )

  useEffect(() => {
    void recarregarConexao()
  }, [recarregarConexao])

  return (
    <PlataformaContext.Provider
      value={{
        modo,
        setModo,
        acervos,
        acervo,
        selecionarAcervo,
        apiOnline,
        modoVitrine,
        erroAuth,
        carregandoConexao,
        statusModelos,
        tokenAtivo,
        dialogoTokenAberto,
        setDialogoTokenAberto,
        atualizarTokenSessao,
        recarregarConexao,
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
