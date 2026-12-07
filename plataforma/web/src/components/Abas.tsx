import { useState } from 'react'

export interface AbaDef {
  id: string
  rotulo: string
}

interface Props {
  abas: AbaDef[]
  abaAtiva?: string
  onMudarAba?: (id: string) => void
  children: (abaAtiva: string) => React.ReactNode
}

export default function Abas({ abas, abaAtiva, onMudarAba, children }: Props) {
  const [ativaInterna, setAtivaInterna] = useState(abas[0].id)
  const ativa = abaAtiva ?? ativaInterna

  const selecionarAba = (id: string) => {
    if (abaAtiva === undefined) {
      setAtivaInterna(id)
    }
    onMudarAba?.(id)
  }

  return (
    <div>
      <div role="tablist" className="mb-4 flex flex-wrap gap-1 border-b border-borda">
        {abas.map(({ id, rotulo }) => (
          <button
            key={id}
            id={`tab-${id}`}
            type="button"
            role="tab"
            aria-selected={ativa === id}
            aria-controls={`painel-${id}`}
            onClick={() => selecionarAba(id)}
            className={[
              '-mb-px min-h-11 border-b-2 px-4 py-2 text-sm font-medium transition-colors',
              ativa === id
                ? 'border-tinta text-tinta'
                : 'border-transparent text-tinta-suave hover:text-tinta',
            ].join(' ')}
          >
            {rotulo}
          </button>
        ))}
      </div>
      <div id={`painel-${ativa}`} role="tabpanel" aria-labelledby={`tab-${ativa}`}>
        {children(ativa)}
      </div>
    </div>
  )
}
