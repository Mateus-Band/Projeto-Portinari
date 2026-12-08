import {
  ErroApi,
  type AvaliacaoClassificadorResponse,
  type CartaResumo,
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
  type NoGrafo,
  type ObraDetalhe,
  type ObraResumo,
  type ObrasPaginadasResponse,
  type PaletasObrasResponse,
  type ParametrosPoemasEstudio,
  type PoemaDetalhe,
  type PoemaResumo,
  type PoemasPaginadosResponse,
  type PredicaoBertimbauResponse,
  type ResumoAcervo,
  type StatusModelosResponse,
  type StatusMusicalizacaoResponse,
} from './types'

interface IndiceVitrine {
  health: HealthResponse
  acervos: ResumoAcervo[]
  resumo: ResumoAcervo
  status_modelos: StatusModelosResponse
  musicalizacao: StatusMusicalizacaoResponse
}

interface PoemasVitrineArquivo {
  total_acervo: number
  resumos: PoemaResumo[]
  detalhes: Record<string, PoemaDetalhe>
}

interface CartasVitrineArquivo {
  total_acervo: number
  itens: CartaResumo[]
  ocr: Record<string, InspecaoCartaOcr>
}

interface ObrasVitrineArquivo {
  total_acervo: number
  resumos: ObraResumo[]
  detalhes: Record<string, ObraDetalhe>
}

const BASE_VITRINE = `${import.meta.env.BASE_URL}vitrine`
const ACERVO_SUPORTADO = 'portinari'
const cacheJson = new Map<string, Promise<unknown>>()

function garantirAcervoVitrine(id: string): void {
  if (id !== ACERVO_SUPORTADO) {
    throw new ErroApi('Acervo não disponível na vitrine estática', 404)
  }
}

async function carregarJsonVitrine<T>(id: string, arquivo: string): Promise<T> {
  garantirAcervoVitrine(id)
  const chave = `${id}/${arquivo}`
  const existente = cacheJson.get(chave)
  if (existente) {
    return (await existente) as T
  }

  const promessa = (async () => {
    const resposta = await fetch(`${BASE_VITRINE}/${encodeURIComponent(id)}/${arquivo}`, {
      headers: { Accept: 'application/json' },
    })
    if (!resposta.ok) {
      throw new ErroApi(`Arquivo de vitrine indisponível (${arquivo})`, resposta.status)
    }
    return (await resposta.json()) as unknown
  })().catch((erro) => {
    cacheJson.delete(chave)
    throw erro
  })

  cacheJson.set(chave, promessa)
  return (await promessa) as T
}

async function carregarImagemEstatica(caminhoRelativo: string, rotuloErro: string): Promise<ImagemObjeto> {
  const resposta = await fetch(`${BASE_VITRINE}/${caminhoRelativo}`, {
    headers: { Accept: 'image/*' },
  })
  if (!resposta.ok) {
    throw new ErroApi(rotuloErro, resposta.status === 404 ? 404 : 502)
  }
  const blob = await resposta.blob()
  const url = URL.createObjectURL(blob)
  return {
    url,
    revogar: () => URL.revokeObjectURL(url),
  }
}

function normalizarIdCarta(idDoc: string): string[] {
  const limpo = idDoc.trim()
  if (!limpo) return []
  const upper = limpo.toUpperCase()
  const match = /^(?:CO[_-])?(?:CO[_-])?(\d+)$/i.exec(limpo)
  if (!match) return [limpo, upper]
  const canon = `CO_${String(Number(match[1])).padStart(4, '0')}`
  return [limpo, upper, canon]
}

function paginar<T>(lista: T[], pagina = 1, limite = 20): { total: number; pagina: number; limite: number; itens: T[] } {
  const paginaSegura = Math.max(1, pagina)
  const limiteSeguro = Math.min(50, Math.max(1, limite))
  const inicio = (paginaSegura - 1) * limiteSeguro
  return {
    total: lista.length,
    pagina: paginaSegura,
    limite: limiteSeguro,
    itens: lista.slice(inicio, inicio + limiteSeguro),
  }
}

