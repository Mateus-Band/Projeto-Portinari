import { useEffect, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react'
import { Check, Copy, Pipette, Upload } from 'lucide-react'
import { api } from '../../api/client'
import type { ExtracaoPaletaResponse } from '../../api/types'
import { usePlataforma } from '../../context/PlataformaContext'
import { AvisoModoVitrine, ErroApiPainel } from '../EstadoApi'
import { rotuloFaixa } from './faixasCromaticas'

const LIMITE_BYTES = 10 * 1024 * 1024
const TIPOS_ACEITOS = ['image/jpeg', 'image/png', 'image/webp']

export default function AbaExtratorPaleta() {
  const { acervo, modo, modoVitrine } = usePlataforma()
  const emEstudio = modo === 'estudio'

  const [arquivo, setArquivo] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [metodo, setMetodo] = useState<'kmeans' | 'meanshift' | 'hsv'>('kmeans')
  const [nCores, setNCores] = useState(5)

  const [erroValidacao, setErroValidacao] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [erroApi, setErroApi] = useState<unknown>(null)
  const [resultado, setResultado] = useState<ExtracaoPaletaResponse | null>(null)
  const [hexCopiado, setHexCopiado] = useState<string | null>(null)

  useEffect(() => {
    if (!arquivo) {
      setPreviewUrl(null)
      return
    }
    const url = URL.createObjectURL(arquivo)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [arquivo])

  const selecionarArquivo = (f: File | undefined) => {
    setErroValidacao(null)
    setErroApi(null)
    if (!f) return
    if (f.size === 0) {
      setErroValidacao('O arquivo selecionado está vazio.')
      return
    }
    if (f.size > LIMITE_BYTES) {
      setErroValidacao('A imagem excede o limite de 10 MB.')
      return
    }
    if (f.type && !TIPOS_ACEITOS.includes(f.type)) {
      setErroValidacao('Formato não suportado. Envie JPEG, PNG ou WEBP.')
      return
    }
    setArquivo(f)
    setResultado(null)
  }

  const aoAlterarInput = (e: ChangeEvent<HTMLInputElement>) => {
    selecionarArquivo(e.target.files?.[0])
  }

  const aoSoltarArquivo = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault()
    selecionarArquivo(e.dataTransfer.files?.[0])
  }

  const aoExtrair = async (e: FormEvent) => {
    e.preventDefault()
    if (!arquivo) return
    setEnviando(true)
    setErroApi(null)
    try {
      const resp = await api.extrairPaletaImagem(acervo.id, arquivo, metodo, nCores)
      setResultado(resp)
    } catch (err) {
      setErroApi(err)
      setResultado(null)
    } finally {
      setEnviando(false)
    }
  }

  const copiarHex = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex)
      setHexCopiado(hex)
      window.setTimeout(() => setHexCopiado(null), 1600)
    } catch {
      // Clipboard indisponível
    }
  }

  return (
    <div className="space-y-5">
      <form
        onSubmit={aoExtrair}
        className="space-y-4 rounded-xl border border-borda bg-cartao/88 p-5 backdrop-blur-[2px]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-tinta">Extrator de paleta cromática em memória</h3>
            <p className="mt-0.5 text-xs text-tinta-suave">
              Envie qualquer pintura (JPEG, PNG ou WEBP até 10 MB). A imagem não é gravada no disco do servidor.
            </p>
          </div>
          {emEstudio && (
            <span className="rounded-full bg-estudio-claro px-2.5 py-0.5 text-[11px] font-semibold text-estudio">
              Modo Estúdio ativo
            </span>
          )}
        </div>

        {modoVitrine && (
          <AvisoModoVitrine
            titulo="Extrator disponível com API FastAPI conectada"
            descricao="O processamento de imagens enviadas pelo navegador requer o backend Python em execução."
          />
        )}

        <label
          htmlFor="upload-paleta-imagem"
          onDragOver={(e) => e.preventDefault()}
          onDrop={aoSoltarArquivo}
          className="flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-borda bg-papel/65 p-5 text-center transition-colors hover:border-tinta/40 hover:bg-papel"
        >
          <Upload size={22} className="text-tinta-suave" />
          <p className="mt-2 text-sm font-semibold text-tinta">
            {arquivo ? arquivo.name : 'Arraste uma imagem ou clique para selecionar'}
          </p>
          <p className="mt-1 text-xs text-tinta-suave">
            {arquivo
              ? `${(arquivo.size / 1024).toFixed(1)} KB`
              : 'Formatos suportados: JPEG, PNG e WEBP (máx. 10 MB)'}
          </p>
          <input
            id="upload-paleta-imagem"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={aoAlterarInput}
            className="sr-only"
          />
        </label>

        {erroValidacao && (
          <p className="rounded-lg border border-amber-500/40 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            {erroValidacao}
          </p>
        )}

        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor="extrator-metodo" className="block text-xs font-medium text-tinta">
              Algoritmo
            </label>
            <select
              id="extrator-metodo"
              value={metodo}
              onChange={(e) => setMetodo(e.target.value as 'kmeans' | 'meanshift' | 'hsv')}
              className="mt-1 rounded-lg border border-borda bg-papel px-3 py-2 text-sm text-tinta"
            >
              <option value="kmeans">K-means</option>
              <option value="meanshift">Mean Shift</option>
              <option value="hsv">Faixas HSV</option>
            </select>
          </div>

          <div>
            <label htmlFor="extrator-ncores" className="block text-xs font-medium text-tinta">
              Cores ({nCores})
            </label>
            <input
              id="extrator-ncores"
              type="range"
              min={2}
              max={8}
              value={nCores}
              onChange={(e) => setNCores(Number(e.target.value))}
              className="mt-3 w-36"
            />
          </div>

          <button
            type="submit"
            disabled={!arquivo || enviando || modoVitrine}
            className="ml-auto inline-flex min-h-10 items-center gap-2 rounded-lg bg-estudio px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Pipette size={15} />
            {enviando ? 'Extraindo paleta...' : 'Extrair paleta'}
          </button>
        </div>
      </form>

      {erroApi !== null && <ErroApiPainel erro={erroApi} />}

      {(previewUrl || resultado) && (
        <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
          {previewUrl && (
            <div className="overflow-hidden rounded-xl border border-borda bg-cartao/88 p-4 backdrop-blur-[2px]">
              <p className="mb-2 text-xs font-semibold text-tinta">Prévia enviada</p>
              <img
                src={previewUrl}
                alt="Prévia da pintura enviada"
                className="max-h-72 w-full rounded-lg border border-borda bg-papel object-contain"
              />
            </div>
          )}

          {resultado && (
            <section className="space-y-4 rounded-xl border border-borda bg-cartao/88 p-5 backdrop-blur-[2px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-tinta">
                  Resultado ({resultado.metodo.toUpperCase()})
                </h4>
                <span className="text-xs text-tinta-suave">
                  {resultado.largura_original}×{resultado.altura_original}px ·{' '}
                  {resultado.n_pixels_amostrados.toLocaleString('pt-BR')} pixels amostrados
                </span>
              </div>

              <div className="flex h-6 overflow-hidden rounded-lg border border-borda">
                {resultado.cores.map((c, idx) => (
                  <div
                    key={`${c.hex}-${idx}`}
                    style={{
                      width: `${Math.max(4, c.proporcao * 100)}%`,
                      backgroundColor: c.hex,
                    }}
                    title={`${c.hex} (${(c.proporcao * 100).toFixed(1)}%)`}
                  />
                ))}
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {resultado.cores.map((c, idx) => (
                  <div
                    key={`${c.hex}-card-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-borda bg-papel/70 p-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-8 w-8 shrink-0 rounded-md border border-black/15"
                        style={{ backgroundColor: c.hex }}
                      />
                      <div>
                        <p className="font-mono font-semibold text-tinta">{c.hex}</p>
                        <p className="text-[11px] text-tinta-suave">
                          {rotuloFaixa(c.nome_faixa)} · rgb({c.rgb.join(', ')})
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-semibold tabular-nums text-tinta">
                        {(c.proporcao * 100).toFixed(1)}%
                      </span>
                      <button
                        type="button"
                        aria-label={`Copiar ${c.hex}`}
                        onClick={() => void copiarHex(c.hex)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded border border-borda bg-cartao text-tinta-suave hover:text-tinta"
                      >
                        {hexCopiado === c.hex ? <Check size={13} /> : <Copy size={13} />}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  )
}
