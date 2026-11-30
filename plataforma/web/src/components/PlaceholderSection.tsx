import type { LucideIcon } from 'lucide-react'
import { usePlataforma } from '../context/PlataformaContext'

interface Props {
  titulo: string
  icone: LucideIcon
  descricao: string
  fonte: string
  explorador: string
  estudio: string
  altura?: string
}

export default function PlaceholderSection({
  titulo,
  icone: Icone,
  descricao,
  fonte,
  explorador,
  estudio,
  altura = 'min-h-64',
}: Props) {
  const { modo } = usePlataforma()
  const corTexto = modo === 'estudio' ? 'text-estudio' : 'text-explorador'
  const corFundo = modo === 'estudio' ? 'bg-estudio-claro' : 'bg-explorador-claro'

  return (
    <section
      className={`flex flex-col items-center justify-center rounded-xl border border-borda bg-cartao/88 backdrop-blur-[2px] px-6 py-10 text-center ${altura}`}
    >
      <div className={`mb-3 rounded-lg p-2.5 ${corFundo} ${corTexto}`}>
        <Icone size={20} />
      </div>
      <h3 className="text-base font-semibold text-tinta">{titulo}</h3>
      <p className="mt-1.5 max-w-lg text-xs leading-relaxed text-tinta-suave">{descricao}</p>
      <p className={`mt-3 max-w-lg text-xs font-medium ${corTexto}`}>
        {modo === 'estudio' ? `Estúdio: ${estudio}` : `Explorador: ${explorador}`}
      </p>
      <p className="mt-3 font-mono text-[11px] text-tinta-suave/80">{fonte}</p>
    </section>
  )
}
