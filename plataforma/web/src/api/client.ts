import type {
  ExtracaoPaletaResponse,
  GrafoResponse,
  HealthResponse,
  InspecaoCartaOcr,
  ParametrosPoemasEstudio,
  PredicaoBertimbauResponse,
  ResumoAcervo,
  StatusModelosResponse,
} from './types'

const ORIGEM_API = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(/\/$/, '')
export const API_BASE = `${ORIGEM_API}/api/v1`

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

async function requisitarJson<T>(caminho: string, init?: RequestInit, timeoutMs = 8000): Promise<T> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)

  try {
    const resposta = await fetch(`${API_BASE}${caminho}`, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...init?.headers,
      },
    })

    if (!resposta.ok) {
      const texto = await resposta.text().catch(() => '')
      throw new ErroApi(`Falha HTTP ${resposta.status} em ${caminho}`, resposta.status, texto)
    }

    return (await resposta.json()) as T
  } finally {
    window.clearTimeout(timer)
  }
}

export const api = {
  health: () => requisitarJson<HealthResponse>('/health', undefined, 2500),

  listarAcervos: () => requisitarJson<ResumoAcervo[]>('/acervos'),

  obterAcervo: (id: string) =>
    requisitarJson<ResumoAcervo>(`/acervos/${encodeURIComponent(id)}`, undefined, 2500),

  obterStatusModelos: (id: string) =>
    requisitarJson<StatusModelosResponse>(
      `/acervos/${encodeURIComponent(id)}/status-modelos`,
      undefined,
      2500
    ),

  obterGrafoPoemas: (id: string, params?: { origem?: string; destino?: string; peso_min?: number }) => {
    const qs = new URLSearchParams()
    if (params?.origem) qs.set('origem', params.origem)
    if (params?.destino) qs.set('destino', params.destino)
    if (params?.peso_min !== undefined) qs.set('peso_min', String(params.peso_min))
    const sufixo = qs.toString() ? `?${qs.toString()}` : ''
    return requisitarJson<GrafoResponse>(`/acervos/${encodeURIComponent(id)}/poemas/grafo${sufixo}`)
  },

  executarPipelinePoemas: (id: string, payload: ParametrosPoemasEstudio) =>
    requisitarJson<{ status: string }>(
      `/acervos/${encodeURIComponent(id)}/estudio/poemas/executar`,
      { method: 'POST', body: JSON.stringify(payload) },
      30000
    ),

  predizerBertimbau: (id: string, texto: string) =>
    requisitarJson<PredicaoBertimbauResponse>(
      `/acervos/${encodeURIComponent(id)}/poemas/classificador/predizer`,
      { method: 'POST', body: JSON.stringify({ texto }) }
    ),

  obterRedeCartas: (id: string) =>
    requisitarJson<GrafoResponse>(`/acervos/${encodeURIComponent(id)}/cartas/rede`),

  obterOcrCarta: (id: string, idDoc: string) =>
    requisitarJson<InspecaoCartaOcr>(
      `/acervos/${encodeURIComponent(id)}/cartas/${encodeURIComponent(idDoc)}/ocr`
    ),

  urlImagemCarta: (id: string, idDoc: string, arquivo: string) =>
    `${API_BASE}/acervos/${encodeURIComponent(id)}/cartas/${encodeURIComponent(idDoc)}/imagem/${encodeURIComponent(arquivo)}`,

  urlImagemObra: (id: string, obraId: string) =>
    `${API_BASE}/acervos/${encodeURIComponent(id)}/obras/${encodeURIComponent(obraId)}/imagem`,

  extrairPaletaImagem: (
    id: string,
    arquivo: File,
    metodo: 'kmeans' | 'meanshift' | 'hsv' = 'kmeans'
  ) => {
    const form = new FormData()
    form.append('arquivo', arquivo)
    form.append('metodo', metodo)
    return requisitarJson<ExtracaoPaletaResponse>(
      `/acervos/${encodeURIComponent(id)}/estudio/cores/extrair`,
      { method: 'POST', body: form },
      30000
    )
  },
}
