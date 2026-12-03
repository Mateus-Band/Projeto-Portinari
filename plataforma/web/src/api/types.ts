export interface HealthResponse {
  status: 'ok'
  versao: string
  ambiente: 'dev' | 'prod'
  dados_disponiveis: boolean
}

export interface ResumoAcervo {
  id: string
  nome: string
  periodo: string
  descricao?: string
  poemas: number
  correspondencias: number
  paginasOcr: number
  obras: number
}

export interface StatusModulo {
  nome: string
  disponivel: boolean
  modo: 'ativo' | 'opcional' | 'leitura'
  detalhe: string
}

export interface StatusModelosResponse {
  acervo_id: string
  bertimbau_pesos: boolean
  ocr_alinhado: boolean
  imagens_cartas: boolean
  imagens_obras: boolean
  modulos: StatusModulo[]
}

export interface ParametrosPoemasEstudio {
  modelo: 'spacy' | 'stanza' | 'udpipe2'
  contexto: 'poema' | 'verso' | 'token'
  sem_stopwords: boolean
  normalizar_maiusculas?: boolean
}

export interface NoGrafo {
  id: string
  rotulo: string
  peso?: number
  grupo?: string | number
}

export interface ArestaGrafo {
  source: string
  target: string
  peso: number
}

export interface GrafoResponse {
  nos: NoGrafo[]
  arestas: ArestaGrafo[]
  caminho_dijkstra?: string[]
  custo_dijkstra?: number
}

export interface SerieGrafico {
  nome: string
  x: (string | number)[]
  y: number[]
  tipo?: 'bar' | 'line' | 'scatter'
  cor?: string
}

export interface PredicaoBertimbauResponse {
  texto: string
  autor_portinari: boolean
  probabilidade_portinari: number
  disponivel: boolean
}

export interface FiltroCartas {
  remetente?: string
  destinatario?: string
  tipo?: string
  ano_inicio?: number
  ano_fim?: number
  busca?: string
  pagina?: number
  limite?: number
}

export interface InspecaoCartaOcr {
  id_doc: string
  remetente: string
  destinatario: string
  data: string
  resumo: string
  texto_diplomatico: string
  texto_normalizado: string
  paginas_imagens: string[]
}

export interface FiltroObras {
  decada?: string
  tecnica?: string
  tema?: string
  cor?: string
  pagina?: number
  limite?: number
}

export interface CorDominante {
  hex: string
  rgb: [number, number, number]
  proporcao: number
  nome_faixa?: string
}

export interface ExtracaoPaletaResponse {
  metodo: 'kmeans' | 'meanshift' | 'hsv'
  cores: CorDominante[]
}
