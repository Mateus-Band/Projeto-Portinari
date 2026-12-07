import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { CheckCircle2, Sparkles } from 'lucide-react'
import { api, ErroApi } from '../../api/client'
import type {
  AvaliacaoClassificadorResponse,
  PredicaoBertimbauResponse,
} from '../../api/types'
import { usePlataforma } from '../../context/PlataformaContext'
import {
  CarregandoPainel,
  ErroApiPainel,
  EstadoVazio,
  extrairMensagemErro,
} from '../EstadoApi'

const EXEMPLOS_TRECHOS = [
  'Noite de lua sobre a terra roxa do povoado.',
  'Meninos brincando no campo sob o sol claro da manhã.',
]

export default function AbaClassificadorBertimbau() {
  const { acervo, statusModelos, modo } = usePlataforma()
  const corAcento = modo === 'estudio' ? 'text-estudio' : 'text-explorador'

  const [conjunto, setConjunto] = useState<'teste' | 'validacao'>('teste')
  const [avaliacao, setAvaliacao] = useState<AvaliacaoClassificadorResponse | null>(null)
  const [carregandoAval, setCarregandoAval] = useState(true)
  const [erroAval, setErroAval] = useState<unknown>(null)

  const [texto, setTexto] = useState(EXEMPLOS_TRECHOS[0])
  const [predizendo, setPredizendo] = useState(false)
  const [predicao, setPredicao] = useState<PredicaoBertimbauResponse | null>(null)
  const [avisoPredicao, setAvisoPredicao] = useState<string | null>(null)

  const carregarAvaliacao = useCallback(async () => {
    setCarregandoAval(true)
    setErroAval(null)
    try {
      const resp = await api.obterAvaliacaoClassificador(acervo.id, conjunto)
      setAvaliacao(resp)
    } catch (err) {
      setErroAval(err)
    } finally {
      setCarregandoAval(false)
    }
  }, [acervo.id, conjunto])

  useEffect(() => {
    void carregarAvaliacao()
  }, [carregarAvaliacao])

  const aoPredizer = async (e: FormEvent) => {
    e.preventDefault()
    if (texto.trim().length < 3) return
    setPredizendo(true)
    setAvisoPredicao(null)
    setPredicao(null)

    try {
      const resp = await api.predizerBertimbau(acervo.id, texto.trim())
      setPredicao(resp)
    } catch (err) {
      if (err instanceof ErroApi && err.status === 503) {
        setAvisoPredicao(extrairMensagemErro(err))
      } else {
        setAvisoPredicao(extrairMensagemErro(err))
      }
    } finally {
      setPredizendo(false)
    }
  }

  const pct = (v: number) => `${(v * 100).toFixed(1)}%`

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-borda bg-cartao/88 px-4 py-3 backdrop-blur-[2px]">
        <div>
          <h3 className="text-sm font-semibold text-tinta">Avaliação estilométrica pré-computada</h3>
          <p className="text-xs text-tinta-suave">
            Comparação de autoria (Portinari vs. corpus de referência)
          </p>
        </div>

        <div role="group" aria-label="Conjunto de avaliação" className="flex rounded-lg border border-borda bg-papel p-1">
          {(['teste', 'validacao'] as const).map((op) => {
            const ativo = conjunto === op
            return (
              <button
                key={op}
                type="button"
                aria-pressed={ativo}
                onClick={() => setConjunto(op)}
                className={[
                  'min-h-9 rounded-md px-3 py-1 text-xs font-semibold capitalize transition-colors',
                  ativo ? 'bg-marinho text-white' : 'text-tinta-suave hover:text-tinta',
                ].join(' ')}
              >
                {op === 'validacao' ? 'Validação' : 'Teste'}
              </button>
            )
          })}
        </div>
      </div>

      {carregandoAval ? (
        <CarregandoPainel rotulo="Carregando matriz de confusão do BERTimbau..." />
      ) : erroAval ? (
        <ErroApiPainel erro={erroAval} onTentarNovamente={() => void carregarAvaliacao()} />
      ) : !avaliacao || !avaliacao.disponivel ? (
        <EstadoVazio
          titulo="Resultados de avaliação ausentes"
          descricao="Os arquivos CSV de avaliação do classificador não estão presentes neste acervo."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_1.15fr]">
          <div className="grid grid-cols-2 gap-3">
            {[
              { rotulo: 'Acurácia', valor: pct(avaliacao.acuracia), detalhe: `${avaliacao.total_amostras} amostras` },
              { rotulo: 'Precisão', valor: pct(avaliacao.precisao), detalhe: 'Classe Portinari' },
              { rotulo: 'Revocação', valor: pct(avaliacao.revocacao), detalhe: 'Sensibilidade' },
              { rotulo: 'F1-Score', valor: pct(avaliacao.f1), detalhe: 'Média harmônica' },
            ].map((m) => (
              <div
                key={m.rotulo}
                className="rounded-xl border border-borda bg-cartao/88 p-4 backdrop-blur-[2px]"
              >
                <p className={`text-2xl font-semibold ${corAcento}`}>{m.valor}</p>
                <p className="mt-1 text-xs font-semibold text-tinta">{m.rotulo}</p>
                <p className="text-[11px] text-tinta-suave">{m.detalhe}</p>
              </div>
            ))}
          </div>

          <section className="rounded-xl border border-borda bg-cartao/88 p-5 backdrop-blur-[2px]">
            <h4 className="text-sm font-semibold text-tinta">Matriz de confusão (2×2)</h4>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-center text-xs">
                <thead>
                  <tr>
                    <th className="p-2 text-left text-tinta-suave" />
                    <th className="p-2 font-semibold text-tinta">Previsto: Portinari</th>
                    <th className="p-2 font-semibold text-tinta">Previsto: Outro</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th className="p-2 text-left font-semibold text-tinta">Real: Portinari</th>
                    <td className="rounded-tl-lg border border-borda bg-emerald-50 p-3 font-semibold text-emerald-900">
                      {avaliacao.matriz_confusao.tp} <span className="block text-[10px] font-normal">VP</span>
                    </td>
                    <td className="rounded-tr-lg border border-borda bg-amber-50/70 p-3 font-semibold text-amber-900">
                      {avaliacao.matriz_confusao.fn} <span className="block text-[10px] font-normal">FN</span>
                    </td>
                  </tr>
                  <tr>
                    <th className="p-2 text-left font-semibold text-tinta">Real: Outro</th>
                    <td className="rounded-bl-lg border border-borda bg-amber-50/70 p-3 font-semibold text-amber-900">
                      {avaliacao.matriz_confusao.fp} <span className="block text-[10px] font-normal">FP</span>
                    </td>
                    <td className="rounded-br-lg border border-borda bg-emerald-50 p-3 font-semibold text-emerald-900">
                      {avaliacao.matriz_confusao.tn} <span className="block text-[10px] font-normal">VN</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      <section className="rounded-xl border border-borda bg-cartao/88 p-5 backdrop-blur-[2px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles size={17} className={corAcento} />
            <h3 className="text-sm font-semibold text-tinta">Inferência ao vivo (BERTimbau)</h3>
          </div>
          <span
            className={[
              'rounded-full px-2.5 py-0.5 text-[11px] font-medium',
              statusModelos?.bertimbau_pesos
                ? 'bg-emerald-50 text-emerald-800'
                : 'bg-amber-50 text-amber-800',
            ].join(' ')}
          >
            {statusModelos?.bertimbau_pesos
              ? 'Pesos locais disponíveis'
              : 'Pesos locais opcionais (~435 MB) ausentes'}
          </span>
        </div>

        <form onSubmit={aoPredizer} className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-2">
            {EXEMPLOS_TRECHOS.map((ex, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setTexto(ex)}
                className="rounded-full border border-borda bg-papel px-3 py-1 text-[11px] text-tinta-suave hover:text-tinta"
              >
                Exemplo {idx + 1}
              </button>
            ))}
          </div>

          <textarea
            rows={3}
            minLength={3}
            maxLength={4000}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Cole um ou mais versos para estimar a probabilidade estilística..."
            className="w-full rounded-lg border border-borda bg-papel p-3 text-sm text-tinta"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] text-tinta-suave">{texto.trim().length} / 4.000 caracteres</span>
            <button
              type="submit"
              disabled={predizendo || texto.trim().length < 3}
              className="min-h-10 rounded-lg bg-marinho px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-marinho-card disabled:opacity-50"
            >
              {predizendo ? 'Classificando...' : 'Classificar trecho'}
            </button>
          </div>
        </form>

        {predicao && (
          <div className="mt-4 rounded-lg border border-emerald-600/30 bg-emerald-50/70 p-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-950">
                <CheckCircle2 size={15} />
                {predicao.autor_portinari ? 'Compatível com Portinari' : 'Mais próximo do corpus de referência'}
              </span>
              <span className="font-semibold text-emerald-900">
                {(predicao.probabilidade_portinari * 100).toFixed(1)}%
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white">
              <div
                className="h-full rounded-full bg-emerald-600"
                style={{ width: `${Math.round(predicao.probabilidade_portinari * 100)}%` }}
              />
            </div>
          </div>
        )}

        {avisoPredicao && (
          <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-50 px-3 py-2 text-xs text-amber-950">
            {avisoPredicao}
          </p>
        )}
      </section>
    </div>
  )
}
