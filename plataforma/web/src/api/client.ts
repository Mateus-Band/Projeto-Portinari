import {
  ErroApi,
  type AvaliacaoClassificadorResponse,
  type CartasPaginadasResponse,
  type EstatisticasCartasResponse,
  type ExecutarPoemasEstudioResponse,
  type ExtracaoPaletaResponse,
  type FiltroCartas,
  type FiltroObras,
  type FiltroPoemas,
  type GrafoResponse,
  type HealthResponse,
  type ImagemObjeto,
  type InspecaoCartaOcr,
  type LexicoResponse,
  type MorfologiaResponse,
  type ObraDetalhe,
  type ObrasPaginadasResponse,
  type PaletasObrasResponse,
  type ParametrosPoemasEstudio,
  type PoemaDetalhe,
  type PoemasPaginadosResponse,
  type PredicaoBertimbauResponse,
  type ResumoAcervo,
  type StatusModelosResponse,
  type StatusMusicalizacaoResponse,
} from './types'
import { vitrineApi } from './vitrineEstatica'

export { ErroApi, type ImagemObjeto }

const ORIGEM_API = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(/\/$/, '')
export const API_BASE = `${ORIGEM_API}/api/v1`

type FonteDados = 'api' | 'vitrine'
let fonteCache: FonteDados | null = null
let fonteEmCurso: Promise<FonteDados> | null = null

export function resetarFonteDados(): void {
  fonteCache = null
  fonteEmCurso = null
}

export function usandoVitrineEstatica(): boolean {
  return fonteCache === 'vitrine'
}

async function testarApiDisponivel(): Promise<boolean> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 1800)
  try {
    const resp = await fetch(`${API_BASE}/health`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
    if (!resp.ok) return false
    const tipo = (resp.headers.get('content-type') ?? '').toLowerCase()
    if (!tipo.includes('application/json')) return false
    const payload = (await resp.json().catch(() => null)) as { status?: unknown } | null
    return payload?.status === 'ok'
  } catch {
    return false
  } finally {
    window.clearTimeout(timer)
  }
}

async function testarVitrineDisponivel(): Promise<boolean> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 4000)
  try {
    const resp = await fetch(`${import.meta.env.BASE_URL}vitrine/portinari/indice.json`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
    if (!resp.ok) return false
    const tipo = (resp.headers.get('content-type') ?? '').toLowerCase()
    if (!tipo.includes('application/json')) return false
    const payload = (await resp.json().catch(() => null)) as Record<string, unknown> | null
    return Boolean(payload && typeof payload === 'object' && 'resumo' in payload)
  } catch {
    return false
  } finally {
    window.clearTimeout(timer)
  }
}

export async function resolverFonteDados(): Promise<FonteDados> {
  if (fonteCache !== null) return fonteCache
  if (fonteEmCurso !== null) return fonteEmCurso

  fonteEmCurso = (async (): Promise<FonteDados> => {
    if (await testarApiDisponivel()) {
      fonteCache = 'api'
      return 'api'
    }
    if (await testarVitrineDisponivel()) {
      fonteCache = 'vitrine'
      return 'vitrine'
    }
    fonteCache = 'api'
    return 'api'
  })().finally(() => {
    fonteEmCurso = null
  })

  return fonteEmCurso
}

async function despachar<T>(aoVivo: () => Promise<T>, estatico: () => Promise<T>): Promise<T> {
  return (await resolverFonteDados()) === 'vitrine' ? estatico() : aoVivo()
}

const CHAVE_TOKEN_SESSAO = 'plataforma.apiToken'
let tokenMemoria: string | null = null

function lerTokenArmazenado(): string | null {
  try {
    const salvo = window.sessionStorage.getItem(CHAVE_TOKEN_SESSAO)
    const limpo = salvo?.trim()
    return limpo ? limpo : null
  } catch {
    return null
  }
}

