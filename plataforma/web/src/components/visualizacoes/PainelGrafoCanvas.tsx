import { useEffect, useMemo, useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { usePlataforma } from '../../context/PlataformaContext'
import {
  construirArvoreCoocorrencia,
  MATRIZ_COOCORRENCIA,
  PALAVRAS_PRE_SELECIONADAS,
  type ArestaArvore,
  type NoArvore,
  type PalavraGrafo,
} from '../../data/grafoPoemas12'

interface Props {
  raizInicial?: PalavraGrafo
  altura?: number
}

interface PosPixel {
  x: number
  y: number
}

const DURACAO_ANIMACAO_MS = 1600

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3)
}

function clamp01(t: number): number {
  return Math.max(0, Math.min(1, t))
}

function raioDoNo(frequencia: number): number {
  return 18 + ((frequencia - 16) / 11) * 8
}

export default function PainelGrafoCanvas({ raizInicial = 'águas', altura = 440 }: Props) {
  const { modo } = usePlataforma()
  const emEstudio = modo === 'estudio'

  const [raiz, setRaiz] = useState<PalavraGrafo>(raizInicial)
  const [margem, setMargem] = useState<number>(3)
  const [mostrarPesos, setMostrarPesos] = useState<boolean>(true)
  const [execucaoAnimacao, setExecucaoAnimacao] = useState<number>(0)
  const [noSobCursor, setNoSobCursor] = useState<PalavraGrafo | null>(null)
  const [arrastando, setArrastando] = useState<boolean>(false)
  const [deslocamentos, setDeslocamentos] = useState<Partial<Record<PalavraGrafo, PosPixel>>>({})

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const progressoRef = useRef<number>(1)
  const posicoesTelaRef = useRef<Map<PalavraGrafo, { x: number; y: number; r: number }>>(new Map())
  const tamanhoTelaRef = useRef<{ largura: number; altura: number }>({ largura: 760, altura })
  const arrasteRef = useRef<{
    id: PalavraGrafo
    inicioX: number
    inicioY: number
    moveu: boolean
  } | null>(null)

  const margemEfetiva = emEstudio ? margem : 3
  const arvore = useMemo(
    () => construirArvoreCoocorrencia(raiz, margemEfetiva),
    [raiz, margemEfetiva]
  )

  const nosPorId = useMemo(() => {
    const mapa = new Map<PalavraGrafo, NoArvore>()
    for (const no of arvore.nos) mapa.set(no.id, no)
    return mapa
  }, [arvore])

  const pesoPrincipal = MATRIZ_COOCORRENCIA[arvore.raiz][arvore.hubPrincipal]
  const ramosNivel2 = arvore.arestas.filter((a) => a.nivelDestino === 2).length
  const somaPesos = arvore.arestas.reduce((acc, a) => acc + a.peso, 0)

  const selecionarRaiz = (novaRaiz: PalavraGrafo) => {
    setRaiz(novaRaiz)
    setDeslocamentos({})
    setNoSobCursor(null)
    setExecucaoAnimacao((n) => n + 1)
  }

  // Atualiza tamanho responsivo do canvas
  const [larguraContainer, setLarguraContainer] = useState<number>(760)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const pai = canvas.parentElement
    if (!pai) return

    const atualizar = () => {
      const w = pai.clientWidth
      if (w > 0) setLarguraContainer(w)
    }
    atualizar()

    const ro = new ResizeObserver(atualizar)
    ro.observe(pai)
    return () => ro.disconnect()
  }, [])

  // Animação progressiva da raiz -> nível 1 -> nível 2
  const [tickAnimacao, setTickAnimacao] = useState<number>(0)
  useEffect(() => {
    const prefereReduzido =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (prefereReduzido) {
      progressoRef.current = 1
      setTickAnimacao((t) => t + 1)
      return
    }

    let frameId = 0
    const inicio = performance.now()
    progressoRef.current = 0

    const passo = (agora: number) => {
      const t = clamp01((agora - inicio) / DURACAO_ANIMACAO_MS)
      progressoRef.current = t
      setTickAnimacao((v) => v + 1)
      if (t < 1) {
        frameId = requestAnimationFrame(passo)
      }
    }

    frameId = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(frameId)
  }, [raiz, margemEfetiva, execucaoAnimacao])

  // Desenho no canvas HTML5
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const largura = larguraContainer
    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.round(largura * dpr)
    canvas.height = Math.round(altura * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, largura, altura)

    tamanhoTelaRef.current = { largura, altura }

    const corDestaque = emEstudio ? '#c2590a' : '#1a6fb5'
    const corArestaSuave = emEstudio ? 'rgba(194, 89, 10, 0.22)' : 'rgba(26, 111, 181, 0.22)'
    const progresso = progressoRef.current

    const pRaiz = easeOutCubic(clamp01(progresso / 0.2))
    const pNivel1 = easeOutCubic(clamp01((progresso - 0.14) / 0.45))
    const pNivel2 = easeOutCubic(clamp01((progresso - 0.52) / 0.48))

    const escalaNo = (nivel: 0 | 1 | 2) => {
      if (nivel === 0) return pRaiz
      if (nivel === 1) return easeOutCubic(clamp01((progresso - 0.34) / 0.28))
      return easeOutCubic(clamp01((progresso - 0.72) / 0.28))
    }

    const posMap = new Map<PalavraGrafo, { x: number; y: number; r: number }>()
    for (const no of arvore.nos) {
      const custom = deslocamentos[no.id]
      posMap.set(no.id, {
        x: custom ? custom.x : no.x * largura,
        y: custom ? custom.y : no.y * altura,
        r: raioDoNo(no.frequencia),
      })
    }
    posicoesTelaRef.current = posMap

    const arestaConectadaAoHover = (aresta: ArestaArvore) =>
      noSobCursor !== null && (aresta.origem === noSobCursor || aresta.destino === noSobCursor)

    // 1. Desenhar arestas com espessura proporcional ao peso
    for (const aresta of arvore.arestas) {
      const pOrigem = posMap.get(aresta.origem)
      const pDestino = posMap.get(aresta.destino)
      if (!pOrigem || !pDestino) continue

      const avancoAresta = aresta.nivelDestino === 1 ? pNivel1 : pNivel2
      if (avancoAresta <= 0.01) continue

      const xAtual = pOrigem.x + (pDestino.x - pOrigem.x) * avancoAresta
      const yAtual = pOrigem.y + (pDestino.y - pOrigem.y) * avancoAresta
      const espessura = 2.2 + Math.max(0, aresta.peso - 2) * 1.15
      const destaque = noSobCursor === null || arestaConectadaAoHover(aresta)

      ctx.save()
      ctx.beginPath()
      ctx.moveTo(pOrigem.x, pOrigem.y)
      ctx.lineTo(xAtual, yAtual)
      ctx.strokeStyle = destaque ? corDestaque : corArestaSuave
      ctx.lineWidth = destaque ? espessura : Math.max(1.5, espessura * 0.7)
      ctx.lineCap = 'round'
      ctx.globalAlpha = destaque ? 0.88 : 0.65
      ctx.stroke()
      ctx.restore()

      if (mostrarPesos && avancoAresta > 0.75) {
        const mx = (pOrigem.x + pDestino.x) / 2
        const my = (pOrigem.y + pDestino.y) / 2
        ctx.save()
        ctx.globalAlpha = clamp01((avancoAresta - 0.75) / 0.25) * (destaque ? 1 : 0.45)
        ctx.fillStyle = '#faf8f5'
        ctx.beginPath()
        ctx.arc(mx, my, 10, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = destaque ? corDestaque : '#ded8cc'
        ctx.lineWidth = 1
        ctx.stroke()

        ctx.fillStyle = '#18181b'
        ctx.font = '600 10px Montserrat, sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(String(aresta.peso), mx, my + 0.5)
        ctx.restore()
      }
    }

    // 2. Desenhar nós circulares e pílulas escuras abaixo de cada círculo
    for (const no of arvore.nos) {
      const p = posMap.get(no.id)
      if (!p) continue

      const escala = escalaNo(no.nivel)
      if (escala <= 0.02) continue

      const emFoco = noSobCursor === no.id
      const ligadoAoHover =
        noSobCursor !== null &&
        arvore.arestas.some(
          (a) =>
            (a.origem === noSobCursor && a.destino === no.id) ||
            (a.destino === noSobCursor && a.origem === no.id)
        )
      const esmaecido = noSobCursor !== null && !emFoco && !ligadoAoHover

      const r = p.r * (0.4 + 0.6 * escala)

      ctx.save()
      ctx.globalAlpha = escala * (esmaecido ? 0.35 : 1)

      // Halo sutil na palavra-raiz ou no nó sob o cursor
      if (no.nivel === 0 || emFoco) {
        ctx.beginPath()
        ctx.arc(p.x, p.y, r + 5, 0, Math.PI * 2)
        ctx.fillStyle = emEstudio ? 'rgba(194, 89, 10, 0.16)' : 'rgba(26, 111, 181, 0.16)'
        ctx.fill()
      }

      // Círculo do vértice
      ctx.beginPath()
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
      if (no.nivel === 0) {
        ctx.fillStyle = corDestaque
        ctx.fill()
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = 2.5
        ctx.stroke()
      } else if (no.nivel === 1) {
        ctx.fillStyle = '#172230'
        ctx.fill()
        ctx.strokeStyle = corDestaque
        ctx.lineWidth = 2.5
        ctx.stroke()
      } else {
        ctx.fillStyle = '#ffffff'
        ctx.fill()
        ctx.strokeStyle = corDestaque
        ctx.lineWidth = 2
        ctx.stroke()
      }

      // Contagem de poemas dentro do círculo
      ctx.fillStyle = no.nivel === 2 ? '#18181b' : '#ffffff'
      ctx.font = '600 11px Montserrat, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(String(no.frequencia), p.x, p.y + 0.5)

      // Pílula escura logo abaixo do nó (referência estrutural do slide 62)
      ctx.font = '600 12px Montserrat, sans-serif'
      const textoLargura = ctx.measureText(no.id).width
      const pillW = textoLargura + 18
      const pillH = 22
      const pillX = p.x - pillW / 2
      const pillY = p.y + r + 6

      ctx.beginPath()
      ctx.roundRect(pillX, pillY, pillW, pillH, 6)
      ctx.fillStyle = no.nivel === 0 ? corDestaque : '#121b26'
      ctx.fill()

      ctx.fillStyle = '#ffffff'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(no.id, p.x, pillY + pillH / 2 + 0.5)

      ctx.restore()
    }
  }, [arvore, larguraContainer, altura, emEstudio, mostrarPesos, noSobCursor, deslocamentos, tickAnimacao])

  const encontrarNoNoPonto = (clientX: number, clientY: number): PalavraGrafo | null => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    const x = clientX - rect.left
    const y = clientY - rect.top

    for (const no of [...arvore.nos].reverse()) {
      const p = posicoesTelaRef.current.get(no.id)
      if (!p) continue
      const dx = x - p.x
      const dy = y - p.y
      if (dx * dx + dy * dy <= (p.r + 8) * (p.r + 8)) {
        return no.id
      }
    }
    return null
  }

  const aoPressionarPonteiro = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const hit = encontrarNoNoPonto(e.clientX, e.clientY)
    if (!hit) return
    e.currentTarget.setPointerCapture(e.pointerId)
    arrasteRef.current = {
      id: hit,
      inicioX: e.clientX,
      inicioY: e.clientY,
      moveu: false,
    }
    setArrastando(true)
  }

  const aoMoverPonteiro = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return

    if (arrasteRef.current) {
      const dx = e.clientX - arrasteRef.current.inicioX
      const dy = e.clientY - arrasteRef.current.inicioY
      if (Math.hypot(dx, dy) > 4) {
        arrasteRef.current.moveu = true
      }

      const rect = canvas.getBoundingClientRect()
      const { largura, altura: h } = tamanhoTelaRef.current
      const nx = Math.max(36, Math.min(largura - 36, e.clientX - rect.left))
      const ny = Math.max(36, Math.min(h - 46, e.clientY - rect.top))
      const id = arrasteRef.current.id

      setDeslocamentos((prev) => ({ ...prev, [id]: { x: nx, y: ny } }))
      return
    }

    const hit = encontrarNoNoPonto(e.clientX, e.clientY)
    if (hit !== noSobCursor) {
      setNoSobCursor(hit)
    }
  }

  const aoSoltarPonteiro = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!arrasteRef.current) return
    const { id, moveu } = arrasteRef.current
    arrasteRef.current = null
    setArrastando(false)

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }

    if (!moveu && id !== raiz) {
      selecionarRaiz(id)
    }
  }

  const noFocadoInfo = noSobCursor ? nosPorId.get(noSobCursor) : null
  const corAtivaBotao = emEstudio ? 'bg-estudio text-white' : 'bg-explorador text-white'
  const corAcentoTexto = emEstudio ? 'text-estudio' : 'text-explorador'

  return (
    <section className="space-y-4 rounded-xl border border-borda bg-cartao/88 p-5 backdrop-blur-[2px]">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-tinta">
            Gerador de árvore de coocorrência por palavra-chave
          </h2>
          <p className="mt-0.5 text-xs text-tinta-suave">
            Selecione uma das 12 palavras mais frequentes do vocabulário ou clique em qualquer nó do grafo para recalcular os ramos.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {emEstudio && (
            <div className="flex items-center gap-2">
              <label htmlFor="grafo-margem" className="text-xs font-medium text-tinta">
                Margem do ramo
              </label>
              <select
                id="grafo-margem"
                value={margem}
                onChange={(e) => {
                  setMargem(Number(e.target.value))
                  setDeslocamentos({})
                  setExecucaoAnimacao((n) => n + 1)
                }}
                className="rounded-lg border border-borda bg-papel px-2.5 py-1 text-xs font-medium text-tinta"
              >
                <option value={1}>1 (mais ramificado)</option>
                <option value={2}>2</option>
                <option value={3}>3 (padrão do slide)</option>
                <option value={4}>4</option>
                <option value={5}>5 (mais direto)</option>
              </select>
            </div>
          )}

          <label
            htmlFor="grafo-pesos"
            className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-tinta-suave"
          >
            <input
              id="grafo-pesos"
              type="checkbox"
              checked={mostrarPesos}
              onChange={(e) => setMostrarPesos(e.target.checked)}
              className="h-3.5 w-3.5"
            />
            Pesos nas arestas
          </label>

          <button
            type="button"
            onClick={() => setExecucaoAnimacao((n) => n + 1)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-borda bg-papel px-3 py-1.5 text-xs font-medium text-tinta transition-colors hover:bg-stone-100"
          >
            <RotateCcw size={14} />
            Animar
          </button>
        </div>
      </header>

      <div role="group" aria-label="Palavras pré-selecionadas" className="flex flex-wrap gap-1.5">
        {PALAVRAS_PRE_SELECIONADAS.map((palavra) => {
          const ativa = palavra === raiz
          const freq = nosPorId.get(palavra)?.frequencia ?? 0
          return (
            <button
              key={palavra}
              type="button"
              aria-pressed={ativa}
              onClick={() => selecionarRaiz(palavra)}
              className={[
                'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                ativa
                  ? `${corAtivaBotao} border-transparent`
                  : 'border-borda bg-papel text-tinta hover:border-tinta/30',
              ].join(' ')}
            >
              <span>{palavra}</span>
              <span className={ativa ? 'text-white/80' : 'text-tinta-suave'}>{freq}</span>
            </button>
          )
        })}
      </div>

      <div className="relative overflow-hidden rounded-lg border border-borda/80 bg-papel/65">
        <canvas
          ref={canvasRef}
          style={{
            height: altura,
            cursor: arrastando ? 'grabbing' : noSobCursor ? 'pointer' : 'default',
          }}
          aria-label={`Grafo animado de coocorrência centrado em ${raiz}`}
          className="block w-full touch-none"
          onPointerDown={aoPressionarPonteiro}
          onPointerMove={aoMoverPonteiro}
          onPointerUp={aoSoltarPonteiro}
          onPointerLeave={() => {
            setNoSobCursor(null)
          }}
        />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-borda/70 bg-cartao/75 px-4 py-2 text-[11px] text-tinta-suave">
          <span>
            {noFocadoInfo ? (
              noFocadoInfo.id === raiz ? (
                <>
                  <strong className="text-tinta">{noFocadoInfo.id}</strong> é a palavra-raiz ({noFocadoInfo.frequencia} poemas).
                </>
              ) : (
                <>
                  <strong className="text-tinta">{noFocadoInfo.id}</strong> ocorre em {noFocadoInfo.frequencia} poemas e coocorre com{' '}
                  <strong className="text-tinta">{raiz}</strong> em {noFocadoInfo.coocorrenciaComRaiz} poemas. Clique para definir como raiz.
                </>
              )
            ) : (
              'Clique em qualquer palavra do grafo para defini-la como raiz ou arraste os nós.'
            )}
          </span>
          <span>Fonte: poemas_palavras.csv (111 poemas)</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 border-t border-borda pt-4 sm:grid-cols-4">
        <div>
          <p className={`text-lg font-semibold ${corAcentoTexto}`}>{arvore.raiz}</p>
          <p className="text-[11px] font-medium text-tinta">Palavra-raiz</p>
          <p className="text-[11px] text-tinta-suave">{nosPorId.get(arvore.raiz)?.frequencia} poemas</p>
        </div>
        <div>
          <p className="text-lg font-semibold text-tinta">{arvore.hubPrincipal}</p>
          <p className="text-[11px] font-medium text-tinta">Conexão mais forte</p>
          <p className="text-[11px] text-tinta-suave">{pesoPrincipal} poemas em comum</p>
        </div>
        <div>
          <p className="text-lg font-semibold text-tinta">{ramosNivel2}</p>
          <p className="text-[11px] font-medium text-tinta">Ramos secundários</p>
          <p className="text-[11px] text-tinta-suave">{arvore.arestas.length} ligações na árvore</p>
        </div>
        <div>
          <p className="text-lg font-semibold text-tinta">{somaPesos}</p>
          <p className="text-[11px] font-medium text-tinta">Coocorrências somadas</p>
          <p className="text-[11px] text-tinta-suave">Margem de corte: {margemEfetiva}</p>
        </div>
      </div>
    </section>
  )
}
