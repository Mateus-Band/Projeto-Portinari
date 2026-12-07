import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, CheckCircle2, Clock, Headphones, Music } from 'lucide-react'
import { api } from '../api/client'
import type { StatusMusicalizacaoResponse } from '../api/types'
import Abas, { type AbaDef } from '../components/Abas'
import { CarregandoPainel, ErroApiPainel } from '../components/EstadoApi'
import { usePlataforma } from '../context/PlataformaContext'

const ABAS: AbaDef[] = [
  { id: 'sonificacao', rotulo: 'Sonificação do Acervo' },
  { id: 'mapeamento', rotulo: 'Mapeamento e Áudio' },
]

export default function Musicalizacao() {
  const { acervo, modo } = usePlataforma()
  const corAcento = modo === 'estudio' ? 'text-estudio' : 'text-explorador'

  const [dados, setDados] = useState<StatusMusicalizacaoResponse | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<unknown>(null)

  const carregarStatus = useCallback(async () => {
    setCarregando(true)
    setErro(null)
    try {
      const resp = await api.obterStatusMusicalizacao(acervo.id)
      setDados(resp)
    } catch (err) {
      setErro(err)
    } finally {
      setCarregando(false)
    }
  }, [acervo.id])

  useEffect(() => {
    void carregarStatus()
  }, [carregarStatus])

  if (carregando && !dados) {
    return <CarregandoPainel rotulo="Consultando contrato do módulo de musicalização..." />
  }

  if (erro) {
    return <ErroApiPainel erro={erro} onTentarNovamente={() => void carregarStatus()} />
  }

  if (!dados) return null

  const fontes = [
    {
      chave: 'poemas',
      rotulo: 'Corpus de poemas e métricas',
      pronto: Boolean(dados.fontes_prontas.poemas),
      to: '/poemas',
    },
    {
      chave: 'paletas_obras',
      rotulo: 'Paletas cromáticas das obras',
      pronto: Boolean(dados.fontes_prontas.paletas_obras),
      to: '/obras',
    },
  ]

  const buscarModulo = (id: string) => dados.modulos_planejados.find((m) => m.id === id)

  return (
    <div className="space-y-5">
      <section className="space-y-4 rounded-xl border border-borda bg-cartao/88 p-5 backdrop-blur-[2px]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-tinta">
              Estado do contrato de musicalização ({dados.acervo_id})
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-tinta-suave">{dados.mensagem}</p>
          </div>
          <span
            className={[
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold capitalize',
              dados.disponivel
                ? 'bg-emerald-50 text-emerald-800'
                : 'bg-amber-50 text-amber-800',
            ].join(' ')}
          >
            <Clock size={13} />
            {dados.status}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {fontes.map((f) => (
            <Link
              key={f.chave}
              to={f.to}
              className="flex items-center justify-between gap-2 rounded-lg border border-borda bg-papel/70 px-4 py-3 text-xs transition-colors hover:border-tinta/35 hover:bg-papel"
            >
              <div className="flex items-center gap-2">
                <CheckCircle2
                  size={16}
                  className={f.pronto ? 'text-emerald-600' : 'text-tinta-suave'}
                />
                <div>
                  <p className="font-semibold text-tinta">{f.rotulo}</p>
                  <p className="text-[11px] text-tinta-suave">
                    {f.pronto ? 'Fonte pronta para sonificação' : 'Fonte ainda não disponível'}
                  </p>
                </div>
              </div>
              <ArrowUpRight size={15} className={corAcento} />
            </Link>
          ))}
        </div>
      </section>

      <Abas abas={ABAS}>
        {(aba) => {
          const modulo = buscarModulo(aba)
          const Icone = aba === 'sonificacao' ? Music : Headphones
          return (
            <section className="space-y-4 rounded-xl border border-borda bg-cartao/88 p-6 backdrop-blur-[2px]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-papel p-2.5 text-tinta">
                    <Icone size={20} className={corAcento} />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-tinta">
                      {modulo?.nome ?? (aba === 'sonificacao' ? 'Sonificação do Acervo' : 'Mapeamento e Áudio')}
                    </h3>
                    <p className="mt-1 max-w-2xl text-xs leading-relaxed text-tinta-suave">
                      {modulo?.descricao}
                    </p>
                  </div>
                </div>
                <span className="rounded-full border border-borda bg-papel px-2.5 py-1 text-[11px] font-medium capitalize text-tinta-suave">
                  {modulo?.status ?? dados.status}
                </span>
              </div>

              {modulo && modulo.formatos_saida.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-tinta">Formatos de saída previstos:</span>
                  {modulo.formatos_saida.map((fmt) => (
                    <span
                      key={fmt}
                      className="rounded-md border border-borda bg-papel px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase text-tinta"
                    >
                      {fmt}
                    </span>
                  ))}
                </div>
              )}

              <div className="grid gap-3 pt-1 sm:grid-cols-2">
                <div className="rounded-lg border border-borda/80 bg-papel/65 p-3.5 text-xs">
                  <p className="font-semibold text-tinta">No Modo Explorador</p>
                  <p className="mt-1 text-tinta-suave">
                    {aba === 'sonificacao'
                      ? 'Ouvir composições geradas a partir de obras e poemas selecionados.'
                      : 'Comparar partitura simplificada, paleta da obra e áudio gerado.'}
                  </p>
                </div>
                <div className="rounded-lg border border-borda/80 bg-papel/65 p-3.5 text-xs">
                  <p className="font-semibold text-tinta">No Modo Estúdio</p>
                  <p className="mt-1 text-tinta-suave">
                    {aba === 'sonificacao'
                      ? 'Escolher escala, andamento, timbres e parâmetros de mapeamento cor-som.'
                      : 'Testar regras de mapeamento e exportar trechos em WAV ou MIDI.'}
                  </p>
                </div>
              </div>
            </section>
          )
        }}
      </Abas>
    </div>
  )
}