export function definirTokenSessao(token: string | null): void {
  const limpo = token?.trim() || null
  tokenMemoria = limpo
  try {
    if (limpo) {
      window.sessionStorage.setItem(CHAVE_TOKEN_SESSAO, limpo)
    } else {
      window.sessionStorage.removeItem(CHAVE_TOKEN_SESSAO)
    }
  } catch {
    // Segue apenas em memória quando o navegador bloquear sessionStorage
  }
}

export function obterTokenSessao(): string | null {
  if (tokenMemoria) return tokenMemoria
  const armazenado = lerTokenArmazenado()
  if (armazenado) tokenMemoria = armazenado
  return tokenMemoria
}

function cabecalhosAutenticacao(): Record<string, string> {
  const token = obterTokenSessao()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

function montarQuery(params?: Record<string, string | number | boolean | undefined>): string {
  if (!params) return ''
  const qs = new URLSearchParams()
  for (const [chave, valor] of Object.entries(params)) {
    if (valor === undefined || valor === '') continue
    qs.set(chave, String(valor))
  }
  const serializado = qs.toString()
  return serializado ? `?${serializado}` : ''
}

async function requisitarBruto(
  caminho: string,
  cabecalhosPadrao: Record<string, string>,
  init?: RequestInit,
  timeoutMs = 8000
): Promise<Response> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)

  try {
    const resposta = await fetch(`${API_BASE}${caminho}`, {
      ...init,
      signal: controller.signal,
      headers: {
        ...cabecalhosPadrao,
        ...cabecalhosAutenticacao(),
        ...init?.headers,
      },
    })

    if (!resposta.ok) {
      const texto = await resposta.text().catch(() => '')
      throw new ErroApi(`Falha HTTP ${resposta.status} em ${caminho}`, resposta.status, texto)
    }

    return resposta
  } finally {
    window.clearTimeout(timer)
  }
}

async function requisitarJson<T>(caminho: string, init?: RequestInit, timeoutMs = 8000): Promise<T> {
  const temJsonBody = init?.body !== undefined && !(init.body instanceof FormData)
  const cabecalhosPadrao: Record<string, string> = {
    Accept: 'application/json',
    ...(temJsonBody ? { 'Content-Type': 'application/json' } : {}),
  }
  const resposta = await requisitarBruto(caminho, cabecalhosPadrao, init, timeoutMs)
  return (await resposta.json()) as T
}

async function requisitarImagemObjeto(caminho: string, timeoutMs = 15000): Promise<ImagemObjeto> {
  const resposta = await requisitarBruto(caminho, { Accept: 'image/*' }, undefined, timeoutMs)
  const blob = await resposta.blob()
  const url = URL.createObjectURL(blob)
  return {
    url,
    revogar: () => URL.revokeObjectURL(url),
  }
}

