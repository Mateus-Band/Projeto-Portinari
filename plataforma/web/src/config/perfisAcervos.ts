import type { ResumoAcervo } from '../api/types'

export interface SegmentoCromatico {
  chave: string
  corHex: string
  peso: number
  rotulo: string
}

export interface DecadaCromaticaPerfil {
  decada: string
  segmentos: SegmentoCromatico[]
}

export interface ObraDestaque {
  id: string
  titulo: string
  ano: number
  tecnica: string
}

export interface EstudoGenericoDestaque {
  id: string
  titulo: string
  ano: number
  tecnica: string
  variante: 'campos' | 'atelier' | 'camadas'
  cores: { hex: string; proporcao: number; rotulo: string }[]
}

export type PranchaPerfil =
  | { tipo: 'api-obras'; obras: ObraDestaque[] }
  | { tipo: 'demonstracao-generica'; estudos: EstudoGenericoDestaque[] }

export interface PerfilEditorialAcervo {
  temaId: 'portinari' | 'artista-2'
  sigla: string
  amostraPaleta: [string, string]
  usaMarcaPortinari: boolean
  usaFundoPortinari: boolean
  chapeuExtra?: string
  tituloHero: string
  subtituloExplorador: string
  subtituloEstudio: string
  curadoria: {
    chapeu: string
    titulo: string
    paragrafos: [string, string]
  }
  rotuloFaixaDecadas: string
  decadas: DecadaCromaticaPerfil[]
  prancha: PranchaPerfil
}

export const ACERVO_ARTISTA_2: ResumoAcervo = {
  id: 'artista-2',
  nome: 'Artista 2',
  periodo: '1920 - 1988',
  descricao: 'Acervo demonstrativo genérico para comparação multi-autor.',
  poemas: 42,
  correspondencias: 860,
  paginasOcr: 1240,
  obras: 318,
}

export function ehAcervoDemonstrativo(id: string): boolean {
  return id === ACERVO_ARTISTA_2.id
}

const OBRAS_DESTAQUE_PORTINARI: ObraDestaque[] = [
  { id: '16371', titulo: 'Café', ano: 1935, tecnica: 'Óleo sobre tela' },
  { id: '16726', titulo: 'Retirantes', ano: 1945, tecnica: 'Óleo sobre tela' },
  { id: '14686', titulo: 'Autorretrato', ano: 1957, tecnica: 'Óleo sobre tela' },
  { id: '16287', titulo: 'Meninos Soltando Pipas', ano: 1959, tecnica: 'Óleo sobre tela' },
]

const DECADAS_FALLBACK_PORTINARI: DecadaCromaticaPerfil[] = [
  {
    decada: '1920',
    segmentos: [
      { chave: 'marrom', corHex: '#78350f', peso: 42, rotulo: 'Marrom' },
      { chave: 'bege_ocre', corHex: '#c29b61', peso: 30, rotulo: 'Bege / Ocre' },
      { chave: 'cinza', corHex: '#78716c', peso: 16, rotulo: 'Cinza' },
      { chave: 'preto', corHex: '#1c1917', peso: 12, rotulo: 'Preto' },
    ],
  },
  {
    decada: '1930',
    segmentos: [
      { chave: 'marrom', corHex: '#78350f', peso: 38, rotulo: 'Marrom' },
      { chave: 'bege_ocre', corHex: '#c29b61', peso: 34, rotulo: 'Bege / Ocre' },
      { chave: 'laranja', corHex: '#c2590a', peso: 16, rotulo: 'Laranja' },
      { chave: 'azul', corHex: '#1d4ed8', peso: 12, rotulo: 'Azul' },
    ],
  },
  {
    decada: '1940',
    segmentos: [
      { chave: 'cinza', corHex: '#78716c', peso: 34, rotulo: 'Cinza' },
      { chave: 'marrom', corHex: '#78350f', peso: 28, rotulo: 'Marrom' },
      { chave: 'azul', corHex: '#1d4ed8', peso: 22, rotulo: 'Azul' },
      { chave: 'bege_ocre', corHex: '#c29b61', peso: 16, rotulo: 'Bege / Ocre' },
    ],
  },
  {
    decada: '1950',
    segmentos: [
      { chave: 'azul', corHex: '#1d4ed8', peso: 30, rotulo: 'Azul' },
      { chave: 'bege_ocre', corHex: '#c29b61', peso: 28, rotulo: 'Bege / Ocre' },
      { chave: 'laranja', corHex: '#c2590a', peso: 22, rotulo: 'Laranja' },
      { chave: 'verde', corHex: '#15803d', peso: 20, rotulo: 'Verde' },
    ],
  },
  {
    decada: '1960',
    segmentos: [
      { chave: 'bege_ocre', corHex: '#c29b61', peso: 34, rotulo: 'Bege / Ocre' },
      { chave: 'azul', corHex: '#1d4ed8', peso: 28, rotulo: 'Azul' },
      { chave: 'verde', corHex: '#15803d', peso: 20, rotulo: 'Verde' },
      { chave: 'marrom', corHex: '#78350f', peso: 18, rotulo: 'Marrom' },
    ],
  },
]

