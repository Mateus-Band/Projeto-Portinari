import { lazy, Suspense, type ComponentProps } from 'react'

const PainelGrafico = lazy(() => import('./PainelGrafico'))
const PainelGrafoCanvas = lazy(() => import('./PainelGrafoCanvas'))
const PainelGrafoApi = lazy(() => import('../poemas/PainelGrafoApi'))
const PainelRedeCartas = lazy(() => import('../cartas/PainelRedeCartas'))

export function BlocoCarregamento({ rotulo = 'Carregando visualização...' }: { rotulo?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-56 items-center justify-center rounded-xl border border-borda bg-cartao/80 p-6 text-xs font-medium text-tinta-suave backdrop-blur-[2px]"
    >
      {rotulo}
    </div>
  )
}

export function PainelGraficoLazy(props: ComponentProps<typeof PainelGrafico>) {
  return (
    <Suspense fallback={<BlocoCarregamento rotulo="Carregando módulo gráfico..." />}>
      <PainelGrafico {...props} />
    </Suspense>
  )
}

export function PainelGrafoCanvasLazy(props: ComponentProps<typeof PainelGrafoCanvas>) {
  return (
    <Suspense fallback={<BlocoCarregamento rotulo="Carregando grafo interativo..." />}>
      <PainelGrafoCanvas {...props} />
    </Suspense>
  )
}

export function PainelGrafoApiLazy(props: ComponentProps<typeof PainelGrafoApi>) {
  return (
    <Suspense fallback={<BlocoCarregamento rotulo="Carregando rede de coocorrência da API..." />}>
      <PainelGrafoApi {...props} />
    </Suspense>
  )
}

export function PainelRedeCartasLazy(props: ComponentProps<typeof PainelRedeCartas>) {
  return (
    <Suspense fallback={<BlocoCarregamento rotulo="Carregando rede epistolar..." />}>
      <PainelRedeCartas {...props} />
    </Suspense>
  )
}