export const api = {
  health: () =>
    despachar(
      () => requisitarJson<HealthResponse>('/health', undefined, 2500),
      () => vitrineApi.health()
    ),

  listarAcervos: () =>
    despachar(
      () => requisitarJson<ResumoAcervo[]>('/acervos', undefined, 3000),
      () => vitrineApi.listarAcervos()
    ),

  obterAcervo: (id: string) =>
    despachar(
      () => requisitarJson<ResumoAcervo>(`/acervos/${encodeURIComponent(id)}`, undefined, 2500),
      () => vitrineApi.obterAcervo(id)
    ),

  obterStatusModelos: (id: string) =>
    despachar(
      () =>
        requisitarJson<StatusModelosResponse>(
          `/acervos/${encodeURIComponent(id)}/status-modelos`,
          undefined,
          2500
        ),
      () => vitrineApi.obterStatusModelos(id)
    ),

  listarPoemas: (id: string, filtros?: FiltroPoemas) =>
    despachar(
      () =>
        requisitarJson<PoemasPaginadosResponse>(
          `/acervos/${encodeURIComponent(id)}/poemas${montarQuery({
            pagina: filtros?.pagina,
            limite: filtros?.limite,
            busca: filtros?.busca,
            ano: filtros?.ano,
            com_obra: filtros?.com_obra,
          })}`
        ),
      () => vitrineApi.listarPoemas(id, filtros)
    ),

  obterPoema: (id: string, poemaId: string) =>
    despachar(
      () =>
        requisitarJson<PoemaDetalhe>(
          `/acervos/${encodeURIComponent(id)}/poemas/${encodeURIComponent(poemaId)}`
        ),
      () => vitrineApi.obterPoema(id, poemaId)
    ),

  carregarImagemPoema: (id: string, poemaId: string) =>
    despachar(
      () =>
        requisitarImagemObjeto(
          `/acervos/${encodeURIComponent(id)}/poemas/${encodeURIComponent(poemaId)}/imagem`
        ),
      () => vitrineApi.carregarImagemPoema(id, poemaId)
    ),

  obterLexicoPoemas: (id: string, params?: { sem_stopwords?: boolean; top_n?: number }) =>
    despachar(
      () =>
        requisitarJson<LexicoResponse>(
          `/acervos/${encodeURIComponent(id)}/poemas/lexico${montarQuery({
            sem_stopwords: params?.sem_stopwords,
            top_n: params?.top_n,
          })}`
        ),
      () => vitrineApi.obterLexicoPoemas(id, params)
    ),

  obterMorfologiaPoemas: (id: string, params?: { sem_stopwords?: boolean; top_tracos?: number }) =>
    despachar(
      () =>
        requisitarJson<MorfologiaResponse>(
          `/acervos/${encodeURIComponent(id)}/poemas/morfologia${montarQuery({
            sem_stopwords: params?.sem_stopwords,
            top_tracos: params?.top_tracos,
          })}`
        ),
      () => vitrineApi.obterMorfologiaPoemas(id, params)
    ),

  obterGrafoPoemas: (
    id: string,
    params?: { origem?: string; destino?: string; raiz?: string; peso_min?: number; max_nos?: number }
  ) =>
    despachar(
      () =>
        requisitarJson<GrafoResponse>(
          `/acervos/${encodeURIComponent(id)}/poemas/grafo${montarQuery({
            origem: params?.origem,
            destino: params?.destino,
            raiz: params?.raiz,
            peso_min: params?.peso_min,
            max_nos: params?.max_nos,
          })}`
        ),
      () => vitrineApi.obterGrafoPoemas(id, params)
    ),

  obterAvaliacaoClassificador: (id: string, conjunto: 'teste' | 'validacao' = 'teste') =>
    despachar(
      () =>
        requisitarJson<AvaliacaoClassificadorResponse>(
          `/acervos/${encodeURIComponent(id)}/poemas/classificador/avaliacao${montarQuery({ conjunto })}`
        ),
      () => vitrineApi.obterAvaliacaoClassificador(id, conjunto)
    ),

  predizerBertimbau: (id: string, texto: string) =>
    despachar(
      () =>
        requisitarJson<PredicaoBertimbauResponse>(
          `/acervos/${encodeURIComponent(id)}/poemas/classificador/predizer`,
          { method: 'POST', body: JSON.stringify({ texto }) }
        ),
      () => vitrineApi.predizerBertimbau(id, texto)
    ),

  executarPipelinePoemas: (id: string, payload: ParametrosPoemasEstudio) =>
    despachar(
      () =>
        requisitarJson<ExecutarPoemasEstudioResponse>(
          `/acervos/${encodeURIComponent(id)}/estudio/poemas/executar`,
          { method: 'POST', body: JSON.stringify(payload) },
          30000
        ),
      () => vitrineApi.executarPipelinePoemas(id, payload)
    ),

  listarCartas: (id: string, filtros?: FiltroCartas) =>
    despachar(
      () =>
        requisitarJson<CartasPaginadasResponse>(
          `/acervos/${encodeURIComponent(id)}/cartas${montarQuery({
            pagina: filtros?.pagina,
            limite: filtros?.limite,
            remetente: filtros?.remetente,
            destinatario: filtros?.destinatario,
            tipo: filtros?.tipo,
            ano_inicio: filtros?.ano_inicio,
            ano_fim: filtros?.ano_fim,
            busca: filtros?.busca,
          })}`
        ),
      () => vitrineApi.listarCartas(id, filtros)
    ),

  obterEstatisticasCartas: (id: string) =>
    despachar(
      () =>
        requisitarJson<EstatisticasCartasResponse>(
          `/acervos/${encodeURIComponent(id)}/cartas/estatisticas`
        ),
      () => vitrineApi.obterEstatisticasCartas(id)
    ),

  obterRedeCartas: (id: string, params?: { peso_min?: number; max_nos?: number }) =>
    despachar(
      () =>
        requisitarJson<GrafoResponse>(
          `/acervos/${encodeURIComponent(id)}/cartas/rede${montarQuery({
            peso_min: params?.peso_min,
            max_nos: params?.max_nos,
          })}`
        ),
      () => vitrineApi.obterRedeCartas(id, params)
    ),

  obterOcrCarta: (id: string, idDoc: string) =>
    despachar(
      () =>
        requisitarJson<InspecaoCartaOcr>(
          `/acervos/${encodeURIComponent(id)}/cartas/${encodeURIComponent(idDoc)}/ocr`
        ),
      () => vitrineApi.obterOcrCarta(id, idDoc)
    ),

  carregarImagemCarta: (id: string, idDoc: string, arquivo: string) =>
    despachar(
      () =>
        requisitarImagemObjeto(
          `/acervos/${encodeURIComponent(id)}/cartas/${encodeURIComponent(idDoc)}/imagem/${encodeURIComponent(arquivo)}`
        ),
      () => vitrineApi.carregarImagemCarta(id, idDoc, arquivo)
    ),

  listarObras: (id: string, filtros?: FiltroObras) =>
    despachar(
      () =>
        requisitarJson<ObrasPaginadasResponse>(
          `/acervos/${encodeURIComponent(id)}/obras${montarQuery({
            pagina: filtros?.pagina,
            limite: filtros?.limite,
            decada: filtros?.decada,
            tecnica: filtros?.tecnica,
            tema: filtros?.tema,
            cor: filtros?.cor,
            busca: filtros?.busca,
          })}`
        ),
      () => vitrineApi.listarObras(id, filtros)
    ),

  obterPaletasObras: (id: string) =>
    despachar(
      () =>
        requisitarJson<PaletasObrasResponse>(`/acervos/${encodeURIComponent(id)}/obras/paletas`),
      () => vitrineApi.obterPaletasObras(id)
    ),

  obterObra: (id: string, obraId: string) =>
    despachar(
      () =>
        requisitarJson<ObraDetalhe>(
          `/acervos/${encodeURIComponent(id)}/obras/${encodeURIComponent(obraId)}`
        ),
      () => vitrineApi.obterObra(id, obraId)
    ),

  carregarImagemObra: (id: string, obraId: string) =>
    despachar(
      () =>
        requisitarImagemObjeto(
          `/acervos/${encodeURIComponent(id)}/obras/${encodeURIComponent(obraId)}/imagem`
        ),
      () => vitrineApi.carregarImagemObra(id, obraId)
    ),

  extrairPaletaImagem: (
    id: string,
    arquivo: File,
    metodo: 'kmeans' | 'meanshift' | 'hsv' = 'kmeans',
    nCores?: number
  ) =>
    despachar(
      () => {
        const form = new FormData()
        form.append('arquivo', arquivo)
        form.append('metodo', metodo)
        if (nCores !== undefined) form.append('n_cores', String(nCores))
        return requisitarJson<ExtracaoPaletaResponse>(
          `/acervos/${encodeURIComponent(id)}/estudio/cores/extrair`,
          { method: 'POST', body: form },
          30000
        )
      },
      () => vitrineApi.extrairPaletaImagem(id, arquivo, metodo, nCores)
    ),

  obterStatusMusicalizacao: (id: string) =>
    despachar(
      () =>
        requisitarJson<StatusMusicalizacaoResponse>(
          `/acervos/${encodeURIComponent(id)}/musicalizacao/status`
        ),
      () => vitrineApi.obterStatusMusicalizacao(id)
    ),
}
