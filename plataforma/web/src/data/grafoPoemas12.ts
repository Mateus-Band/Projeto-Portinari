export const PALAVRAS_PRE_SELECIONADAS = [
  'céu',
  'lua',
  'olhos',
  'vento',
  'sol',
  'terra',
  'casa',
  'noite',
  'mar',
  'povoado',
  'vi',
  'águas',
] as const

export type PalavraGrafo = (typeof PALAVRAS_PRE_SELECIONADAS)[number]

/** Número de poemas em que cada palavra ocorre (poemas_palavras.csv, filtrando stopwords_pt.txt). */
export const FREQUENCIA_POEMAS: Record<PalavraGrafo, number> = {
  céu: 27,
  lua: 27,
  olhos: 26,
  vento: 26,
  sol: 25,
  terra: 21,
  casa: 20,
  noite: 20,
  mar: 19,
  povoado: 19,
  vi: 18,
  águas: 18,
}

/** Matriz simétrica de coocorrência por poema (poemas_palavras.csv, sem stopwords). */
export const MATRIZ_COOCORRENCIA: Record<PalavraGrafo, Record<PalavraGrafo, number>> = {
  céu: { céu: 27, lua: 9, olhos: 6, vento: 5, sol: 3, terra: 6, casa: 7, noite: 6, mar: 6, povoado: 4, vi: 3, águas: 7 },
  lua: { céu: 9, lua: 27, olhos: 11, vento: 9, sol: 12, terra: 5, casa: 8, noite: 11, mar: 5, povoado: 4, vi: 6, águas: 6 },
  olhos: { céu: 6, lua: 11, olhos: 26, vento: 9, sol: 7, terra: 6, casa: 8, noite: 5, mar: 5, povoado: 6, vi: 3, águas: 5 },
  vento: { céu: 5, lua: 9, olhos: 9, vento: 26, sol: 5, terra: 5, casa: 5, noite: 7, mar: 3, povoado: 5, vi: 4, águas: 6 },
  sol: { céu: 3, lua: 12, olhos: 7, vento: 5, sol: 25, terra: 9, casa: 10, noite: 4, mar: 4, povoado: 3, vi: 7, águas: 6 },
  terra: { céu: 6, lua: 5, olhos: 6, vento: 5, sol: 9, terra: 21, casa: 4, noite: 3, mar: 5, povoado: 4, vi: 1, águas: 7 },
  casa: { céu: 7, lua: 8, olhos: 8, vento: 5, sol: 10, terra: 4, casa: 20, noite: 2, mar: 2, povoado: 5, vi: 5, águas: 2 },
  noite: { céu: 6, lua: 11, olhos: 5, vento: 7, sol: 4, terra: 3, casa: 2, noite: 20, mar: 3, povoado: 2, vi: 2, águas: 5 },
  mar: { céu: 6, lua: 5, olhos: 5, vento: 3, sol: 4, terra: 5, casa: 2, noite: 3, mar: 19, povoado: 3, vi: 6, águas: 8 },
  povoado: { céu: 4, lua: 4, olhos: 6, vento: 5, sol: 3, terra: 4, casa: 5, noite: 2, mar: 3, povoado: 19, vi: 4, águas: 3 },
  vi: { céu: 3, lua: 6, olhos: 3, vento: 4, sol: 7, terra: 1, casa: 5, noite: 2, mar: 6, povoado: 4, vi: 18, águas: 5 },
  águas: { céu: 7, lua: 6, olhos: 5, vento: 6, sol: 6, terra: 7, casa: 2, noite: 5, mar: 8, povoado: 3, vi: 5, águas: 18 },
}

export interface NoArvore {
  id: PalavraGrafo
  nivel: 0 | 1 | 2
  frequencia: number
  /** Posição normalizada X no canvas [0..1]. */
  x: number
  /** Posição normalizada Y no canvas [0..1]. */
  y: number
  coocorrenciaComRaiz: number
}

export interface ArestaArvore {
  origem: PalavraGrafo
  destino: PalavraGrafo
  peso: number
  nivelDestino: 1 | 2
}

