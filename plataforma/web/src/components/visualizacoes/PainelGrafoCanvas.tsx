import { useEffect, useRef } from 'react'
import type { GrafoResponse } from '../../api/types'

interface Props {
  titulo: string
  grafo: GrafoResponse
  altura?: number
}

export default function PainelGrafoCanvas({ titulo, grafo, altura = 320 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const { nos, arestas, caminho_dijkstra: caminho = [] } = grafo

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const largura = canvas.clientWidth || 640
    const dpr = window.devicePixelRatio || 1
    canvas.width = largura * dpr
    canvas.height = altura * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, largura, altura)

    if (nos.length === 0) return

    const pos = new Map<string, { x: number; y: number }>()
    const cx = largura / 2
    const cy = altura / 2
    const raioLayout = Math.min(largura, altura) * 0.36

    nos.forEach((no, idx) => {
      const ang = (idx / nos.length) * Math.PI * 2 - Math.PI / 2
      pos.set(no.id, {
        x: cx + Math.cos(ang) * raioLayout,
        y: cy + Math.sin(ang) * raioLayout,
      })
    })

    const paresCaminho = new Set<string>()
    for (let i = 0; i < caminho.length - 1; i++) {
      paresCaminho.add(`${caminho[i]}->${caminho[i + 1]}`)
      paresCaminho.add(`${caminho[i + 1]}->${caminho[i]}`)
    }
    const nosCaminho = new Set(caminho)

    for (const aresta of arestas) {
      const a = pos.get(aresta.source)
      const b = pos.get(aresta.target)
      if (!a || !b) continue
      const destaque = paresCaminho.has(`${aresta.source}->${aresta.target}`)
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
      ctx.strokeStyle = destaque ? '#c2590a' : 'rgba(82, 80, 73, 0.25)'
      ctx.lineWidth = destaque ? 2.5 : 1
      ctx.stroke()
    }

    for (const no of nos) {
      const p = pos.get(no.id)
      if (!p) continue
      const noDestaque = nosCaminho.has(no.id)
      const r = Math.max(5, Math.min(14, (no.peso ?? 1) * 2 + 4))
      ctx.beginPath()
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
      ctx.fillStyle = noDestaque ? '#c2590a' : '#1a6fb5'
      ctx.fill()

      ctx.fillStyle = '#18181b'
      ctx.font = '11px Montserrat, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(no.rotulo, p.x, p.y - r - 5)
    }
  }, [nos, arestas, caminho, altura])

  return (
    <section className="rounded-xl border border-borda bg-cartao/88 p-5 backdrop-blur-[2px]">
      <header className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-semibold text-tinta">{titulo}</h3>
        <span className="text-[11px] font-medium text-tinta-suave">
          {nos.length} nós · {arestas.length} arestas
          {caminho.length > 0 ? ` · Caminho (${caminho.length} termos)` : ''}
        </span>
      </header>
      <canvas
        ref={canvasRef}
        style={{ height: altura }}
        aria-label={titulo}
        className="w-full rounded-lg border border-borda/80 bg-papel/50"
      />
    </section>
  )
}
