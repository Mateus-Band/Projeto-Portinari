import { useState } from 'react'
import Abas, { type AbaDef } from '../components/Abas'
import AbaDistribuicaoCromatica from '../components/obras/AbaDistribuicaoCromatica'
import AbaExtratorPaleta from '../components/obras/AbaExtratorPaleta'
import AbaGaleriaObras from '../components/obras/AbaGaleriaObras'

const ABAS: AbaDef[] = [
  { id: 'galeria', rotulo: 'Galeria por Cor e Década' },
  { id: 'distribuicao', rotulo: 'Distribuição Cromática' },
  { id: 'extrator', rotulo: 'Extrator de Paleta' },
]

export default function ObrasCores() {
  const [abaAtiva, setAbaAtiva] = useState('galeria')
  const [filtroGaleria, setFiltroGaleria] = useState<{ decada?: string; cor?: string } | undefined>(
    undefined
  )

  const filtrarEIrParaGaleria = (filtro: { decada?: string; cor?: string }) => {
    setFiltroGaleria({ ...filtro })
    setAbaAtiva('galeria')
  }

  return (
    <Abas abas={ABAS} abaAtiva={abaAtiva} onMudarAba={setAbaAtiva}>
      {(aba) => (
        <>
          {aba === 'galeria' && <AbaGaleriaObras filtroInicial={filtroGaleria} />}
          {aba === 'distribuicao' && (
            <AbaDistribuicaoCromatica onFiltrarGaleria={filtrarEIrParaGaleria} />
          )}
          {aba === 'extrator' && <AbaExtratorPaleta />}
        </>
      )}
    </Abas>
  )
}
