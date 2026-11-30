import { CalendarRange, FileSearch, FileText, Image, Share2 } from 'lucide-react'
import Abas, { type AbaDef } from '../components/Abas'
import PlaceholderSection from '../components/PlaceholderSection'

const ABAS: AbaDef[] = [
  { id: 'timeline', rotulo: 'Linha do Tempo e Remetentes' },
  { id: 'rede', rotulo: 'Rede Epistolar' },
  { id: 'inspetor', rotulo: 'Inspetor Imagem vs. OCR vs. Metadado' },
]

export default function Cartas() {
  return (
    <Abas abas={ABAS}>
      {(aba) => (
        <>
          {aba === 'timeline' && (
            <PlaceholderSection
              titulo="Explorador Temporal e Remetentes"
              icone={CalendarRange}
              descricao="Séries temporais, distribuição por tipo documental (cartas, telegramas, bilhetes) e ranking dos principais interlocutores."
              fonte="data/acervos/portinari/correspondencias/processados/correspondencias.csv"
              explorador="Filtrar correspondências por ano, remetente, destinatário e palavra no resumo."
              estudio="Cruzar lacunas de datas e exportar recortes filtrados das 4.147 cartas."
              altura="min-h-80"
            />
          )}
          {aba === 'rede' && (
            <PlaceholderSection
              titulo="Rede Social das Correspondências"
              icone={Share2}
              descricao="Grafo interativo de interlocutores conectados a Portinari, com identificação de núcleos e pontes entre períodos."
              fonte="data/acervos/portinari/correspondencias/processados/correspondencias.csv"
              explorador="Clicar em um interlocutor para abrir sua lista de cartas e conexões."
              estudio="Definir peso mínimo de trocas e método de agrupamento na rede."
              altura="min-h-80"
            />
          )}
          {aba === 'inspetor' && (
            <div className="grid gap-4 lg:grid-cols-3">
              <PlaceholderSection
                titulo="1. Imagem Original"
                icone={Image}
                descricao="Visualização com zoom da página digitalizada (manuscrita ou datilografada)."
                fonte="correspondencias/imagens/"
                explorador="Conferir caligrafia, timbres e carimbos."
                estudio="Sinalizar páginas com baixa resolução ou corte."
                altura="min-h-80"
              />
              <PlaceholderSection
                titulo="2. Transcrição OCR"
                icone={FileText}
                descricao="Texto diplomático fiel linha a linha ao lado da versão normalizada."
                fonte="correspondencias/ocr/OCR_normalizado.jsonl"
                explorador="Ler o texto integral com marcação de trechos ilegíveis."
                estudio="Validar alinhamento e corrigir identificação de documentos órfãos."
                altura="min-h-80"
              />
              <PlaceholderSection
                titulo="3. Metadados Oficiais"
                icone={FileSearch}
                descricao="Remetente, destinatário, data catalogada e resumo curatorial do acervo."
                fonte="correspondencias/processados/correspondencias.csv"
                explorador="Consultar contexto histórico e onomástico."
                estudio="Conferir divergências entre etiqueta lida e catálogo."
                altura="min-h-80"
              />
            </div>
          )}
        </>
      )}
    </Abas>
  )
}
