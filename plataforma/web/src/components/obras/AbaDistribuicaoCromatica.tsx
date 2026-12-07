import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api/client'
import type { PaletasObrasResponse } from '../../api/types'
import { usePlataforma } from '../../context/PlataformaContext'
import { CarregandoPainel, ErroApiPainel, EstadoVazio } from '../EstadoApi'
import { PainelGraficoLazy } from '../visualizacoes/CarregadoresLazy'
import { rotuloFaixa } from './faixasCromaticas'

interface Props {
  onFiltrarGaleria: (filtro: { decada?: string; cor?: string }) => void
}

export default function AbaDistribuicaoCromatica({ onFiltrarGaleria }: Props) {
  const { acervo, modo } = usePlataforma()
  const corPrincipal = modo === 'estudio' ? '#c2590a' : '#1a6fb5'
  const corAcento = modo === 'estudio' ? 'text-estudio' : 'text-explorador'

  const [dados, setDados] = useState<PaletasObrasResponse | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<unknown>(null)

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErro(null)
    try {
      const resp = await api.obterPaletasObras(acervo.id)
      setDados(resp)
    } catch (err) {
      setErro(err)
    } finally {
      setCarregando(false)
    }
  }, [acervo.id])

  useEffect(() => {
    void carregar()
  }, [carregar])

  if (carregando && !dados) {
    return <CarregandoPainel rotulo="Agregando paletas cromáticas por década..." />
  }

  if (erro) {
    return <ErroApiPainel erro={erro} onTentarNovamente={() => void carregar()} />
  }

  if (!dados || dados.total_obras_com_cor === 0) {
    return (
      <EstadoVazio
        titulo="Sem dados cromáticos disponíveis"
        descricao="O arquivo obras_cores.csv não possui paletas extraídas neste acervo."
      />
    )
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <PainelGraficoLazy
          titulo="Distribuição global por faixa de cor"
          subtitulo={`${dados.total_obras_com_cor.toLocaleString('pt-BR')} obras com paleta predominante analisada`}
          series={[
            {
              nome: 'Obras',
              tipo: 'bar-horizontal',
              cor: corPrincipal,
              x: dados.global_faixas.map((f) => rotuloFaixa(f.faixa)),
              y: dados.global_faixas.map((f) => f.quantidade_obras),
            },
          ]}
          onSelecionarItem={(rotuloSel) => {
            const match = dados.global_faixas.find((f) => rotuloFaixa(f.faixa) === rotuloSel)
            if (match) onFiltrarGaleria({ cor: match.faixa })
          }}
        />

        <section className="rounded-xl border border-borda bg-cartao/88 p-5 backdrop-blur-[2px]">
          <h3 className="text-base font-semibold text-tinta">Faixas predominantes (clique para filtrar)</h3>
          <p className="mt-0.5 text-xs text-tinta-suave">
            Cor representativa média e participação média da cor dominante na tela
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {dados.global_faixas.map((faixa) => (
              <button
                key={faixa.faixa}
                type="button"
                onClick={() => onFiltrarGaleria({ cor: faixa.faixa })}
                className="flex items-center gap-2.5 rounded-lg border border-borda bg-papel/75 p-2.5 text-left transition-colors hover:border-tinta/40 hover:bg-papel"
              >
                <span
                  aria-hidden="true"
                  className="h-7 w-7 shrink-0 rounded-md border border-black/15"
                  style={{ backgroundColor: faixa.hex_representativo }}
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-tinta">
                    {rotuloFaixa(faixa.faixa)}
                  </p>
                  <p className="text-[11px] text-tinta-suave">
                    {faixa.quantidade_obras} · {(faixa.proporcao_media * 100).toFixed(0)}%
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>

      <section className="rounded-xl border border-borda bg-cartao/88 p-5 backdrop-blur-[2px]">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-tinta">Evolução cromática por década</h3>
            <p className="mt-0.5 text-xs text-tinta-suave">
              Barras empilhadas proporcionais. Clique em um segmento para abrir a galeria filtrada pela década e cor.
            </p>
          </div>
          <span className={`text-xs font-semibold ${corAcento}`}>
            {dados.por_decada.length} recortes temporais
          </span>
        </div>

        <div className="space-y-3">
          {dados.por_decada.map((dec) => {
            const rotuloDecada = dec.decada === 'sem_data' ? 'Sem data' : `${dec.decada}s`
            const decadaFiltro = dec.decada === 'sem_data' ? '' : dec.decada
            return (
              <div key={dec.decada} className="grid grid-cols-[78px_1fr_auto] items-center gap-3 text-xs">
                <span className="font-semibold text-tinta">{rotuloDecada}</span>
                <div className="flex h-7 overflow-hidden rounded-lg border border-borda bg-papel">
                  {dec.faixas.map((f) => {
                    const pct = (f.quantidade_obras / Math.max(1, dec.total_obras)) * 100
                    return (
                      <button
                        key={`${dec.decada}-${f.faixa}`}
                        type="button"
                        onClick={() => onFiltrarGaleria({ decada: decadaFiltro, cor: f.faixa })}
                        style={{
                          width: `${pct}%`,
                          backgroundColor: f.hex_representativo,
                        }}
                        title={`${rotuloDecada} · ${rotuloFaixa(f.faixa)}: ${f.quantidade_obras} obras (${pct.toFixed(1)}%)`}
                        aria-label={`${rotuloDecada}, ${rotuloFaixa(f.faixa)}: ${f.quantidade_obras} obras`}
                        className="h-full transition-opacity hover:opacity-85"
                      />
                    )
                  })}
                </div>
                <span className="w-16 text-right tabular-nums text-tinta-suave">
                  {dec.total_obras.toLocaleString('pt-BR')}
                </span>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
