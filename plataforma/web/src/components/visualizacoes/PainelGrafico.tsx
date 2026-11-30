import type { SerieGrafico } from '../../api/types'

interface Props {
  titulo: string
  subtitulo?: string
  series: SerieGrafico[]
  altura?: number
}

export default function PainelGrafico({ titulo, subtitulo, series, altura = 280 }: Props) {
  const totalPontos = series.reduce((acc, s) => acc + s.x.length, 0)

  return (
    <section className="rounded-xl border border-borda bg-cartao/88 p-5 backdrop-blur-[2px]">
      <header className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-tinta">{titulo}</h3>
          {subtitulo && <p className="mt-0.5 text-xs text-tinta-suave">{subtitulo}</p>}
        </div>
        <span className="text-[11px] font-medium text-tinta-suave">
          {series.length} {series.length === 1 ? 'série' : 'séries'} · {totalPontos} pontos
        </span>
      </header>

      <div
        style={{ minHeight: altura }}
        className="flex flex-col items-center justify-center rounded-lg border border-borda/80 bg-papel/60 p-6 text-center"
      >
        {series.length === 0 ? (
          <p className="text-xs text-tinta-suave">Aguardando dados da rota analítica em /api/v1.</p>
        ) : (
          <ul className="flex flex-wrap justify-center gap-3 text-xs text-tinta">
            {series.map((s) => (
              <li
                key={s.nome}
                className="inline-flex items-center gap-2 rounded-full border border-borda bg-cartao px-3 py-1"
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: s.cor ?? 'var(--color-explorador)' }}
                />
                <span className="font-medium">{s.nome}</span>
                <span className="text-tinta-suave">({s.y.length})</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
