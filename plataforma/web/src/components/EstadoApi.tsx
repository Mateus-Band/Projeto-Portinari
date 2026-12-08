import { AlertTriangle, Inbox, Info, KeyRound, RefreshCw, WifiOff } from 'lucide-react'
import { ErroApi } from '../api/client'
import { usePlataforma } from '../context/PlataformaContext'

export function extrairMensagemErro(erro: unknown): string {
  if (erro instanceof ErroApi) {
    if (erro.detalhe) {
      try {
        const parsed = JSON.parse(erro.detalhe) as { detail?: unknown }
        if (typeof parsed.detail === 'string' && parsed.detail.trim()) {
          return parsed.detail
        }
      } catch {
        // Segue para fallback abaixo
      }
    }
    return erro.message
  }
  if (erro instanceof Error && erro.message) return erro.message
  return 'Falha ao consultar a API.'
}

export function CarregandoPainel({ rotulo = 'Carregando dados da API...' }: { rotulo?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-48 flex-col justify-center gap-3 rounded-xl border border-borda bg-cartao/85 p-6 backdrop-blur-[2px]"
    >
      <div className="space-y-2.5 animate-pulse">
        <div className="h-3.5 w-44 rounded bg-borda/70" />
        <div className="h-3 w-full max-w-md rounded bg-borda/50" />
        <div className="h-3 w-full max-w-sm rounded bg-borda/40" />
      </div>
      <p className="text-xs font-medium text-tinta-suave">{rotulo}</p>
    </div>
  )
}

export function ErroApiPainel({
  erro,
  onTentarNovamente,
}: {
  erro: unknown
  onTentarNovamente?: () => void
}) {
  const { setDialogoTokenAberto } = usePlataforma()
  const ehErroApi = erro instanceof ErroApi
  const status = ehErroApi ? erro.status : 0
  const ehAuth = status === 401 || status === 403
  const ehOpcional = status === 503
  const ehOffline = !ehErroApi || status === 0
  const detalhe = extrairMensagemErro(erro)

  const Icone = ehAuth ? KeyRound : ehOffline ? WifiOff : AlertTriangle
  const titulo = ehAuth
    ? 'Autenticação Bearer obrigatória'
    : ehOpcional
      ? 'Recurso opcional indisponível'
      : status === 404
        ? 'Registro não encontrado'
        : ehOffline
          ? 'API local desconectada'
          : `Não foi possível concluir a consulta (HTTP ${status})`

  return (
    <div
      role="alert"
      aria-live="polite"
      className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-amber-600/30 bg-amber-50/80 p-5 text-tinta"
    >
      <div className="flex items-start gap-3">
        <Icone size={20} className="mt-0.5 shrink-0 text-amber-800" />
        <div className="space-y-1">
          <h3 className="text-sm font-semibold">{titulo}</h3>
          <p className="text-xs leading-relaxed text-tinta-suave">
            {ehOffline
              ? 'Verifique se o servidor FastAPI está em execução na porta 8000 (uvicorn plataforma.api.app:app --port 8000).'
              : detalhe}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {ehAuth && (
          <button
            type="button"
            onClick={() => setDialogoTokenAberto(true)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-marinho px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-marinho-card"
          >
            <KeyRound size={14} />
            Informar token
          </button>
        )}
        {onTentarNovamente && (
          <button
            type="button"
            onClick={onTentarNovamente}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-borda bg-cartao px-3.5 py-2 text-xs font-semibold text-tinta transition-colors hover:bg-papel"
          >
            <RefreshCw size={14} />
            Tentar novamente
          </button>
        )}
      </div>
    </div>
  )
}

export function EstadoVazio({
  titulo,
  descricao,
}: {
  titulo: string
  descricao: string
}) {
  return (
    <div className="flex min-h-44 flex-col items-center justify-center rounded-xl border border-dashed border-borda bg-cartao/75 p-6 text-center">
      <Inbox size={22} className="text-tinta-suave" />
      <p className="mt-2.5 text-sm font-semibold text-tinta">{titulo}</p>
      <p className="mt-1 max-w-md text-xs text-tinta-suave">{descricao}</p>
    </div>
  )
}

export function AvisoModoVitrine({
  titulo,
  descricao,
}: {
  titulo: string
  descricao: string
}) {
  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-lg border border-explorador/30 bg-explorador-claro/65 px-3.5 py-2.5 text-xs leading-relaxed text-tinta"
    >
      <Info size={15} className="mt-0.5 shrink-0 text-explorador" />
      <div>
        <p className="font-semibold">{titulo}</p>
        <p className="mt-0.5 text-tinta-suave">{descricao}</p>
      </div>
    </div>
  )
}
