export interface FaixaCromaticaInfo {
  id: string
  rotulo: string
  hex: string
}

export const FAIXAS_COR: FaixaCromaticaInfo[] = [
  { id: 'preto', rotulo: 'Preto', hex: '#1c1917' },
  { id: 'cinza', rotulo: 'Cinza', hex: '#78716c' },
  { id: 'branco', rotulo: 'Branco', hex: '#f5f5f4' },
  { id: 'marrom', rotulo: 'Marrom', hex: '#78350f' },
  { id: 'bege_ocre', rotulo: 'Bege / Ocre', hex: '#c29b61' },
  { id: 'vermelho', rotulo: 'Vermelho', hex: '#b91c1c' },
  { id: 'laranja', rotulo: 'Laranja', hex: '#c2590a' },
  { id: 'amarelo', rotulo: 'Amarelo', hex: '#eab308' },
  { id: 'verde', rotulo: 'Verde', hex: '#15803d' },
  { id: 'azul', rotulo: 'Azul', hex: '#1d4ed8' },
  { id: 'violeta', rotulo: 'Violeta', hex: '#6d28d9' },
]

export function rotuloFaixa(id?: string): string {
  if (!id) return 'Indefinida'
  return FAIXAS_COR.find((f) => f.id === id)?.rotulo ?? id
}
