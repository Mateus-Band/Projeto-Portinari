import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api/client'
import type { LexicoResponse, MorfologiaResponse } from '../../api/types'
import { usePlataforma } from '../../context/PlataformaContext'
import { CarregandoPainel, ErroApiPainel, EstadoVazio } from '../EstadoApi'
import { PainelGraficoLazy } from '../visualizacoes/CarregadoresLazy'

export default function AbaLexicoMorfologia() {
  const { acervo, modo } = usePlataforma()
  const corPrincipal = modo === 'estudio' ? '#c2590a' : '#1a6fb5'

  const [semStopwords, setSemStopwords] = useState(true)
  const [topN, setTopN] = useState(20)

  const [lexico, setLexico] = useState<LexicoResponse | null>(null)
  const [morfologia, setMorfologia] = useState<MorfologiaResponse | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<unknown>(null)

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErro(null)
    try {
      const [resLexico, resMorf] = await Promise.all([
        api.obterLexicoPoemas(acervo.id, { sem_stopwords: semStopwords, top_n: topN }),
        api.obterMorfologiaPoemas(acervo.id, { sem_stopwords: semStopwords, top_tracos: 15 }),
      ])
      setLexico(resLexico)
      setMorfologia(resMorf)
    } catch (err) {
      setErro(err)
    } finally {
      setCarregando(false)
    }
  }, [acervo.id, semStopwords, topN])

  useEffect(() => {
    void carregar()
  }, [carregar])

  if (carregando && !lexico) {
    return <CarregandoPainel rotulo="Calculando estatísticas lexicais e morfológicas..." />
  }

  if (erro) {
    return <ErroApiPainel erro={erro} onTentarNovamente={() => void carregar()} />
  }

  if (!lexico) return null

  const corAcentoTexto = modo === 'estudio' ? 'text-estudio' : 'text-explorador'
  const kpis = [
    { rotulo: 'Poemas', valor: lexico.n_poemas.toLocaleString('pt-BR'), sub: 'Corpus analisado' },
    {
      rotulo: 'Tokens',
      valor: lexico.n_tokens_total.toLocaleString('pt-BR'),
      sub: semStopwords ? 'Sem stopwords' : 'Todas as ocorrências',
    },
    {
      rotulo: 'Tipos (vocabulário)',
      valor: lexico.n_tipos.toLocaleString('pt-BR'),
      sub: `TTR global: ${(lexico.ttr_global * 100).toFixed(1)}%`,
    },
    {
      rotulo: 'Hapax legomena',
      valor: lexico.hapax.toLocaleString('pt-BR'),
      sub: `${(lexico.prop_hapax_vocabulario * 100).toFixed(1)}% do vocabulário`,
    },
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-borda bg-cartao/88 px-4 py-3 backdrop-blur-[2px]">
        <label
          htmlFor="lexico-stopwords"
          className="flex cursor-pointer items-center gap-2 text-xs font-medium text-tinta"
        >
          <input
            id="lexico-stopwords"
            type="checkbox"
            checked={semStopwords}
            onChange={(e) => setSemStopwords(e.target.checked)}
            className="h-4 w-4"
          />
          Remover stopwords do português
        </label>

        <div className="flex items-center gap-2 text-xs">
          <label htmlFor="lexico-topn" className="font-medium text-tinta">
            Top palavras:
          </label>
          <select
            id="lexico-topn"
            value={topN}
            onChange={(e) => setTopN(Number(e.target.value))}
            className="rounded-lg border border-borda bg-papel px-2.5 py-1.5 text-xs font-medium text-tinta"
          >
            {[10, 20, 30, 50].map((v) => (
              <option key={v} value={v}>
                {v} termos
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {kpis.map((item) => (
          <div
            key={item.rotulo}
            className="rounded-xl border border-borda bg-cartao/88 p-4 backdrop-blur-[2px]"
          >
            <p className={`text-xl font-semibold ${corAcentoTexto}`}>{item.valor}</p>
            <p className="mt-0.5 text-xs font-semibold text-tinta">{item.rotulo}</p>
            <p className="mt-0.5 text-[11px] text-tinta-suave">{item.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <PainelGraficoLazy
          titulo="Palavras mais frequentes"
          subtitulo={`Ranking das ${lexico.top_palavras.length} formas mais recorrentes`}
          series={[
            {
              nome: 'Frequência',
              tipo: 'bar-horizontal',
              cor: corPrincipal,
              x: lexico.top_palavras.map((p) => p.palavra),
              y: lexico.top_palavras.map((p) => p.freq),
            },
          ]}
        />

        <PainelGraficoLazy
          titulo="Curva de Zipf (Rank × Frequência)"
          subtitulo="Distribuição de cauda longa do vocabulário poético"
          series={[
            {
              nome: 'Ocorrências por rank',
              tipo: 'line',
              cor: corPrincipal,
              x: lexico.curva_zipf.map((p) => `#${p.rank} (${p.palavra})`),
              y: lexico.curva_zipf.map((p) => p.freq),
            },
          ]}
        />
      </div>

      {morfologia && morfologia.disponivel ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <PainelGraficoLazy
            titulo="Classes gramaticais (UPOS)"
            subtitulo={semStopwords ? 'Contagem sem stopwords' : 'Todas as ocorrências'}
            series={[
              {
                nome: 'Classes UPOS',
                tipo: 'bar-horizontal',
                cor: '#172230',
                x: morfologia.classes_pos.map((c) => c.pos),
                y: morfologia.classes_pos.map((c) => (semStopwords ? c.n_sem_stop : c.n_todas)),
              },
            ]}
          />

          <section className="rounded-xl border border-borda bg-cartao/88 p-5 backdrop-blur-[2px]">
            <h3 className="text-base font-semibold text-tinta">Traços morfológicos</h3>
            <p className="mt-0.5 text-xs text-tinta-suave">
              Principais categorias flexionais anotadas no corpus
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-borda text-tinta-suave">
                    <th className="py-2 pr-3 font-semibold">Traço</th>
                    <th className="py-2 px-3 text-right font-semibold">Ocorrências</th>
                    <th className="py-2 pl-3 text-right font-semibold">Proporção</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borda/60">
                  {morfologia.tracos.map((t) => (
                    <tr key={t.traco}>
                      <td className="py-2 pr-3 font-mono text-[11px] font-medium text-tinta">
                        {t.traco}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums text-tinta-suave">
                        {(semStopwords ? t.n_sem_stop : t.n_todas).toLocaleString('pt-BR')}
                      </td>
                      <td className="py-2 pl-3 text-right tabular-nums text-tinta-suave">
                        {(t.prop_palavras * 100).toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : (
        <EstadoVazio
          titulo="Tabela morfológica pré-computada ausente"
          descricao="Este acervo ainda não possui arquivos morf_pos.csv e morf_tracos.csv sincronizados."
        />
      )}
    </div>
  )
}
