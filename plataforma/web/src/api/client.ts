import type {
  AvaliacaoClassificadorResponse,
  CartasPaginadasResponse,
  EstatisticasCartasResponse,
  ExecutarPoemasEstudioResponse,
  ExtracaoPaletaResponse,
  FiltroCartas,
  FiltroObras,
  FiltroPoemas,
  GrafoResponse,
  HealthResponse,
  InspecaoCartaOcr,
  LexicoResponse,
  MorfologiaResponse,
  ObraDetalhe,
  ObrasPaginadasResponse,
  PaletasObrasResponse,
  ParametrosPoemasEstudio,
  PoemaDetalhe,
  PoemasPaginadosResponse,
  PredicaoBertimbauResponse,
  ResumoAcervo,
  StatusModelosResponse,
  StatusMusicalizacaoResponse,
} from './types'

const ORIGEM_API = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(/\/$/, '')
export const API_BASE = `${ORIGEM_API}/api/v1`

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

export class ErroApi extends Error {
  status: number
  detalhe?: string

  constructor(mensagem: string, status: number, detalhe?: string) {
    super(mensagem)
    this.name = 'ErroApi'
    this.status = status
    this.detalhe = detalhe
  }
}

export interface ImagemObjeto {
  url: string
  revogar: () => void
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
  health: () => requisitarJson<HealthResponse>('/health', undefined, 2500),

  listarAcervos: () => requisitarJson<ResumoAcervo[]>('/acervos', undefined, 3000),

  obterAcervo: (id: string) =>
    requisitarJson<ResumoAcervo>(`/acervos/${encodeURIComponent(id)}`, undefined, 2500),

  obterStatusModelos: (id: string) =>
    requisitarJson<StatusModelosResponse>(
      `/acervos/${encodeURIComponent(id)}/status-modelos`,
      undefined,
      2500
    ),

  listarPoemas: (id: string, filtros?: FiltroPoemas) =>
    requisitarJson<PoemasPaginadosResponse>(
      `/acervos/${encodeURIComponent(id)}/poemas${montarQuery({
        pagina: filtros?.pagina,
        limite: filtros?.limite,
        busca: filtros?.busca,
        ano: filtros?.ano,
        com_obra: filtros?.com_obra,
      })}`
    ),

  obterPoema: (id: string, poemaId: string) =>
    requisitarJson<PoemaDetalhe>(
      `/acervos/${encodeURIComponent(id)}/poemas/${encodeURIComponent(poemaId)}`
    ),

  carregarImagemPoema: (id: string, poemaId: string) =>
    requisitarImagemObjeto(
      `/acervos/${encodeURIComponent(id)}/poemas/${encodeURIComponent(poemaId)}/imagem`
    ),

  obterLexicoPoemas: (id: string, params?: { sem_stopwords?: boolean; top_n?: number }) =>
    requisitarJson<LexicoResponse>(
      `/acervos/${encodeURIComponent(id)}/poemas/lexico${montarQuery({
        sem_stopwords: params?.sem_stopwords,
        top_n: params?.top_n,
      })}`
    ),

  obterMorfologiaPoemas: (id: string, params?: { sem_stopwords?: boolean; top_tracos?: number }) =>
    requisitarJson<MorfologiaResponse>(
      `/acervos/${encodeURIComponent(id)}/poemas/morfologia${montarQuery({
        sem_stopwords: params?.sem_stopwords,
        top_tracos: params?.top_tracos,
      })}`
    ),

  obterGrafoPoemas: (
    id: string,
    params?: { origem?: string; destino?: string; raiz?: string; peso_min?: number; max_nos?: number }
  ) =>
    requisitarJson<GrafoResponse>(
      `/acervos/${encodeURIComponent(id)}/poemas/grafo${montarQuery({
        origem: params?.origem,
        destino: params?.destino,
        raiz: params?.raiz,
        peso_min: params?.peso_min,
        max_nos: params?.max_nos,
      })}`
    ),

  obterAvaliacaoClassificador: (id: string, conjunto: 'teste' | 'validacao' = 'teste') =>
    requisitarJson<AvaliacaoClassificadorResponse>(
      `/acervos/${encodeURIComponent(id)}/poemas/classificador/avaliacao${montarQuery({ conjunto })}`
    ),

  predizerBertimbau: (id: string, texto: string) =>
    requisitarJson<PredicaoBertimbauResponse>(
      `/acervos/${encodeURIComponent(id)}/poemas/classificador/predizer`,
      { method: 'POST', body: JSON.stringify({ texto }) }
    ),

  executarPipelinePoemas: (id: string, payload: ParametrosPoemasEstudio) =>
    requisitarJson<ExecutarPoemasEstudioResponse>(
      `/acervos/${encodeURIComponent(id)}/estudio/poemas/executar`,
      { method: 'POST', body: JSON.stringify(payload) },
      30000
    ),

  listarCartas: (id: string, filtros?: FiltroCartas) =>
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

  obterEstatisticasCartas: (id: string) =>
    requisitarJson<EstatisticasCartasResponse>(`/acervos/${encodeURIComponent(id)}/cartas/estatisticas`),

  obterRedeCartas: (id: string, params?: { peso_min?: number; max_nos?: number }) =>
    requisitarJson<GrafoResponse>(
      `/acervos/${encodeURIComponent(id)}/cartas/rede${montarQuery({
        peso_min: params?.peso_min,
        max_nos: params?.max_nos,
      })}`
    ),

  obterOcrCarta: (id: string, idDoc: string) =>
    requisitarJson<InspecaoCartaOcr>(
      `/acervos/${encodeURIComponent(id)}/cartas/${encodeURIComponent(idDoc)}/ocr`
    ),

  carregarImagemCarta: (id: string, idDoc: string, arquivo: string) =>
    requisitarImagemObjeto(
      `/acervos/${encodeURIComponent(id)}/cartas/${encodeURIComponent(idDoc)}/imagem/${encodeURIComponent(arquivo)}`
    ),

  listarObras: (id: string, filtros?: FiltroObras) =>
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

  obterPaletasObras: (id: string) =>
    requisitarJson<PaletasObrasResponse>(`/acervos/${encodeURIComponent(id)}/obras/paletas`),

  obterObra: (id: string, obraId: string) =>
    requisitarJson<ObraDetalhe>(`/acervos/${encodeURIComponent(id)}/obras/${encodeURIComponent(obraId)}`),

  carregarImagemObra: (id: string, obraId: string) =>
    requisitarImagemObjeto(`/acervos/${encodeURIComponent(id)}/obras/${encodeURIComponent(obraId)}/imagem`),

  extrairPaletaImagem: (
    id: string,
    arquivo: File,
    metodo: 'kmeans' | 'meanshift' | 'hsv' = 'kmeans',
    nCores?: number
  ) => {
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

  obterStatusMusicalizacao: (id: string) =>
    requisitarJson<StatusMusicalizacaoResponse>(
      `/acervos/${encodeURIComponent(id)}/musicalizacao/status`
    ),
}
