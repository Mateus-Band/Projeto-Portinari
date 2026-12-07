import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { GitFork, RotateCcw, Search } from 'lucide-react'
import { api } from '../../api/client'
import type { GrafoResponse, NoGrafo } from '../../api/types'
import { usePlataforma } from '../../context/PlataformaContext'
import { CarregandoPainel, ErroApiPainel } from '../EstadoApi'

interface PosNo {
  x: number
  y: number
  r: number
}

const PALETA_GRUPOS = [
  '#1a6fb5',
  '#c2590a',
  '#172230',
  '#2f7d65',
  '#7c4d99',
  '#8c5a2b',
]

export default function PainelGrafoApi({ altura = 440 }: { altura?: number }) {
  const { acervo, modo } = usePlataforma()
  const emEstudio = modo === 'estudio'

  const [raiz, setRaiz] = useState('lua')
  const [origem, setOrigem] = useState('lua')
  const [destino, setDestino] = useState('terra')
  const [pesoMin, setPesoMin] = useState(3)
  const [maxNos, setMaxNos] = useState(25)

  const [grafo, setGrafo] = useState<GrafoResponse | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<unknown>(null)
  const [noHover, setNoHover] = useState<string | null>(null)
  const [deslocamentos, setDeslocamentos] = useState<Record<string, { x: number; y: number }>>({})
  const [larguraContainer, setLarguraContainer] = useState(760)
  const [arrastando, setArrastando] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const posRef = useRef<Map<string, PosNo>>(new Map())
  const arrasteRef = useRef<{ id: string; x0: number; y0: number; moveu: boolean } | null>(null)

  const consultarGrafo = useCallback(
    async (overrides?: { raiz?: string; origem?: string; destino?: string }) => {
      setCarregando(true)
      setErro(null)
      const raizAtual = overrides?.raiz ?? raiz
      const origemAtual = overrides?.origem ?? origem
      const destinoAtual = overrides?.destino ?? destino

      try {
        const resp = await api.obterGrafoPoemas(acervo.id, {
          raiz: raizAtual.trim() || undefined,
          origem: origemAtual.trim() || undefined,
          destino: destinoAtual.trim() || undefined,
          peso_min: pesoMin,
          max_nos: maxNos,
        })
        setGrafo(resp)
        setDeslocamentos({})
        setNoHover(null)
      } catch (err) {
        setErro(err)
      } finally {
        setCarregando(false)
      }
    },
    [acervo.id, raiz, origem, destino, pesoMin, maxNos]
  )

  useEffect(() => {
    void consultarGrafo()
    // Carregamento inicial com os parâmetros padrão
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acervo.id])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas?.parentElement) return
    const pai = canvas.parentElement
    const atualizar = () => {
      if (pai.clientWidth > 0) setLarguraContainer(pai.clientWidth)
    }
    atualizar()
    const ro = new ResizeObserver(atualizar)
    ro.observe(pai)
    return () => ro.disconnect()
  }, [grafo])

  const caminhoSet = useMemo(() => new Set(grafo?.caminho_dijkstra ?? []), [grafo])
  const arestasCaminhoSet = useMemo(() => {
    const pares = new Set<string>()
    const lista = grafo?.caminho_dijkstra ?? []
    for (let i = 0; i < lista.length - 1; i += 1) {
      const a = lista[i]
      const b = lista[i + 1]
      pares.add(`${a}::${b}`)
      pares.add(`${b}::${a}`)
    }
    return pares
  }, [grafo])

  const nosPorId = useMemo(() => {
    const map = new Map<string, NoGrafo>()
    for (const no of grafo?.nos ?? []) map.set(no.id, no)
    return map
  }, [grafo])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !grafo) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const w = larguraContainer
    const h = altura
    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)

    const cx = w / 2
    const cy = h / 2
    const raioX = Math.max(120, w * 0.36)
    const raioY = Math.max(100, h * 0.35)
    const ordenados = [...grafo.nos].sort(
      (a, b) => Number(a.grupo ?? 0) - Number(b.grupo ?? 0) || (b.peso ?? 0) - (a.peso ?? 0)
    )
    const maxPeso = Math.max(1, ...ordenados.map((n) => n.peso ?? 1))

    const mapPos = new Map<string, PosNo>()
    ordenados.forEach((no, idx) => {
      const custom = deslocamentos[no.id]
      const angulo = (idx / Math.max(1, ordenados.length)) * Math.PI * 2 - Math.PI / 2
      const anel = idx % 2 === 0 ? 1 : 0.72
      const r = 13 + ((no.peso ?? 1) / maxPeso) * 12
      mapPos.set(no.id, {
        x: custom ? custom.x : no.id === raiz ? cx : cx + Math.cos(angulo) * raioX * anel,
        y: custom ? custom.y : no.id === raiz ? cy : cy + Math.sin(angulo) * raioY * anel,
        r,
      })
    })
    posRef.current = mapPos

    const corDestaque = emEstudio ? '#c2590a' : '#1a6fb5'

    for (const aresta of grafo.arestas) {
      const p1 = mapPos.get(aresta.source)
      const p2 = mapPos.get(aresta.target)
      if (!p1 || !p2) continue

      const noCaminho = arestasCaminhoSet.has(`${aresta.source}::${aresta.target}`)
      const ligadaHover = noHover === aresta.source || noHover === aresta.target
      const destaque = noCaminho || (noHover !== null && ligadaHover)

      ctx.save()
      ctx.beginPath()
      ctx.moveTo(p1.x, p1.y)
      ctx.lineTo(p2.x, p2.y)
      ctx.strokeStyle = noCaminho ? '#c2590a' : destaque ? corDestaque : 'rgba(23, 34, 48, 0.18)'
      ctx.lineWidth = noCaminho ? 3.4 : Math.max(1.2, Math.min(4, aresta.peso / 3))
      ctx.stroke()
      ctx.restore()
    }

    for (const no of ordenados) {
      const p = mapPos.get(no.id)
      if (!p) continue

      const noCaminho = caminhoSet.has(no.id)
      const emFoco = noHover === no.id
      const idxGrupo = Math.abs(Number(no.grupo ?? 0)) % PALETA_GRUPOS.length
      const corGrupo = PALETA_GRUPOS[idxGrupo]

      ctx.save()
      if (noCaminho || emFoco) {
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r + 5, 0, Math.PI * 2)
        ctx.fillStyle = noCaminho ? 'rgba(194, 89, 10, 0.22)' : 'rgba(26, 111, 181, 0.2)'
        ctx.fill()
      }

      ctx.beginPath()
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
      ctx.fillStyle = noCaminho ? '#c2590a' : corGrupo
      ctx.fill()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 2
      ctx.stroke()

      ctx.fillStyle = '#ffffff'
      ctx.font = '600 10px Montserrat, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(String(no.peso ?? ''), p.x, p.y + 0.5)

      ctx.font = '600 11px Montserrat, sans-serif'
      const lblW = ctx.measureText(no.rotulo).width + 12
      ctx.beginPath()
      ctx.roundRect(p.x - lblW / 2, p.y + p.r + 4, lblW, 19, 5)
      ctx.fillStyle = noCaminho ? '#c2590a' : '#121b26'
      ctx.fill()

      ctx.fillStyle = '#ffffff'
      ctx.fillText(no.rotulo, p.x, p.y + p.r + 13.5)
      ctx.restore()
    }
  }, [grafo, larguraContainer, altura, emEstudio, noHover, deslocamentos, caminhoSet, arestasCaminhoSet, raiz])

  const encontrarNo = (clientX: number, clientY: number): string | null => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    const x = clientX - rect.left
    const y = clientY - rect.top
    for (const [id, p] of posRef.current.entries()) {
      if (Math.hypot(x - p.x, y - p.y) <= p.r + 8) return id
    }
    return null
  }

  const aoPressionar = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const id = encontrarNo(e.clientX, e.clientY)
    if (!id) return
    e.currentTarget.setPointerCapture(e.pointerId)
    arrasteRef.current = { id, x0: e.clientX, y0: e.clientY, moveu: false }
    setArrastando(true)
  }

  const aoMover = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return
    if (arrasteRef.current) {
      if (Math.hypot(e.clientX - arrasteRef.current.x0, e.clientY - arrasteRef.current.y0) > 4) {
        arrasteRef.current.moveu = true
      }
      const rect = canvas.getBoundingClientRect()
      const nx = Math.max(30, Math.min(larguraContainer - 30, e.clientX - rect.left))
      const ny = Math.max(30, Math.min(altura - 34, e.clientY - rect.top))
      const id = arrasteRef.current.id
      setDeslocamentos((prev) => ({ ...prev, [id]: { x: nx, y: ny } }))
      return
    }
    const id = encontrarNo(e.clientX, e.clientY)
    if (id !== noHover) setNoHover(id)
  }

  const aoSoltar = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!arrasteRef.current) return
    const { id, moveu } = arrasteRef.current
    arrasteRef.current = null
    setArrastando(false)
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    if (!moveu) {
      setRaiz(id)
      void consultarGrafo({ raiz: id })
    }
  }

  const aoEnviarFormulario = (e: FormEvent) => {
    e.preventDefault()
    void consultarGrafo()
  }

  const noAtivo = noHover ? nosPorId.get(noHover) : null

  return (
    <section className="space-y-4 rounded-xl border border-borda bg-cartao/88 p-5 backdrop-blur-[2px]">
      <form onSubmit={aoEnviarFormulario} className="grid gap-3 md:grid-cols-6">
        <div>
          <label htmlFor="grafo-raiz" className="block text-xs font-medium text-tinta">
            Palavra central
          </label>
          <input
            id="grafo-raiz"
            type="text"
            value={raiz}
            onChange={(e) => setRaiz(e.target.value)}
            placeholder="Ex.: lua"
            className="mt-1 w-full rounded-lg border border-borda bg-papel px-3 py-1.5 text-sm text-tinta"
          />
        </div>
        <div>
          <label htmlFor="grafo-origem" className="block text-xs font-medium text-tinta">
            Origem (Dijkstra)
          </label>
          <input
            id="grafo-origem"
            type="text"
            value={origem}
            onChange={(e) => setOrigem(e.target.value)}
            placeholder="Ex.: lua"
            className="mt-1 w-full rounded-lg border border-borda bg-papel px-3 py-1.5 text-sm text-tinta"
          />
        </div>
        <div>
          <label htmlFor="grafo-destino" className="block text-xs font-medium text-tinta">
            Destino (Dijkstra)
          </label>
          <input
            id="grafo-destino"
            type="text"
            value={destino}
            onChange={(e) => setDestino(e.target.value)}
            placeholder="Ex.: terra"
            className="mt-1 w-full rounded-lg border border-borda bg-papel px-3 py-1.5 text-sm text-tinta"
          />
        </div>
        <div>
          <label htmlFor="grafo-peso" className="block text-xs font-medium text-tinta">
            Peso mín.: {pesoMin}
          </label>
          <input
            id="grafo-peso"
            type="range"
            min={1}
            max={15}
            value={pesoMin}
            onChange={(e) => setPesoMin(Number(e.target.value))}
            className="mt-2.5 w-full"
          />
        </div>
        <div>
          <label htmlFor="grafo-nos" className="block text-xs font-medium text-tinta">
            Máx. nós ({maxNos})
          </label>
          <select
            id="grafo-nos"
            value={maxNos}
            onChange={(e) => setMaxNos(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border border-borda bg-papel px-2.5 py-1.5 text-sm text-tinta"
          >
            {[15, 25, 35, 50].map((v) => (
              <option key={v} value={v}>
                {v} nós
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-end gap-2">
          <button
            type="submit"
            disabled={carregando}
            className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-explorador px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
          >
            <Search size={14} />
            Calcular
          </button>
          <button
            type="button"
            title="Limpar caminho Dijkstra"
            onClick={() => {
              setOrigem('')
              setDestino('')
              void consultarGrafo({ origem: '', destino: '' })
            }}
            className="inline-flex min-h-9 items-center justify-center rounded-lg border border-borda bg-papel px-2.5 text-tinta-suave hover:text-tinta"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </form>

      {grafo?.caminho_dijkstra && grafo.caminho_dijkstra.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-estudio/35 bg-estudio-claro/60 px-3.5 py-2 text-xs text-tinta">
          <p className="flex flex-wrap items-center gap-1.5 font-medium">
            <GitFork size={14} className="text-estudio" />
            <span>Rota mínima Dijkstra:</span>
            <span className="font-semibold text-estudio">
              {grafo.caminho_dijkstra.join(' → ')}
            </span>
          </p>
          {grafo.custo_dijkstra !== null && grafo.custo_dijkstra !== undefined && (
            <span className="font-medium text-tinta-suave">
              Custo: {grafo.custo_dijkstra.toFixed(4)}
            </span>
          )}
        </div>
      )}

      {carregando ? (
        <CarregandoPainel rotulo="Calculando subgrafo e caminho mínimo..." />
      ) : erro ? (
        <ErroApiPainel erro={erro} onTentarNovamente={() => void consultarGrafo()} />
      ) : grafo ? (
        <div className="overflow-hidden rounded-lg border border-borda/80 bg-papel/65">
          <canvas
            ref={canvasRef}
            style={{
              height: altura,
              cursor: arrastando ? 'grabbing' : noHover ? 'pointer' : 'default',
            }}
            aria-label="Rede de coocorrência da API de poemas"
            className="block w-full touch-none"
            onPointerDown={aoPressionar}
            onPointerMove={aoMover}
            onPointerUp={aoSoltar}
            onPointerLeave={() => setNoHover(null)}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-borda/70 bg-cartao/75 px-4 py-2 text-[11px] text-tinta-suave">
            <span>
              {noAtivo
                ? `${noAtivo.rotulo} · ocorre em ${noAtivo.peso ?? 0} poemas · clique para centralizar`
                : 'Clique em qualquer nó para centralizar a busca ou arraste para reorganizar.'}
            </span>
            <span>
              {grafo.nos.length} nós · {grafo.arestas.length} arestas (NetworkX)
            </span>
          </div>
        </div>
      ) : null}
    </section>
  )
}