const ESTUDOS_ARTISTA_2: EstudoGenericoDestaque[] = [
  {
    id: 'estudo-1',
    titulo: 'Estudo Cromático I',
    ano: 1938,
    tecnica: 'Guache sobre papel',
    variante: 'campos',
    cores: [
      { hex: '#146b5c', proporcao: 0.38, rotulo: 'Esmeralda' },
      { hex: '#b08946', proporcao: 0.28, rotulo: 'Ocre' },
      { hex: '#d7dfd6', proporcao: 0.2, rotulo: 'Pedra mineral' },
      { hex: '#213a30', proporcao: 0.14, rotulo: 'Verde-musgo' },
    ],
  },
  {
    id: 'estudo-2',
    titulo: 'Composição de Ateliê II',
    ano: 1954,
    tecnica: 'Técnica mista',
    variante: 'atelier',
    cores: [
      { hex: '#9e2a47', proporcao: 0.36, rotulo: 'Borgonha' },
      { hex: '#334155', proporcao: 0.26, rotulo: 'Grafite' },
      { hex: '#d7dfd6', proporcao: 0.22, rotulo: 'Pedra mineral' },
      { hex: '#b08946', proporcao: 0.16, rotulo: 'Ocre' },
    ],
  },
  {
    id: 'estudo-3',
    titulo: 'Paisagem em Camadas III',
    ano: 1971,
    tecnica: 'Acrílica sobre tela',
    variante: 'camadas',
    cores: [
      { hex: '#213a30', proporcao: 0.34, rotulo: 'Verde-musgo' },
      { hex: '#146b5c', proporcao: 0.3, rotulo: 'Esmeralda' },
      { hex: '#d7dfd6', proporcao: 0.2, rotulo: 'Pedra mineral' },
      { hex: '#9e2a47', proporcao: 0.16, rotulo: 'Borgonha' },
    ],
  },
]

const DECADAS_ARTISTA_2: DecadaCromaticaPerfil[] = [
  {
    decada: '1930',
    segmentos: [
      { chave: 'grafite', corHex: '#334155', peso: 38, rotulo: 'Grafite' },
      { chave: 'pedra', corHex: '#d7dfd6', peso: 30, rotulo: 'Pedra mineral' },
      { chave: 'esmeralda', corHex: '#146b5c', peso: 20, rotulo: 'Esmeralda' },
      { chave: 'ocre', corHex: '#b08946', peso: 12, rotulo: 'Ocre' },
    ],
  },
  {
    decada: '1940',
    segmentos: [
      { chave: 'esmeralda', corHex: '#146b5c', peso: 36, rotulo: 'Esmeralda' },
      { chave: 'ocre', corHex: '#b08946', peso: 28, rotulo: 'Ocre' },
      { chave: 'pedra', corHex: '#d7dfd6', peso: 22, rotulo: 'Pedra mineral' },
      { chave: 'borgonha', corHex: '#9e2a47', peso: 14, rotulo: 'Borgonha' },
    ],
  },
  {
    decada: '1950',
    segmentos: [
      { chave: 'borgonha', corHex: '#9e2a47', peso: 34, rotulo: 'Borgonha' },
      { chave: 'grafite', corHex: '#334155', peso: 28, rotulo: 'Grafite' },
      { chave: 'pedra', corHex: '#d7dfd6', peso: 22, rotulo: 'Pedra mineral' },
      { chave: 'ocre', corHex: '#b08946', peso: 16, rotulo: 'Ocre' },
    ],
  },
  {
    decada: '1960',
    segmentos: [
      { chave: 'ocre', corHex: '#b08946', peso: 32, rotulo: 'Ocre' },
      { chave: 'musgo', corHex: '#213a30', peso: 28, rotulo: 'Verde-musgo' },
      { chave: 'esmeralda', corHex: '#146b5c', peso: 24, rotulo: 'Esmeralda' },
      { chave: 'pedra', corHex: '#d7dfd6', peso: 16, rotulo: 'Pedra mineral' },
    ],
  },
  {
    decada: '1970',
    segmentos: [
      { chave: 'musgo', corHex: '#213a30', peso: 36, rotulo: 'Verde-musgo' },
      { chave: 'esmeralda', corHex: '#146b5c', peso: 28, rotulo: 'Esmeralda' },
      { chave: 'pedra', corHex: '#d7dfd6', peso: 20, rotulo: 'Pedra mineral' },
      { chave: 'borgonha', corHex: '#9e2a47', peso: 16, rotulo: 'Borgonha' },
    ],
  },
]

