import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, RefreshCw } from 'lucide-react'
import { api } from '../../api/client'
import type { GrafoResponse, NoGrafo } from '../../api/types'
import { usePlataforma } from '../../context/PlataformaContext'
import { CarregandoPainel, ErroApiPainel, EstadoVazio } from '../EstadoApi'

interface Props {
  altura?: number
  onSelecionarCorrespondente?: (nome: string) => void
}

interface PosNo {
  x: number
  y: number
  r: number
}

const PALETA = ['#1a6fb5', '#c2590a', '#172230', '#2f7d65', '#7c4d99', '#8c5a2b']

export default function PainelRedeCartas({ altura = 460, onSelecionarCorrespondente }: Props) {
  const { acervo, modo } = usePlataforma()
  const emEstudio = modo === 'estudio'

  const [pesoMin, setPesoMin] = useState(2)
  const [maxNos, setMaxNos] = useState(25)
  const [rede, setRede] = useState<GrafoResponse | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<unknown>(null)

  const [noHover, setNoHover] = useState<string | null>(null)
  const [noSelecionado, setNoSelecionado] = useState<string | null>(null)
  const [deslocamentos, setDeslocamentos] = useState<Record<string, { x: number; y: number }>>({})
  const [larguraContainer, setLarguraContainer] = useState(760)
  const [arrastando, setArrastando] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const posRef = useRef<Map<string, PosNo>>(new Map())
  const arrasteRef = useRef<{ id: string; x0: number; y0: number; moveu: boolean } | null>(null)

  const carregarRede = useCallback(async () => {
    setCarregando(true)
    setErro(null)
    try {
      const resp = await api.obterRedeCartas(acervo.id, { peso_min: pesoMin, max_nos: maxNos })
      setRede(resp)
      setDeslocamentos({})
      setNoHover(null)
      setNoSelecionado(null)
    } catch (err) {
      setErro(err)
    } finally {
      setCarregando(false)
    }
  }, [acervo.id, pesoMin, maxNos])

  useEffect(() => {
    void carregarRede()
  }, [carregarRede])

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
  }, [rede])

  const nosPorId = useMemo(() => {
    const map = new Map<string, NoGrafo>()
    for (const no of rede?.nos ?? []) map.set(no.id, no)
    return map
  }, [rede])

  const vizinhosAtivos = useMemo(() => {
    const foco = noHover ?? noSelecionado
    const set = new Set<string>()
    if (!foco || !rede) return set
    set.add(foco)
    for (const a of rede.arestas) {
      if (a.source === foco) set.add(a.target)
      if (a.target === foco) set.add(a.source)
    }
    return set
  }, [noHover, noSelecionado, rede])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !rede || rede.nos.length === 0) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const w = larguraContainer
    const h = altura
    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)

    const ordenados = [...rede.nos].sort(
      (a, b) => Number(b.peso ?? 0) - Number(a.peso ?? 0) || Number(a.grupo ?? 0) - Number(b.grupo ?? 0)
    )
    const hub = ordenados[0]
    const perifericos = ordenados.slice(1).sort((a, b) => Number(a.grupo ?? 0) - Number(b.grupo ?? 0))
    const maxPeso = Math.max(1, ...ordenados.map((n) => n.peso ?? 1))

    const cx = w / 2
    const cy = h / 2
    const rx = Math.max(120, w * 0.37)
    const ry = Math.max(105, h * 0.35)

    const mapPos = new Map<string, PosNo>()
    const raioHub = 16 + ((hub.peso ?? 1) / maxPeso) * 14
    const customHub = deslocamentos[hub.id]
    mapPos.set(hub.id, { x: customHub ? customHub.x : cx, y: customHub ? customHub.y : cy, r: raioHub })

    perifericos.forEach((no, idx) => {
      const custom = deslocamentos[no.id]
      const ang = (idx / Math.max(1, perifericos.length)) * Math.PI * 2 - Math.PI / 2
      const escalaAnel = idx % 2 === 0 ? 1 : 0.74
      const r = 11 + ((no.peso ?? 1) / maxPeso) * 13
      mapPos.set(no.id, {
        x: custom ? custom.x : cx + Math.cos(ang) * rx * escalaAnel,
        y: custom ? custom.y : cy + Math.sin(ang) * ry * escalaAnel,
        r,
      })
    })
    posRef.current = mapPos

    const foco = noHover ?? noSelecionado
    const corDestaque = emEstudio ? '#c2590a' : '#1a6fb5'

    for (const aresta of rede.arestas) {
      const p1 = mapPos.get(aresta.source)
      const p2 = mapPos.get(aresta.target)
      if (!p1 || !p2) continue

      const ligada = foco === aresta.source || foco === aresta.target
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(p1.x, p1.y)
      ctx.lineTo(p2.x, p2.y)
      ctx.strokeStyle = ligada ? corDestaque : 'rgba(23, 34, 48, 0.16)'
      ctx.globalAlpha = foco && !ligada ? 0.35 : 0.9
      ctx.lineWidth = Math.max(1.2, Math.min(5, Math.sqrt(aresta.peso)))
      ctx.stroke()
      ctx.restore()
    }

    for (const no of ordenados) {
      const p = mapPos.get(no.id)
      if (!p) continue

      const ativo = foco === null || vizinhosAtivos.has(no.id)
      const selecionado = noSelecionado === no.id || noHover === no.id
      const corGrupo = PALETA[Math.abs(Number(no.grupo ?? 0)) % PALETA.length]

      ctx.save()
      ctx.globalAlpha = ativo ? 1 : 0.3

      if (selecionado) {
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r + 5, 0, Math.PI * 2)
        ctx.fillStyle = emEstudio ? 'rgba(194, 89, 10, 0.2)' : 'rgba(26, 111, 181, 0.2)'
        ctx.fill()
      }

      ctx.beginPath()
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
      ctx.fillStyle = selecionado ? corDestaque : corGrupo
      ctx.fill()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 2
      ctx.stroke()

      ctx.fillStyle = '#ffffff'
      ctx.font = '600 10px Montserrat, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(String(no.peso ?? ''), p.x, p.y + 0.5)

      const nomeCurto = no.rotulo.length > 22 ? `${no.rotulo.slice(0, 20)}…` : no.rotulo
      ctx.font = '600 11px Montserrat, sans-serif'
      const lblW = ctx.measureText(nomeCurto).width + 12
      ctx.beginPath()
      ctx.roundRect(p.x - lblW / 2, p.y + p.r + 4, lblW, 19, 5)
      ctx.fillStyle = selecionado ? corDestaque : '#121b26'
      ctx.fill()

      ctx.fillStyle = '#ffffff'
      ctx.fillText(nomeCurto, p.x, p.y + p.r + 13.5)
      ctx.restore()
    }
  }, [rede, larguraContainer, altura, emEstudio, noHover, noSelecionado, deslocamentos, vizinhosAtivos])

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
      const nx = Math.max(36, Math.min(larguraContainer - 36, e.clientX - rect.left))
      const ny = Math.max(30, Math.min(altura - 36, e.clientY - rect.top))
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
    if (!moveu) setNoSelecionado(id)
  }

  const infoSelecionado = noSelecionado ? nosPorId.get(noSelecionado) : null
  const infoHover = noHover ? nosPorId.get(noHover) : null

  return (
    <section className="space-y-4 rounded-xl border border-borda bg-cartao/88 p-5 backdrop-blur-[2px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-tinta">Rede social das correspondências</h3>
          <p className="mt-0.5 text-xs text-tinta-suave">
            Comunidades detectadas em NetworkX a partir das trocas epistolares. Clique em um nó para abrir suas cartas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-2 font-medium text-tinta">
            Peso mín.: {pesoMin}
            <input
              type="range"
              min={1}
              max={20}
              value={pesoMin}
              onChange={(e) => setPesoMin(Number(e.target.value))}
              className="w-24"
            />
          </label>

          <label className="flex items-center gap-2 font-medium text-tinta">
            Máx. nós:
            <select
              value={maxNos}
              onChange={(e) => setMaxNos(Number(e.target.value))}
              className="rounded-lg border border-borda bg-papel px-2.5 py-1.5 text-xs font-medium text-tinta"
            >
              {[10, 20, 25, 35, 50].map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => void carregarRede()}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-borda bg-papel px-3 py-1.5 font-medium text-tinta hover:bg-stone-200/60"
          >
            <RefreshCw size={13} />
            Recalcular
          </button>
        </div>
      </div>

      {carregando ? (
        <CarregandoPainel rotulo="Calculando rede epistolar em NetworkX..." />
      ) : erro ? (
        <ErroApiPainel erro={erro} onTentarNovamente={() => void carregarRede()} />
      ) : !rede || rede.nos.length === 0 ? (
        <EstadoVazio
          titulo="Nenhuma conexão com esse peso mínimo"
          descricao="Reduza o filtro de peso mínimo para visualizar mais correspondentes."
        />
      ) : (
        <div className="space-y-3">
          <div className="overflow-hidden rounded-lg border border-borda/80 bg-papel/65">
            <canvas
              ref={canvasRef}
              style={{
                height: altura,
                cursor: arrastando ? 'grabbing' : noHover ? 'pointer' : 'default',
              }}
              aria-label="Grafo interativo de correspondentes"
              className="block w-full touch-none"
              onPointerDown={aoPressionar}
              onPointerMove={aoMover}
              onPointerUp={aoSoltar}
              onPointerLeave={() => setNoHover(null)}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-borda/70 bg-cartao/75 px-4 py-2 text-[11px] text-tinta-suave">
              <span>
                {infoHover
                  ? `${infoHover.rotulo} · ${infoHover.peso ?? 0} trocas ponderadas · grupo ${Number(infoHover.grupo ?? 0) + 1}`
                  : 'Arraste qualquer nó ou clique para selecionar um correspondente.'}
              </span>
              <span>
                {rede.nos.length} nós · {rede.arestas.length} ligações
              </span>
            </div>
          </div>

          {infoSelecionado && onSelecionarCorrespondente && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-borda bg-papel px-4 py-2.5 text-xs">
              <span>
                Selecionado: <strong className="text-tinta">{infoSelecionado.rotulo}</strong> (
                {infoSelecionado.peso ?? 0} ocorrências na rede)
              </span>
              <button
                type="button"
                onClick={() => onSelecionarCorrespondente(infoSelecionado.rotulo)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-marinho px-3.5 py-1.5 font-semibold text-white hover:bg-marinho-card"
              >
                Ver cartas de {infoSelecionado.rotulo}
                <ArrowRight size={13} />
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