function calcularDijkstra(
  nosIds: Set<string>,
  arestas: GrafoResponse['arestas'],
  origem: string,
  destino: string
): { caminho: string[]; custo: number } | null {
  const adj = new Map<string, { vizinho: string; custo: number }[]>()
  for (const id of nosIds) adj.set(id, [])
  for (const a of arestas) {
    if (!nosIds.has(a.source) || !nosIds.has(a.target) || a.peso <= 0) continue
    const custo = 1 / a.peso
    adj.get(a.source)?.push({ vizinho: a.target, custo })
    adj.get(a.target)?.push({ vizinho: a.source, custo })
  }

  const dist = new Map<string, number>([[origem, 0]])
  const anterior = new Map<string, string>()
  const pendentes = new Set<string>(nosIds)

  while (pendentes.size > 0) {
    let atual: string | null = null
    let melhor = Number.POSITIVE_INFINITY
    for (const candidato of pendentes) {
      const d = dist.get(candidato) ?? Number.POSITIVE_INFINITY
      if (d < melhor) {
        melhor = d
        atual = candidato
      }
    }
    if (atual === null || atual === destino) break
    pendentes.delete(atual)

    for (const { vizinho, custo } of adj.get(atual) ?? []) {
      if (!pendentes.has(vizinho)) continue
      const alternativa = melhor + custo
      if (alternativa < (dist.get(vizinho) ?? Number.POSITIVE_INFINITY)) {
        dist.set(vizinho, alternativa)
        anterior.set(vizinho, atual)
      }
    }
  }

  const custoFinal = dist.get(destino)
  if (custoFinal === undefined || !Number.isFinite(custoFinal)) return null

  const caminho: string[] = []
  let cursor: string | undefined = destino
  while (cursor !== undefined) {
    caminho.unshift(cursor)
    if (cursor === origem) break
    cursor = anterior.get(cursor)
  }
  return caminho[0] === origem ? { caminho, custo: Number(custoFinal.toFixed(6)) } : null
}

function montarGrafoVitrine(
  base: GrafoResponse,
  params?: { origem?: string; destino?: string; raiz?: string; peso_min?: number; max_nos?: number }
): GrafoResponse {
  const mapaNos = new Map<string, NoGrafo>(base.nos.map((no) => [no.id, no]))
  const origem = params?.origem?.trim().toLowerCase() || undefined
  const destino = params?.destino?.trim().toLowerCase() || undefined
  const raiz = params?.raiz?.trim().toLowerCase() || undefined

  for (const termo of [origem, destino, raiz]) {
    if (termo && !mapaNos.has(termo)) {
      throw new ErroApi('Termo não encontrado na amostra do grafo da vitrine', 404)
    }
  }

  const pesoMin = Math.max(1, params?.peso_min ?? 1)
  const maxNos = Math.max(2, params?.max_nos ?? 25)
  const arestasFiltradas = base.arestas.filter((a) => a.peso >= pesoMin)
  const idsNos = new Set(mapaNos.keys())

  let caminhoDijkstra: string[] | null = null
  let custoDijkstra: number | null = null
  let usarFallbackCompleto = false

  if (origem && destino) {
    const res = calcularDijkstra(idsNos, arestasFiltradas, origem, destino)
    if (res) {
      caminhoDijkstra = res.caminho
      custoDijkstra = res.custo
    } else {
      const resCompleto = calcularDijkstra(idsNos, base.arestas, origem, destino)
      if (!resCompleto) {
        throw new ErroApi('Sem caminho de coocorrência entre os termos informados na vitrine', 404)
      }
      caminhoDijkstra = resCompleto.caminho
      custoDijkstra = resCompleto.custo
      usarFallbackCompleto = true
    }
  }

  const selecionados: string[] = []
  const vistos = new Set<string>()
  const adicionar = (id: string) => {
    if (!vistos.has(id) && mapaNos.has(id) && selecionados.length < maxNos) {
      vistos.add(id)
      selecionados.push(id)
    }
  }

  if (caminhoDijkstra) {
    for (const termo of caminhoDijkstra) adicionar(termo)
  }

  if (raiz) {
    adicionar(raiz)
    const vizinhos = base.arestas
      .filter((a) => a.peso >= pesoMin && (a.source === raiz || a.target === raiz))
      .map((a) => ({
        id: a.source === raiz ? a.target : a.source,
        pesoAresta: a.peso,
        pesoNo: mapaNos.get(a.source === raiz ? a.target : a.source)?.peso ?? 0,
      }))
      .sort((a, b) => b.pesoAresta - a.pesoAresta || b.pesoNo - a.pesoNo || a.id.localeCompare(b.id))
    for (const viz of vizinhos) adicionar(viz.id)
  }

  const ordenadosPorPeso = [...base.nos].sort(
    (a, b) => (b.peso ?? 0) - (a.peso ?? 0) || a.id.localeCompare(b.id)
  )
  for (const no of ordenadosPorPeso) adicionar(no.id)

  const conjuntoFinal = new Set(selecionados)
  const paresCaminho = new Set<string>()
  if (usarFallbackCompleto && caminhoDijkstra) {
    for (let i = 0; i < caminhoDijkstra.length - 1; i++) {
      const a = caminhoDijkstra[i]
      const b = caminhoDijkstra[i + 1]
      paresCaminho.add(`${a}::${b}`)
      paresCaminho.add(`${b}::${a}`)
    }
  }

  const arestasSelecionadas = base.arestas.filter(
    (a) =>
      conjuntoFinal.has(a.source) &&
      conjuntoFinal.has(a.target) &&
      (a.peso >= pesoMin || paresCaminho.has(`${a.source}::${a.target}`))
  )

  return {
    nos: selecionados.map((id) => mapaNos.get(id)!),
    arestas: arestasSelecionadas,
    caminho_dijkstra: caminhoDijkstra,
    custo_dijkstra: custoDijkstra,
  }
}

