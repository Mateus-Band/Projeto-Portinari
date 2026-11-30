import { Grid, PieChart, Pipette, Upload } from 'lucide-react'
import Abas, { type AbaDef } from '../components/Abas'
import PlaceholderSection from '../components/PlaceholderSection'
import { usePlataforma } from '../context/PlataformaContext'

const ABAS: AbaDef[] = [
  { id: 'galeria', rotulo: 'Galeria por Cor e Década' },
  { id: 'distribuicao', rotulo: 'Distribuição Cromática' },
  { id: 'extrator', rotulo: 'Extrator de Paleta' },
]

export default function ObrasCores() {
  const { modo } = usePlataforma()

  return (
    <Abas abas={ABAS}>
      {(aba) => (
        <>
          {aba === 'galeria' && (
            <PlaceholderSection
              titulo="Galeria das 1.826 Obras por Cor e Década"
              icone={Grid}
              descricao="Catálogo visual filtrável por faixa cromática predominante, década, técnica, suporte e tema."
              fonte="data/acervos/portinari/obras/processados/obras_cores.csv"
              explorador="Navegar pelas obras e comparar paletas ao lado dos metadados curatoriais."
              estudio="Auditar registros sem imagem ou com dimensões ausentes."
              altura="min-h-80"
            />
          )}
          {aba === 'distribuicao' && (
            <PlaceholderSection
              titulo="Evolução Cromática por Década"
              icone={PieChart}
              descricao="Gráficos comparando a proporção de cores predominantes ao longo das fases artísticas de Portinari."
              fonte="data/acervos/portinari/obras/processados/obras_cores.csv"
              explorador="Inspecionar transições cromáticas entre décadas."
              estudio="Alternar método de quantização (K-means, Mean Shift e binning HSV)."
              altura="min-h-80"
            />
          )}
          {aba === 'extrator' && (
            <div className="space-y-4">
              {modo === 'estudio' && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-estudio/30 bg-estudio-claro/40 p-4">
                  <div className="flex items-center gap-3">
                    <Upload size={20} className="text-estudio" />
                    <div>
                      <p className="text-sm font-semibold">Upload demonstrativo para extração ao vivo</p>
                      <p className="text-xs text-tinta-suave">
                        Na Fase 4, esta área envia a imagem para POST /api/v1/acervos/portinari/estudio/cores/extrair.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled
                    className="cursor-not-allowed rounded-lg bg-estudio/60 px-4 py-2 text-xs font-semibold text-white"
                  >
                    Selecionar imagem (em breve)
                  </button>
                </div>
              )}
              <PlaceholderSection
                titulo="Extrator de Paleta Cromática"
                icone={Pipette}
                descricao="Aplicação dos módulos de src/portinari/cores/ sobre qualquer pintura para calcular cores dominantes e proporções."
                fonte="src/portinari/cores/"
                explorador="Ver exemplos pré-processados do método de extração cromática."
                estudio="Subir nova imagem e escolher quantidade de agrupamentos (k) e espaço HSV."
                altura="min-h-72"
              />
            </div>
          )}
        </>
      )}
    </Abas>
  )
}