export interface ArvoreCoocorrencia {
  raiz: PalavraGrafo
  hubPrincipal: PalavraGrafo
  nos: NoArvore[]
  arestas: ArestaArvore[]
}

function limitar(valor: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, valor))
}

function ordenarPorPesoEFrequencia(
  referencia: PalavraGrafo,
  lista: PalavraGrafo[]
): PalavraGrafo[] {
  return [...lista].sort((a, b) => {
    const diffPeso = MATRIZ_COOCORRENCIA[referencia][b] - MATRIZ_COOCORRENCIA[referencia][a]
    if (diffPeso !== 0) return diffPeso
    return FREQUENCIA_POEMAS[b] - FREQUENCIA_POEMAS[a]
  })
}

export function construirArvoreCoocorrencia(
  raiz: PalavraGrafo,
  margem = 3
): ArvoreCoocorrencia {
  const restantes = PALAVRAS_PRE_SELECIONADAS.filter((p) => p !== raiz)
  const ordenadasDaRaiz = ordenarPorPesoEFrequencia(raiz, restantes)
  const hubPrincipal = ordenadasDaRaiz[0]

  // Para raízes de altíssima frequência (céu, lua, olhos), reduz a margem em 1 para preservar ramificação legível.
  const margemEfetiva =
    raiz === 'céu' || raiz === 'lua' || raiz === 'olhos' ? Math.min(margem, 2) : margem

  const candidatasHub: PalavraGrafo[] = []
  const candidatasRaiz: PalavraGrafo[] = []

  for (const palavra of restantes) {
    if (palavra === hubPrincipal) continue
    const wHub = MATRIZ_COOCORRENCIA[hubPrincipal][palavra]
    const wRaiz = MATRIZ_COOCORRENCIA[raiz][palavra]
    if (wHub >= wRaiz + margemEfetiva) {
      candidatasHub.push(palavra)
    } else {
      candidatasRaiz.push(palavra)
    }
  }

  let diretosRaiz = candidatasRaiz.filter((p) => MATRIZ_COOCORRENCIA[raiz][p] >= 5)
  if (diretosRaiz.length === 0 && candidatasRaiz.length > 0) {
    diretosRaiz = [ordenarPorPesoEFrequencia(raiz, candidatasRaiz)[0]]
  }
  const filhosDiretosSet = new Set(diretosRaiz)
  const sobras = candidatasRaiz.filter((p) => !filhosDiretosSet.has(p))

  const arestas: ArestaArvore[] = [
    {
      origem: raiz,
      destino: hubPrincipal,
      peso: MATRIZ_COOCORRENCIA[raiz][hubPrincipal],
      nivelDestino: 1,
    },
  ]

  const nivel2PorPai = new Map<PalavraGrafo, PalavraGrafo[]>()
  const registrarFilhoN2 = (pai: PalavraGrafo, filho: PalavraGrafo) => {
    const lista = nivel2PorPai.get(pai) ?? []
    lista.push(filho)
    nivel2PorPai.set(pai, lista)
    arestas.push({
      origem: pai,
      destino: filho,
      peso: MATRIZ_COOCORRENCIA[pai][filho],
      nivelDestino: 2,
    })
  }

  for (const filho of ordenarPorPesoEFrequencia(hubPrincipal, candidatasHub)) {
    registrarFilhoN2(hubPrincipal, filho)
  }

  for (const filho of ordenarPorPesoEFrequencia(raiz, diretosRaiz)) {
    arestas.push({
      origem: raiz,
      destino: filho,
      peso: MATRIZ_COOCORRENCIA[raiz][filho],
      nivelDestino: 1,
    })
  }

  const paisPossiveis = [...diretosRaiz, hubPrincipal]
  for (const u of sobras) {
    let melhorPai = paisPossiveis[0] ?? raiz
    for (const candidato of paisPossiveis) {
      const wCand = MATRIZ_COOCORRENCIA[candidato][u]
      const wMelhor = MATRIZ_COOCORRENCIA[melhorPai][u]
      if (
        wCand > wMelhor ||
        (wCand === wMelhor && FREQUENCIA_POEMAS[candidato] > FREQUENCIA_POEMAS[melhorPai])
      ) {
        melhorPai = candidato
      }
    }

    if (MATRIZ_COOCORRENCIA[melhorPai][u] >= MATRIZ_COOCORRENCIA[raiz][u] + margemEfetiva) {
      registrarFilhoN2(melhorPai, u)
    } else {
      diretosRaiz.push(u)
      arestas.push({
        origem: raiz,
        destino: u,
        peso: MATRIZ_COOCORRENCIA[raiz][u],
        nivelDestino: 1,
      })
    }
  }

  // Geometria espelhada no slide 62: raiz ao centro-esquerda, ramo principal à direita-acima.
  const raizX = 0.40
  const raizY = 0.50
  const hubX = 0.63
  const hubY = 0.34

  const posicoes = new Map<PalavraGrafo, { x: number; y: number; nivel: 0 | 1 | 2 }>()
  posicoes.set(raiz, { x: raizX, y: raizY, nivel: 0 })
  posicoes.set(hubPrincipal, { x: hubX, y: hubY, nivel: 1 })

  const filhosHub = nivel2PorPai.get(hubPrincipal) ?? []
  if (filhosHub.length > 0) {
    const angIni = (-108 * Math.PI) / 180
    const angFim = (72 * Math.PI) / 180
    filhosHub.forEach((filho, idx) => {
      const fracao = filhosHub.length === 1 ? 0.5 : idx / (filhosHub.length - 1)
      const ang = angIni + fracao * (angFim - angIni)
      const raio = filhosHub.length > 6 && idx % 2 === 1 ? 0.24 : 0.195
      posicoes.set(filho, {
        x: limitar(hubX + Math.cos(ang) * raio, 0.11, 0.90),
        y: limitar(hubY + Math.sin(ang) * raio, 0.13, 0.85),
        nivel: 2,
      })
    })
  }

  const diretosOrdenados = ordenarPorPesoEFrequencia(raiz, diretosRaiz)
  const totalDiretos = diretosOrdenados.length
  const angIniDir = (85 * Math.PI) / 180
  const angFimDir = totalDiretos > 5 ? (262 * Math.PI) / 180 : (238 * Math.PI) / 180

  diretosOrdenados.forEach((filho, idx) => {
    const fracao = totalDiretos === 1 ? 0.5 : idx / (totalDiretos - 1)
    const ang = angIniDir + fracao * (angFimDir - angIniDir)
    const temSubRamo = (nivel2PorPai.get(filho)?.length ?? 0) > 0
    const raioBase = temSubRamo ? 0.185 : totalDiretos > 5 && idx % 2 === 1 ? 0.265 : 0.215
    const fx = limitar(raizX + Math.cos(ang) * raioBase, 0.11, 0.88)
    const fy = limitar(raizY + Math.sin(ang) * raioBase, 0.14, 0.84)

    posicoes.set(filho, { x: fx, y: fy, nivel: 1 })

    const subFilhos = nivel2PorPai.get(filho) ?? []
    subFilhos.forEach((neto, sIdx) => {
      const deslocAng = subFilhos.length === 1 ? 0 : (sIdx - (subFilhos.length - 1) / 2) * 0.42
      const angNeto = ang + deslocAng
      const raioNeto = 0.165
      posicoes.set(neto, {
        x: limitar(fx + Math.cos(angNeto) * raioNeto, 0.09, 0.88),
        y: limitar(fy + Math.sin(angNeto) * raioNeto, 0.13, 0.86),
        nivel: 2,
      })
    })
  })

  const nos: NoArvore[] = PALAVRAS_PRE_SELECIONADAS.map((palavra) => {
    const p = posicoes.get(palavra) ?? { x: raizX, y: raizY, nivel: 0 as const }
    return {
      id: palavra,
      nivel: p.nivel,
      frequencia: FREQUENCIA_POEMAS[palavra],
      x: p.x,
      y: p.y,
      coocorrenciaComRaiz: palavra === raiz ? FREQUENCIA_POEMAS[palavra] : MATRIZ_COOCORRENCIA[raiz][palavra],
    }
  })

  return {
    raiz,
    hubPrincipal,
    nos,
    arestas,
  }
}
