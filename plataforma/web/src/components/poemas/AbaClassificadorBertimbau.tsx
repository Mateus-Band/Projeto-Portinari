import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { AlertTriangle, BookOpenText, CheckCircle2, Sparkles } from 'lucide-react'
import { api, ErroApi } from '../../api/client'
import type {
  AvaliacaoClassificadorResponse,
  PredicaoBertimbauResponse,
} from '../../api/types'
import { usePlataforma } from '../../context/PlataformaContext'
import {
  AvisoModoVitrine,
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
  const { acervo, statusModelos, modo, modoVitrine } = usePlataforma()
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

      <section
        aria-label="Protocolo experimental e datasets"
        className="space-y-4 rounded-xl border border-borda bg-cartao/88 p-5 backdrop-blur-[2px]"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-borda pb-3">
          <div className="flex items-center gap-2">
            <BookOpenText size={17} className={corAcento} />
            <h3 className="text-sm font-semibold text-tinta">Protocolo experimental e datasets</h3>
          </div>
          <span className="text-[11px] font-medium text-tinta-suave">
            gerador_base_corrigido.ipynb · BERTimbau
          </span>
        </div>

        <div
          className={[
            'flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed',
            conjunto === 'validacao'
              ? 'border-amber-500/35 bg-amber-50/80 text-amber-950'
              : 'border-borda/80 bg-papel/75 text-tinta-suave',
          ].join(' ')}
        >
          {conjunto === 'validacao' && (
            <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-700" />
          )}
          <p>
            {conjunto === 'validacao' ? (
              <>
                <strong className="font-semibold">Atenção ao conjunto Validação:</strong> o arquivo{' '}
                <code>val_resultados.csv</code> reúne <strong>67 amostras</strong> (22 de Portinari e 45
                textos externos) de uma rodada exploratória anterior, com classes desbalanceadas e textos
                heterogêneos na classe negativa (incluindo trechos em prosa e notícias). Ele não equivale ao
                protocolo controlado do conjunto <strong>Teste</strong>.
              </>
            ) : (
              <>
                <strong className="font-semibold text-tinta">Conjunto ativo (Teste):</strong> o arquivo{' '}
                <code>resultados_teste.csv</code> avalia <strong>124 fragmentos balanceados</strong> (62 de
                Portinari e 62 de 5 poetas brasileiros inéditos no treino), sem vazamento de poema nem de
                autor.
              </>
            )}
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-lg border border-borda/80 bg-papel/65 p-3.5 text-xs leading-relaxed text-tinta-suave">
            <p className="font-semibold text-tinta">Composição e divisão dos dados</p>
            <ul className="mt-2 space-y-1.5">
              <li>
                <strong className="text-tinta">Classe Portinari (1):</strong> 111 poemas de{' '}
                <code>poemas.csv</code>, divididos <strong>por poema</strong> (80/20,{' '}
                <code>random_state=42</code>) antes da fatiação em blocos.
              </li>
              <li>
                <strong className="text-tinta">Classe referência (0):</strong> 23 poetas brasileiros de{' '}
                <code>portuguese-poems.csv</code> divididos <strong>por autor</strong> (80/20). Os 5
                autores do teste (<em>Cecília Meireles</em>, <em>Paulo Leminski</em>,{' '}
                <em>Joaquim Cardozo</em>, <em>Raquel Naveira</em> e <em>Adélia Prado</em>) não entram no
                treino.
              </li>
              <li>
                <strong className="text-tinta">Segmentação e balanceamento:</strong> blocos contínuos de{' '}
                <strong>40 palavras</strong> (descartando restos menores que 15 palavras), balanceados 1:1
                em <strong>398 fragmentos de treino</strong> (199 por classe) e{' '}
                <strong>124 de teste</strong> (62 por classe).
              </li>
            </ul>
          </div>

          <div className="rounded-lg border border-borda/80 bg-papel/65 p-3.5 text-xs leading-relaxed text-tinta-suave">
            <p className="font-semibold text-tinta">Modelo, validação cruzada e votação</p>
            <ul className="mt-2 space-y-1.5">
              <li>
                <strong className="text-tinta">Arquitetura e treino:</strong>{' '}
                <code>neuralmind/bert-base-portuguese-cased</code> (BERTimbau), janela de{' '}
                <code>128</code> tokens (0/398 blocos truncados no treino), 4 épocas,{' '}
                <code>lr = 2e-5</code>, <code>batch_size = 8</code>, <code>weight_decay = 0,01</code>.
              </li>
              <li>
                <strong className="text-tinta">GroupKFold (5 folds):</strong> agrupado por poema
                (Portinari) e por autor (referência), com acurácia média de{' '}
                <strong className="tabular-nums text-tinta">91,19% ± 6,86%</strong> (98,54%, 84,60%,
                81,75%, 97,91% e 93,14% por fold).
              </li>
              <li>
                <strong className="text-tinta">Votação por poema inteiro (210 poemas):</strong> voto
                majoritário dos blocos em 23 poemas de Portinari vs. 187 de outros poetas atingiu{' '}
                <strong className="tabular-nums text-tinta">96% de acurácia</strong> (precisão 74%,
                revocação 100% e F1 85% na classe Portinari).
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-borda bg-cartao/88 p-5 backdrop-blur-[2px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles size={17} className={corAcento} />
            <h3 className="text-sm font-semibold text-tinta">Inferência ao vivo (BERTimbau)</h3>
          </div>
          <span
            className={[
              'rounded-full px-2.5 py-0.5 text-[11px] font-medium',
              statusModelos?.bertimbau_pesos && !modoVitrine
                ? 'bg-emerald-50 text-emerald-800'
                : 'bg-amber-50 text-amber-800',
            ].join(' ')}
          >
            {modoVitrine
              ? 'Disponível com API conectada'
              : statusModelos?.bertimbau_pesos
                ? 'Pesos locais disponíveis'
                : 'Pesos locais opcionais (~435 MB) ausentes'}
          </span>
        </div>

        {modoVitrine && (
          <div className="mt-3">
            <AvisoModoVitrine
              titulo="Inferência disponível com API FastAPI conectada"
              descricao="A avaliação pré-computada e o protocolo experimental acima já estão disponíveis nesta vitrine; classificar novos textos exige o servidor com os pesos do BERTimbau."
            />
          </div>
        )}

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
              disabled={predizendo || texto.trim().length < 3 || modoVitrine}
              className="min-h-10 rounded-lg bg-marinho px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-marinho-card disabled:cursor-not-allowed disabled:opacity-50"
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
