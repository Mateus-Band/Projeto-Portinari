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
  modelo: 'lexico' | 'spacy' | 'stanza' | 'udpipe2'
  contexto: 'poema' | 'verso' | 'token'
  sem_stopwords: boolean
  normalizar_maiusculas?: boolean
  texto?: string
  limite_poemas?: number
}

export interface PalavraFrequencia {
  palavra: string
  freq: number
  df: number
  rank: number
}

export interface ExecutarPoemasEstudioResponse {
  status: 'concluido'
  modelo: string
  contexto: 'poema' | 'verso' | 'token'
  sem_stopwords: boolean
  normalizar_maiusculas: boolean
  n_poemas_analisados: number
  n_unidades: number
  n_tokens: number
  n_tipos: number
  ttr: number
  hapax: number
  top_palavras: PalavraFrequencia[]
}

export interface PoemaResumo {
  id: string
  pagina?: number | null
  titulo?: string | null
  ano?: string | null
  ano_poema?: string | null
  local_poema?: string | null
  tem_obra_associada: boolean
  trecho: string
}

export interface PoemaDetalhe {
  id: string
  pagina?: number | null
  estrofes: string
  versos: string[]
  titulo?: string | null
  ano?: string | null
  tecnica?: string | null
  local?: string | null
  dimensoes?: string | null
  colecao?: string | null
  local_poema?: string | null
  dia_poema?: string | null
  mes_poema?: string | null
  ano_poema?: string | null
  tem_obra_associada: boolean
  tem_imagem_obra?: boolean
}

export interface PoemasPaginadosResponse {
  total: number
  pagina: number
  limite: number
  itens: PoemaResumo[]
}

export interface FiltroPoemas {
  pagina?: number
  limite?: number
  busca?: string
  ano?: string
  com_obra?: boolean
}

export interface LexicoResponse {
  n_poemas: number
  n_tokens_total: number
  n_tipos: number
  ttr_global: number
  hapax: number
  prop_hapax_vocabulario: number
  sem_stopwords: boolean
  top_palavras: PalavraFrequencia[]
  curva_zipf: PalavraFrequencia[]
}

export interface ClassePosItem {
  pos: string
  n_todas: number
  n_sem_stop: number
  prop_todas: float_or_number
  prop_sem_stop: float_or_number
}

type float_or_number = number

export interface TracoMorfologicoItem {
  traco: string
  n_todas: number
  n_sem_stop: number
  prop_palavras: number
}

export interface MorfologiaResponse {
  disponivel: boolean
  sem_stopwords: boolean
  classes_pos: ClassePosItem[]
  tracos: TracoMorfologicoItem[]
}

export interface MatrizConfusao {
  tp: number
  tn: number
  fp: number
  fn: number
}

export interface AvaliacaoClassificadorResponse {
  conjunto: 'teste' | 'validacao'
  disponivel: boolean
  total_amostras: number
  acuracia: number
  precisao: number
  revocacao: number
  f1: number
  matriz_confusao: MatrizConfusao
}

export interface ModuloMusicalizacao {
  id: string
  nome: string
  status: 'planejado' | 'ativo'
  descricao: string
  formatos_saida: string[]
}

export interface StatusMusicalizacaoResponse {
  acervo_id: string
  disponivel: boolean
  status: 'planejado' | 'parcial' | 'ativo'
  fontes_prontas: Record<string, boolean>
  modulos_planejados: ModuloMusicalizacao[]
  mensagem: string
}

export interface NoGrafo {
  id: string
  rotulo: string
  peso?: number | null
  grupo?: string | number | null
}

export interface ArestaGrafo {
  source: string
  target: string
  peso: number
}

export interface GrafoResponse {
  nos: NoGrafo[]
  arestas: ArestaGrafo[]
  caminho_dijkstra?: string[] | null
  custo_dijkstra?: number | null
}

export interface SerieGrafico {
  nome: string
  x: (string | number)[]
  y: number[]
  tipo?: 'bar' | 'bar-horizontal' | 'line' | 'scatter' | 'stacked-bar'
  cor?: string
  subtitulo?: string
}

export interface PredicaoBertimbauResponse {
  texto: string
  autor_portinari: boolean
  probabilidade_portinari: number
  disponivel: boolean
  mensagem?: string | null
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

export interface CartaResumo {
  id_doc: string
  pagina?: number | null
  remetente: string
  destinatario: string
  data: string
  ano?: number | null
  tipo_doc: string
  onomastico?: string | null
  memo_resumo: string
  tem_ocr: boolean
}

export interface CartasPaginadasResponse {
  total: number
  pagina: number
  limite: number
  itens: CartaResumo[]
}

export interface ContagemRotulo {
  rotulo: string
  quantidade: number
}

export interface SerieAnualItem {
  ano: number
  quantidade: number
}

export interface EstatisticasCartasResponse {
  total_cartas: number
  total_com_ano: number
  total_com_ocr: number
  serie_anual: SerieAnualItem[]
  por_tipo: ContagemRotulo[]
  top_remetentes: ContagemRotulo[]
  top_destinatarios: ContagemRotulo[]
}

export interface InspecaoCartaOcr {
  id_doc: string
  remetente: string
  destinatario: string
  data: string
  tipo_doc?: string
  resumo: string
  texto_diplomatico: string
  texto_normalizado: string
  paginas_imagens: string[]
  ocr_disponivel?: boolean
  fonte_ocr?: 'alinhado' | 'normalizado' | 'nenhum'
  idioma?: string | null
  tipo_escrita?: string | null
  pessoas_citadas?: string[]
  locais_citados?: string[]
  obras_citadas?: string[]
}

export interface FiltroObras {
  decada?: string
  tecnica?: string
  tema?: string
  cor?: string
  busca?: string
  pagina?: number
  limite?: number
}

export interface CorDominante {
  hex: string
  rgb: [number, number, number]
  proporcao: number
  nome_faixa?: string
}

export interface ObraResumo {
  id: string
  titulo: string
  codigo_fco?: string | null
  numero_cr?: string | null
  ano?: number | null
  decada?: string | null
  tipo_obra?: string | null
  tecnica?: string | null
  suporte?: string | null
  temas: string[]
  cor_predominante?: CorDominante | null
  tem_imagem: boolean
}

export interface ObraDetalhe extends ObraResumo {
  data_texto?: string | null
  descricao_resumida?: string | null
  descricao_completa?: string | null
  local_producao?: string | null
  autoria?: string | null
  dimensoes?: string | null
  altura?: number | null
  largura?: number | null
  pessoas_retratadas: string[]
  cores: CorDominante[]
}

export interface ObrasPaginadasResponse {
  total: number
  pagina: number
  limite: number
  itens: ObraResumo[]
}

export interface FaixaCromaticaResumo {
  faixa: string
  hex_representativo: string
  quantidade_obras: int_or_number
  proporcao_media: number
}

type int_or_number = number

export interface PaletaDecadaItem {
  decada: string
  total_obras: number
  faixas: FaixaCromaticaResumo[]
}

export interface PaletasObrasResponse {
  total_obras_com_cor: number
  global_faixas: FaixaCromaticaResumo[]
  por_decada: PaletaDecadaItem[]
}

export interface ExtracaoPaletaResponse {
  metodo: 'kmeans' | 'meanshift' | 'hsv'
  cores: CorDominante[]
  largura_original: number
  altura_original: number
  n_pixels_amostrados: number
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
