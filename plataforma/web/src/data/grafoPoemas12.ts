export const PALAVRAS_PRE_SELECIONADAS = [
  'lua',
  'olhos',
  'só',
  'vento',
  'sempre',
  'sol',
  'terra',
  'casa',
  'mar',
  'todos',
  'água',
  'tudo',
] as const

export type PalavraGrafo = (typeof PALAVRAS_PRE_SELECIONADAS)[number]

/** Número de poemas em que cada palavra ocorre (poemas_palavras.csv). */
export const FREQUENCIA_POEMAS: Record<PalavraGrafo, number> = {
  lua: 27,
  olhos: 26,
  só: 26,
  vento: 26,
  sempre: 25,
  sol: 25,
  terra: 21,
  casa: 20,
  mar: 19,
  todos: 18,
  água: 17,
  tudo: 16,
}

/** Matriz simétrica de coocorrência por poema (poemas_palavras.csv). */
export const MATRIZ_COOCORRENCIA: Record<PalavraGrafo, Record<PalavraGrafo, number>> = {
  lua: { lua: 27, olhos: 11, só: 8, vento: 9, sempre: 7, sol: 12, terra: 5, casa: 8, mar: 5, todos: 4, água: 5, tudo: 5 },
  olhos: { lua: 11, olhos: 26, só: 7, vento: 9, sempre: 11, sol: 7, terra: 6, casa: 8, mar: 5, todos: 5, água: 10, tudo: 7 },
  só: { lua: 8, olhos: 7, só: 26, vento: 4, sempre: 9, sol: 3, terra: 3, casa: 5, mar: 4, todos: 5, água: 6, tudo: 4 },
  vento: { lua: 9, olhos: 9, só: 4, vento: 26, sempre: 9, sol: 5, terra: 5, casa: 5, mar: 3, todos: 2, água: 2, tudo: 3 },
  sempre: { lua: 7, olhos: 11, só: 9, vento: 9, sempre: 25, sol: 4, terra: 7, casa: 4, mar: 5, todos: 5, água: 8, tudo: 4 },
  sol: { lua: 12, olhos: 7, só: 3, vento: 5, sempre: 4, sol: 25, terra: 9, casa: 10, mar: 4, todos: 6, água: 5, tudo: 3 },
  terra: { lua: 5, olhos: 6, só: 3, vento: 5, sempre: 7, sol: 9, terra: 21, casa: 4, mar: 5, todos: 6, água: 4, tudo: 4 },
  casa: { lua: 8, olhos: 8, só: 5, vento: 5, sempre: 4, sol: 10, terra: 4, casa: 20, mar: 2, todos: 5, água: 4, tudo: 4 },
  mar: { lua: 5, olhos: 5, só: 4, vento: 3, sempre: 5, sol: 4, terra: 5, casa: 2, mar: 19, todos: 2, água: 5, tudo: 4 },
  todos: { lua: 4, olhos: 5, só: 5, vento: 2, sempre: 5, sol: 6, terra: 6, casa: 5, mar: 2, todos: 18, água: 5, tudo: 3 },
  água: { lua: 5, olhos: 10, só: 6, vento: 2, sempre: 8, sol: 5, terra: 4, casa: 4, mar: 5, todos: 5, água: 17, tudo: 2 },
  tudo: { lua: 5, olhos: 7, só: 4, vento: 3, sempre: 4, sol: 3, terra: 4, casa: 4, mar: 4, todos: 3, água: 2, tudo: 16 },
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

  // Para raízes de altíssima frequência (lua, olhos), reduz a margem em 1 para preservar ramificação legível.
  const margemEfetiva =
    raiz === 'lua' || raiz === 'olhos' ? Math.min(margem, 2) : margem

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
