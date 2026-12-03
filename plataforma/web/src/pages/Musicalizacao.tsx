import { Headphones, Music } from 'lucide-react'
import Abas, { type AbaDef } from '../components/Abas'
import PlaceholderSection from '../components/PlaceholderSection'

const ABAS: AbaDef[] = [
  { id: 'sonificacao', rotulo: 'Sonificação do Acervo' },
  { id: 'mapeamento', rotulo: 'Mapeamento e Áudio' },
]

export default function Musicalizacao() {
  return (
    <Abas abas={ABAS}>
      {(aba) => (
        <>
          {aba === 'sonificacao' && (
            <PlaceholderSection
              titulo="Sonificação de Poemas e Paletas (Em desenvolvimento)"
              icone={Music}
              descricao="Conversão de cores dominantes, métrica poética e estruturas de coocorrência em motivos musicais e paisagens sonoras."
              fonte="Módulo planejado · API /api/v1/acervos/portinari/musicalizacao"
              explorador="Ouvir composições geradas a partir de obras e poemas selecionados."
              estudio="Escolher escala, andamento, timbres e parâmetros de mapeamento cor-som."
              altura="min-h-80"
            />
          )}
          {aba === 'mapeamento' && (
            <PlaceholderSection
              titulo="Mapeamento Cromático e Rítmico (Em desenvolvimento)"
              icone={Headphones}
              descricao="Associação entre faixas HSV das pinturas, cadência dos versos e síntese de áudio exportável."
              fonte="Módulo em planejamento · data/acervos/portinari/musicalizacao/"
              explorador="Comparar partitura simplificada, paleta da obra e áudio gerado."
              estudio="Testar regras de mapeamento e exportar trechos em WAV ou MIDI."
              altura="min-h-80"
            />
          )}
        </>
      )}
    </Abas>
  )
}
