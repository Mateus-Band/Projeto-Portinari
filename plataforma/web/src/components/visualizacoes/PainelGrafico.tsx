import { useState } from 'react'
import type { SerieGrafico } from '../../api/types'

interface Props {
  titulo: string
  subtitulo?: string
  series: SerieGrafico[]
  altura?: number
  unidade?: string
  onSelecionarItem?: (rotulo: string) => void
}

function formatarNumero(v: number): string {
  return Number.isInteger(v) ? v.toLocaleString('pt-BR') : v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
}

export default function PainelGrafico({
  titulo,
  subtitulo,
  series,
  altura = 280,
  unidade = '',
  onSelecionarItem,
}: Props) {
  const [indiceAtivo, setIndiceAtivo] = useState<number | null>(null)
  const seriePrincipal = series[0]
  const totalPontos = series.reduce((acc, s) => acc + s.x.length, 0)
  const tipo = seriePrincipal?.tipo ?? 'bar'
  const corPadrao = seriePrincipal?.cor ?? 'var(--color-explorador)'

  const subtituloEfetivo = subtitulo ?? seriePrincipal?.subtitulo

  const renderBarrasHorizontais = (s: SerieGrafico) => {
    const maxValor = Math.max(1, ...s.y)
    return (
      <div className="space-y-2">
        {s.x.map((rotulo, idx) => {
          const valor = s.y[idx] ?? 0
          const larguraPct = Math.max(2, (valor / maxValor) * 100)
          const rotuloStr = String(rotulo)
          const clicavel = Boolean(onSelecionarItem)

          const conteudo = (
            <div className="grid grid-cols-[minmax(90px,135px)_1fr_auto] items-center gap-3 text-xs">
              <span className="truncate text-right font-medium text-tinta" title={rotuloStr}>
                {rotuloStr}
              </span>
              <div className="h-5 overflow-hidden rounded-md bg-papel">
                <div
                  className="h-full rounded-md transition-[width] duration-300"
                  style={{
                    width: `${larguraPct}%`,
                    backgroundColor: s.cor ?? corPadrao,
                  }}
                />
              </div>
              <span className="w-16 text-right font-medium tabular-nums text-tinta-suave">
                {formatarNumero(valor)}
                {unidade}
              </span>
            </div>
          )

          if (clicavel) {
            return (
              <button
                key={`${rotuloStr}-${idx}`}
                type="button"
                onClick={() => onSelecionarItem?.(rotuloStr)}
                className="block w-full rounded-md px-1 py-0.5 text-left transition-colors hover:bg-papel"
              >
                {conteudo}
              </button>
            )
          }

          return (
            <div key={`${rotuloStr}-${idx}`} className="px-1 py-0.5">
              {conteudo}
            </div>
          )
        })}
      </div>
    )
  }

  const renderSvgCartesian = (s: SerieGrafico, modoLinha: boolean) => {
    const W = 640
    const H = Math.max(200, altura)
    const padL = 46
    const padR = 18
    const padT = 18
    const padB = 34
    const innerW = W - padL - padR
    const innerH = H - padT - padB
    const n = s.x.length
    const maxY = Math.max(1, ...s.y)
    const cor = s.cor ?? corPadrao

    const coords = s.y.map((valor, i) => {
      const px =
        modoLinha && n > 1
          ? padL + (i / (n - 1)) * innerW
          : padL + ((i + 0.5) / Math.max(1, n)) * innerW
      const py = padT + innerH - (valor / maxY) * innerH
      return { px, py, valor, rotulo: String(s.x[i] ?? '') }
    })

    const passoRotulo = Math.max(1, Math.ceil(n / 10))
    const larguraBarra = Math.max(4, Math.min(34, (innerW / Math.max(1, n)) * 0.68))

    const linhaD = coords
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.px.toFixed(1)} ${p.py.toFixed(1)}`)
      .join(' ')
    const areaD =
      coords.length > 0
        ? `${linhaD} L ${coords[coords.length - 1].px.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${coords[0].px.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
        : ''

    const pontoAtivo = indiceAtivo !== null ? coords[indiceAtivo] : null

    return (
      <div className="space-y-2">
        <div className="flex min-h-5 items-center justify-between text-[11px] text-tinta-suave">
          <span>{s.nome}</span>
          {pontoAtivo ? (
            <span className="rounded bg-papel px-2 py-0.5 font-medium text-tinta">
              {pontoAtivo.rotulo}: {formatarNumero(pontoAtivo.valor)}
              {unidade}
            </span>
          ) : (
            <span>Passe o cursor ou navegue para ver os valores</span>
          )}
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Gráfico: ${titulo}`}
          className="h-auto w-full select-none"
        >
          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
            const yGrid = padT + innerH * (1 - f)
            const valGrid = Math.round(maxY * f)
            return (
              <g key={f}>
                <line
                  x1={padL}
                  y1={yGrid}
                  x2={W - padR}
                  y2={yGrid}
                  stroke="#e7e2d8"
                  strokeWidth={1}
                />
                <text
                  x={padL - 8}
                  y={yGrid + 3}
                  textAnchor="end"
                  fill="#525049"
                  fontSize={10}
                >
                  {formatarNumero(valGrid)}
                </text>
              </g>
            )
          })}

          {modoLinha ? (
            <>
              {areaD && <path d={areaD} fill={cor} fillOpacity={0.12} />}
              {linhaD && (
                <path
                  d={linhaD}
                  fill="none"
                  stroke={cor}
                  strokeWidth={2.4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {coords.map((p, idx) => {
                const ativo = indiceAtivo === idx
                return (
                  <g key={`${p.rotulo}-${idx}`}>
                    <circle
                      cx={p.px}
                      cy={p.py}
                      r={ativo ? 5.5 : 3.2}
                      fill={ativo ? '#172230' : cor}
                      stroke="#ffffff"
                      strokeWidth={1.5}
                    />
                    <circle
                      cx={p.px}
                      cy={p.py}
                      r={10}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setIndiceAtivo(idx)}
                      onMouseLeave={() => setIndiceAtivo(null)}
                      onClick={() => onSelecionarItem?.(p.rotulo)}
                    />
                  </g>
                )
              })}
            </>
          ) : (
            coords.map((p, idx) => {
              const ativo = indiceAtivo === idx
              const barH = Math.max(2, padT + innerH - p.py)
              return (
                <g key={`${p.rotulo}-${idx}`}>
                  <rect
                    x={p.px - larguraBarra / 2}
                    y={p.py}
                    width={larguraBarra}
                    height={barH}
                    rx={3}
                    fill={cor}
                    fillOpacity={ativo ? 1 : 0.85}
                    className="cursor-pointer transition-opacity"
                    onMouseEnter={() => setIndiceAtivo(idx)}
                    onMouseLeave={() => setIndiceAtivo(null)}
                    onClick={() => onSelecionarItem?.(p.rotulo)}
                  />
                </g>
              )
            })
          )}

          {coords.map((p, idx) => {
            if (idx % passoRotulo !== 0 && idx !== n - 1) return null
            return (
              <text
                key={`lbl-${idx}`}
                x={p.px}
                y={H - 10}
                textAnchor="middle"
                fill="#525049"
                fontSize={10}
              >
                {p.rotulo.length > 10 ? `${p.rotulo.slice(0, 9)}…` : p.rotulo}
              </text>
            )
          })}
        </svg>
      </div>
    )
  }

  return (
    <section className="rounded-xl border border-borda bg-cartao/88 p-5 backdrop-blur-[2px]">
      <header className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-tinta">{titulo}</h3>
          {subtituloEfetivo && <p className="mt-0.5 text-xs text-tinta-suave">{subtituloEfetivo}</p>}
        </div>
        <span className="text-[11px] font-medium text-tinta-suave">
          {series.length} {series.length === 1 ? 'série' : 'séries'} · {totalPontos} pontos
        </span>
      </header>

      {!seriePrincipal || seriePrincipal.x.length === 0 ? (
        <div
          style={{ minHeight: Math.min(200, altura) }}
          className="flex flex-col items-center justify-center rounded-lg border border-borda/80 bg-papel/60 p-6 text-center"
        >
          <p className="text-xs text-tinta-suave">Sem pontos disponíveis para exibição.</p>
        </div>
      ) : tipo === 'bar-horizontal' ? (
        renderBarrasHorizontais(seriePrincipal)
      ) : (
        renderSvgCartesian(seriePrincipal, tipo === 'line')
      )}
    </section>
  )
}