export const vitrineApi = {
  health: async (): Promise<HealthResponse> => {
    const indice = await carregarJsonVitrine<IndiceVitrine>(ACERVO_SUPORTADO, 'indice.json')
    return indice.health
  },

  listarAcervos: async (): Promise<ResumoAcervo[]> => {
    const indice = await carregarJsonVitrine<IndiceVitrine>(ACERVO_SUPORTADO, 'indice.json')
    return indice.acervos
  },

  obterAcervo: async (id: string): Promise<ResumoAcervo> => {
    const indice = await carregarJsonVitrine<IndiceVitrine>(id, 'indice.json')
    return indice.resumo
  },

  obterStatusModelos: async (id: string): Promise<StatusModelosResponse> => {
    const indice = await carregarJsonVitrine<IndiceVitrine>(id, 'indice.json')
    return indice.status_modelos
  },

  listarPoemas: async (id: string, filtros?: FiltroPoemas): Promise<PoemasPaginadosResponse> => {
    const dados = await carregarJsonVitrine<PoemasVitrineArquivo>(id, 'poemas-vitrine.json')
    const busca = filtros?.busca?.trim().toLowerCase() ?? ''
    const ano = filtros?.ano?.trim() ?? ''

    const filtrados = dados.resumos.filter((p) => {
      if (filtros?.com_obra !== undefined && p.tem_obra_associada !== filtros.com_obra) {
        return false
      }
      if (ano && !(p.ano ?? p.ano_poema ?? '').includes(ano)) {
        return false
      }
      if (busca) {
        const texto = [p.id, p.titulo ?? '', p.trecho, p.local_poema ?? '', p.ano_poema ?? '']
          .join(' ')
          .toLowerCase()
        if (!texto.includes(busca)) return false
      }
      return true
    })

    return paginar(filtrados, filtros?.pagina, filtros?.limite)
  },

  obterPoema: async (id: string, poemaId: string): Promise<PoemaDetalhe> => {
    const dados = await carregarJsonVitrine<PoemasVitrineArquivo>(id, 'poemas-vitrine.json')
    const detalhe = dados.detalhes[poemaId]
    if (!detalhe) {
      throw new ErroApi('Poema fora da amostra da vitrine estática', 404)
    }
    return detalhe
  },

  carregarImagemPoema: (id: string, poemaId: string): Promise<ImagemObjeto> => {
    garantirAcervoVitrine(id)
    return carregarImagemEstatica(
      `${encodeURIComponent(id)}/imagens/poemas/${encodeURIComponent(poemaId)}.jpg`,
      'Imagem da obra associada indisponível na vitrine'
    )
  },

  obterLexicoPoemas: async (
    id: string,
    params?: { sem_stopwords?: boolean; top_n?: number }
  ): Promise<LexicoResponse> => {
    const semStop = params?.sem_stopwords !== false
    const arquivo = semStop ? 'poemas-lexico-sem-stop.json' : 'poemas-lexico-com-stop.json'
    const dados = await carregarJsonVitrine<LexicoResponse>(id, arquivo)
    const topN = Math.max(1, params?.top_n ?? 20)
    return {
      ...dados,
      top_palavras: dados.top_palavras.slice(0, topN),
    }
  },

  obterMorfologiaPoemas: async (
    id: string,
    params?: { sem_stopwords?: boolean; top_tracos?: number }
  ): Promise<MorfologiaResponse> => {
    const semStop = params?.sem_stopwords !== false
    const arquivo = semStop ? 'poemas-morfologia-sem-stop.json' : 'poemas-morfologia-com-stop.json'
    const dados = await carregarJsonVitrine<MorfologiaResponse>(id, arquivo)
    const topTracos = Math.max(1, params?.top_tracos ?? 15)
    return {
      ...dados,
      tracos: dados.tracos.slice(0, topTracos),
    }
  },

  obterGrafoPoemas: async (
    id: string,
    params?: { origem?: string; destino?: string; raiz?: string; peso_min?: number; max_nos?: number }
  ): Promise<GrafoResponse> => {
    const base = await carregarJsonVitrine<GrafoResponse>(id, 'poemas-grafo.json')
    return montarGrafoVitrine(base, params)
  },

  obterAvaliacaoClassificador: async (
    id: string,
    conjunto: 'teste' | 'validacao' = 'teste'
  ): Promise<AvaliacaoClassificadorResponse> => {
    const arquivo =
      conjunto === 'validacao' ? 'poemas-avaliacao-validacao.json' : 'poemas-avaliacao-teste.json'
    return carregarJsonVitrine<AvaliacaoClassificadorResponse>(id, arquivo)
  },

  predizerBertimbau: async (_id: string, _texto: string): Promise<PredicaoBertimbauResponse> => {
    throw new ErroApi(
      'A inferência ao vivo do classificador BERTimbau requer a API FastAPI conectada.',
      503
    )
  },

  executarPipelinePoemas: async (
    _id: string,
    _payload: ParametrosPoemasEstudio
  ): Promise<ExecutarPoemasEstudioResponse> => {
    throw new ErroApi(
      'A execução parametrizada em Modo Estúdio requer a API FastAPI conectada.',
      503
    )
  },

  listarCartas: async (id: string, filtros?: FiltroCartas): Promise<CartasPaginadasResponse> => {
    const dados = await carregarJsonVitrine<CartasVitrineArquivo>(id, 'cartas-vitrine.json')
    const rem = filtros?.remetente?.trim().toLowerCase() ?? ''
    const dest = filtros?.destinatario?.trim().toLowerCase() ?? ''
    const tipo = filtros?.tipo?.trim().toLowerCase() ?? ''
    const busca = filtros?.busca?.trim().toLowerCase() ?? ''

    const filtradas = dados.itens.filter((c) => {
      if (rem && !c.remetente.toLowerCase().includes(rem)) return false
      if (dest && !c.destinatario.toLowerCase().includes(dest)) return false
      if (tipo && !c.tipo_doc.toLowerCase().includes(tipo)) return false
      if (filtros?.ano_inicio !== undefined && (c.ano == null || c.ano < filtros.ano_inicio)) {
        return false
      }
      if (filtros?.ano_fim !== undefined && (c.ano == null || c.ano > filtros.ano_fim)) {
        return false
      }
      if (busca) {
        const alvo = [c.id_doc, c.remetente, c.destinatario, c.onomastico ?? '', c.memo_resumo]
          .join(' ')
          .toLowerCase()
        if (!alvo.includes(busca)) return false
      }
      return true
    })

    return paginar(filtradas, filtros?.pagina, filtros?.limite)
  },

  obterEstatisticasCartas: async (id: string): Promise<EstatisticasCartasResponse> =>
    carregarJsonVitrine<EstatisticasCartasResponse>(id, 'cartas-estatisticas.json'),

  obterRedeCartas: async (
    id: string,
    params?: { peso_min?: number; max_nos?: number }
  ): Promise<GrafoResponse> => {
    const base = await carregarJsonVitrine<GrafoResponse>(id, 'cartas-rede.json')
    const pesoMin = Math.max(1, params?.peso_min ?? 2)
    const maxNos = Math.max(2, params?.max_nos ?? 25)

    const arestasValidas = base.arestas.filter((a) => a.peso >= pesoMin)
    const graus = new Map<string, number>()
    for (const a of arestasValidas) {
      graus.set(a.source, (graus.get(a.source) ?? 0) + a.peso)
      graus.set(a.target, (graus.get(a.target) ?? 0) + a.peso)
    }

    const nosOrdenados = base.nos
      .filter((n) => (graus.get(n.id) ?? 0) > 0)
      .sort((a, b) => (graus.get(b.id) ?? 0) - (graus.get(a.id) ?? 0) || a.id.localeCompare(b.id))
      .slice(0, maxNos)
      .map((n) => ({ ...n, peso: graus.get(n.id) ?? n.peso }))

    const permitidos = new Set(nosOrdenados.map((n) => n.id))
    return {
      nos: nosOrdenados,
      arestas: arestasValidas.filter((a) => permitidos.has(a.source) && permitidos.has(a.target)),
    }
  },

  obterOcrCarta: async (id: string, idDoc: string): Promise<InspecaoCartaOcr> => {
    const dados = await carregarJsonVitrine<CartasVitrineArquivo>(id, 'cartas-vitrine.json')
    for (const candidato of normalizarIdCarta(idDoc)) {
      if (dados.ocr[candidato]) {
        return dados.ocr[candidato]
      }
    }
    const chavesCandidatas = new Set(normalizarIdCarta(idDoc))
    const resumo = dados.itens.find((item) => chavesCandidatas.has(item.id_doc))
    if (resumo) {
      return {
        id_doc: resumo.id_doc,
        remetente: resumo.remetente,
        destinatario: resumo.destinatario,
        data: resumo.data,
        tipo_doc: resumo.tipo_doc,
        resumo: resumo.memo_resumo,
        texto_diplomatico: '',
        texto_normalizado: '',
        paginas_imagens: [],
        ocr_disponivel: false,
        fonte_ocr: 'nenhum',
      }
    }
    throw new ErroApi('Correspondência fora da amostra da vitrine estática', 404)
  },

  carregarImagemCarta: async (
    _id: string,
    _idDoc: string,
    _arquivo: string
  ): Promise<ImagemObjeto> => {
    throw new ErroApi(
      'Fac-símiles de correspondências requerem a API FastAPI autenticada.',
      503
    )
  },

  listarObras: async (id: string, filtros?: FiltroObras): Promise<ObrasPaginadasResponse> => {
    const dados = await carregarJsonVitrine<ObrasVitrineArquivo>(id, 'obras-vitrine.json')
    const decada = filtros?.decada?.trim() ?? ''
    const tecnica = filtros?.tecnica?.trim().toLowerCase() ?? ''
    const tema = filtros?.tema?.trim().toLowerCase() ?? ''
    const cor = filtros?.cor?.trim().toLowerCase() ?? ''
    const busca = filtros?.busca?.trim().toLowerCase() ?? ''

    const filtradas = dados.resumos.filter((o) => {
      if (decada && o.decada !== decada) return false
      if (tecnica && !(o.tecnica ?? '').toLowerCase().includes(tecnica)) return false
      if (tema && !o.temas.some((t) => t.toLowerCase().includes(tema))) return false
      if (cor && (o.cor_predominante?.nome_faixa ?? '').toLowerCase() !== cor) return false
      if (busca) {
        const alvo = [
          o.id,
          o.titulo,
          o.tecnica ?? '',
          o.codigo_fco ?? '',
          o.numero_cr ?? '',
          ...o.temas,
        ]
          .join(' ')
          .toLowerCase()
        if (!alvo.includes(busca)) return false
      }
      return true
    })

    return paginar(filtradas, filtros?.pagina, filtros?.limite)
  },

  obterPaletasObras: async (id: string): Promise<PaletasObrasResponse> =>
    carregarJsonVitrine<PaletasObrasResponse>(id, 'obras-paletas.json'),

  obterObra: async (id: string, obraId: string): Promise<ObraDetalhe> => {
    const dados = await carregarJsonVitrine<ObrasVitrineArquivo>(id, 'obras-vitrine.json')
    const detalhe = dados.detalhes[obraId.trim()]
    if (!detalhe) {
      throw new ErroApi('Obra fora da amostra da vitrine estática', 404)
    }
    return detalhe
  },

  carregarImagemObra: (id: string, obraId: string): Promise<ImagemObjeto> => {
    garantirAcervoVitrine(id)
    return carregarImagemEstatica(
      `${encodeURIComponent(id)}/imagens/obras/${encodeURIComponent(obraId)}.jpg`,
      'Imagem da obra indisponível na vitrine'
    )
  },

  extrairPaletaImagem: async (
    _id: string,
    _arquivo: File,
    _metodo: 'kmeans' | 'meanshift' | 'hsv' = 'kmeans',
    _nCores?: number
  ): Promise<ExtracaoPaletaResponse> => {
    throw new ErroApi('A extração de paleta por upload requer a API FastAPI conectada.', 503)
  },

  obterStatusMusicalizacao: async (id: string): Promise<StatusMusicalizacaoResponse> => {
    const indice = await carregarJsonVitrine<IndiceVitrine>(id, 'indice.json')
    return indice.musicalizacao
  },
}
