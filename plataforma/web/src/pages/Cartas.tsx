import { useState } from 'react'
import Abas, { type AbaDef } from '../components/Abas'
import AbaInspetorOcr from '../components/cartas/AbaInspetorOcr'
import AbaTimelineCartas from '../components/cartas/AbaTimelineCartas'
import { PainelRedeCartasLazy } from '../components/visualizacoes/CarregadoresLazy'

const ABAS: AbaDef[] = [
  { id: 'timeline', rotulo: 'Linha do Tempo e Remetentes' },
  { id: 'rede', rotulo: 'Rede Epistolar' },
  { id: 'inspetor', rotulo: 'Inspetor Imagem vs. OCR vs. Metadado' },
]

export default function Cartas() {
  const [abaAtiva, setAbaAtiva] = useState('timeline')
  const [filtroTimeline, setFiltroTimeline] = useState<{ remetente?: string } | undefined>(undefined)
  const [idDocInspetor, setIdDocInspetor] = useState('CO_0001')

  const abrirNoInspetor = (idDoc: string) => {
    setIdDocInspetor(idDoc)
    setAbaAtiva('inspetor')
  }

  const filtrarPorCorrespondente = (nome: string) => {
    setFiltroTimeline({ remetente: nome })
    setAbaAtiva('timeline')
  }

  return (
    <Abas abas={ABAS} abaAtiva={abaAtiva} onMudarAba={setAbaAtiva}>
      {(aba) => (
        <>
          {aba === 'timeline' && (
            <AbaTimelineCartas filtroInicial={filtroTimeline} onAbrirOcr={abrirNoInspetor} />
          )}
          {aba === 'rede' && (
            <PainelRedeCartasLazy onSelecionarCorrespondente={filtrarPorCorrespondente} />
          )}
          {aba === 'inspetor' && <AbaInspetorOcr idDocInicial={idDocInspetor} />}
        </>
      )}
    </Abas>
  )
}
