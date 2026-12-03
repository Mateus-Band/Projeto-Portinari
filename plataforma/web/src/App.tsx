import { lazy, Suspense } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { BlocoCarregamento } from './components/visualizacoes/CarregadoresLazy'
import { PlataformaProvider } from './context/PlataformaContext'
import VisaoGeral from './pages/VisaoGeral'

const Poemas = lazy(() => import('./pages/Poemas'))
const Cartas = lazy(() => import('./pages/Cartas'))
const ObrasCores = lazy(() => import('./pages/ObrasCores'))
const Musicalizacao = lazy(() => import('./pages/Musicalizacao'))
const Estudio = lazy(() => import('./pages/Estudio'))

export default function App() {
  return (
    <PlataformaProvider>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<VisaoGeral />} />
            <Route
              path="/poemas"
              element={
                <Suspense fallback={<BlocoCarregamento rotulo="Carregando módulo de poemas..." />}>
                  <Poemas />
                </Suspense>
              }
            />
            <Route
              path="/cartas"
              element={
                <Suspense fallback={<BlocoCarregamento rotulo="Carregando módulo de cartas..." />}>
                  <Cartas />
                </Suspense>
              }
            />
            <Route
              path="/obras"
              element={
                <Suspense fallback={<BlocoCarregamento rotulo="Carregando galeria de obras..." />}>
                  <ObrasCores />
                </Suspense>
              }
            />
            <Route
              path="/musicalizacao"
              element={
                <Suspense fallback={<BlocoCarregamento rotulo="Carregando módulo de musicalização..." />}>
                  <Musicalizacao />
                </Suspense>
              }
            />
            <Route
              path="/estudio"
              element={
                <Suspense fallback={<BlocoCarregamento rotulo="Carregando Estúdio de Análise..." />}>
                  <Estudio />
                </Suspense>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </HashRouter>
    </PlataformaProvider>
  )
}
