import { ChevronLeft, ChevronRight } from 'lucide-react'

interface Props {
  total: number
  pagina: number
  limite: number
  onMudarPagina: (novaPagina: number) => void
  carregando?: boolean
}

export default function Paginacao({
  total,
  pagina,
  limite,
  onMudarPagina,
  carregando = false,
}: Props) {
  const totalPaginas = Math.max(1, Math.ceil(total / Math.max(1, limite)))
  const inicio = total === 0 ? 0 : (pagina - 1) * limite + 1
  const fim = Math.min(total, pagina * limite)

  const paginasVisiveis = (() => {
    const metade = 2
    let ini = Math.max(1, pagina - metade)
    const fimJanela = Math.min(totalPaginas, ini + 4)
    ini = Math.max(1, fimJanela - 4)
    const lista: number[] = []
    for (let p = ini; p <= fimJanela; p += 1) lista.push(p)
    return lista
  })()

  return (
    <nav
      aria-label="Paginação de resultados"
      className="flex flex-wrap items-center justify-between gap-3 border-t border-borda pt-3 text-xs text-tinta-suave"
    >
      <p>
        {total === 0
          ? 'Nenhum registro encontrado'
          : `Mostrando ${inicio.toLocaleString('pt-BR')}–${fim.toLocaleString('pt-BR')} de ${total.toLocaleString('pt-BR')}`}
      </p>

      {totalPaginas > 1 && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={carregando || pagina <= 1}
            onClick={() => onMudarPagina(pagina - 1)}
            aria-label="Página anterior"
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-borda bg-cartao px-2 text-tinta transition-colors hover:bg-papel disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-9 sm:min-w-9"
          >
            <ChevronLeft size={16} />
          </button>

          {paginasVisiveis.map((num) => {
            const atual = num === pagina
            return (
              <button
                key={num}
                type="button"
                disabled={carregando}
                aria-current={atual ? 'page' : undefined}
                onClick={() => onMudarPagina(num)}
                className={[
                  'inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border px-2.5 text-xs font-medium transition-colors sm:min-h-9 sm:min-w-9',
                  atual
                    ? 'border-tinta bg-tinta text-white'
                    : 'border-borda bg-cartao text-tinta hover:bg-papel',
                ].join(' ')}
              >
                {num}
              </button>
            )
          })}

          <button
            type="button"
            disabled={carregando || pagina >= totalPaginas}
            onClick={() => onMudarPagina(pagina + 1)}
            aria-label="Próxima página"
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-borda bg-cartao px-2 text-tinta transition-colors hover:bg-papel disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-9 sm:min-w-9"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </nav>
  )
}