function siglaDoAcervo(acervo: ResumoAcervo): string {
  if (acervo.id === 'portinari') return 'CP'
  if (acervo.id === ACERVO_ARTISTA_2.id) return 'A2'
  return acervo.nome.slice(0, 2).toUpperCase()
}

export function obterPerfilEditorial(acervo: ResumoAcervo): PerfilEditorialAcervo {
  if (acervo.id === 'portinari') {
    return {
      temaId: 'portinari',
      sigla: 'CP',
      amostraPaleta: ['#1a6fb5', '#c2590a'],
      usaMarcaPortinari: true,
      usaFundoPortinari: true,
      tituloHero: 'A palavra, a carta e a cor em um só arquivo',
      subtituloExplorador:
        'Explore os poemas, as correspondências e as paletas cromáticas de Cândido Portinari em uma leitura integrada entre verso, documento e pintura.',
      subtituloEstudio:
        'Investigue métricas lexicais, redes de correspondência e extração cromática sobre o acervo digitalizado, sem linha de comando.',
      curadoria: {
        chapeu: 'Curadoria e método',
        titulo: 'Humanidades digitais sem código',
        paragrafos: [
          'Cândido Portinari deixou mais do que telas monumentais. Ao longo de quatro décadas, o pintor manteve correspondência intensa com intelectuais e familiares e escreveu mais de uma centena de poemas em diálogos constantes com sua própria pintura.',
          'Esta plataforma reúne esses três corpos documentais em uma mesma mesa de leitura. No Modo Explorador, o percurso privilegia versos, manuscritos e obras relacionadas. No Modo Estúdio, pesquisadores inspecionam métricas lexicais, grafos epistolares e paletas cromáticas extraídas de forma reproduzível.',
        ],
      },
      rotuloFaixaDecadas: 'Paleta por década (1920s a 1960s)',
      decadas: DECADAS_FALLBACK_PORTINARI,
      prancha: {
        tipo: 'api-obras',
        obras: OBRAS_DESTAQUE_PORTINARI,
      },
    }
  }

  return {
    temaId: 'artista-2',
    sigla: siglaDoAcervo(acervo),
    amostraPaleta: ['#146b5c', '#9e2a47'],
    usaMarcaPortinari: false,
    usaFundoPortinari: false,
    chapeuExtra: ehAcervoDemonstrativo(acervo.id) ? 'Prévia demonstrativa' : undefined,
    tituloHero: 'Cadernos, cartas e pigmentos sob uma mesma leitura',
    subtituloExplorador: `Navegue pelos escritos, correspondências e séries pictóricas de ${acervo.nome} para comparar como texto, documento e cor dialogam na mesma interface.`,
    subtituloEstudio:
      'Avalie a estrutura adaptativa do painel para métricas lexicais, redes epistolares e paletas cromáticas em um segundo acervo autoral.',
    curadoria: {
      chapeu: 'Arquitetura multi-autor',
      titulo: 'Mesma plataforma, outro catálogo',
      paragrafos: [
        'Este perfil demonstrativo ilustra como a plataforma separa o conteúdo autoral da estrutura editorial. Ao trocar de acervo na barra lateral, a paleta de toda a interface, a marca, a galeria em destaque e os totais documentais mudam em conjunto, sem alterações na API.',
        'Os módulos de leitura e análise preservam as mesmas convenções de navegação entre Modo Explorador e Modo Estúdio, facilitando a comparação visual antes da entrada de novos arquivos literários, epistolares e plásticos.',
      ],
    },
    rotuloFaixaDecadas: 'Paleta por década (1930s a 1970s)',
    decadas: DECADAS_ARTISTA_2,
    prancha: {
      tipo: 'demonstracao-generica',
      estudos: ESTUDOS_ARTISTA_2,
    },
  }
}
